// The PC helper: lets the voice assistant on the Cortex site do a few fixed things on this Windows PC. Start it with setup.ps1. Node only, no packages.
// Safety: it listens only to this computer, only to the Cortex site, only with the secret code, and only for the actions below.
// It never runs text it receives. "open" takes a name and looks it up in local.json, which only you can edit.
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { timingSafeEqual, createHash } from 'node:crypto';

const PORT = 47600, SITE = 'https://vishalintersmart.github.io', DRY = process.env.CORTEX_DRY === '1';
const file = new URL('./local.json', import.meta.url), read = () => JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));
if (!/^[\w-]{24,}$/.test(read().code || '')) { console.error('No code yet. Run setup.ps1 first.'); process.exit(1); }
const TASKS = { '02': 'ViZKiD Agent 02 - Toolkit Guide', '03': 'ViZKiD Agent 03 - Frontend News', '04': 'ViZKiD Agent 04 - Change Summary' };
const KEYS = { louder: [175, 5], quieter: [174, 5], mute: [173, 1], 'play or pause': [179, 1], next: [176, 1], previous: [177, 1] };

/** Runs one of the fixed PowerShell lines written in this file. Values travel as environment variables, never as part of the command. */
const run = (line, env = {}) => new Promise((ok, no) => {
  if (DRY) { console.log('would run:', line, JSON.stringify(env)); return ok(); }
  const p = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', "$ErrorActionPreference='Stop'; " + line], { env: { ...process.env, ...env }, windowsHide: true, stdio: ['ignore', 'ignore', 'pipe'] });
  let err = ''; p.stderr.on('data', (d) => { err += d; }); p.on('error', no); p.on('close', (c) => (c ? no(new Error(err.trim().split('\n')[0] || 'Windows refused.')) : ok()));
});
const sorry = (text) => Object.assign(new Error(text), { mine: true });
const plain = (s) => String(s).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const DO = {
  hello: () => 'Connected to this PC. I can open: ' + Object.keys(read().open).join(', ') + '.',
  open: async (name) => { const list = read().open, k = Object.keys(list).find((x) => plain(x) === plain(name)); if (!k) throw sorry(`"${String(name).slice(0, 40)}" is not on your list. I can open: ${Object.keys(list).join(', ')}.`); await run('Start-Process -FilePath $env:CORTEX_OPEN', { CORTEX_OPEN: list[k] }); return `Opening ${k} on your PC.`; },
  sound: async (what) => { const k = Object.hasOwn(KEYS, what) && KEYS[what]; if (!k) throw sorry('I can do: ' + Object.keys(KEYS).join(', ') + '.'); await run('$s = New-Object -ComObject WScript.Shell; 1..[int]$env:CORTEX_N | ForEach-Object { $s.SendKeys([char][int]$env:CORTEX_KEY) }', { CORTEX_KEY: String(k[0]), CORTEX_N: String(k[1]) }); return 'Done.'; },
  lock: async () => { await run('rundll32.exe user32.dll,LockWorkStation'); return 'Your PC is locked.'; },
  agent: async (id) => { const t = Object.hasOwn(TASKS, id) && TASKS[id]; if (!t) throw sorry('I can run Agent 02, 03 or 04.'); await run('Start-ScheduledTask -TaskName $env:CORTEX_TASK', { CORTEX_TASK: t }); return `Agent ${id} has started on your PC. The site updates when it finishes.`; },
};

const hash = (s) => createHash('sha256').update(String(s)).digest(), same = (a, b) => timingSafeEqual(hash(a), hash(b)); let wrong = 0, until = 0;
createServer((q, a) => {
  const reply = (status, text) => { a.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', Vary: 'Origin', ...(q.headers.origin === SITE ? { 'Access-Control-Allow-Origin': SITE } : {}) }); a.end(JSON.stringify({ text })); };
  // the Host check stops other websites that point their own name at this computer
  if (q.headers.origin !== SITE || q.headers.host !== `127.0.0.1:${PORT}`) return reply(403, 'Only the Cortex site may ask.');
  if (q.method === 'OPTIONS') { a.writeHead(204, { 'Access-Control-Allow-Origin': SITE, 'Access-Control-Allow-Methods': 'POST', 'Access-Control-Allow-Headers': 'content-type, x-cortex-code', 'Access-Control-Allow-Private-Network': 'true', 'Access-Control-Max-Age': '600', Vary: 'Origin' }); return a.end(); }
  if (q.method !== 'POST') return reply(405, 'Not allowed.');
  if (Date.now() < until) return reply(429, 'Too many wrong codes. Wait a minute.');
  if (!same(q.headers['x-cortex-code'] || '', read().code)) { if (++wrong >= 8) { wrong = 0; until = Date.now() + 60000; } return reply(401, 'That code is not right. Copy it again from setup.ps1 on your PC.'); }
  wrong = 0; let body = ''; q.on('data', (d) => { body += d; if (body.length > 2000) q.destroy(); });
  q.on('end', async () => { try { let m; try { m = JSON.parse(body); } catch { throw sorry('I did not understand that.'); } const f = m && Object.hasOwn(DO, m.do) && DO[m.do]; if (!f) throw sorry('I cannot do that on this PC.'); const text = await f(m.name); console.log(new Date().toLocaleTimeString(), m.do, m.name || ''); reply(200, text); } catch (e) { if (!e.mine) console.error(e.message); reply(e.mine ? 400 : 500, e.mine ? e.message : 'Windows could not do that: ' + e.message.slice(0, 160)); } });
}).on('error', (e) => { console.error(e.code === 'EADDRINUSE' ? 'The helper is already running.' : e.message); process.exit(1); }).listen(PORT, '127.0.0.1', () => console.log('PC helper is running. Leave this window open, or run setup.ps1 -Startup to start it with Windows.'));
