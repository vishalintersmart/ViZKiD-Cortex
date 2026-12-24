"""Agent 04: write one plain-English line about what changed since the last run. Standard library only.
Runs in GitHub Actions after the news refresh, and on the PC after Agents 02 and 03; a second run on one day rewrites that day's line.
Reads the files Agents 02 and 03 generate, compares them with agent-04/snapshot.json (what it saw last time),
and writes agent-04/summaries.json (newest first), agent-04/runs.json and its own entry in agents.json."""
import json, sys, traceback
sys.stdout.reconfigure(encoding="utf-8")  # the summary has arrows; a cp1252 console would otherwise fail the run
from datetime import datetime, timedelta, timezone
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
TOOLKIT, NEWS, HIST = ROOT / "toolkit-data.json", ROOT / "explained-data.json", ROOT / "agent-03" / "advice-history.json"
SNAP, SUMS, RUNS, AGENTS = HERE / "snapshot.json", HERE / "summaries.json", HERE / "runs.json", ROOT / "agents.json"
IST = timezone(timedelta(hours=5, minutes=30))


def load(p, default=None):
    try:
        return json.loads(p.read_text(encoding="utf-8"))
    except Exception:
        return default


def names(items):
    return sorted({i for i in items if i})


def snapshot(tk, nw):
    fr = tk.get("freshness", {})
    return {"skills": names(s["name"] for g in tk.get("skills", []) for s in g["skills"]),
            "plugins": names(p["name"] for p in tk.get("plugins", [])),
            "mcp": names(m["name"] for m in tk.get("mcp", [])),
            "claude": fr.get("claude_local"), "claude_latest": fr.get("claude_latest"),
            "broken": names(c["label"] for c in fr.get("checks", []) if c["status"] == "changed"),
            "items": [i["id"] for i in nw.get("updates", [])][:400], "news": "explained"}


def listed(xs, n=3):
    return ", ".join(xs[:n]) + (f" +{len(xs) - n} more" if len(xs) > n else "")


def describe(old, new, nw, hist, today):
    parts = []
    for key, label in (("skills", "skill"), ("plugins", "plugin"), ("mcp", "MCP server")):
        add, rem = [x for x in new[key] if x not in old[key]], [x for x in old[key] if x not in new[key]]
        if add:
            parts.append(f"+{len(add)} {label}{'s' if len(add) > 1 else ''} ({listed(add)})")
        if rem:
            parts.append(f"-{len(rem)} {label}{'s' if len(rem) > 1 else ''} ({listed(rem)})")
    if old.get("claude") and new.get("claude") and old["claude"] != new["claude"]:
        parts.append(f"Claude Code {old['claude']} → {new['claude']}")
    elif new.get("claude") and new.get("claude_latest") and new["claude"] != new["claude_latest"]:
        parts.append(f"Claude Code is behind ({new['claude']} vs {new['claude_latest']})")
    seen = set(old.get("items", []))  # an older snapshot listed another news file, so it cannot be compared
    fresh = [i for i in nw.get("updates", []) if i["id"] not in seen] if old.get("news") == "explained" else []
    if fresh:
        mine = sum(1 for i in fresh if i.get("relevant"))
        parts.append(f"{len(fresh)} new update{'s' if len(fresh) > 1 else ''} ({mine} for your toolkit)")
    opened = sum(1 for h in hist if h["first_seen"] == today)
    closed = sum(1 for h in hist if h.get("closed") == today)
    if opened or closed:
        parts.append(f"advice: {opened} new, {closed} closed")
    newly_broken = [x for x in new["broken"] if x not in old.get("broken", [])]
    if newly_broken:
        parts.append(f"guide claim changed upstream ({listed(newly_broken, 2)})")
    return parts


def main():
    now = datetime.now(IST)
    today = now.strftime("%Y-%m-%d")
    tk, nw = load(TOOLKIT, {}) or {}, load(NEWS, {}) or {}
    if not tk or not nw:
        raise RuntimeError("toolkit-data.json or explained-data.json missing")
    new, store = snapshot(tk, nw), load(SNAP)
    # compare with the start of today, so a second run on the same day keeps the same story
    old = None if not store else (store["prev"] if store["date"] == today else store["cur"])
    prev_for_store = old
    hist = load(HIST, []) or []
    if old is None:
        line = f"{now.strftime('%d %b')}: baseline recorded ({len(new['skills'])} skills, {len(new['plugins'])} plugins, {len(new['mcp'])} MCP servers)."
        parts = []
    else:
        parts = describe(old, new, nw, hist, today)
        days = (now - datetime.fromisoformat(tk["generated_at"])).days
        if days >= 2:
            parts.append(f"toolkit scan is {days} days old, the PC jobs have not run since")
        line = f"{now.strftime('%d %b')}: " + (" · ".join(parts) if parts else "nothing changed in the toolkit or the news.")
    SNAP.write_text(json.dumps({"date": today, "cur": new, "prev": prev_for_store}, indent=1) + "\n", encoding="utf-8")
    sums = [s for s in (load(SUMS, []) or []) if s["date"] != today]
    sums.insert(0, {"date": today, "at": now.isoformat(timespec="minutes"), "line": line, "changes": len(parts)})
    SUMS.write_text(json.dumps(sums[:60], indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
    record(now, "success", line)
    print("ok:", line)


def record(now, status, line=None, error=None):
    runs = load(RUNS, []) or []
    runs.insert(0, {"date": now.strftime("%Y-%m-%d"), "at": now.isoformat(timespec="minutes"), "status": status,
                    **({"error": error[:200]} if error else {})})
    runs = runs[:60]
    RUNS.write_text(json.dumps(runs, indent=1) + "\n", encoding="utf-8")
    ag = load(AGENTS, {}) or {}
    utc = now.astimezone(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    for x in ag.get("agents", []):
        if x.get("id") == "a4":
            x.update({"name": "Agent 04", "role": "Daily change summary", "source": "summary",
                      "status": "idle" if status == "success" else "error", "task": None if status == "success" else "Last run failed: " + (error or "")[:80],
                      "tags": ["summary", "diff", "cloud"], "last_active": utc,
                      "tasks_done": sum(1 for r in runs if r["status"] == "success"), "tasks_total": len(runs)})
            if line:
                x["summary"] = line
    ag.setdefault("system", {})["updated_at"] = utc
    AGENTS.write_text(json.dumps(ag, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")


if __name__ == "__main__":
    try:
        main()
    except Exception as e:
        traceback.print_exc()
        record(datetime.now(IST), "failed", error=str(e))
        sys.exit(1)
