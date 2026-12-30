#!/usr/bin/env python3
"""Agent 02: rebuild toolkit-data.json from the local Claude Code setup.

Reads ~/.claude (skills, plugins, settings, skill lock, synced cloud plugins),
merges it with the hand-written text in curated.json, diffs against the last
run, and writes toolkit-data.json plus Agent 02's entry in agents.json.
Standard library only. Exit code 0 on success, 1 on failure.
"""
import json, os, re, shutil, subprocess, sys, traceback, urllib.request
from datetime import datetime, timezone, timedelta
from pathlib import Path

HERE = Path(__file__).resolve().parent
REPO = HERE.parent
HOME = Path(os.environ.get("USERPROFILE") or Path.home())
CLAUDE = HOME / ".claude"
IST = timezone(timedelta(hours=5, minutes=30))
DATA = REPO / "toolkit-data.json"
RUNS = HERE / "runs.json"
AGENTS = REPO / "agents.json"


def load(p, default=None):
    try:
        return json.loads(Path(p).read_text(encoding="utf-8-sig"))
    except Exception:
        return default


def frontmatter(path):
    """Return (name, description) from a SKILL.md, handling folded and quoted values."""
    try:
        text = Path(path).read_text(encoding="utf-8-sig", errors="replace")
    except Exception:
        return None, ""
    m = re.match(r"---\s*\n(.*?)\n---", text, re.S)
    if not m:
        return None, ""
    lines = m.group(1).split("\n")
    out = {}
    i = 0
    while i < len(lines):
        km = re.match(r"^([A-Za-z_-]+):\s*(.*)$", lines[i])
        if km:
            key, val = km.group(1), km.group(2).strip()
            if val in (">", ">-", "|", "|-", ""):
                parts = []
                while i + 1 < len(lines) and (lines[i + 1].startswith((" ", "\t")) or not lines[i + 1].strip()):
                    i += 1
                    parts.append(lines[i].strip())
                val = " ".join(p for p in parts if p)
            if len(val) > 1 and val[0] == val[-1] and val[0] in "\"'":
                val = val[1:-1]
            out[key] = val
        i += 1
    return out.get("name"), out.get("description", "")


def short(desc, limit=110):
    desc = re.sub(r"\s+", " ", desc).strip()
    cut = re.split(r"(?<=[.!?])\s", desc, maxsplit=1)[0]
    if len(cut) > limit:
        cut = cut[: limit - 1].rsplit(" ", 1)[0] + "…"
    return cut


CATEGORY_RULES = [
    ("Animation and motion", r"anim|motion|gsap|gesture|choreograph|transition|layout-shift"),
    ("Video", r"remotion|video|caption"),
    ("Design and UI", r"design|ui|ux|brand|banner|slides|typograph|hallmark|glass|impeccable|taste|shadcn|styling|tailwind|layout|apple|swift|mobile|prototype|responsive"),
    ("Frontend and React", r"react|next|vercel|frontend|component|css|html|browser|devtools|performance"),
    ("Testing and quality", r"test|qa|audit|review|debug|quality|lint"),
    ("Planning and process", r"plan|spec|workflow|git|ci-cd|incremental|context|idea|interview|scope|doubt|deprecat|migrat|document|adr|shipping|launch|api-and|observab|source-driven|simplif|constraint"),
    ("Security and compliance", r"secur|compliance|eu-ai|privacy"),
    ("Writing and content", r"writing|prose|humaniz|communicat|aeo|copy|campaign|voice"),
]


def categorize(name, purpose, cur):
    if name in cur.get("categories", {}):
        return cur["categories"][name]
    for cat, rx in CATEGORY_RULES:
        if re.search(rx, name.lower()):
            return cat
    for cat, rx in CATEGORY_RULES:
        if re.search(rx, purpose.lower()):
            return cat
    return "Other"


def slug(s):
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")


# ---------------------------------------------------------------- plugins
def read_plugins(cur):
    installed = (load(CLAUDE / "plugins" / "installed_plugins.json", {}) or {}).get("plugins", {})
    settings = load(CLAUDE / "settings.json", {}) or {}
    enabled = settings.get("enabledPlugins", {})
    markets = load(CLAUDE / "plugins" / "known_marketplaces.json", {}) or {}
    rows, used_markets = [], set()
    for pid, entries in installed.items():
        name, _, market = pid.partition("@")
        used_markets.add(market)
        state = "Disabled" if enabled.get(pid) is False else "Enabled"
        purpose = cur["plugins"].get(name, {}).get("purpose")
        if not purpose:
            for e in entries[:1]:
                pj = load(Path(e.get("installPath", "")) / ".claude-plugin" / "plugin.json") or {}
                purpose = pj.get("description")
        src = (markets.get(market) or {}).get("source", {})
        repo = src.get("repo") or src.get("url")
        install = (f"/plugin marketplace add {repo} then " if repo else "") + f"/plugin install {pid}"
        if state == "Disabled":
            install = f"claude plugin enable {pid}"
        rows.append({"name": name, "id": pid, "state": state,
                     "purpose": purpose or "No description recorded. Add one in curated.json.", "install": install})
    for market, info in markets.items():
        if market in used_markets:
            continue
        src = info.get("source", {})
        repo = src.get("repo") or src.get("url")
        pname = (repo or market).rstrip("/").split("/")[-1].removesuffix(".git")
        rows.append({"name": pname, "id": market, "state": "Not installed",
                     "purpose": cur["plugins"].get(pname, {}).get("purpose", "Marketplace added, no plugin installed from it."),
                     "install": f"/plugin marketplace add {repo}"})
    rows.sort(key=lambda r: ({"Enabled": 0, "Disabled": 1}.get(r["state"], 2), r["name"]))
    return rows


# ---------------------------------------------------------------- cloud
def read_cloud(cur):
    enabled = (load(CLAUDE / "settings.json", {}) or {}).get("enabledPlugins", {})
    root = next((p for p in (CLAUDE / "plugins" / "synced").glob("*") if p.is_dir()), None)
    best = {}
    if root:
        for d in root.iterdir():
            if not d.is_dir():
                continue
            pj = next((p for p in d.glob("**/plugin.json") if ".cursor-plugin" not in p.parts and p.relative_to(d).parts.__len__() <= 3), None)
            if not pj:
                continue
            info = load(pj, {}) or {}
            name = info.get("name") or d.name
            skills = [s for s in d.glob("**/SKILL.md") if "skills-figquery" not in s.parts]
            if name not in best or len(skills) > best[name]["skills"]:
                best[name] = {"name": name, "skills": len(skills), "version": info.get("version", ""),
                              "state": "Disabled" if enabled.get(name + "@synced") is False else "Enabled",
                              "purpose": cur["cloud"].get(name) or info.get("description", ""),
                              "skill_names": sorted(slug(s.parent.name) for s in skills)}
    return sorted(best.values(), key=lambda r: (-r["skills"], r["name"]))


# ---------------------------------------------------------------- skills
def read_skills(cur):
    lock = (load(HOME / ".agents" / ".skill-lock.json", {}) or {})
    lock = lock.get("skills", lock)
    src_by_slug = {slug(k): v.get("source") for k, v in lock.items() if isinstance(v, dict)}
    overrides = (load(CLAUDE / "settings.json", {}) or {}).get("skillOverrides", {})
    found = []
    for folder, state in (("skills", "Active"), ("skills-disabled", "Disabled")):
        base = CLAUDE / folder
        if not base.is_dir():
            continue
        for d in sorted(base.iterdir()):
            sk = d / "SKILL.md"
            if d.name.startswith(".") or not sk.is_file():
                continue
            _, desc = frontmatter(sk)
            purpose = cur["skills"].get(d.name) or short(desc) or "No description. Add one in curated.json."
            # "Off" is switched off in /skills; "Disabled" is parked in skills-disabled
            found.append({"name": d.name, "state": "Off" if state == "Active" and overrides.get(d.name) == "off" else state,
                          "source": src_by_slug.get(slug(d.name)) or "No recorded source",
                          "purpose": purpose, "curated": d.name in cur["skills"],
                          "category": categorize(d.name, purpose, cur)})
    groups = {}
    for s in found:
        groups.setdefault(s["source"], []).append(s)
    out = []
    for src, items in groups.items():
        out.append({"source": src,
                    "command": "" if src == "No recorded source" else f"npx skills add {src}",
                    "note": cur["source_notes"].get(src) or ("" if src == "No recorded source" else f"Installed from {src}."),
                    "skills": [{k: i[k] for k in ("name", "state", "purpose", "category", "curated")} for i in items]})
    out.sort(key=lambda g: (g["source"] == "No recorded source", -len(g["skills"]), g["source"]))
    return out


# ---------------------------------------------------------------- mcp
def read_mcp(cur):
    rows = list(cur["mcp"])
    known = " ".join((r["name"] + " " + r["use"]).lower() for r in rows)
    cfg = load(HOME / ".claude.json", {}) or {}
    names = set((cfg.get("mcpServers") or {}).keys())
    for proj in (cfg.get("projects") or {}).values():
        names |= set((proj.get("mcpServers") or {}).keys())
    for n in sorted(names):
        if n.lower() not in known:
            rows.append({"name": n, "use": "Detected on this machine. No notes written yet.", "note": "Add a line in curated.json."})
    return rows


# ---------------------------------------------------------------- dependencies
def probe(d):
    """Return (installed, version) for one dependency. Never raises."""
    exe = next((shutil.which(x) for x in d.get("exes", []) if shutil.which(x)), None)
    if not exe:
        exe = next((os.path.expandvars(p) for p in d.get("paths", []) if os.path.exists(os.path.expandvars(p))), None)
        return (bool(exe), "")
    for flag in ('--version', '-version'):
        try:
            r = subprocess.run([exe, flag], capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=8)
        except Exception:
            continue
        m = re.search(r'\d+(?:\.\d+)+', r.stdout)
        if m:
            return True, m.group(0)
    return True, ''


def read_deps(cur):
    rows = []
    for d in cur.get("dependencies", []) + cur.get("editors", []):
        ok, ver = probe(d)
        rows.append({"name": d["name"], "group": d["group"], "purpose": d["purpose"], "needed_by": d["needed_by"],
                     "winget": d["winget"], "extra": d.get("extra", ""), "installed": ok, "version": ver})
    return rows


def read_keys(cur):
    return [{**k, "set": bool(k["env"] and os.environ.get(k["env"]))} for k in cur.get("api_keys", [])]


# ---------------------------------------------------------------- freshness
def fetch(url, timeout=25):
    req = urllib.request.Request(url, headers={"User-Agent": "agent-02-toolkit-guide"})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.read().decode("utf-8", "replace")


def winget_has(pid):
    exe = shutil.which("winget")
    if not exe:
        return None
    try:
        r = subprocess.run([exe, "show", "--id", pid, "--exact", "--accept-source-agreements"],
                           capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=40)
        return r.returncode == 0
    except Exception:
        return None


def read_freshness(cur, deps, now):
    """Re-check the guide's factual claims against the official sources. Never raises."""
    pages, checks = {}, []
    for c in cur.get("checks", []):
        try:
            pages.setdefault(c["url"], fetch(c["url"]))
            ok = c["contains"] in pages[c["url"]]
            checks.append({"label": c["label"], "url": c["url"], "status": "ok" if ok else "changed"})
        except Exception:
            checks.append({"label": c["label"], "url": c["url"], "status": "unreachable"})
    latest = None
    try:
        latest = json.loads(fetch("https://registry.npmjs.org/@anthropic-ai/claude-code/latest")).get("version")
    except Exception:
        pass
    local = None
    try:
        exe = shutil.which("claude")
        if exe:
            m = re.search(r"\d+(?:\.\d+)+", subprocess.run([exe, "--version"], capture_output=True, text=True, timeout=15).stdout)
            local = m.group(0) if m else None
    except Exception:
        pass
    ids = {d["name"]: winget_has(d["winget"]) for d in deps}
    reviewed = [{**r, "stale": (now.date() - datetime.strptime(r["date"], "%Y-%m-%d").date()).days > 30}
                for r in cur.get("reviewed", [])]
    return {"checked_at": now.isoformat(timespec="minutes"), "checks": checks, "claude_latest": latest,
            "claude_local": local, "winget": ids, "reviewed": reviewed}


# ---------------------------------------------------------------- diff
def keyset(d):
    k = {}
    for p in d.get("plugins", []):
        k["plugin:" + p["id"]] = p["state"]
    for c in d.get("cloud", []):
        k["cloud:" + c["name"]] = str(c["skills"])
    for g in d.get("skills", []):
        for s in g["skills"]:
            k["skill:" + s["name"]] = s["state"]
    return k


def diff(old, new):
    a, b = keyset(old), keyset(new)
    label = lambda k: k.split(":", 1)[1]
    added = [label(k) for k in b if k not in a]
    removed = [label(k) for k in a if k not in b]
    changed = [f"{label(k)}: {a[k]} → {b[k]}" for k in b if k in a and a[k] != b[k]]
    return added, removed, changed


# ---------------------------------------------------------------- main
def main():
    now = datetime.now(IST)
    cur = load(HERE / "curated.json")
    if not cur:
        raise RuntimeError("curated.json missing or unreadable")
    old = load(DATA, {}) or {}
    new = {
        "plugins": read_plugins(cur),
        "cloud": read_cloud(cur),
        "figma_groups": cur["figma_groups"],
        "skills": read_skills(cur),
        "mcp": read_mcp(cur),
        "overlaps": cur["overlaps"],
        "dependencies": read_deps(cur),
        "api_keys": read_keys(cur),
    }
    new["freshness"] = read_freshness(cur, new["dependencies"], now)
    n_skills = sum(len(g["skills"]) for g in new["skills"])
    if n_skills == 0 or not new["plugins"]:
        raise RuntimeError("scan found no skills or plugins; refusing to overwrite the guide")

    added, removed, changed = diff(old, new) if old else ([], [], [])
    changes = list(old.get("changes", []))
    if added or removed or changed:
        changes.insert(0, {"date": now.strftime("%Y-%m-%d"), "added": added, "removed": removed, "changed": changed})
    new["changes"] = changes[:30]
    new["uncurated"] = sorted(x["name"] for g in new["skills"] for x in g["skills"] if not x["curated"])
    new["counts"] = {"plugins": len(new["plugins"]), "cloud": len(new["cloud"]), "skills": n_skills}

    stable = lambda d: json.dumps({k: v for k, v in d.items() if k not in ("generated_at", "freshness")}, sort_keys=True)
    unchanged = bool(old) and stable(old) == stable(new)
    new["generated_at"] = now.isoformat(timespec="minutes")
    DATA.write_text(json.dumps(new, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")

    update_agent(now, "success", len(added), len(removed), len(changed), new["counts"])
    bad = [c["label"] for c in new["freshness"]["checks"] if c["status"] != "ok"]
    if bad:
        print("docs check needs review:", "; ".join(bad))
    if new["uncurated"]:
        print("needs a curated purpose:", ", ".join(new["uncurated"]))
    print(f"ok: {new['counts']} added={len(added)} removed={len(removed)} changed={len(changed)} unchanged={unchanged}")


def update_agent(now, status, a=0, r=0, c=0, counts=None, error=None):
    runs = load(RUNS, []) or []
    runs.insert(0, {"date": now.strftime("%Y-%m-%d"), "at": now.isoformat(timespec="minutes"), "status": status,
                    "added": a, "removed": r, "changed": c, **({"error": error[:200]} if error else {})})
    runs = runs[:60]
    RUNS.write_text(json.dumps(runs, indent=1) + "\n", encoding="utf-8")

    ag = load(AGENTS, {}) or {}
    utc = now.astimezone(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    for x in ag.get("agents", []):
        if x.get("id") == "a2":
            x.update({"name": "Agent 02", "role": "Toolkit guide updater", "source": "toolkit",
                      "status": "idle" if status == "success" else "error",
                      "task": None if status == "success" else "Last run failed: " + (error or "")[:80],
                      "tags": ["toolkit-guide", "plugins", "skills", "9:30 IST"],
                      "last_active": utc,
                      "tasks_done": sum(1 for r_ in runs if r_["status"] == "success"), "tasks_total": len(runs)})
    ag.setdefault("system", {})["updated_at"] = utc
    AGENTS.write_text(json.dumps(ag, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")


if __name__ == "__main__":
    try:
        main()
    except Exception as e:
        traceback.print_exc()
        try:
            update_agent(datetime.now(IST), "failed", error=str(e))
        except Exception:
            pass
        sys.exit(1)
