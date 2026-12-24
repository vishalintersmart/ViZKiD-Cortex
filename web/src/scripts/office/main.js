import * as T from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { load, ago, when, STATE, QUESTIONS } from './data.js';
import { buildWorld, ROOMS, TINT } from './world.js';
import { PACE, TOP, Worker, dress, makePerson, pose, stepOn } from './people.js';

const $ = (s) => document.querySelector(s), make = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
const store = { get: (k) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } } };
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, small = matchMedia('(max-width: 860px)'), touch = matchMedia('(pointer: coarse)').matches;
let D = null, talking = null, mode = 'look', firstPerson = false, workers = [];

/* ---------- panels: these work even when 3D does not ---------- */
function dot(state) { return make('i', 'dot ' + state); }
function drawPanels() {
  const facts = [['Agents on time', `${D.onTime} of ${D.staff.length}`, D.onTime === D.staff.length ? 'ok' : 'late'], ['Runs that worked', D.rate == null ? 'No runs' : D.rate + '%'], ['Next job', D.soon ? D.soon.next.toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: 'numeric', minute: '2-digit' }) : 'None'], ['New on the news page', D.newToday == null ? 'Unknown' : String(D.newToday)]];
  $('#facts').replaceChildren(...facts.map(([k, v, c]) => { const d = make('div'); d.append(make('dt', '', k), make('dd', c || '', v)); return d; }));
  $('#team').replaceChildren(...D.agents.map((a, i) => {
    const li = make('li'), b = make(a.state === 'free' ? 'div' : 'button', 'row'), av = make('span', 'av', a.no); av.style.setProperty('--c', TINT[i]);
    const tx = make('span', 'tx'); tx.append(make('b', '', a.name), make('span', '', a.role)); const st = make('span', 'st ' + a.state); st.append(dot(a.state), STATE[a.state]);
    b.append(av, tx, st); if (a.state !== 'free') { b.type = 'button'; tx.append(make('small', '', 'Last run ' + ago(a.last))); b.onclick = () => { visit(a.id); talk(a.id); }; } li.append(b); return li;
  }));
  $('#log').replaceChildren(...(D.log.length ? D.log : [{ name: 'No runs yet', text: 'The first run will show here.', ok: true }]).map((l) => { const li = make('li', l.ok ? '' : 'bad'), h = make('div'); const n = make('b', '', l.name); const i = D.agents.findIndex((a) => a.id === l.id); if (i > -1) n.style.color = TINT[i]; h.append(n, make('time', '', l.at ? when(l.at) : '')); li.append(h, make('p', '', l.text)); return li; }));
}

/* ---------- talking to an agent ---------- */
const chat = $('#chat');
function talk(id) {
  const a = D && D.by[id]; if (!a || a.state === 'free') return;
  if (!talking) chat._from = document.activeElement;
  talking = id; chat.hidden = false; document.body.classList.add('talking'); if (R) size();
  $('#chatName').textContent = a.name; $('#chatRole').textContent = a.role; const s = $('#chatState'); s.className = 'st ' + a.state; s.replaceChildren(dot(a.state), STATE[a.state]);
  $('#chatAv').textContent = a.no; $('#chatAv').style.setProperty('--c', TINT[D.agents.indexOf(a)]);
  const box = $('#chatLog'); box.replaceChildren(make('p', 'them', a.state === 'late' ? `Zzz... Oh, hello. I last ran ${ago(a.last)}.` : `Hello. I last ran ${ago(a.last)}. What would you like to know?`));
  $('#asks').replaceChildren(...QUESTIONS.map(([q, fn]) => { const b = make('button', '', q); b.type = 'button'; b.onclick = () => { box.append(make('p', 'me', q), make('p', 'them', fn(a))); box.scrollTop = box.scrollHeight; }; return b; }));
  const go = $('#chatGo'); go.textContent = a.job.link[0]; go.href = a.job.link[1]; $('#chatX').focus({ preventScroll: true });
}
function hush() { if (!talking) return; talking = null; chat.hidden = true; document.body.classList.remove('talking'); if (R) size(); if (chat._from && chat._from.isConnected) chat._from.focus({ preventScroll: true }); }
$('#chatX').onclick = hush;

/* ---------- the 3D scene ---------- */
const stage = $('#stage'); let R, scene, cam, orbit, world, me, glide = null, view = 'all';
const keys = new Set(), stick = { x: 0, y: 0 }, look = { yaw: Math.PI, pitch: -0.08 };
function start3D() {
  R = new T.WebGLRenderer({ antialias: !touch, powerPreference: 'high-performance' });
  R.shadowMap.enabled = true; R.shadowMap.autoUpdate = false; R.shadowMap.needsUpdate = true; R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1.0;
  stage.prepend(R.domElement); R.domElement.setAttribute('aria-hidden', 'true');
  scene = new T.Scene(); cam = new T.PerspectiveCamera(42, 1, 0.08, 170); { const p = new T.PMREMGenerator(R), room = new RoomEnvironment(); scene.environment = p.fromScene(room, 0.04).texture; room.dispose(); p.dispose(); } world = buildWorld(scene, !touch);
  orbit = new OrbitControls(cam, R.domElement); Object.assign(orbit, { enableDamping: !calm, dampingFactor: 0.08, minDistance: 4, maxDistance: 48, maxPolarAngle: 1.38, minPolarAngle: 0.15, zoomSpeed: 0.8 });
  orbit.addEventListener('start', () => { glide = null; });
  me = makePerson('you'); dress(me); me.root.position.set(-3.9, 0, 8.6); me.root.visible = false; scene.add(me.root);
  setNight(store.get('agent-office-light') ? store.get('agent-office-light') === 'night' : (() => { const h = new Date(Date.now() + 198e5).getUTCHours(); return h < 6 || h >= 18; })());
  size(); addEventListener('resize', size); goRoom('all', true); listenWalk(); world.tick(); setInterval(world.tick, 10000);
  R.domElement.addEventListener('webglcontextlost', () => { document.body.classList.add('no3d'); $('#fail').hidden = false; });
}
function setNight(n) { world.light(n); R.shadowMap.needsUpdate = true; store.set('agent-office-light', n ? 'night' : 'day'); const b = $('#light'); b.textContent = n ? 'Switch to day' : 'Switch to night'; b.onclick = () => setNight(!n); }
let dpr = Math.min(devicePixelRatio || 1, touch ? 1.5 : 2);
function size() {
  const w = stage.clientWidth, h = stage.clientHeight; if (!w || !h) return; R.setPixelRatio(dpr); R.setSize(w, h); cam.aspect = w / h;
  cam.fov = mode === 'walk' ? (w < h ? 78 : 64) : w < h ? 58 : 42;
  // keep the subject in the part of the screen the panels leave free
  const sheet = small.matches ? Math.max($('#side').offsetHeight, chat.offsetHeight) - $('.top').offsetHeight : 0, left = small.matches ? 0 : 290;
  if (mode === 'walk') cam.clearViewOffset(); else cam.setViewOffset(w, h, small.matches ? 0 : (290 - left) / 2, sheet / 2, w, h);
  cam.updateProjectionMatrix();
}
function fly(at, from, now) { const a = new T.Vector3(...at), b = new T.Vector3(...from); if (cam.aspect < 0.8) b.lerpVectors(a, b, 1.22); if (now || calm) { cam.position.copy(b); orbit.target.copy(a); orbit.update(); glide = null; } else glide = { t: 0, a0: orbit.target.clone(), b0: cam.position.clone(), a, b }; }
function goRoom(id, now) { view = id; if (mode === 'walk') setMode('look'); fly(ROOMS[id].at, ROOMS[id].from, now); document.querySelectorAll('#rooms button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.r === id)); }
function visit(id) { const w = workers.find((x) => x.id === id); if (!w || mode === 'walk') return; const p = w.root.position; view = null; document.querySelectorAll('#rooms button').forEach((b) => b.setAttribute('aria-pressed', 'false')); fly([p.x, 1, p.z], [p.x + 1.4, 4, p.z + 5.2]); }

/* ---------- walking ---------- */
function setMode(m) {
  mode = m; const walk = m === 'walk'; document.body.classList.toggle('walk', walk); $('#mLook').setAttribute('aria-pressed', !walk); $('#mWalk').setAttribute('aria-pressed', walk);
  if (!R) return; orbit.enabled = !walk; world.ceiling(walk); R.shadowMap.needsUpdate = true; keys.clear(); stick.x = stick.y = 0;
  if (walk) { hush(); me.root.position.set(-3.9, 0, 8.6); look.yaw = Math.PI; look.pitch = -0.08; if (document.activeElement) document.activeElement.blur(); } else { me.root.visible = false; if (view) fly(ROOMS[view].at, ROOMS[view].from, true); else goRoom('all', true); }
  size();
}
function setEyes(first) { firstPerson = first; $('#v1').setAttribute('aria-pressed', first); $('#v3').setAttribute('aria-pressed', !first); }
/** The closest agent in front of you. */
function nearest() { let best = null, d = 9; workers.forEach((w) => { const q = w.root.position, p = me.root.position, x = q.x - p.x, z = q.z - p.z, l = Math.hypot(x, z) || 0.01, facing = (x * Math.sin(look.yaw) + z * Math.cos(look.yaw)) / l; const s = l * (1.4 - facing * 0.4); if (l < 2.6 && facing > 0.1 && s < d) { d = s; best = w; } }); return best; }
function listenWalk() {
  const typing = (e) => /INPUT|TEXTAREA|SELECT/.test(e.target.tagName) || e.target.isContentEditable || e.ctrlKey || e.metaKey || e.altKey;
  addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { if (talking) { e.stopPropagation(); hush(); } else if (mode === 'walk' && !document.querySelector('.ov.on')) setMode('look'); return; }
    if (mode !== 'walk' || typing(e)) return; const k = e.code;
    if (/^(Key[WASDEV]|Arrow(Up|Down|Left|Right)|Shift(Left|Right))$/.test(k)) { e.stopPropagation(); if (k.startsWith('Arrow')) e.preventDefault(); }
    if (k === 'KeyE' && !e.repeat) { if (talking) hush(); else { const w = nearest(); if (w) talk(w.id); } } else if (k === 'KeyV' && !e.repeat) setEyes(!firstPerson); else keys.add(k);
  }, true);
  addEventListener('keyup', (e) => keys.delete(e.code)); addEventListener('blur', () => keys.clear());
  const c = R.domElement; let drag = null, moved = 0;
  c.addEventListener('pointerdown', (e) => { dragging = true; drag = { id: e.pointerId, x: e.clientX, y: e.clientY }; moved = 0; if (mode === 'walk') c.setPointerCapture(e.pointerId); });
  c.addEventListener('pointermove', (e) => { if (!drag || drag.id !== e.pointerId) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; moved += Math.abs(dx) + Math.abs(dy); drag.x = e.clientX; drag.y = e.clientY; if (mode === 'walk') { look.yaw -= dx * 0.0052; look.pitch = Math.max(-1.1, Math.min(0.9, look.pitch - dy * 0.0042)); } });
  c.addEventListener('pointerup', (e) => { if (drag && moved < 8) { const r = c.getBoundingClientRect(); let hit = null, d = 44; workers.forEach((w) => { if (!w.at2 || w.at2.z > 1) return; const l = Math.hypot(w.at2.x - (e.clientX - r.left), w.at2.y + 26 - (e.clientY - r.top)); if (l < d) { d = l; hit = w; } }); if (hit) { visit(hit.id); talk(hit.id); } } drag = null; dragging = false; }); c.addEventListener('pointercancel', () => { drag = null; dragging = false; });
  const pad = $('#pad'), nub = $('#nub'); let pid = null; const mv = (e) => { if (e.pointerId !== pid) return; const r = pad.getBoundingClientRect(), x = e.clientX - r.left - r.width / 2, y = e.clientY - r.top - r.height / 2, l = Math.max(1, Math.hypot(x, y) / 42); stick.x = x / l / 42; stick.y = y / l / 42; nub.style.transform = `translate(${stick.x * 42}px,${stick.y * 42}px)`; }, end = (e) => { if (e.pointerId === pid) { pid = null; stick.x = stick.y = 0; nub.style.transform = ''; } };
  pad.addEventListener('pointerdown', (e) => { pid = e.pointerId; pad.setPointerCapture(pid); mv(e); }); pad.addEventListener('pointermove', mv); pad.addEventListener('pointerup', end); pad.addEventListener('pointercancel', end);
  $('#talk').onclick = () => { const w = nearest(); if (w) talk(w.id); };
}
const was = new T.Vector3(); let turn = 0, dragging = false, auto = null; // auto: the way to a room you asked for by voice
function walkStep(dt) {
  const on = (...k) => k.some((x) => keys.has(x)); const p = me.root.position; let f = 0, s = 0;
  if (!talking) { f = (on('KeyW', 'ArrowUp') ? 1 : 0) - (on('KeyS', 'ArrowDown') ? 1 : 0) - stick.y; s = (on('KeyD') ? 1 : 0) - (on('KeyA') ? 1 : 0) + stick.x; look.yaw += ((on('ArrowLeft') ? 1 : 0) - (on('ArrowRight') ? 1 : 0)) * dt * 2; }
  // on the joystick you walk into a turn instead of sideways; pulling it straight down still walks towards the camera
  const pull = Math.hypot(stick.x, stick.y); if (!talking && pull > 0.08) { const a = Math.atan2(stick.x, -stick.y), k = 0.35 + 0.65 * Math.max(0, Math.min(1, (Math.abs(a) - 2) / 0.7)); s = Math.sin(a * k) * pull; f = Math.cos(a * k) * pull; }
  if (auto) {
    const to = auto[0], ax = to[0] - p.x, az = to[1] - p.z, far = Math.hypot(ax, az);
    if (f || s || talking || performance.now() > auto.until) auto = null; // any touch of the controls takes over
    else if (far < 0.25) { auto.shift(); if (!auto.length) auto = null; } else { let d = Math.atan2(ax, az) - look.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); look.yaw += Math.max(-1.5 * dt, Math.min(1.5 * dt, d)); const sn = Math.sin(look.yaw), cs = Math.cos(look.yaw), k = Math.abs(d) > 0.9 ? 0.45 : 0.8; f = ((sn * ax + cs * az) / far) * k; s = ((-cs * ax + sn * az) / far) * k; }
  }
  // the joystick steers the view too: it swings round to stay behind you, unless your other thumb is dragging it
  const steer = talking || dragging ? 0 : stick.x * Math.abs(stick.x) * 0.55 + stick.x * 0.45; turn += (steer - turn) * Math.min(1, dt * 5); look.yaw -= turn * dt;
  if (!talking && !dragging && stick.y < -0.3) look.pitch += (-0.08 - look.pitch) * Math.min(1, dt * 0.9);
  const l = Math.hypot(f, s), sin = Math.sin(look.yaw), cos = Math.cos(look.yaw);
  if (l > 0.08) { const v = (on('ShiftLeft', 'ShiftRight') ? 3.4 : TOP) * Math.min(1, l) * dt / l, amp = Math.min(1.5, 0.6 + me.v * 0.3), dx = (sin * f - cos * s) * v, dz = (cos * f + sin * s) * v; was.copy(p); p.x += dx; p.z += dz; world.push(p); workers.forEach((w) => { const a = p.x - w.root.position.x, b = p.z - w.root.position.z, n = Math.hypot(a, b); if (n < 0.5 && n > 0.01) { p.x += (a / n) * (0.5 - n); p.z += (b / n) * (0.5 - n); } }); world.push(p); let d = Math.atan2(dx, dz) - me.root.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); me.root.rotation.y += d * Math.min(1, dt * 10); me.v += ((v * l) / dt - me.v) * Math.min(1, dt * 6); stepOn(me, Math.hypot(p.x - was.x, p.z - was.z)); pose(me, 'walk', performance.now() / 1000, Math.min(1, dt * 12), amp); } else pose(me, 'stand', performance.now() / 1000, Math.min(1, dt * 9));
  me.root.visible = !firstPerson; const cp = Math.cos(look.pitch), fx = sin * cp, fy = Math.sin(look.pitch), fz = cos * cp;
  if (firstPerson) { cam.position.set(p.x, 1.58, p.z); cam.lookAt(p.x + fx, 1.58 + fy, p.z + fz); }
  else { const d = world.reach(p.x, p.z, -sin, -cos, 2.9), y = Math.max(0.4, Math.min(2.55, 1.85 - fy * d)); cam.position.set(p.x - sin * d - cos * 0.35 * (d / 2.9), y, p.z - cos * d + sin * 0.35 * (d / 2.9)); cam.lookAt(p.x + sin * 1.2, 1.45 + fy * 1.4, p.z + cos * 1.2); }
  const w = nearest(), hint = $('#hint'), tb = $('#talk'), show = w && !talking; hint.hidden = !show || touch; tb.hidden = !show; if (show) { const n = D.by[w.id].name; if (hint._n !== n) { hint._n = n; hint.replaceChildren(make('kbd', '', 'E'), ' Talk to ' + n); tb.textContent = 'Talk to ' + n; } }
}

/* ---------- what the voice assistant can do here ---------- */
const SPOT = { work: [-9.2, -5.4], meet: [6, -2.4], boss: [12, -2.8], lounge: [2.3, 7], kitchen: [-8.4, 4.2], server: [12, 3.4] };
function walkTo(id) { if (!R || !SPOT[id]) return; hush(); if (mode !== 'walk') setMode('walk'); const p = me.root.position; auto = world.path(p.x, p.z, ...SPOT[id]); if (auto) auto.until = performance.now() + 60000; }
const api = { goRoom: (id) => { if (!R) throw new Error('This browser cannot show the 3D office.'); auto = null; goRoom(id); }, walkTo: (id) => { if (!R) throw new Error('This browser cannot show the 3D office.'); walkTo(id); }, talkTo: (id) => { auto = null; if (R && mode === 'walk') setMode('look'); if (R) visit(id); talk(id); }, setNight: (n) => { if (!R) throw new Error('This browser cannot show the 3D office.'); setNight(n); } };

/* ---------- name tags over heads ---------- */
const v3 = new T.Vector3();
function tags() {
  const w = stage.clientWidth, h = stage.clientHeight;
  workers.forEach((x) => {
    x.J.head.getWorldPosition(v3); v3.y += 0.52; const far = v3.distanceTo(cam.position); v3.project(cam); x.at2 = { x: ((v3.x + 1) / 2) * w, y: ((1 - v3.y) / 2) * h, z: v3.z };
    const hide = v3.z > 1 || Math.abs(v3.x) > 1.05 || Math.abs(v3.y) > 1.05 || (mode === 'walk' && far > 9); x.tag.style.visibility = hide ? 'hidden' : 'visible';
    if (!hide) x.tag.style.transform = `translate(-50%,-100%) translate(${x.at2.x.toFixed(1)}px,${x.at2.y.toFixed(1)}px)`;
    if (x.said !== x.doing) { x.said = x.doing; x.tag.lastChild.textContent = x.doing; }
  });
}

/* ---------- loop: draws only while the page is visible, and lowers sharpness on slow devices ---------- */
let last = 0, slow = 0, count = 0;
function frame(now) {
  const raw = (now - last) / 1000, dt = Math.min(0.05, raw); last = now;
  if (raw < 0.5) { slow += raw; if (++count === 90) { if (slow / 90 > 0.03 && dpr > 0.75) { dpr = Math.max(0.75, dpr - 0.35); size(); } slow = count = 0; } }
  workers.forEach((w) => w.update(dt, talking === w.id ? (mode === 'walk' ? me.root.position : cam.position) : null));
  if (mode === 'walk') walkStep(dt); else {
    if (glide) { glide.t = Math.min(1, glide.t + dt / 1.1); const e = 1 - Math.pow(1 - glide.t, 3); orbit.target.lerpVectors(glide.a0, glide.a, e); cam.position.lerpVectors(glide.b0, glide.b, e); if (glide.t === 1) glide = null; }
    orbit.target.x = Math.max(-16, Math.min(16, orbit.target.x)); orbit.target.z = Math.max(-11, Math.min(13, orbit.target.z)); orbit.target.y = Math.max(0, Math.min(3, orbit.target.y)); orbit.update();
  }
  R.render(scene, cam); tags();
}

/* ---------- start ---------- */
async function refresh() {
  D = await load(); drawPanels(); if (!world) return; world.show(D);
  D.staff.forEach((a) => { const w = workers.find((x) => x.id === a.id); if (w) { w.setState(a.state); w.tag.className = 'tag ' + a.state; } else { const i = D.agents.indexOf(a), n = new Worker(a, i, world, calm); scene.add(n.root); n.tag = make('div', 'tag ' + a.state); n.tag.append(make('b', '', a.name), make('span', '', '')); $('#tags').append(n.tag); workers.push(n); } });
}
$('#rooms').append(...Object.entries(ROOMS).map(([id, r]) => { const b = make('button', '', r.name); b.type = 'button'; b.dataset.r = id; b.onclick = () => goRoom(id); return b; }));
$('#mLook').onclick = () => setMode('look'); $('#mWalk').onclick = () => setMode('walk'); $('#v1').onclick = () => setEyes(true); $('#v3').onclick = () => setEyes(false); setEyes(false);
$('#toDash').addEventListener('click', () => store.set('agent-web-view', 'dashboard')); store.set('agent-web-view', 'office');
const fold = $('#fold'); fold.onclick = () => { const s = document.body.classList.toggle('shut'); fold.setAttribute('aria-expanded', !s); fold.textContent = s ? 'Show details' : 'Hide details'; if (R) size(); };
document.querySelectorAll('#tabs button').forEach((b) => { b.onclick = () => { document.querySelectorAll('#tabs button').forEach((x) => x.setAttribute('aria-pressed', x === b)); $('#side').dataset.tab = b.dataset.t; }; });
if (small.matches) fold.click();
(async () => {
  let ok = true; try { start3D(); } catch (e) { ok = false; console.warn('3D is not available:', e.message); document.body.classList.add('no3d'); $('#fail').hidden = false; $('#fail').querySelector('p').textContent = 'This browser cannot show 3D. Everything the agents did is still listed here.'; }
  try { await refresh(); } catch (e) { $('#load').textContent = 'Could not load the agent data (' + e.message + '). Check your connection and reload.'; return; }
  $('#load').hidden = true; if (ok) { R.setAnimationLoop(frame); document.addEventListener('visibilitychange', () => { last = performance.now(); R.setAnimationLoop(document.hidden ? null : frame); }); window.__office = { look, pose, stepOn, scene, PACE, TOP, gait: 2, get workers() { return workers; }, setMode, goRoom, me, cam, look, R, setNight }; }
  window.cortexOffice = api; const m = location.hash.match(/^#(go|walk|talk)=(\w+)$/); // links from other pages, such as office.html#go=kitchen
  if (m) { history.replaceState(null, '', location.pathname); try { if (m[1] === 'talk') { if (D.by[m[2]]) api.talkTo(m[2]); } else if (ROOMS[m[2]]) api[m[1] === 'go' ? 'goRoom' : 'walkTo'](m[2]); } catch { /* no 3D: the panels still work */ } }
  setInterval(() => { if (!document.hidden) refresh().catch(() => {}); }, 3e5);
})();
