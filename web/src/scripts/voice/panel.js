// The voice button and its panel, on every page. Looks after listening, speaking, the conversation text and the settings.
import './voice.css';
import { act } from './actions.js';
import { keep } from './keep.js';
import { pc } from './pc.js';
import { understand } from './words.js';

const h = (tag, cls, text, more) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return Object.assign(e, more); };
const ICON = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>';
const Ear = window.SpeechRecognition || window.webkitSpeechRecognition, FREE = 'free', LIVE = 'live';
const SAMPLES = ['How are the agents?', 'Walk to the kitchen', 'Talk to Agent 3', 'What is new?', 'Night mode', 'Refresh the news'];
const phone = matchMedia('(max-width: 860px)'), mini = (on) => panel.classList.toggle('mini', on);
let mode = keep.get('mode') === LIVE && keep.get('gemini') ? LIVE : FREE, call = null, ear = null, busy = false, asking = null, line = null;

const open = h('button', 'vx-open', null, { type: 'button', innerHTML: ICON }); open.setAttribute('aria-label', 'Voice assistant'); open.setAttribute('aria-expanded', 'false'); open.title = 'Voice assistant';
const panel = h('section', 'vx', null, { hidden: true }); panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-label', 'Voice assistant');
panel.innerHTML = `<header><b>Voice assistant</b><button type="button" class="vx-set" aria-expanded="false">Settings</button><button type="button" class="vx-x" aria-label="Close">×</button></header>
<div class="vx-main"><div class="vx-modes" role="group" aria-label="Voice"><button type="button" data-m="free">Free commands</button><button type="button" data-m="live">Gemini Live</button></div>
<div class="vx-log" role="log" aria-live="polite" tabindex="0" aria-label="Conversation"></div><div class="vx-ask" hidden><p></p><button type="button" class="yes">Yes</button><button type="button" class="no">No</button></div>
<div class="vx-try"></div><button type="button" class="vx-mic">${ICON}<span>Start talking</span></button><form><input type="text" maxlength="200" aria-label="Type a command" placeholder="Or type a command" autocomplete="off"><button>Send</button></form><p class="vx-note"></p></div>
<div class="vx-opts" hidden></div>`;
const $ = (s) => panel.querySelector(s), log = $('.vx-log'), mic = $('.vx-mic'), note = $('.vx-note');
const add = (who, text) => { const p = h('p', who, text); log.append(p); while (log.children.length > 40) log.firstChild.remove(); log.scrollTop = log.scrollHeight; return p; };
/** Gemini sends its words in pieces: keep adding to the same bubble until the speaker changes. */
const stream = (who, text) => { if (!line || line.className !== who) line = add(who, ''); line.textContent += text; log.scrollTop = log.scrollHeight; };
function state(s) { const on = s !== 'off'; mic.dataset.s = open.dataset.s = s; mic.lastChild.textContent = { off: 'Start talking', connecting: 'Connecting…', listening: 'Listening. Tap to stop', speaking: 'Speaking. Tap to stop', thinking: 'Working…' }[s]; mic.setAttribute('aria-pressed', on); }
function say(text, then) { add('them', text); if (!window.speechSynthesis) return then && then(); speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text); u.lang = 'en-IN'; let done = false; const end = () => { if (!done) { done = true; then && then(); } }; u.onend = u.onerror = end; setTimeout(end, 1500 + text.length * 90); state('speaking'); speechSynthesis.speak(u); }

/** Shows Yes and No. A tap is needed, so nothing overheard can start a job. Gives up after 25 seconds. */
function confirm(q) { if (asking) asking(false); const box = $('.vx-ask'); show(true); mini(false); box.firstChild.textContent = q; box.hidden = false; $('.vx-ask .yes').focus(); return new Promise((ok) => { const t = setTimeout(() => asking && asking(false), 25000); asking = (v) => { clearTimeout(t); asking = null; box.hidden = true; ok(v); }; }); }
$('.yes').onclick = () => asking && asking(true); $('.no').onclick = () => asking && asking(false);

/* ---------- free commands ---------- */
async function obey(text, spoken) {
  add('me', text); if (asking && /^\s*(yes|yeah|yep|ok|okay|sure|no|nope|cancel)\b/i.test(text)) return asking(/^\s*(y|o|s)/i.test(text));
  const u = understand(text), again = () => { busy = false; spoken && ear ? listen() : state('off'); }; busy = true;
  if (!u) return say('Sorry, I did not understand. Say "help" to hear what I can do.', again);
  if (u[0] === 'stop') { hang(); return add('them', 'Okay.'); }
  if (u[0] === 'help') return say('You can say: how are the agents, walk to the kitchen, talk to Agent 3, what is new, night mode, open the toolkit guide, search for figma, refresh the news, or open Chrome on my PC.', again);
  state('thinking'); const r = await act(u[0], u[1], confirm); aside(u[0], r); say(r.text, again);
}
/** On a phone the panel would hide the office, so it shrinks after an action there. Tap it to open it again. */
function aside(name, r) { if (r.ok && phone.matches && window.cortexOffice && /room|talk|light/.test(name)) mini(true); }
function listen() {
  if (!ear) return; const r = new Ear(); ear = r; r.lang = 'en-IN'; r.interimResults = false; r.maxAlternatives = 1; let got = false; state('listening');
  r.onresult = (e) => { got = true; obey(e.results[0][0].transcript, true); };
  r.onerror = (e) => { if (e.error === 'not-allowed' || e.error === 'service-not-allowed') { add('them', 'The microphone is blocked. Allow it in the browser settings for this site.'); hang(); } else if (e.error === 'network') { add('them', 'Speech recognition needs the internet, and this browser may not offer it. You can type instead.'); hang(); } };
  r.onend = () => { if (ear === r && !got && !busy) { ear = null; state('off'); } }; try { r.start(); } catch { hang(); }
}
function hang() { const e = ear; ear = null; busy = false; if (e) try { e.abort(); } catch { /* not started */ } if (asking) asking(false); if (window.speechSynthesis) speechSynthesis.cancel(); if (call) { const c = call; call = null; c.stop(); } line = null; state('off'); }

/* ---------- Gemini ---------- */
async function dial() {
  const { talkLive } = await import('./live.js'); line = null; const me = {}; call = { stop: () => { me.off = true; me.c && me.c.stop(); }, text: (t) => me.c && me.c.text(t) };
  me.c = await talkLive(keep.get('gemini'), { state: (s) => { if (!me.off) state(s); }, heard: (t) => stream('me', t), said: (t) => stream('them', t), turn: () => { line = null; }, act: async (n, a) => { const r = await act(n, a, confirm); line = null; add('did', r.text); aside(n, r); return r; }, end: (why) => { if (why) add('them', why); if (!me.off) { call = null; state('off'); } } }); if (me.off) me.c.stop();
}
mic.onclick = () => { if (mic.dataset.s !== 'off') return hang(); if (mode === LIVE) return dial(); if (!Ear) return add('them', 'This browser cannot listen. Type a command below, or use Chrome or Edge.'); ear = {}; listen(); };
$('form').onsubmit = (e) => { e.preventDefault(); const i = $('form input'), t = i.value.trim(); if (!t) return; i.value = ''; if (call) { add('me', t); call.text(t); } else obey(t, false); };
$('.vx-try').append(...SAMPLES.map((s) => h('button', '', s, { type: 'button', onclick: () => (call ? (add('me', s), call.text(s)) : obey(s, false)) })));

function setMode(m) {
  if (m === LIVE && !keep.get('gemini')) { settings(true); $('#vx-gemini').focus(); return; } hang(); mode = m; keep.set('mode', m, true); panel.querySelectorAll('.vx-modes button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.m === m));
  note.textContent = m === LIVE ? 'Your voice goes to Google while you talk. Google bills your key, roughly 1 to 2 US cents a minute. It hangs up after 90 seconds of silence.' : 'Free. In Chrome, your browser sends the sound to Google to turn it into text.';
}
panel.querySelectorAll('.vx-modes button').forEach((b) => { b.onclick = () => setMode(b.dataset.m); });

/* ---------- settings ---------- */
const KEYS = [
  ['gemini', 'Gemini key', 'For real conversation. Make one at aistudio.google.com/apikey. On that key, allow only the Gemini API and only this website, and set a monthly spend cap.'],
  ['github', 'GitHub key', 'To start the news refresh. Make a fine-grained token for the ViZKiD-Cortex repository only, with one permission: Actions, read and write. Give it an end date.'],
  ['pc', 'PC helper code', 'To control your Windows PC, only while this site is open on that PC. Run pc-helper/setup.ps1 there and paste the code it shows.'],
];
function settings(on) { $('.vx-main').hidden = on; $('.vx-opts').hidden = !on; $('.vx-set').textContent = on ? 'Back' : 'Settings'; $('.vx-set').setAttribute('aria-expanded', on); if (on) { hang(); draw(); } }
function draw() {
  const box = $('.vx-opts'); box.replaceChildren(h('p', 'vx-note', 'All optional. Keys stay in this browser and are sent only to the service they belong to. Do not add them on a shared computer.'), ...KEYS.map(([id, name, help]) => {
    const f = h('form', 'vx-key'), has = !!keep.get(id), i = h('input', '', null, { type: 'password', id: 'vx-' + id, autocomplete: 'off', spellcheck: false, placeholder: has ? 'Saved' : 'Paste it here' }), l = h('label', '', name, { htmlFor: 'vx-' + id }), rem = h('input', '', null, { type: 'checkbox' }), out = h('small', 'vx-out', has ? 'Connected.' : ''); out.setAttribute('role', 'status');
    const r = h('label', 'vx-rem'); r.append(rem, 'Remember on this device'); const row = h('div'); row.append(h('button', '', 'Save')); if (has) row.append(h('button', 'vx-drop', 'Remove', { type: 'button', onclick: () => { keep.drop(id); if (id === 'gemini') { mode = FREE; keep.set('mode', FREE, true); } draw(); setMode(mode); } }));
    f.append(l, h('small', '', help), i, r, row, out);
    f.onsubmit = async (e) => { e.preventDefault(); const v = i.value.trim(); if (!v) return i.focus(); if (id === 'pc') { out.textContent = 'Looking for the PC helper. If the browser asks, allow it.'; try { out.textContent = (await pc.test(v)).text; } catch (x) { out.textContent = x.message; return; } } keep.set(id, v, rem.checked); draw(); if (id === 'gemini') { settings(false); setMode(LIVE); } };
    return f;
  }));
}
$('.vx-set').onclick = () => settings($('.vx-opts').hidden);

log.addEventListener('click', () => mini(false));
function show(on) { mini(false); panel.hidden = !on; open.setAttribute('aria-expanded', on); if (on && !log.children.length) add('them', 'Hello. Tap the button and speak, type, or try one of these.'); if (!on) hang(); }
open.onclick = () => { show(panel.hidden); if (!panel.hidden) mic.focus({ preventScroll: true }); }; $('.vx-x').onclick = () => { show(false); open.focus(); };
panel.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Escape') { show(false); open.focus(); } });
(document.querySelector('header.top') || document.body).append(open); document.body.append(panel); state('off'); setMode(mode);
addEventListener('pagehide', hang);
