# ViZKiD-Cortex

A small set of daily agents and one website that shows what they found.

**Site:** https://vishalintersmart.github.io/ViZKiD-Cortex/

| Page | What it answers |
|---|---|
| Agent Fleet | Did every agent run on time, and what changed? |
| Office | The same facts as a 3D office you can walk through. |
| Voice assistant | Ask about the agents, move around the office, start jobs. Button on every page. |
| Toolkit Guide | What is installed, what is it for, and how do I set it up? |
| Frontend AI News | What is new for frontend work with Claude Code, explained in plain words? |
| Git & Deploy Guide | Which Git and server commands do I need? |
| Claude + Gemini Guide | How do I let Claude make images, watch videos and create voice-overs? |

## How it works

Each agent runs on its own clock and writes a JSON file. A push to `main` checks the files, builds the site with Astro and publishes it. There is no server and no database.

```
Claude task (email brief) ──> status.json ─────────┐
Owner's PC (toolkit scan) ──> toolkit-data.json ───┤
GitHub Actions (news)     ──> explained-data.json ─┼──> check ──> Astro build ──> GitHub Pages
GitHub Actions (summary)  ──> agents.json ─────────┘
```

## Work on it

```
cd web
npm ci
npm run dev
```

Before you push: `python scripts/check_data.py`, then `npm run build` in `web/`.

To change what the News page says, edit `agent-03/explained.json`. For the Toolkit Guide, edit `agent-02/curated.json`. Never edit the `*-data.json` files; the agents overwrite them. The full rules are in [CLAUDE.md](CLAUDE.md).

This repo is public. Never commit keys, client names or anything from an email.
