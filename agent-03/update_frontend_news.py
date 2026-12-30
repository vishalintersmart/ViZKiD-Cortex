"""Agent 03: collect genuine AI updates that matter to frontend work, then advise Agent 02's toolkit guide.
Standard library only. Writes news-data.json; never raises past main()."""
import html, json, os, re, subprocess, sys, traceback, urllib.request
import xml.etree.ElementTree as ET
from datetime import datetime, timedelta, timezone
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
DATA, RUNS, AGENTS = ROOT / "news-data.json", HERE / "runs.json", ROOT / "agents.json"
TOOLKIT, CURATED = ROOT / "toolkit-data.json", ROOT / "agent-02" / "curated.json"
IST = timezone(timedelta(hours=5, minutes=30))
KEEP_DAYS, MAX_ITEMS = 60, 250
AI = re.compile(r"\b(ai|llms?|agents?|agentic|mcp|claude|gemini|copilot|skills?|prompt|model context)\b", re.I)
BREAKING = re.compile(r"\b(deprecat\w*|breaking|no longer|end[- ]of[- ]life|sunset\w*|will be removed|removed? support|dropped? support|migrat\w*)\b", re.I)
SECURITY = re.compile(r"\b(security|vulnerabilit\w*|CVE-\d+|exploit\w*|critical)\b", re.I)
NOISE = re.compile(r"^(merge|revert|chore|docs?|ci|test|style|build|bump)\b|readme|banner|badge|\bimages?\b|\bicons?\b|typo|lint|format|directory review|hidden characters|\bbump\b|\bcidr\b", re.I)
GENERIC = {"design", "engineering", "prototype", "animate", "gestures", "brand", "github", "context7"}
HOME = Path(os.environ.get("USERPROFILE") or Path.home())
HISTORY = HERE / "advice-history.json"  # every piece of advice ever shown, and how it ended
HANDLED = HERE / "handled.json"  # {"advice title": "date done"}: advice already acted on, never shown again


def local_state():
    """What this PC has right now (not the guide's snapshot): Claude Code version, skill folders, last update time per skill source."""
    v = None
    try:
        m = re.search(r"\d+\.\d+\.\d+", subprocess.run(["claude", "--version"], capture_output=True, text=True, timeout=20, shell=os.name == "nt").stdout)
        v = m.group(0) if m else None
    except Exception:
        pass
    names = {d.name for d in (HOME / ".claude" / "skills").glob("*") if d.is_dir()} if (HOME / ".claude" / "skills").is_dir() else set()
    lock = load(HOME / ".agents" / ".skill-lock.json", {}) or {}
    upd = {}
    for k, e in (lock.get("skills", lock) or {}).items():
        if isinstance(e, dict) and e.get("source"):
            upd[e["source"]] = max(upd.get(e["source"], ""), (e.get("updatedAt") or "")[:10])
    return {"claude": v, "skills": names, "updated": upd}


# name, key, local command, latest source: "node" (nodejs.org LTS) or a GitHub repo. Add a line to watch another tool.
STACK = [("Node.js", "node", ["node", "--version"], "node"), ("Bun", "bun", ["bun", "--version"], "oven-sh/bun"),
         ("Git", "git", ["git", "--version"], "git-for-windows/git"), ("GitHub CLI", "gh", ["gh", "--version"], "cli/cli"),
         ("uv", "uv", ["uv", "--version"], "astral-sh/uv"), ("PowerShell", "pwsh", ["pwsh", "--version"], "PowerShell/PowerShell"),
         ("VS Code", "visual studio code", ["code", "--version"], "microsoft/vscode")]
NS = {"a": "http://www.w3.org/2005/Atom"}


def load(p, default=None):
    try:
        return json.loads(Path(p).read_text(encoding="utf-8"))
    except Exception:
        return default


def get(url, timeout=25):
    req = urllib.request.Request(url, headers={"User-Agent": "agent-03-frontend-news"})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.read().decode("utf-8", "replace")


def clean(raw, n=260):
    t = re.sub(r"<[^>]+>", " ", re.sub(r"(?s)<(script|style).*?</\1>", " ", raw or ""))
    t = re.sub(r"\s+", " ", html.unescape(t)).strip()
    return t if len(t) <= n else t[: n - 1].rsplit(" ", 1)[0] + "…"


def points(raw, n=3):
    """First few bullet points of a release note (the <li> items), cleaned."""
    return [clean(m, 150) for m in re.findall(r"(?s)<li[^>]*>(.*?)</li>", raw or "")][:n]


def when(s):
    s = (s or "").strip()
    try:
        d = datetime.fromisoformat(s.replace("Z", "+00:00"))
    except ValueError:
        from email.utils import parsedate_to_datetime
        d = parsedate_to_datetime(s)
    return (d if d.tzinfo else d.replace(tzinfo=timezone.utc)).astimezone(timezone.utc)


def parse(xml):
    """Yield (title, url, date, summary) from an Atom or RSS document."""
    root = ET.fromstring(xml)
    for e in root.findall("a:entry", NS):
        link = e.find("a:link", NS)
        yield (e.findtext("a:title", "", NS), link.get("href") if link is not None else "",
               e.findtext("a:updated", "", NS) or e.findtext("a:published", "", NS),
               e.findtext("a:content", "", NS) or e.findtext("a:summary", "", NS))
    for e in root.iter("item"):
        yield (e.findtext("title", ""), e.findtext("link", ""), e.findtext("pubDate", "") or e.findtext("{http://purl.org/dc/elements/1.1/}date", ""),
               e.findtext("description", ""))


def vtuple(s):
    m = re.search(r"\d+(?:\.\d+)+", s or "")
    return tuple(int(x) for x in m.group(0).split(".")[:3]) if m else None


def stack_versions():
    """Installed version of each dev tool on this PC against its newest stable release. Skips a tool that is missing or unreachable."""
    out = []
    for name, key, cmd, src in STACK:
        try:
            local = vtuple(subprocess.run(cmd, capture_output=True, text=True, timeout=20, shell=(os.name == "nt")).stdout)
            if src == "node":  # newest LTS release, the line the guide recommends
                rel = next(r for r in json.loads(get("https://nodejs.org/dist/index.json")) if r["lts"])
                latest, url = vtuple(rel["version"]), "https://nodejs.org/en/blog/release/" + rel["version"]
            else:
                rel = json.loads(get(f"https://api.github.com/repos/{src}/releases/latest"))
                latest, url = vtuple(rel["tag_name"]), rel["html_url"]
            if local and latest:
                out.append({"name": name, "key": key, "local": ".".join(map(str, local)), "latest": ".".join(map(str, latest)),
                            "behind": latest > local, "url": url})
        except Exception:
            continue
    return out


def collect_feeds(feeds, now):
    items, status = [], []
    for f in feeds:
        try:
            got = []
            for title, url, date, body in parse(get(f["url"])):
                try:
                    d = when(date)
                except Exception:
                    continue
                text = f"{title} {clean(body, 600)}"
                if f.get("ai_only") and not AI.search(clean(title)):
                    continue
                if f.get("exclude") and re.search(f["exclude"], clean(title), re.I):  # pre-releases and nightlies
                    continue
                if d.date() > now.date() + timedelta(days=1):  # some feeds date items in the future
                    continue
                if f.get("commits") and NOISE.search(clean(title)):
                    continue
                got.append({"id": f"{f['id']}:{url or title}", "source": f["id"], "group": f["group"], "label": f["label"],
                            "title": clean(title, 140), "url": url, "date": d.strftime("%Y-%m-%d"),
                            "summary": clean(body), "points": points(body), "breaking": bool(BREAKING.search(text)),
                            "security": bool(SECURITY.search(clean(title)))})
            got.sort(key=lambda x: x["date"], reverse=True)
            items += got[: f.get("limit", 8)]
            status.append({"id": f["id"], "label": f["label"], "status": "ok", "count": len(got)})
        except Exception as e:
            status.append({"id": f["id"], "label": f["label"], "status": "unreachable", "error": str(e)[:80]})
    return items, status


def relevance(items, feeds, tk):
    """Score each item: 3 Claude Code itself, 2 a source you use or a title naming something you have, 1 only the body names it.
    relevant = score >= 2, and `why` says which rule fired so the page can show it."""
    norm = lambda t: re.sub(r"[-_/]+", " ", t.lower()).strip()
    names = set()
    for p in tk.get("plugins", []):
        names |= {p["name"], p["id"].split("@")[0]}
    for c in tk.get("cloud", []):
        names.add(c["name"])
    for m in tk.get("mcp", []):
        names.add(m["name"])
    for d in tk.get("dependencies", []):
        if d.get("installed"):
            names.add(d["name"])
    for g in tk.get("skills", []):
        names.add(g["source"])
        names |= {x["name"] for x in g["skills"]}
    parts = {norm(x) for n in names for x in re.split(r",| \(| and ", n) if len(x.strip()) >= 4 and x.strip().lower() not in GENERIC}
    parts -= {"no recorded source"}
    rx = re.compile(r"\b(" + "|".join(re.escape(p) for p in sorted(parts, key=len, reverse=True)) + r")\b") if parts else None
    fmap = {f["id"]: f for f in feeds}
    for i in items:
        f, uses = fmap.get(i["source"], {}), fmap.get(i["source"], {}).get("uses")
        title, body = norm(i["title"]), norm(i["summary"])
        score, why = 0, ""
        if f.get("always"):
            score, why = 3, "Claude Code"
        elif uses and any(norm(uses) in norm(n) for n in names):
            score, why = 2, f"you use {uses}"
        elif re.search(r"\bclaude\b|\bmcp\b", title):
            score, why = 2, "Claude / MCP"
        elif rx and (m := rx.search(title)):
            score, why = 2, f"names {m.group(1)}"
        elif rx and (m := rx.search(body)):
            score, why = 1, f"mentions {m.group(1)}"
        i["relevant"], i["why"] = score >= 2, why


def collect_catalogs(cats, installed, old):
    """List each official catalog and compare with what is installed and with the last run."""
    out = []
    for c in cats:
        try:
            names = sorted(x["name"] for x in json.loads(get(f"https://api.github.com/repos/{c['repo']}/contents/{c['path']}"))
                           if x["type"] == "dir")
        except Exception as e:
            out.append({**c, "status": "unreachable", "error": str(e)[:80]})
            continue
        prev = next((o for o in old if o["repo"] == c["repo"] and o.get("names")), None)
        have = lambda n: any(i == n or i.endswith("-" + n) or n.endswith("-" + i) for i in installed)
        out.append({**c, "status": "ok", "names": names, "total": len(names),
                    "not_installed": [n for n in names if not have(n)],
                    "new": [n for n in names if prev and n not in prev["names"]]})
    return out


def advise(items, cats, tk, cur, now, here=None, stack=()):
    adv, add = [], lambda **k: adv.append(k)
    here = here or {"claude": None, "skills": set(), "updated": {}}
    fr = tk.get("freshness", {})
    local = here["claude"] or fr.get("claude_local")  # the live version, so `claude update` clears the advice at once
    if fr.get("claude_latest") and local and fr["claude_latest"] != local:
        add(kind="update", target="Claude Code", title=f"Claude Code {local} → {fr['claude_latest']}",
            why="Your installed version is behind the newest release. Run `claude update`, then read the release notes below for anything the guide should mention.",
            evidence=[["Claude Code releases", "https://github.com/anthropics/claude-code/releases"]])
    for c in fr.get("checks", []):
        if c["status"] == "changed":
            add(kind="outdated", target=c["label"], title=f"Guide claim no longer found: {c['label']}",
                why="The official page no longer contains the text the guide relies on. Re-read the page and fix the guide and its check.", evidence=[["Official page", c["url"]]])
    for r in fr.get("reviewed", []):
        if r.get("stale"):
            add(kind="review", target=r["item"], title=f"Judgment call is over 30 days old: {r['item']}",
                why="Advice such as editor choice ages quickly. Re-check the sources and update the reviewed date.", evidence=r["sources"][:2])

    terms = {p["name"] for p in tk.get("plugins", [])} | {m["name"] for m in tk.get("mcp", [])} | {d["name"] for d in tk.get("dependencies", [])}
    terms |= {"claude mcp add", "npx skills", "/plugin", "winget"}
    for it in items:
        text = f"{it['title']} {it['summary']}"
        # Release notes of Claude Code are scanned in full; everything else must say it in the title.
        if not BREAKING.search(text if it["group"] == "Claude Code" else it["title"]):
            continue
        hit = [t for t in terms if len(t) > 5 and re.search(re.escape(t.split(" (")[0]), text, re.I)]
        if hit and (now.date() - datetime.strptime(it["date"], "%Y-%m-%d").date()).days <= 14:
            add(kind="review", target=", ".join(sorted(hit)[:3]), title=it["title"],
                why="A recent notice mentions a removal, rename or deprecation near something the guide covers. It may not affect the guide; read it and check the wording.",
                evidence=[[it["label"], it["url"]]])

    live = {s["key"]: s for s in stack}
    for s in stack:
        if s["behind"]:
            add(kind="update", target=s["name"], title=f"{s['name']} {s['local']} → {s['latest']}",
                why=f"Your installed {s['name']} is behind the newest stable release. Update it (winget upgrade, or the tool's own updater), then check the guide's version notes.",
                evidence=[[f"{s['name']} release", s["url"]]])
    for it in items:  # a security fix in something you use is worth a push notification
        tool = it.get("why", "").replace("you use ", "")
        if tool in live:  # the version check above already covers it, and clears itself once you update
            continue
        if it.get("security") and it.get("relevant") and (now.date() - datetime.strptime(it["date"], "%Y-%m-%d").date()).days <= 7:
            add(kind="update", target=it["why"].replace("you use ", "") or it["label"], title=f"Security: {it['title']}",
                why="A security fix was announced for something you use. Update it, then read the notice for anything the guide should mention.",
                evidence=[[it["label"], it["url"]]])
    installed_src = {g["source"]: g for g in tk.get("skills", [])}
    for sid, g in {f["toolkit_source"]: f for f in cur.get("_feeds", []) if f.get("toolkit_source")}.items():
        recent = [i for i in items if i["source"] == g["id"] and (now.date() - datetime.strptime(i["date"], "%Y-%m-%d").date()).days <= 7]
        done = recent and here["updated"].get(sid, "") > max(i["date"] for i in recent)  # refreshed after the newest change
        if recent and sid in installed_src and not done:
            add(kind="update", target=sid, title=f"{len(recent)} new change(s) in {sid}",
                why=f"You use {len(installed_src[sid]['skills'])} skills from here. Refresh with `{installed_src[sid]['command']}` and check the guide's purpose lines.",
                evidence=[[recent[0]["title"], recent[0]["url"]]])

    skills = {s["name"]: g["source"] for g in tk.get("skills", []) for s in g["skills"]}
    for c in cats:
        if c.get("status") != "ok":
            continue
        for n in c["new"]:
            if n in here["skills"] or any(i.endswith("-" + n) for i in here["skills"]):
                continue  # already on this PC
            add(kind="add", target=n, title=f"New in {c['repo']}: {n}",
                why="Appeared in the official catalog since the last run. Read its description; if it helps frontend work, add it with a curated purpose and category.",
                evidence=[[c["repo"], f"https://github.com/{c['repo']}/tree/HEAD/{c['path']}/{n}"]])
        if c["official"]:
            for n in c["names"]:
                for have, src in skills.items():
                    if (have == n or have.endswith("-" + n)) and not src.startswith("anthropics/") and src != "No recorded source":
                        add(kind="replace", target=have, title=f"Official version of {have} exists",
                            why=f"{c['repo']} ships `{n}`, and your copy comes from {src}. Compare them; keep the official one if it covers the same job.",
                            evidence=[[c["repo"], f"https://github.com/{c['repo']}/tree/HEAD/{c['path']}/{n}"]])
    seen, handled = set(), load(HANDLED, {}) or {}
    return [a for a in adv if a["title"] not in handled and not (a["title"] in seen or seen.add(a["title"]))]


def update_agent(now, status, new=0, adv=0, error=None):
    runs = (load(RUNS, []) or [])
    runs.insert(0, {"date": now.strftime("%Y-%m-%d"), "at": now.isoformat(timespec="minutes"), "status": status,
                    "new_items": new, "advice": adv, **({"error": error[:200]} if error else {})})
    runs = runs[:60]
    RUNS.write_text(json.dumps(runs, indent=1) + "\n", encoding="utf-8")
    ag = load(AGENTS, {}) or {}
    utc = now.astimezone(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    for x in ag.get("agents", []):
        if x.get("id") == "a3":
            x.update({"name": "Agent 03", "role": "Frontend AI news and advisor", "source": "news",
                      "status": "idle" if status == "success" else "error",
                      "task": None if status == "success" else "Last run failed: " + (error or "")[:80],
                      "tags": ["frontend-news", "advice", "cloud + PC"], "last_active": utc,
                      # each half's last good run, so a working cloud half cannot hide a dead PC half
                      "parts": {"cloud": (load(ROOT / "explained-data.json", {}) or {}).get("generated_at"), "PC": (load(DATA, {}) or {}).get("generated_at")},
                      "tasks_done": sum(1 for r in runs if r["status"] == "success"), "tasks_total": len(runs)})
    ag.setdefault("system", {})["updated_at"] = utc
    AGENTS.write_text(json.dumps(ag, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")


def update_history(adv, now):
    """Log each advice title once: open while it is shown, applied when you marked it handled, resolved when it stopped applying (for example you updated)."""
    today, hist = now.strftime("%Y-%m-%d"), load(HISTORY, []) or []
    handled, shown = load(HANDLED, {}) or {}, {a["title"] for a in adv}
    known = {h["title"]: h for h in hist}
    for a in adv:
        if a["title"] not in known:
            hist.append({"title": a["title"], "kind": a["kind"], "target": a["target"], "first_seen": today, "status": "open"})
    for h in hist:
        if h["status"] != "open":
            continue
        if h["title"] in handled:
            h.update(status="applied", closed=handled[h["title"]])
        elif h["title"] not in shown:
            h.update(status="resolved", closed=today)
    HISTORY.write_text(json.dumps(sorted(hist, key=lambda h: h["first_seen"], reverse=True)[:150], indent=1, ensure_ascii=False) + "\n", encoding="utf-8")


def main():
    now = datetime.now(IST)
    src = load(HERE / "sources.json")
    tk, cur = load(TOOLKIT, {}) or {}, load(CURATED, {}) or {}
    old = load(DATA, {}) or {}
    fresh, status = collect_feeds(src["feeds"], now)
    if not any(s["status"] == "ok" for s in status):
        raise RuntimeError("no source reachable; keeping the previous news file")
    cutoff = (now - timedelta(days=KEEP_DAYS)).strftime("%Y-%m-%d")
    first = {i["id"]: i.get("first_seen", i["date"]) for i in old.get("items", [])}
    merged = {i["id"]: i for i in old.get("items", [])}
    # a source that failed today keeps its old items; one that worked is replaced by today's pick
    ok = {s["id"] for s in status if s["status"] == "ok"}
    known = {f["id"] for f in src["feeds"]}  # also drops items of sources removed from sources.json
    merged = {k: v for k, v in merged.items() if v["source"] in known and v["source"] not in ok}
    for i in fresh:
        i["first_seen"] = first.get(i["id"], now.strftime("%Y-%m-%d"))
        merged[i["id"]] = i
    items = sorted((i for i in merged.values() if i["date"] >= cutoff), key=lambda i: (i["date"], i["id"]), reverse=True)[:MAX_ITEMS]
    relevance(items, src["feeds"], tk)
    new_today = sum(1 for i in items if i["first_seen"] == now.strftime("%Y-%m-%d"))

    installed = [s["name"] for g in tk.get("skills", []) for s in g["skills"]]
    cats = collect_catalogs(src["catalogs"], installed, old.get("catalogs", []))
    for c in cats:  # keep last good snapshot if the API call failed
        if c["status"] != "ok":
            prev = next((o for o in old.get("catalogs", []) if o["repo"] == c["repo"]), None)
            if prev:
                c.update({k: prev[k] for k in ("names", "total", "not_installed", "new") if k in prev}, status="stale")
    stack = stack_versions()
    adv = advise(items, cats, tk, {"_feeds": src["feeds"]}, now, local_state(), stack) if tk else []

    if tk:
        update_history(adv, now)
    out = {"sources": status, "items": items, "catalogs": cats, "advice": adv, "stack": stack, "toolkit_generated_at": tk.get("generated_at"),
           "counts": {"items": len(items), "new_today": new_today, "advice": len(adv)}}
    stable = lambda d: json.dumps({k: v for k, v in d.items() if k != "generated_at"}, sort_keys=True)
    out["generated_at"] = now.isoformat(timespec="minutes")
    DATA.write_text(json.dumps(out, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
    update_agent(now, "success", new_today, len(adv))
    bad = [s["label"] for s in status if s["status"] != "ok"]
    if bad:
        print("unreachable sources:", "; ".join(bad))
    print(f"ok: items={len(items)} new_today={new_today} advice={len(adv)} unchanged={bool(old) and stable(old) == stable(out)}")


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
