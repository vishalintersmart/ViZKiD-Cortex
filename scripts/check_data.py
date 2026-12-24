"""Stop a deploy when a data file is broken or holds something that must not be public. Standard library only.
Run before every push: python scripts/check_data.py"""
import json, re, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
bad = []
data = {}
for f in ["agents.json", "status.json", "toolkit-data.json", "news-data.json", "explained-data.json", "agent-02/curated.json", "agent-03/explained.json",
          "agent-03/sources.json", "agent-03/advice-history.json", "agent-02/runs.json", "agent-03/runs.json", "agent-04/runs.json"]:
    try:
        text = (ROOT / f).read_text(encoding="utf-8")
        data[f] = json.loads(text)
        if re.search(r"^(<<<<<<<|>>>>>>>) ", text, re.M):
            bad.append(f"{f}: merge conflict markers")
        if re.search(r"\b(sk-ant-|sk-proj-|ghp_|github_pat_|gho_|xox[bap]-|AKIA[0-9A-Z]{16}|AIza[0-9A-Za-z_-]{30})", text):
            bad.append(f"{f}: looks like it holds a key or token")
    except Exception as e:
        bad.append(f"{f}: {e}")


def need(f, rows, keys):
    for r in rows:
        miss = [k for k in keys if not r.get(k)]
        if miss:
            bad.append(f"{f}: {str(r.get('name') or r.get('title'))[:50]!r} has no {', '.join(miss)}")


# the page breaks or shows an empty card without these
if ex := data.get("agent-03/explained.json"):
    groups = {g["id"] for g in ex["groups"]}
    need("explained.json", ex["tools"], ["name", "repo", "group", "level", "what", "use"])
    need("explained.json", ex["techniques"], ["name", "what", "how", "cmd", "src"])
    need("explained.json", ex["guides"], ["url", "title", "by", "date", "what", "points"])
    names = {t["name"] for t in ex["tools"]}
    bad += [f"explained.json: unknown group {t['group']} for {t['name']}" for t in ex["tools"] if t["group"] not in groups]
    bad += [f"explained.json: starter names a missing tool, {n}" for s in ex.get("starter", []) for n in s["tools"] if n not in names]
    urls = [g["url"] for g in ex["guides"]] + [u for t in ex["tools"] + ex["techniques"] for u in t["src"]]
    bad += [f"explained.json: not an https link, {u}" for u in urls if not u.startswith("https://")]

# status.json comes from the email brief and this repo is public: counts, times and fixed labels only
if st := data.get("status.json"):
    LABELS = {"Searched inbox", "Read active threads", "Wrote brief", "Emailed brief"}
    WORD = re.compile(r"^(success|failed|running|scheduled|done|pending|skipped|email|\d{4}-\d\d-\d\d([T ][\d:.]+(Z|[+-]\d\d:\d\d)?)?)$")

    def walk(v, path):
        if isinstance(v, dict):
            for k, x in v.items():
                walk(x, f"{path}.{k}")
        elif isinstance(v, list):
            for x in v:
                walk(x, path)
        elif isinstance(v, str) and path not in ("status.agent", "status.schedule") and v not in LABELS and not WORD.match(v):
            bad.append(f"status.json: unexpected text at {path}; only counts, times and step labels may be published")

    walk(st, "status")

if bad:
    print("\n".join("FAIL " + b for b in bad))
    sys.exit(1)
print(f"ok: {len(data)} data files")
