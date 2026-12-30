# ViZKiD-Cortex

Static site on GitHub Pages: https://vishalintersmart.github.io/ViZKiD-Cortex/ (repo `vishalintersmart/ViZKiD-Cortex`, branch `main`). Built with Astro from `web/`: a push to `main` runs the GitHub Actions workflow `.github/workflows/deploy.yml` (Pages source must stay on GitHub Actions) and publishes in about two minutes. Installable as an app (PWA). Y2K theme, system fonts only, no web fonts.

## Layout

| Path | What it is |
|---|---|
| `web/` | The Astro site. `web/src/pages/*.astro` are the seven pages (`index`, `office`, `toolkit-guide`, `frontend-news`, `git-guide`, `gemini-guide`, `openai-guide`), `web/src/layouts/Layout.astro` (sidebar, header, shell; used by the five guide pages) and `web/src/components/` hold the shared parts, `web/src/styles.css` is the guide theme, `web/src/dashboard.css` the dashboard's, and each page's script is a module in `web/src/scripts/` (`toolkit-guide.js`, `frontend-news.js`, `index.js`; `guide.ts` is the shared sidebar and copy handler). The pages still render their data in the browser from the JSON. `npm run build` in `web/` first copies the agents' JSON from the repo root into `web/public/` (`web/scripts/sync-data.mjs`), then writes `web/dist`. The JSON files stay at the repo root: the agents write them there and the time-travel slider reads them from git history. PWA: `web/public/manifest.webmanifest`, `web/public/sw.js`, icons. |
| `index.html` (`web/src/pages/index.astro`) | "Agent Web" dashboard. Reads `agents.json` and `status.json`. |
| `office` (`web/src/pages/office.astro`) | The second front view: a realistic 3D office (three.js, bundled; every texture of the building is painted in code). `web/src/scripts/office/`: `data.js` (reads the JSON and writes every sentence the agents say; no 3D), `surfaces.js` (materials, sky, and one baked picture of lamp light and corner shadows that replaces point lights, so keep new lamps in the `lamps` list), `world.js` (building, furniture, signs, light, path finding), `people.js` (who does what, and the simple bodies used until a model has loaded or if it fails), `bodies.js` (loads `web/public/people/*.glb`, about 1.2 MB each, and moves their skeletons; the walk plants each foot on the floor and works out hips and knees from it; `phase` counts step cycles by distance walked, so feet never slide), `main.js` (camera, walking, chat, panels). The people are CC0 MakeHuman models: change them in `web/scripts/people/cast.py`, which explains how to rebuild. Styles in `web/src/office.css` (Verdana). Agent state is real; coffee breaks are decoration and the page says so. The panels must keep working without WebGL. The site root opens the view used last (`agent-web-view` in localStorage); `index.html` always opens the dashboard. |
| `web/src/scripts/find.js` | The search box with match counter and Ctrl+F, shared by the dashboard, Toolkit Guide and News. |
| `scripts/check_data.py` | Checks every data file before a deploy: valid JSON, expected fields, no keys, and only counts, times and fixed labels in `status.json`. A failure stops the deploy, so the last good site stays up. |
| `scripts/run-agent.ps1` | Shared by the two PC `run-daily.ps1` files: pull, generate, commit, push, and recover from conflicts. |
| `web/public/shared.js` | Loaded by all seven pages: Ctrl+K palette, keyboard shortcuts (press `?`), "since your last visit" banner, `?q=` and `#skill-name` (also `#plugin-`, `#mcp-`, `#agent-`) deep links. |
| `toolkit-guide` (`web/src/pages/toolkit-guide.astro`) | Toolkit Guide page. All content is rendered in the browser from `toolkit-data.json`. A time-travel slider re-renders it from past git commits (GitHub API + raw files; the repo must stay public). |
| `toolkit-data.json` | Generated. Never edit by hand. |
| `agents.json` | Agent roster. Agent 02 (`a2`) is updated by the generator. |
| `agent-02/update_toolkit_guide.py` | Generator. Standard library only. |
| `agent-02/curated.json` | Hand-written text the generator merges in. Edit this, not the data file. |
| `agent-02/run-daily.ps1` | Pulls, runs the generator, commits and pushes the generated files. |
| `agent-02/runs.json` | Run log, last 60 runs. Generated. |
| `git-guide` (`web/src/pages/git-guide.astro`) | Git & Deploy Guide. Hand-written static page: Git commands and Next.js server deployment (dummy values only, never real credentials). |
| `gemini-guide` (`web/src/pages/gemini-guide.astro`) | Claude + Gemini Guide. Hand-written static page: images, video and voice through Google's `gemini-api` tool. Prices and model names carry a date: re-check them on Google's pages when you edit. Three `checks` in `curated.json` watch its commands. |
| `openai-guide` (`web/src/pages/openai-guide.astro`) | Claude + OpenAI Image Guide. Hand-written static page: the `openai-image` MCP server (npm `openai-image-mcp-for-claude`, third party) for image generation, with key setup, cost and fixes. Prices carry a date: re-check them on OpenAI's pages when you edit. Never put a real key on it. |
| `frontend-news` (`web/src/pages/frontend-news.astro`) | Frontend AI News page. Explained news, tools and techniques, rendered in the browser from `explained-data.json`; only the "Your toolkit" section uses `news-data.json`. |
| `explained-data.json` | Generated in the cloud by `agent-03/update_explained.py`. Never edit by hand. |
| `agent-03/explained.json` | Hand-written explanations: tools (what, use, watch, install; keep to what is installed, first choices and a few to watch, about 20), techniques, guides, feeds and blogs to follow. Edit this. |
| `.github/workflows/daily-news.yml` | Runs `update_explained.py` at 08:37 and 17:37 IST, commits the result and starts the deploy. |
| `news-data.json` | Generated by Agent 03. Never edit by hand. |
| `agent-03/sources.json` | Official feeds and catalogs Agent 03 reads. Edit this to add or drop a source. |
| `agent-03/update_frontend_news.py`, `run-daily.ps1`, `runs.json` | Agent 03 generator (standard library only), daily runner, run log. |
| `.claude/commands/agent-03.md` | The `/agent-03` command: runs Agent 03, then reviews its advice for the guide. |

## Who runs where

| Job | Runs on | When (IST) |
|---|---|---|
| Agent 01, email brief | Claude scheduled task | 09:30; `status.json` is updated by the cloud task "Agent 01 status sync" at 09:50 (counts only; it reports a failure when no brief was sent) |
| Agent 02, toolkit scan | owner's PC (needs `~/.claude`) | 09:30 |
| Agent 03, explained news | GitHub Actions | 08:37 and 17:37 |
| Agent 03, toolkit advice | owner's PC (checks installed versions) | 09:45 |
| Agent 04, change summary | GitHub Actions | after the news |

Nothing dispatches these jobs: each one starts on its own clock and they hand over through JSON files in git. The dashboard marks an agent **Late** when it has not run for 30 hours (`LATE_H` in `index.js`). Agent 03 has two halves, so its `parts` entry holds the last good run of each, and the older one decides whether it is Late. An agent with no `source` in `agents.json` is a free slot.

The Claude task "Explain new frontend news" (10:52 IST) writes article explanations into `agent-03/explained.json` and pushes them. The email brief task reports that it cannot attach this repo, which is why a second task updates `status.json`.

## Daily job

Windows Task Scheduler task "ViZKiD Agent 02 - Toolkit Guide" runs `run-daily.ps1` at 09:30 IST on the owner's PC (it catches up if the PC was off). It reads the local `~/.claude` setup (a skill that `skillOverrides` in `settings.json` turns off is recorded as `Off`; one parked in `skills-disabled` as `Disabled`), so it only works on that machine. Run it by hand with `pwsh -NoProfile -File agent-02/run-daily.ps1`. Both PC tasks must start `%LOCALAPPDATA%\Microsoft\WindowsApps\pwsh.exe` (written out in full): PowerShell now comes from the Store, and the old `C:\Program Files\PowerShell\7` path is gone. A task result of `0x80070002` means that path is wrong again.

The generator also re-checks the guide's claims every run: the `checks` in `curated.json` are fetched from Anthropic's docs and must still contain the expected text, every `winget` ID must still exist, and the newest Claude Code version is looked up. Results land in `toolkit-data.json` under `freshness` and show on the page.

## Agent 03 (frontend AI news and advisor)

Task "ViZKiD Agent 03 - Frontend News" runs `agent-03/run-daily.ps1` at 09:45 IST, after Agent 02. It reads only official sources (`agent-03/sources.json`), keeps 60 days of items, and compares them with `toolkit-data.json` and `curated.json` to write `advice` (update, check, add, replace). Feeds in `sources.json` take `group`, `limit`, `uses` (a tool you have: every item counts as yours), `always`, `ai_only`, `commits` and `exclude` (regex for pre-releases). Items are scored (Claude Code 3, a source or title naming something you have 2, body only 1) and carry `why`, `breaking` and `security`; a security fix in something you use becomes advice. Each run also checks `STACK` in `update_frontend_news.py` (Node, Bun, Git, gh, uv, PowerShell, VS Code) against the newest stable release and writes `stack` to `news-data.json`; a tool that is behind becomes advice and clears itself once updated. The news page keeps pin, dismiss and read state in the browser only. It only advises; it never edits the guide. It checks this PC live (`claude --version`, `~/.claude/skills`, `~/.agents/.skill-lock.json`) and drops advice that is already done; `agent-03/handled.json` lists advice titles to never show again. To run it and get a reviewed answer, type `/agent-03` in Claude Code from this folder. Phone push: `agent-03/ntfy.ps1` posts new actionable advice to ntfy.sh. The topic is a secret kept in git-ignored `agent-03/ntfy-topic.txt` (or env `VIZKID_NTFY_TOPIC`); never commit it. `pwsh -File agent-03/ntfy.ps1 -Test` sends a test. When you act on advice, follow the Agent 02 rules below.

### Explained news (runs without the PC)

`daily-news.yml` runs `agent-03/update_explained.py` in GitHub Actions twice a day and on every push that changes `explained.json`. It collects releases, blog articles (RSS or sitemap) and new GitHub projects, and joins them with the hand-written text. An article nobody has explained yet shows its own description and headings; add an entry to `guides` in `explained.json` with the same `url` to replace that with a proper explanation. New GitHub projects are marked "not reviewed". In an unattended cloud run, WebFetch only opens a page that WebSearch returned in the same run; any other URL waits five minutes for an approval and then blocks the rest. So search for each article first (its exact title, limited to its site), fetch only the ones whose URL came back, and skip the others without fetching them. If the newest articles are skipped, move on to older ones. Before adding a tool, check its install command against its own README, write in plain words, never copy article text, and say whose test a claim comes from.

## Agent 04 (daily change summary)

`agent-04/summarize.py` runs in `daily-news.yml` after the news refresh. It compares `toolkit-data.json` and `explained-data.json` with `agent-04/snapshot.json` (what it saw last time) and writes one plain-English line to `agent-04/summaries.json` and to its `agents.json` entry (`summary`), shown on the dashboard. Standard library only. Never edit the snapshot by hand.

## Rules

1. **New or removed skill, plugin or tool:** in the same turn, add to `agent-02/curated.json` a short one-line purpose (`skills` or `plugins`), a category (`categories`, so nothing lands in "Other"), and a source note for any new source (`source_notes`). Then run `run-daily.ps1`. The generator prints `needs a curated purpose:` and lists `uncurated` in the data when something is missing.
2. **New advice or command in the guide:** verify it against the current official page first (for Claude Code, fetch `https://code.claude.com/docs/en/<page>.md`). Never rely on memory. Add a `checks` entry for the command in `curated.json`, and for judgment calls (editor advice and similar) update the `reviewed` date and its sources.
3. **Before every push:** run `python scripts/check_data.py`. **Before every push of a page:** build and syntax-check, because a JS error blanks the whole live page. Run `npm run build` in `web/` (it must finish with no error), then for the Toolkit Guide:
   `node -e "const s=require('fs').readFileSync('web/dist/toolkit-guide.html','utf8');for(const m of s.matchAll(/<script(?![^>]*src)[^>]*>([\s\S]*?)<\/script>/g))new Function(m[1]);console.log('ok')"`
   JS strings in `web/src/scripts/toolkit-guide.js` are single-quoted, so never put a bare apostrophe in them. Scripts are ES modules (strict mode): declare every variable.
4. **Test in a browser** at desktop width and at about 390px (for `office`, start Chrome with `--use-angle=swiftshader`): no horizontal overflow, every table renders, no console errors. Build, then serve with `npx astro preview --port <port>` from `web/` (the site lives under `/ViZKiD-Cortex/`), and add a query string such as `?v=2` on reload, since a hash-only change does not reload the page.
5. **Page layout:** `Start here`, setup, other tools, editor, connect, then skills by task, plugins and servers, install commands, turn-things-on, housekeeping. Keep the Back to Agent Web button, a full-width main area (no `max-width`), and plain-language wording a new developer can follow.
6. **Never commit secrets.** Keys appear in the guide only as names and whether they are set, never as values.
7. Commit messages: end with the attribution line Claude Code is configured to add.

## Generated files

`toolkit-data.json`, `agents.json` (the `a2` entry) and `agent-02/runs.json` change on every run. `run-daily.ps1` commits them. If a hand edit conflicts with them, pull with `git pull --rebase --autostash origin main` and rerun the generator.
