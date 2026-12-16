# ViZKiD-Cortex

Static site on GitHub Pages: https://vishalintersmart.github.io/ViZKiD-Cortex/ (repo `vishalintersmart/ViZKiD-Cortex`, branch `main`, no build step). A push to `main` publishes it in about a minute. Y2K theme, system fonts only, no web fonts.

## Layout

| Path | What it is |
|---|---|
| `index.html`, `space3d.js`, `vendor/` | "Agent Web" dashboard. Reads `agents.json` and `status.json`. |
| `toolkit-guide.html` | Toolkit Guide page. All content is rendered in the browser from `toolkit-data.json`. |
| `toolkit-data.json` | Generated. Never edit by hand. |
| `agents.json` | Agent roster. Agent 02 (`a2`) is updated by the generator. |
| `agent-02/update_toolkit_guide.py` | Generator. Standard library only. |
| `agent-02/curated.json` | Hand-written text the generator merges in. Edit this, not the data file. |
| `agent-02/run-daily.ps1` | Pulls, runs the generator, commits and pushes the generated files. |
| `agent-02/runs.json` | Run log, last 60 runs. Generated. |

## Daily job

Windows Task Scheduler task "ViZKiD Agent 02 - Toolkit Guide" runs `run-daily.ps1` at 09:30 IST on the owner's PC (it catches up if the PC was off). It reads the local `~/.claude` setup, so it only works on that machine. Run it by hand with `pwsh -NoProfile -File agent-02/run-daily.ps1`.

The generator also re-checks the guide's claims every run: the `checks` in `curated.json` are fetched from Anthropic's docs and must still contain the expected text, every `winget` ID must still exist, and the newest Claude Code version is looked up. Results land in `toolkit-data.json` under `freshness` and show on the page.

## Rules

1. **New or removed skill, plugin or tool:** in the same turn, add to `agent-02/curated.json` a short one-line purpose (`skills` or `plugins`), a category (`categories`, so nothing lands in "Other"), and a source note for any new source (`source_notes`). Then run `run-daily.ps1`. The generator prints `needs a curated purpose:` and lists `uncurated` in the data when something is missing.
2. **New advice or command in the guide:** verify it against the current official page first (for Claude Code, fetch `https://code.claude.com/docs/en/<page>.md`). Never rely on memory. Add a `checks` entry for the command in `curated.json`, and for judgment calls (editor advice and similar) update the `reviewed` date and its sources.
3. **Before every push of `toolkit-guide.html`:** syntax-check the script, because a JS error blanks the whole live page:
   `node -e "const s=require('fs').readFileSync('toolkit-guide.html','utf8');new Function(s.match(/<script>([\s\S]*?)<\/script>/)[1]);console.log('ok')"`
   JS strings in that file are single-quoted, so never put a bare apostrophe in them.
4. **Test in a browser** at desktop width and at about 390px: no horizontal overflow, every table renders, no console errors. Serve locally with `python -I -m http.server <port>`, and add a query string such as `?v=2` on reload, since a hash-only change does not reload the page.
5. **Page layout:** `Start here`, setup, other tools, editor, connect, then skills by task, plugins and servers, install commands, turn-things-on, housekeeping. Keep the Back to Agent Web button, a full-width main area (no `max-width`), and plain-language wording a new developer can follow.
6. **Never commit secrets.** Keys appear in the guide only as names and whether they are set, never as values.
7. Commit messages: end with the attribution line Claude Code is configured to add.

## Generated files

`toolkit-data.json`, `agents.json` (the `a2` entry) and `agent-02/runs.json` change on every run. `run-daily.ps1` commits them. If a hand edit conflicts with them, pull with `git pull --rebase --autostash origin main` and rerun the generator.
