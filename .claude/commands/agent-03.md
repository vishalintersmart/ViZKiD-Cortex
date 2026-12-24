---
description: Run Agent 03 (frontend AI news), then review its advice for the Toolkit Guide
allowed-tools: Bash(pwsh:*), Bash(python:*), Bash(git:*), Read, Grep, Edit, WebFetch
---
Run Agent 03 and report what matters for the Toolkit Guide.

1. Run `pwsh -NoProfile -File agent-03/run-daily.ps1`. It pulls, collects the official sources, writes `news-data.json`, and pushes if anything changed. If it fails, show the error and stop.
2. Do not read `news-data.json` or `toolkit-data.json` whole (about 25k tokens). Print only what is needed:
   `python -X utf8 -c "import json;n=json.load(open('news-data.json',encoding='utf-8'));print(json.dumps(n['advice'],indent=1,ensure_ascii=False));[print(i['date'],i['label'],i['title'],i['url']) for i in [x for x in n['items'] if x['first_seen']==n['generated_at'][:10]][:5]]"`
   If the guide needs a closer look at one skill, plugin or MCP server, search `toolkit-data.json` for that name with Grep instead of reading the file.
3. For each advice entry (not the other items), open its evidence link and confirm it against the official page. Never rely on memory (project rule 2). Drop entries that do not hold up.
4. Reply in plain words, three short lists: **Outdated or needs a check**, **Remove or replace**, **Worth adding** (with a one-line purpose and category, as `agent-02/curated.json` expects). Add today's top 3 updates for frontend work. If nothing needs action, say so.
5. Change nothing in `agent-02/curated.json` or the guide until the user agrees. When they do, follow the rules in CLAUDE.md (curated purpose, `checks` entry, syntax check, browser test) and rerun `agent-02/run-daily.ps1`.

6. After the guide is updated for an entry (or the user says to drop it), add its exact `title` to `agent-03/handled.json` as `{"title": "YYYY-MM-DD"}` so it is never shown again. Agent 03 already hides advice the PC has satisfied: Claude Code already on the newest version, skill sources refreshed since the newest change, catalog skills already installed.

7. Explain new articles: list `updates` in `explained-data.json` with `group` "Guides" and `reviewed` false. For the ones about frontend work, read the article and add an entry to `guides` in `agent-03/explained.json` (own words, short points, whose claim it is). If it covers a tool worth having, add it to `tools` after checking the install command in its README. Pushing that file refreshes the page.

End with what you could not verify.
