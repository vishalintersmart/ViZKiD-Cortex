// Everything the voice assistant may do. Both voices (free commands and Gemini) use this one list, so neither can do more than the other.
import { QUESTIONS, STATE, ago, load } from '../office/data.js';
import { keep } from './keep.js';
import { pc } from './pc.js';

const REPO = 'https://api.github.com/repos/vishalintersmart/ViZKiD-Cortex/actions/workflows/daily-news.yml';
export const PAGES = { dashboard: 'index.html', office: 'office.html', 'toolkit guide': 'toolkit-guide.html', news: 'frontend-news.html', 'git guide': 'git-guide.html', 'gemini guide': 'gemini-guide.html' };
export const ROOMS = { 'whole office': 'all', workspace: 'work', 'meeting room': 'meet', 'your office': 'boss', lounge: 'lounge', kitchen: 'kitchen', 'machine room': 'server' };
const AGENTS = ['01', '02', '03', '04'], office = () => window.cortexOffice;
const pick = (list, v, what) => { const k = String(v ?? '').toLowerCase().trim(); if (!list.includes(k)) throw new Error(`I do not know that ${what}. Choose from: ${list.join(', ')}.`); return k; };
const leave = (url, words) => { setTimeout(() => location.assign(url), 900); return words; };

// name: { say: what it is for, args, needs: 'github' or 'pc', ask: the question to confirm with a tap }
export const ACTIONS = {
  open_page: { say: 'Open a page of this site. This ends the conversation, because the page changes.', args: { page: Object.keys(PAGES) }, run: ({ page }) => { const p = pick(Object.keys(PAGES), page, 'page'); return leave(PAGES[p], `Opening ${p}.`); } },
  search_page: { say: 'Search the page that is open for some words.', args: { text: 'the words to find' }, run: ({ text }) => { const q = document.getElementById('q'), t = String(text || '').slice(0, 80); if (!q) throw new Error('This page has no search box. The dashboard, Toolkit Guide and News page have one.'); q.value = t; q.dispatchEvent(new Event('input', { bubbles: true })); q.scrollIntoView({ block: 'center' }); return `Searching this page for ${t}.`; } },
  go_to_room: { say: 'Go to a room in the 3D office. Set walk to yes to walk there as a person.', args: { room: Object.keys(ROOMS), walk: ['yes', 'no'] }, optional: ['walk'], run: ({ room, walk }) => { const r = pick(Object.keys(ROOMS), room, 'room'), on = walk === 'yes' && ROOMS[r] !== 'all'; if (!office()) return leave(`office.html#${on ? 'walk' : 'go'}=${ROOMS[r]}`, `Opening the office, ${r}.`); on ? office().walkTo(ROOMS[r]) : office().goRoom(ROOMS[r]); return on ? `Walking to the ${r}.` : `Here is the ${r}.`; } },
  talk_to_agent: { say: 'Go to an agent in the 3D office and open the chat with it.', args: { agent: AGENTS }, run: ({ agent }) => { const a = pick(AGENTS, agent, 'agent'); if (!office()) return leave(`office.html#talk=a${+a}`, `Opening the office, Agent ${a}.`); office().talkTo('a' + +a); return `Here is Agent ${a}.`; } },
  set_light: { say: 'Switch the 3D office to day or night.', args: { light: ['day', 'night'] }, run: ({ light }) => { if (!office()) throw new Error('Open the office first.'); office().setNight(pick(['day', 'night'], light, 'light') === 'night'); return light === 'night' ? 'Night it is.' : 'Good morning.'; } },
  agent_status: { say: 'Say how the agents are doing: on time or late, last run, what they found, next run. Leave agent out for all.', args: { agent: AGENTS }, optional: ['agent'], run: async ({ agent }) => { const D = await load(); if (!agent) return `${D.onTime} of ${D.staff.length} agents are on time. ` + D.staff.filter((a) => a.state !== 'ok').map((a) => `${a.name} is ${STATE[a.state].toLowerCase()}, last run ${ago(a.last)}.`).join(' '); const a = D.by['a' + +pick(AGENTS, agent, 'agent')]; return `${a.name}, ${a.role}. ` + QUESTIONS.slice(1, 4).map(([, f]) => f(a)).join(' '); } },
  latest_news: { say: 'Read the newest headlines from the Frontend AI News page.', args: {}, run: async () => { const d = await fetch('explained-data.json', { cache: 'no-cache' }).then((r) => r.json()); return 'The newest are: ' + d.updates.slice(0, 4).map((u) => `${u.title} (${u.label || u.group})`).join('; ') + '.'; } },
  refresh_news: { say: 'Start the news refresh: Agent 03 collects news and Agent 04 writes the summary. Takes a few minutes.', args: {}, needs: 'github', ask: 'Start the news refresh now?', run: async () => { const r = await fetch(REPO + '/dispatches', { method: 'POST', headers: { Authorization: 'Bearer ' + keep.get('github'), Accept: 'application/vnd.github+json' }, body: JSON.stringify({ ref: 'main' }) }); if (r.status === 401) throw new Error('GitHub did not accept the key. It may have expired.'); if (r.status === 403 || r.status === 404) throw new Error('The GitHub key is not allowed to start jobs. It needs "Actions: read and write" for the ViZKiD-Cortex repository.'); if (!r.ok) throw new Error('GitHub answered with error ' + r.status + '.'); return 'The news refresh has started. The page updates in a few minutes.'; } },
  news_refresh_status: { say: 'Say whether the last news refresh worked, or is still running.', args: {}, run: async () => { const r = await fetch(REPO + '/runs?per_page=1', { headers: { Accept: 'application/vnd.github+json' } }); if (!r.ok) throw new Error('GitHub did not answer. Try again in a while.'); const x = (await r.json()).workflow_runs[0]; return x.status !== 'completed' ? 'The news refresh is still running.' : `The last news refresh ${x.conclusion === 'success' ? 'worked' : 'failed'}, ${ago(x.updated_at)}.`; } },
  pc_open: { say: 'Open an app or folder on the PC. Only names on the list the owner keeps on that PC work.', args: { name: 'the app or folder' }, needs: 'pc', run: ({ name }) => pc.send('open', name) },
  pc_sound: { say: 'Change the sound or music on the PC.', args: { change: ['louder', 'quieter', 'mute', 'play or pause', 'next', 'previous'] }, needs: 'pc', run: ({ change }) => pc.send('sound', change) },
  pc_lock: { say: 'Lock the PC screen.', args: {}, needs: 'pc', ask: 'Lock the PC now?', run: () => pc.send('lock') },
  pc_run_agent: { say: 'Run an agent job that lives on the PC: 02 scans the toolkit, 03 checks versions and gives advice, 04 writes the change summary.', args: { agent: ['02', '03', '04'] }, needs: 'pc', ask: (a) => `Run Agent ${a.agent} on the PC now?`, run: ({ agent }) => pc.send('agent', pick(['02', '03', '04'], agent, 'agent job')) },
};
const NEED = { github: 'That needs your GitHub key. Open Settings in this panel to add it.', pc: 'That needs the PC helper. Open Settings in this panel to connect it.' };
export const ready = (need) => !need || (need === 'pc' ? pc.linked() : !!keep.get(need));

/** Runs one action. confirm(question) must answer true before anything marked "ask" happens. Always gives back a sentence. */
export async function act(name, args, confirm) {
  const a = Object.hasOwn(ACTIONS, name) && ACTIONS[name]; if (!a) return { ok: false, text: 'I cannot do that.' };
  if (!ready(a.needs)) return { ok: false, text: NEED[a.needs] };
  try { if (a.ask && !(await confirm(typeof a.ask === 'function' ? a.ask(args || {}) : a.ask))) return { ok: false, text: 'Cancelled. Nothing was done.' }; return { ok: true, text: await a.run(args || {}) }; } catch (e) { return { ok: false, text: e.message }; }
}
/** The same list in the form Gemini expects. Actions that are not set up are left out. */
export const forGemini = () => Object.entries(ACTIONS).filter(([, a]) => ready(a.needs)).map(([name, a]) => { const ks = Object.keys(a.args); return { name, description: a.say, ...(ks.length ? { parameters: { type: 'OBJECT', properties: Object.fromEntries(ks.map((k) => [k, Array.isArray(a.args[k]) ? { type: 'STRING', enum: a.args[k] } : { type: 'STRING', description: a.args[k] }])), required: ks.filter((k) => !(a.optional || []).includes(k)) } } : {}) }; });
