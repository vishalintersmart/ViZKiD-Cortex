---
description: Run Agent 03 (frontend AI news), then review its advice for the Toolkit Guide
allowed-tools: Bash(pwsh:*), Bash(python:*), Bash(git:*), Read, Edit, WebFetch
---
Run Agent 03 and report what matters for the Toolkit Guide.

1. Run `pwsh -NoProfile -File agent-03/run-daily.ps1`. It pulls, collects the official sources, writes `news-data.json`, and pushes if anything changed. If it fails, show the error and stop.
2. Read `news-data.json` (`advice`, then `items` first seen today) and `toolkit-data.json`.
3. For each advice entry, open its evidence link and confirm it against the official page. Never rely on memory (project rule 2). Drop entries that do not hold up.
4. Reply in plain words, three short lists: **Outdated or needs a check**, **Remove or replace**, **Worth adding** (with a one-line purpose and category, as `agent-02/curated.json` expects). Add today's top 3 updates for frontend work. If nothing needs action, say so.
5. Change nothing in `agent-02/curated.json` or the guide until the user agrees. When they do, follow the rules in CLAUDE.md (curated purpose, `checks` entry, syntax check, browser test) and rerun `agent-02/run-daily.ps1`.

End with what you could not verify.
