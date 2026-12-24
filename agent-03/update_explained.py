"""Agent 03, cloud half: build explained-data.json for the Frontend AI News page.
Runs every day in GitHub Actions (.github/workflows/daily-news.yml), so it does not need the owner's PC.
Merges the hand-written explanations in explained.json with fresh releases, articles and new tools. Standard library only."""
import json, os, re, sys, time, urllib.parse, urllib.request
import xml.etree.ElementTree as ET
from datetime import datetime, timedelta
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import update_frontend_news as N  # shared feed parser, cleaner and relevance rules

OUT = N.ROOT / "explained-data.json"
KEEP_DAYS, MAX_UPDATES, MAX_PAGES = 45, 150, 25
TOPIC = re.compile(r"claude code|\bskills?\b|\bplugins?\b|\bmcp\b|front-?end|\bui\b|\bux\b|web ?sites?|web design|design system|three\.js|prompting", re.I)
OFFTOPIC = re.compile(r"\bvs\.?\b|voice mode|\bvideos?\b|blind[- ]test|\btrad(er|ing)\b|academic|\bgames?\b|\bpcb\b|\bmobile\b|legacy|agentic os|jane street|writing skills", re.I)
FRONT = re.compile(r"design|front-?end|\bui\b|\bux\b|\bweb\b|websites?|\bcss\b|react|\bicons?\b|motion", re.I)  # a new project must say it is about this
SKIP_HEAD = re.compile(r"^summary|how we tested|our picks|faq|frequently|related|conclusion|final|subscribe|newsletter|about|bottom line|contents|ready to|sources|join|share|comments|get started|more from", re.I)
DULL = re.compile(r"^(bug fixes and reliability improvements|full changelog.*|what'?s changed|@\S+|.*made their first contribution.*)\.?$", re.I)
REFS = re.compile(r"\s*\(\s*(#\d+|[0-9a-f]{7,40})\s*\)")
NEWS = re.compile(r"^(feat\b|add(s|ed)?\b|new\b|introduc)(?!.*\b(evals?|tests?|ci)\b)", re.I)  # commit titles worth a reader's time
PRE = re.compile(r"technology preview|alpha|beta|nightly|canary|insiders|\brc\b|-rc", re.I)
https = lambda u: u if str(u).startswith("https://") else ""


def tidy(points):
    out = [REFS.sub("", p).strip() for p in points or []]
    return [p for p in out if len(p) > 3 and not DULL.match(p)]


def api(path):
    """GitHub API with the Actions token when there is one (60 calls an hour without it)."""
    h = {"User-Agent": "agent-03-explained", "Accept": "application/vnd.github+json"}
    if os.environ.get("GITHUB_TOKEN"):
        h["Authorization"] = "Bearer " + os.environ["GITHUB_TOKEN"]
    with urllib.request.urlopen(urllib.request.Request("https://api.github.com/" + path, headers=h), timeout=25) as r:
        return json.loads(r.read().decode("utf-8"))


def md_points(body, n=3):
    """First few bullet lines of a Markdown release note, as plain text."""
    out = []
    for m in re.findall(r"(?m)^\s*[-*]\s+(.+)$", body or ""):
        t = re.sub(r"!?\[([^\]]*)\]\([^)]*\)", r"\1", m)
        out.append(N.clean(re.sub(r"[*_]{2}", "", t), 170))
    return tidy(out)[:n]


def have(tk):
    """Lower-case names of everything recorded in the toolkit guide."""
    n = {p["name"] for p in tk.get("plugins", []) if p.get("state") != "Not installed"} | {m["name"] for m in tk.get("mcp", [])} | {c["name"] for c in tk.get("cloud", [])}
    n |= {s["name"] for g in tk.get("skills", []) for s in g["skills"]}
    return {re.split(r" \(", x.lower())[0] for x in n}


def tools(cur, old, tk, cutoff, covered):
    """Add stars, last change and newest release to each tool; a recent release also becomes an update."""
    prev, mine, repos, ups, ok = {t["name"]: t for t in old.get("tools", [])}, have(tk), {}, [], 0
    out = []
    for t in cur["tools"]:
        t, r = dict(t), t["repo"]
        t["installed"] = any(m.lower() in mine for m in t["match"])
        if r not in repos:
            repos[r] = {}
            try:
                j = api("repos/" + r)
                repos[r] = {"stars": j["stargazers_count"], "pushed": j["pushed_at"][:10], "archived": bool(j["archived"])}
                ok += 1
                rel = api(f"repos/{r}/releases?per_page=5")
                rel = [x for x in rel if not x["draft"] and not x["prerelease"] and not PRE.search(x["tag_name"])]
                if rel:
                    repos[r]["release"] = {"tag": rel[0]["tag_name"], "date": rel[0]["published_at"][:10], "url": rel[0]["html_url"]}
                    if r not in covered:
                        for x in [x for x in rel if x["published_at"][:10] >= cutoff and md_points(x["body"])][:1]:  # newest release that says what changed
                            ups.append({"id": f"rel:{r}:{x['tag_name']}", "source": "rel:" + r, "group": "Tools", "label": t["name"], "title": f"{t['name']} {x['tag_name']}",
                                        "url": x["html_url"], "date": x["published_at"][:10], "what": t["what"], "points": md_points(x["body"]), "relevant": t["installed"]})
            except Exception as e:
                print("repo:", r, str(e)[:80])
        for k in ("stars", "pushed", "archived", "release"):  # one bad call keeps the last known value
            v = repos[r].get(k, prev.get(t["name"], {}).get(k))
            if v is not None:
                t[k] = v
        out.append(t)
    return out, ups, ok


def page(url):
    """Title, one-line description and main headings of an article."""
    h = N.get(url)
    meta = lambda k: next((m for p in (rf'<meta[^>]+(?:name|property)=["\']{k}["\'][^>]+content="([^"]*)"', rf'<meta[^>]+content="([^"]*)"[^>]+(?:name|property)=["\']{k}["\']') for m in re.findall(p, h, re.I)), "")
    title = meta("og:title") or next(iter(re.findall(r"(?is)<title[^>]*>(.*?)</title>", h)), "")
    heads = [N.clean(x, 90) for x in re.findall(r"(?is)<h2[^>]*>(.*?)</h2>", h)]
    return N.clean(title, 140), N.clean(meta("description") or meta("og:description"), 240), [x for x in heads if len(x) > 6 and not SKIP_HEAD.search(x)][:5]


def articles(cur, old, now, cutoff):
    notes = {g["url"].rstrip("/"): g for g in cur["guides"]}
    prev = {u["id"]: u for u in old.get("updates", [])}
    ups, status, fetched = [], [], 0
    for s in cur["articles"]:
        try:
            found = []
            if s["type"] == "rss":
                for title, url, date, body in N.parse(N.get(s["url"])):
                    title = N.clean(title, 140)
                    if TOPIC.search(title + " " + N.clean(body, 400)) and not OFFTOPIC.search(title):
                        found.append((N.when(date).astimezone(N.IST).strftime("%Y-%m-%d"), url.strip(), title, N.clean(body, 240)))
            else:
                ns = "{http://www.sitemaps.org/schemas/sitemap/0.9}"
                for e in ET.fromstring(N.get(s["url"])).iter(ns + "url"):
                    url, date = (e.findtext(ns + "loc") or "").strip(), (e.findtext(ns + "lastmod") or "")[:10]
                    if date and re.search(s["slug"], url):
                        if not OFFTOPIC.search(url.replace("-", " ")):
                            found.append((date, url, "", ""))
            found = sorted({f for f in found if https(f[1]) and cutoff <= f[0] <= now.strftime("%Y-%m-%d")}, reverse=True)[:10]
            for date, url, title, what in found:
                i, note = "art:" + url, notes.get(url.rstrip("/"))
                p = prev.get(i)
                points = []
                if note:
                    title, what, points = note["title"], note["what"], note["points"]
                elif p and p["date"] == date and p.get("points"):
                    title, what, points = p["title"], p["what"], p["points"]
                elif fetched < MAX_PAGES:
                    fetched += 1
                    try:
                        a, b, points = page(url)
                        title, what = title or a, what or b
                    except Exception as e:
                        print("article:", url, str(e)[:80])
                if title:
                    ups.append({"id": i, "source": s["id"], "group": "Guides", "label": s["label"], "title": title, "url": url, "date": date, "what": what,
                                "points": points, "relevant": False, "reviewed": bool(note)})
            status.append({"id": s["id"], "label": s["label"], "url": s["url"], "status": "ok", "count": len(found)})
        except Exception as e:
            print("source:", s["label"], str(e)[:80])
            status.append({"id": s["id"], "label": s["label"], "url": s["url"], "status": "unreachable", "count": None})
    return ups, status


def discover(cur, now):
    """New GitHub projects about Claude Code and frontend. Listed with their own description and marked as not reviewed."""
    known, seen, out = {t["repo"].lower() for t in cur["tools"]}, set(), []
    since = (now - timedelta(days=30)).strftime("%Y-%m-%d")
    for q in ("claude skill design", "claude skill frontend", "claude code ui", "claude plugin frontend"):
        for j in api("search/repositories?sort=stars&per_page=8&q=" + urllib.parse.quote(f"{q} in:name,description created:>{since} stars:>75"))["items"]:
            r = j["full_name"]
            if r.lower() in known or r in seen or not j["description"] or j["archived"] or not FRONT.search(r + " " + j["description"]) or OFFTOPIC.search(j["description"]):
                continue
            seen.add(r)
            out.append({"id": "new:" + r, "source": "discover", "group": "New tools", "label": r, "title": j["name"], "url": j["html_url"], "date": j["created_at"][:10],
                        "what": N.clean(j["description"], 240), "points": [], "relevant": False, "reviewed": False, "stars": j["stargazers_count"]})
        time.sleep(2)  # the search API allows 30 calls a minute
    return sorted(out, key=lambda x: -x["stars"])[:10]


def main():
    now = datetime.now(N.IST)
    today, cutoff = now.strftime("%Y-%m-%d"), (now - timedelta(days=KEEP_DAYS)).strftime("%Y-%m-%d")
    cur, old, tk = N.load(N.HERE / "explained.json"), N.load(OUT, {}) or {}, N.load(N.TOOLKIT, {}) or {}
    feeds = [f for f in N.load(N.HERE / "sources.json")["feeds"] if f["id"] in cur["feeds"]]

    raw, fstat = N.collect_feeds(feeds, now)
    N.relevance(raw, feeds, tk)
    ups, by = [], {f["id"]: f for f in feeds}
    for i in raw:
        title = re.sub(r"\s*\(#\d+\)$", "", i["title"].split(": ")[-1] if i["group"] == "MCP" else i["title"])
        if (by[i["source"]].get("commits") and not NEWS.search(title)) or PRE.search(title) or re.match(r"[\w-]+@\d", title):
            continue  # housekeeping commits, previews, side packages
        pts = tidy(i["points"])
        summary = re.sub(r"^\s*(\(#\d+\))?\s*", "", i["summary"].removeprefix(i["title"].rstrip("…")))
        if i["source"] == "claude-code" and not pts:  # releases that only say "bug fixes"
            continue
        release = re.match(r"^v?\d+(\.\d+)+$", title)
        ups.append({"id": i["id"], "source": i["source"], "group": cur["feeds"][i["source"]][0], "label": i["label"],
                    "title": f"{re.sub(r' releases$', '', i['label'])} {title}" if release else title, "url": i["url"], "date": i["date"],
                    "what": cur["feeds"][i["source"]][1], "points": pts or ([summary] if summary else []), "relevant": i["relevant"]})
    status = [{**s, "url": next(f["url"] for f in feeds if f["id"] == s["id"])} for s in fstat]

    covered = {m.group(1) for f in feeds if (m := re.match(r"https://github\.com/([^/]+/[^/]+)/", f["url"]))}
    tl, rel, ok = tools(cur, old, tk, cutoff, covered)
    status.append({"id": "tools", "label": "GitHub releases of the tools below", "url": "https://github.com", "status": "ok" if ok else "unreachable", "count": ok})
    art, astat = articles(cur, old, now, cutoff)
    status += astat
    try:
        new = discover(cur, now)
        status.append({"id": "discover", "label": "New projects on GitHub", "url": "https://github.com/search?q=claude+skill+frontend&type=repositories", "status": "ok", "count": len(new)})
    except Exception as e:
        print("discover:", str(e)[:80])
        new = []
        status.append({"id": "discover", "label": "New projects on GitHub", "url": "https://github.com/search", "status": "unreachable", "count": None})
    if not any(s["status"] == "ok" for s in status):
        raise SystemExit("no source reachable; keeping the previous file")

    # a source that failed today keeps its earlier items
    bad = {s["id"] for s in status if s["status"] != "ok"}
    keep = [u for u in old.get("updates", []) if u["source"] in bad or ("tools" in bad and u["source"].startswith("rel:"))]
    recent = (now - timedelta(days=2)).strftime("%Y-%m-%d")
    first = {u["id"]: u.get("first_seen", u["date"]) for u in old.get("updates", [])}
    merged = {u["id"]: u for u in keep + ups + rel + art + new if https(u["url"]) and u["date"] >= cutoff}
    for u in merged.values():
        u["first_seen"] = first.get(u["id"], today if u["date"] >= recent else u["date"])  # an old item from a newly added source is not "new"
    updates = sorted(merged.values(), key=lambda u: (u["date"], u["first_seen"], u["id"]), reverse=True)[:MAX_UPDATES]
    out = {"generated_at": now.isoformat(timespec="minutes"), "reviewed": cur["reviewed"],
           "counts": {"updates": len(updates), "new_today": sum(u["first_seen"] == today for u in updates), "tools": len(tl)},
           "updates": updates, "starter": cur.get("starter", []), "groups": cur["groups"], "tools": tl, "techniques": cur["techniques"], "guides": cur["guides"], "sources": status}
    OUT.write_text(json.dumps(out, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
    N.update_agent(now, "success", out["counts"]["new_today"], len((N.load(N.DATA, {}) or {}).get("advice", [])))
    print(f"ok: updates={len(updates)} new_today={out['counts']['new_today']} tools={len(tl)} unreachable={sorted(bad)}")


if __name__ == "__main__":
    try:
        main()
    except BaseException as e:  # log the failure on the dashboard, then fail the job
        if not isinstance(e, KeyboardInterrupt):
            N.update_agent(datetime.now(N.IST), "failed", error=str(e))
        raise
