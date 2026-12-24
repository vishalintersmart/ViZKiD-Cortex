// The office building: every wall, desk and plant is made from simple shapes and merged into a few meshes, so it draws fast on phones.
import * as T from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const FONT = 'Verdana, Geneva, sans-serif';
export const H = 2.8; // wall height
export const ROOMS = {
  all: { name: 'Whole office', at: [-0.9, 0, 1.6], from: [9.5, 30, 36] },
  work: { name: 'Workspace', at: [-6.5, 0.6, -5], from: [-5.4, 11.5, 8] },
  meet: { name: 'Meeting room', at: [6, 0.9, -6], from: [6.4, 7.6, 3.4] },
  boss: { name: 'Your office', at: [12, 0.9, -6], from: [11.4, 7.6, 3.4] },
  lounge: { name: 'Lounge', at: [1.6, 0.4, 5.4], from: [3, 10.5, 16] },
  kitchen: { name: 'Kitchen', at: [-11, 0.8, 5.2], from: [-9.6, 9, 14] },
  server: { name: 'Machine room', at: [12, 0.8, 5.4], from: [8.5, 9, -3.6] },
};
export const DESKS = [[-12, -7.3], [-6.5, -7.3], [-1, -7.3], [-12, -3.5], [-6.5, -3.5], [-1, -3.5]];
export const TINT = ['#f0705a', '#f2b33d', '#4aa8f0', '#a77bf3', '#7d8597', '#7d8597'];

export function buildWorld(scene) {
  const parts = { solid: [], glow: [], glass: [], roof: [], panels: [] }, walls = []; // walls: boxes you cannot walk through
  const m = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), one = new T.Vector3(1, 1, 1), c = new T.Color();

  function put(geo, color, x, y, z, { ry = 0, rx = 0, rz = 0, to = 'solid' } = {}) {
    let g = geo.index ? geo.toNonIndexed() : geo;
    g.deleteAttribute('uv');
    g.applyMatrix4(m.compose(new T.Vector3(x, y, z), q.setFromEuler(e.set(rx, ry, rz)), one));
    g.computeVertexNormals();
    c.set(color);
    const n = g.attributes.position.count, col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3);
    g.setAttribute('color', new T.BufferAttribute(col, 3));
    parts[to].push(g);
  }
  const box = (color, x, y, z, w, h, d, o) => put(new T.BoxGeometry(w, h, d), color, x, y + h / 2, z, o);
  const cyl = (color, x, y, z, r1, r2, h, seg = 8, o) => put(new T.CylinderGeometry(r1, r2, h, seg), color, x, y + h / 2, z, o);
  const ball = (color, x, y, z, r, d = 0, o) => put(new T.IcosahedronGeometry(r, d), color, x, y, z, o);
  const block = (x, z, w, d, tall = false) => walls.push({ x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2, tall });
  const mix = (a, b, t) => '#' + new T.Color(a).lerp(new T.Color(b), t).getHexString();
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  /* ---------- floors ---------- */
  function planks(x0, z0, x1, z1, a, b, w = 0.42, l = 2.1) {
    for (let x = x0, r = 0; x < x1 - 0.01; x += w, r++) for (let z = z0 - (r % 3) * 0.7; z < z1; z += l) {
      const s = Math.max(z, z0), t = Math.min(z + l, z1); if (t - s < 0.05) continue;
      const ww = Math.min(w, x1 - x); put(new T.PlaneGeometry(ww - 0.012, t - s - 0.012), mix(a, b, rnd()), x + ww / 2, 0.02, (s + t) / 2, { rx: -Math.PI / 2 });
    }
  }
  function tiles(x0, z0, x1, z1, a, b, s = 1, check = false) {
    for (let x = x0, i = 0; x < x1 - 0.01; x += s, i++) for (let z = z0, j = 0; z < z1 - 0.01; z += s, j++) {
      const w = Math.min(s, x1 - x), d = Math.min(s, z1 - z);
      put(new T.PlaneGeometry(w - (check ? 0.02 : 0), d - (check ? 0.02 : 0)), check ? ((i + j) % 2 ? a : b) : mix(a, b, rnd()), x + w / 2, 0.02, z + d / 2, { rx: -Math.PI / 2 });
    }
  }
  box('#3a3038', 0, -0.2, 0, 30.4, 0.2, 20.4);
  tiles(-15, -10, 3, -1, '#26515c', '#2d5e69');
  planks(3, -10, 9, -1, '#8d5d3c', '#a06b45');
  tiles(9, -10, 15, -1, '#5b2f3f', '#66364a');
  planks(-15, -1, 15, 1, '#a97b50', '#ba8a5c');
  planks(-7, 1, 9, 10, '#a97b50', '#ba8a5c');
  tiles(-15, 1, -7, 10, '#cfc6b8', '#b9ae9f', 1, true);
  tiles(9, 1, 15, 10, '#3d4354', '#454c5f', 1, true);

  /* ---------- walls ---------- */
  const TH = 0.16;
  function wall(ax, az, bx, bz, { color = '#c9a27e', glass = false, doors = [], low = 0.95 } = {}) {
    const alongX = az === bz, len = alongX ? bx - ax : bz - az;
    const seg = (s, t, y, h, col, to, th = TH) => { const mid = (s + t) / 2; alongX ? box(col, ax + mid, y, az, t - s, h, th, { to }) : box(col, ax, y, az + mid, th, h, t - s, { to }); };
    const hit = (s, t) => { const mid = (s + t) / 2; alongX ? block(ax + mid, az, t - s, TH, true) : block(ax, az + mid, TH, t - s, true); };
    let at = 0;
    const stretch = (s, t) => {
      if (t - s < 0.02) return;
      hit(s, t);
      if (!glass) return seg(s, t, 0, H, color, 'solid');
      seg(s, t, 0, low, color, 'solid'); seg(s, t, H - 0.35, 0.35, color, 'solid'); seg(s, t, low, H - 0.35 - low, '#9fd4e8', 'glass', 0.04);
      const n = Math.max(1, Math.round((t - s) / 1.5));
      for (let i = 0; i <= n; i++) { const p = s + ((t - s) * i) / n; seg(Math.max(s, p - 0.05), Math.min(t, p + 0.05), low, H - 0.35 - low, '#4a3a3a', 'solid', 0.1); }
    };
    doors.sort((x, y) => x[0] - y[0]).forEach(([mid, w]) => { stretch(at, mid - w / 2); seg(mid - w / 2, mid + w / 2, 2.2, H - 2.2, color, 'solid'); [-1, 1].forEach((k) => seg(mid + (k * w) / 2 - 0.05, mid + (k * w) / 2 + 0.05, 0, 2.2, '#4a3a3a', 'solid', 0.22)); at = mid + w / 2; });
    stretch(at, len);
  }
  const brick = '#7c4a44', plum = '#5a3a52', sand = '#c49a73', teal = '#2f5a63', grey = '#565d70';
  wall(-15, -10, 3, -10, { color: teal }); wall(3, -10, 9, -10, { color: sand }); wall(9, -10, 15, -10, { color: plum });
  wall(-15, -10, -15, -1, { color: teal, glass: true }); wall(-15, -1, -15, 10, { color: sand, glass: true });
  wall(15, -10, 15, -1, { color: plum, glass: true }); wall(15, -1, 15, 10, { color: grey });
  wall(3, -10, 3, -1, { color: teal }); wall(9, -10, 9, -1, { color: plum });
  wall(-15, -1, 3, -1, { color: teal, glass: true, doors: [[5.8, 1.5], [16.6, 1.5]] });
  wall(3, -1, 9, -1, { color: sand, glass: true, doors: [[3, 1.5]] });
  wall(9, -1, 15, -1, { color: plum, glass: true, doors: [[3, 1.5]] });
  wall(-15, 1, -7, 1, { color: sand, doors: [[4, 1.8]] });
  wall(-7, 1, -7, 10, { color: sand, doors: [[4.2, 2.6]] });
  wall(9, 1, 15, 1, { color: grey, glass: true, doors: [[3, 1.4]] }); wall(9, 1, 9, 10, { color: grey });
  wall(-15, 10, -7, 10, { color: brick }); wall(-7, 10, 9, 10, { color: brick, glass: true, doors: [[3, 2.2]], low: 0.6 }); wall(9, 10, 15, 10, { color: brick });

  /* ---------- pictures and screens ---------- */
  const screens = {};
  function sign(name, w, h, x, y, z, ry, draw, { px = 160, lit = true } = {}) {
    const cv = document.createElement('canvas'); cv.width = Math.round(w * px); cv.height = Math.round(h * px);
    const tex = new T.CanvasTexture(cv); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 4;
    const mesh = new T.Mesh(new T.PlaneGeometry(w, h), lit ? new T.MeshBasicMaterial({ map: tex, toneMapped: false }) : new T.MeshLambertMaterial({ map: tex }));
    mesh.position.set(x, y, z); mesh.rotation.y = ry; scene.add(mesh);
    const paint = (d) => { const g = cv.getContext('2d'); g.setTransform(px, 0, 0, px, 0, 0); g.clearRect(0, 0, w, h); draw(g, w, h, d); tex.needsUpdate = true; };
    paint(null); screens[name] = paint; return mesh;
  }
  const text = (g, s, x, y, size, color, { bold = false, align = 'left', max } = {}) => { g.font = `${bold ? 'bold ' : ''}${size}px ${FONT}`; g.fillStyle = color; g.textAlign = align; g.textBaseline = 'middle'; g.fillText(s, x, y, max); };
  function lines(g, s, x, y, size, color, width, gap = 1.45) { g.font = `${size}px ${FONT}`; let line = '', n = 0; for (const w of String(s).split(' ')) { if (g.measureText(line + w).width > width && line) { text(g, line, x, y + n++ * size * gap, size, color); line = ''; } line += w + ' '; } text(g, line, x, y + n * size * gap, size, color); }
  const INK = '#151725', DOT = { ok: '#5fe0a0', late: '#ffcf5c', failed: '#ff8a8a', free: '#8b90a5' };

  /* ---------- plants, lamps, chairs ---------- */
  const plant = (x, z, s = 1) => { cyl('#d8d2c6', x, 0, z, 0.24 * s, 0.17 * s, 0.4 * s, 7); for (let i = 0; i < 7; i++) { const a = i * 0.9, t = 0.5 + (i % 3) * 0.16; put(new T.ConeGeometry(0.11 * s, 0.85 * s, 4), mix('#2f7d4f', '#63b06a', rnd()), x + Math.cos(a) * 0.2 * s, (0.75 + (i % 3) * 0.12) * s, z + Math.sin(a) * 0.2 * s, { rz: -Math.cos(a) * t, rx: Math.sin(a) * t }); } block(x, z, 0.5 * s, 0.5 * s); };
  const chair = (x, z, ry, color) => { cyl('#2a2c38', x, 0.02, z, 0.28, 0.28, 0.05, 5); cyl('#2a2c38', x, 0.06, z, 0.04, 0.04, 0.38, 6); box(color, x, 0.42, z, 0.5, 0.09, 0.5, { ry }); const bx = x - Math.sin(ry) * 0.25, bz = z - Math.cos(ry) * 0.25; box(color, bx, 0.55, bz, 0.46, 0.55, 0.07, { ry }); };
  const lamp = (x, z, y = 2.05, r = 0.28) => { cyl('#26232e', x, y + 0.24, z, 0.015, 0.015, H - y - 0.24, 4); put(new T.ConeGeometry(r, 0.24, 8, 1, true), '#e0a458', x, y + 0.14, z); ball('#ffe2a8', x, y + 0.04, z, 0.08, 0, { to: 'glow' }); };

  /* ---------- workspace ---------- */
  DESKS.forEach(([x, z], i) => {
    const used = i < 4, t = TINT[i];
    box('#d9b98f', x, 0.7, z, 2.5, 0.07, 0.9); [[-1.15, -0.35], [1.15, -0.35], [-1.15, 0.35], [1.15, 0.35]].forEach(([a, b]) => box('#4a3a3a', x + a, 0, z + b, 0.07, 0.7, 0.07));
    box(t, x, 0.25, z + 0.4, 2.4, 0.45, 0.04); block(x, z, 2.5, 0.9);
    [-1, 1].forEach((k) => { box('#39707a', x + k * 1.6, 0, z - 0.4, 0.08, 1.15, 1.75); box('#e9dcc6', x + k * 1.6, 1.15, z - 0.4, 0.11, 0.05, 1.8); block(x + k * 1.6, z - 0.4, 0.12, 1.75); });
    const mx = x + 0.66; box('#23252f', mx, 0.77, z + 0.16, 0.24, 0.03, 0.2); box('#23252f', mx, 0.78, z + 0.18, 0.06, 0.2, 0.05); box('#23252f', mx, 0.9, z + 0.2, 0.92, 0.54, 0.05);
    sign('mon' + i, 0.86, 0.48, mx, 1.17, z + 0.17, Math.PI, (g, w, h, d) => { const a = d && d.agents[i]; g.fillStyle = used ? INK : '#0d0e15'; g.fillRect(0, 0, w, h); if (!a || a.state === 'free') return; g.fillStyle = t; g.fillRect(0, 0, w, 0.07); text(g, a.name, 0.05, 0.15, 0.07, '#fff', { bold: true }); for (let k = 0; k < 5; k++) { g.fillStyle = k % 2 ? '#454a66' : '#6f78a8'; g.fillRect(0.05 + (k % 3) * 0.05, 0.23 + k * 0.045, 0.2 + ((k * 37 + i * 13) % 50) / 100, 0.018); } g.fillStyle = DOT[a.state]; g.beginPath(); g.arc(w - 0.08, 0.15, 0.03, 0, 7); g.fill(); }, { px: 220 });
    sign('plate' + i, 0.92, 0.3, mx, 1.17, z + 0.232, 0, (g, w, h, d) => { const a = d && d.agents[i]; g.fillStyle = '#23252f'; g.fillRect(0, 0, w, h); text(g, used ? '0' + (i + 1) : 'Free desk', w / 2, h / 2, used ? 0.22 : 0.12, used ? t : '#a9adbf', { bold: true, align: 'center' }); if (a && used) { g.fillStyle = DOT[a.state]; g.fillRect(0, h - 0.04, w, 0.04); } }, { px: 180 });
    if (used) { box('#e8e6f0', x, 0.77, z - 0.18, 0.5, 0.02, 0.16); box('#e8e6f0', x + 0.34, 0.77, z - 0.18, 0.08, 0.025, 0.12); cyl(t, x - 0.62, 0.77, z - 0.1, 0.05, 0.045, 0.11, 7); }
    chair(x, z - 0.85, 0, used ? '#3a3f55' : '#5a5f70');
  });
  // something on each desk that belongs to that agent's job
  box('#c94b3b', -12.95, 0.77, -7.25, 0.36, 0.26, 0.3); box('#fff4e0', -12.95, 1.0, -7.2, 0.26, 0.09, 0.02, { rx: -0.2 }); box('#fff4e0', -12.45, 0.77, -7.0, 0.3, 0.05, 0.2, { ry: 0.3 });
  box('#c23a2c', -7.45, 0.77, -7.25, 0.42, 0.16, 0.22); box('#e8e6f0', -7.45, 0.93, -7.25, 0.22, 0.05, 0.03); cyl('#8d93a8', -6.8, 0.79, -7.0, 0.02, 0.02, 0.3, 5, { rz: 1.57, ry: 0.5 });
  [0, 1, 2, 3].forEach((k) => box(k % 2 ? '#f4efe2' : '#ddd5c2', -1.95, 0.77 + k * 0.035, -7.25, 0.4, 0.033, 0.3, { ry: k * 0.12 })); ball('#4aa8f0', -1.45, 0.95, -7.05, 0.13, 1); cyl('#4a3a3a', -1.45, 0.77, -7.05, 0.07, 0.09, 0.06, 7);
  box('#8a5a3a', -12.95, 0.77, -3.45, 0.3, 0.02, 0.4, { ry: 0.2 }); box('#fbf8ef', -12.95, 0.79, -3.45, 0.25, 0.015, 0.34, { ry: 0.2 }); [0, 1, 2].forEach((k) => cyl(['#f0705a', '#4aa8f0', '#5fe0a0'][k], -12.5 + k * 0.05, 0.77, -3.2, 0.012, 0.012, 0.2, 4, { rz: 0.15 * (k - 1) }));
  box('#1b1c26', -6.5, 1.4, -9.88, 4.7, 1.25, 0.06);
  sign('wall', 4.5, 1.1, -6.5, 2.02, -9.84, 0, (g, w, h, d) => {
    g.fillStyle = INK; g.fillRect(0, 0, w, h); if (!d) return text(g, 'Loading', w / 2, h / 2, 0.2, '#fff', { align: 'center' });
    text(g, `${d.onTime} of ${d.staff.length} agents on time`, 0.2, 0.3, 0.24, '#fff', { bold: true, max: 4.1 });
    d.staff.forEach((a, i) => { const x = 0.2 + i * 1.06; g.fillStyle = DOT[a.state]; g.fillRect(x, 0.6, 0.96, 0.05); text(g, a.name, x, 0.77, 0.12, '#c9cbe0'); text(g, a.state === 'ok' ? 'On time' : a.state === 'late' ? 'Late' : 'Failed', x, 0.95, 0.12, DOT[a.state], { bold: true }); });
  });
  plant(-14.4, -9.4, 1.1); plant(2.4, -9.4, 1.1); plant(-14.4, -1.6); box('#e9dcc6', 1.9, 0, -5.4, 0.7, 1.1, 1.3); box('#5fe0a0', 1.54, 0.8, -5.1, 0.02, 0.05, 0.1, { to: 'glow' }); box('#fff', 1.9, 1.1, -5.4, 0.45, 0.12, 0.6); block(1.9, -5.4, 0.7, 1.3);

  /* ---------- meeting room ---------- */
  box('#7a4b30', 6, 0.7, -5.4, 1.5, 0.09, 3.6); box('#4a3a3a', 6, 0, -6.4, 0.7, 0.7, 0.12); box('#4a3a3a', 6, 0, -4.4, 0.7, 0.7, 0.12); block(6, -5.4, 1.5, 3.6);
  [-6.5, -5.4, -4.3].forEach((z) => { chair(4.8, z, Math.PI / 2, '#a5534a'); chair(7.2, z, -Math.PI / 2, '#a5534a'); block(4.75, z, 0.5, 0.5); block(7.25, z, 0.5, 0.5); });
  box('#23252f', 6.1, 0.79, -5.9, 0.42, 0.02, 0.3, { ry: 0.4 }); box('#fbf8ef', 5.8, 0.79, -4.7, 0.3, 0.012, 0.4, { ry: -0.3 }); lamp(6, -6.3, 1.9, 0.34); lamp(6, -4.5, 1.9, 0.34);
  box('#e9e4da', 6, 0.95, -9.88, 4.1, 1.65, 0.05);
  sign('board', 3.9, 1.5, 6, 1.77, -9.84, 0, (g, w, h) => {
    g.fillStyle = '#fbfaf5'; g.fillRect(0, 0, w, h); text(g, 'How our work moves', 0.15, 0.2, 0.17, '#2a2c3a', { bold: true });
    const b = (x, y, s, sub, col) => { g.strokeStyle = col; g.lineWidth = 0.025; g.strokeRect(x, y, 0.95, 0.38); text(g, s, x + 0.475, y + 0.13, 0.11, '#2a2c3a', { bold: true, align: 'center' }); text(g, sub, x + 0.475, y + 0.27, 0.08, '#555a70', { align: 'center' }); };
    const ar = (x0, y0, x1, y1) => { g.strokeStyle = '#2a2c3a'; g.lineWidth = 0.02; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); const a = Math.atan2(y1 - y0, x1 - x0); g.moveTo(x1 - 0.09 * Math.cos(a - 0.5), y1 - 0.09 * Math.sin(a - 0.5)); g.lineTo(x1, y1); g.lineTo(x1 - 0.09 * Math.cos(a + 0.5), y1 - 0.09 * Math.sin(a + 0.5)); g.stroke(); };
    b(0.15, 0.42, 'Agent 01', 'email brief', TINT[0]); b(0.15, 0.98, 'Agent 02', 'toolkit scan', TINT[1]); b(1.45, 0.7, 'Agent 03', 'news', TINT[2]); b(1.45, 1.1, 'Agent 04', 'summary', TINT[3]); g.fillStyle = '#2a2c3a'; g.fillRect(2.85, 0.62, 0.9, 0.55); text(g, 'This site', 3.3, 0.9, 0.13, '#fff', { bold: true, align: 'center' });
    ar(1.12, 0.6, 2.8, 0.72); ar(1.12, 1.1, 1.42, 0.92); ar(1.12, 1.2, 1.42, 1.28); ar(2.42, 0.88, 2.8, 0.88); ar(2.42, 1.28, 2.8, 1.08);
  }, { lit: false });
  plant(8.4, -9.4); plant(3.6, -1.6, 0.9);

  /* ---------- your office ---------- */
  put(new T.CylinderGeometry(2.1, 2.1, 0.02, 24), '#d6a24a', 12, 0.035, -5.6); put(new T.CylinderGeometry(1.8, 1.8, 0.02, 24), '#7f3d55', 12, 0.045, -5.6);
  box('#5e3a2a', 12, 0.72, -6, 2.4, 0.09, 1); box('#4b2d20', 11, 0, -6, 0.3, 0.72, 0.9); box('#4b2d20', 13, 0, -6, 0.3, 0.72, 0.9); box('#4b2d20', 12, 0.2, -5.6, 1.8, 0.5, 0.05); block(12, -6, 2.4, 1);
  chair(12, -7.1, 0, '#2a2c38'); box('#23252f', 11.6, 0.81, -6, 0.5, 0.02, 0.34); box('#23252f', 11.6, 0.82, -5.84, 0.5, 0.32, 0.03, { rx: 0.2 }); cyl('#f0705a', 12.8, 0.81, -6.2, 0.05, 0.045, 0.11, 7);
  chair(11.2, -4.2, Math.PI, '#d6a24a'); chair(12.8, -4.2, Math.PI, '#d6a24a');
  box('#4b2d20', 14.55, 0, -7.8, 0.5, 2.2, 2.4); block(14.55, -7.8, 0.5, 2.4, true);
  for (let r = 0; r < 4; r++) for (let k = 0; k < 11; k++) if (rnd() > 0.18) box(['#f0705a', '#f2b33d', '#4aa8f0', '#a77bf3', '#e9dcc6', '#5fb88a'][Math.floor(rnd() * 6)], 14.28, 0.15 + r * 0.52, -8.85 + k * 0.2, 0.08, 0.28 + rnd() * 0.12, 0.15);
  sign('next', 2.7, 1.1, 11.4, 1.75, -9.88, 0, (g, w, h, d) => { g.fillStyle = INK; g.fillRect(0, 0, w, h); text(g, 'Next job', 0.15, 0.22, 0.13, '#c9cbe0'); if (!d || !d.soon) return; text(g, d.soon.name, 0.15, 0.52, 0.26, '#fff', { bold: true }); text(g, d.soon.next.toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: 'numeric', minute: '2-digit' }) + ', ' + d.soon.role, 0.15, 0.85, 0.13, '#ffcf5c', { max: 2.4 }); });
  plant(9.6, -9.4, 1.2); plant(14.4, -1.6); lamp(12, -6, 2, 0.36);

  /* ---------- lounge ---------- */
  box('#b5473c', -0.2, 0.02, 5.4, 5, 0.03, 3.6); box('#e9b872', -0.2, 0.03, 5.4, 4.6, 0.03, 3.2); box('#b5473c', -0.2, 0.04, 5.4, 4.3, 0.03, 2.9);
  box('#3f6f8a', -0.2, 0.12, 3.6, 3, 0.34, 0.95); box('#3f6f8a', -0.2, 0.4, 3.2, 3, 0.5, 0.25); [-1, 1].forEach((k) => box('#356078', -0.2 + k * 1.5, 0.12, 3.6, 0.24, 0.6, 0.95)); [-0.7, 0.7].forEach((k) => box('#4d86a5', -0.2 + k, 0.46, 3.68, 1.28, 0.1, 0.72)); block(-0.2, 3.5, 3.2, 1.1);
  box('#7a4b30', -0.2, 0.3, 5.3, 1.5, 0.06, 0.7); [-0.6, 0.6].forEach((k) => box('#4a3a3a', -0.2 + k, 0.05, 5.3, 0.06, 0.26, 0.5)); box('#fbf8ef', 0, 0.36, 5.3, 0.3, 0.02, 0.22, { ry: 0.4 }); cyl('#5fb88a', -0.6, 0.36, 5.25, 0.05, 0.045, 0.1, 7); block(-0.2, 5.3, 1.5, 0.7);
  [[-1.6, 6.6, '#e2574c'], [1.3, 6.7, '#f2b33d']].forEach(([x, z, col]) => { put(new T.SphereGeometry(0.55, 8, 6).scale(1, 0.62, 1), col, x, 0.32, z); });
  box('#2f7d5f', 5.8, 0.72, 5.6, 1.6, 0.06, 2.9); box('#f4f1ea', 5.8, 0.785, 5.6, 0.03, 0.004, 2.86); box('#f4f1ea', 5.8, 0.78, 5.6, 1.7, 0.15, 0.02); [[-0.6, -1.2], [0.6, -1.2], [-0.6, 1.2], [0.6, 1.2]].forEach(([a, b]) => box('#3a3f55', 5.8 + a, 0, 5.6 + b, 0.07, 0.72, 0.07)); block(5.8, 5.6, 1.6, 2.9); box('#e2574c', 5.5, 0.785, 4.6, 0.16, 0.02, 0.18); box('#4aa8f0', 6.1, 0.785, 6.7, 0.16, 0.02, 0.18); ball('#ffffff', 5.95, 0.82, 6.1, 0.03, 1);
  plant(-6.4, 9.3, 1.2); plant(8.4, 9.3, 1.3); plant(8.4, 1.7, 1.1); plant(-6.4, 1.8, 0.9); lamp(-0.9, 5.3, 2, 0.3); lamp(0.5, 5.3, 2, 0.3); lamp(5.8, 5, 2, 0.3); lamp(5.8, 6.3, 2, 0.3);

  /* ---------- kitchen ---------- */
  box('#5b6f63', -14.55, 0, 5.4, 0.75, 0.88, 6.2); box('#ece5d8', -14.53, 0.88, 5.4, 0.82, 0.06, 6.3); block(-14.55, 5.4, 0.8, 6.3); box('#c9d3d8', -14.5, 0.93, 6.6, 0.5, 0.03, 0.7); cyl('#8d93a8', -14.75, 0.94, 6.6, 0.025, 0.025, 0.3, 6);
  box('#23252f', -14.55, 0.94, 4.2, 0.42, 0.5, 0.46); box('#c94b3b', -14.33, 1.28, 4.2, 0.02, 0.1, 0.36); box('#5fe0a0', -14.32, 1.18, 4.32, 0.02, 0.04, 0.04, { to: 'glow' }); [0, 1, 2].forEach((k) => cyl(TINT[k], -14.5, 0.94, 3.2 + k * 0.16, 0.05, 0.045, 0.1, 7));
  box('#d9503f', -14.45, 0, 1.75, 0.85, 1.95, 0.8); box('#e9e4da', -14.01, 1.1, 2.0, 0.04, 0.45, 0.05); block(-14.45, 1.75, 0.85, 0.8, true);
  box('#8a5a3a', -10.4, 0.85, 5.6, 1.3, 0.08, 2.6); box('#ece5d8', -10.4, 0, 5.6, 0.9, 0.85, 2.2); block(-10.4, 5.6, 1.3, 2.6); [[-0.3, 0.6, '#f2b33d'], [0.1, 0.4, '#e2574c'], [-0.05, 0.75, '#5fb88a']].forEach(([a, b, col]) => ball(col, -10.4 + a, 1.0, 5.4 + b, 0.08, 1)); cyl('#fbf8ef', -10.45, 0.93, 6, 0.3, 0.2, 0.05, 10);
  [[-9.3, 4.7], [-9.3, 5.6], [-9.3, 6.5]].forEach(([x, z]) => { cyl('#3a3038', x, 0, z, 0.03, 0.2, 0.6, 7); cyl('#e0a458', x, 0.6, z, 0.2, 0.2, 0.07, 9); block(x, z, 0.36, 0.36); }); lamp(-10.4, 4.9, 1.95); lamp(-10.4, 6.3, 1.95); plant(-7.7, 9.3);

  /* ---------- machine room: where the jobs really run ---------- */
  [10.3, 11.3].forEach((x, k) => { box('#1d2030', x, 0, 8.9, 0.9, 2.2, 0.9); block(x, 8.9, 0.9, 0.9, true); for (let r = 0; r < 9; r++) { box('#2c3046', x, 0.2 + r * 0.21, 8.43, 0.78, 0.16, 0.03); for (let j = 0; j < 4; j++) box(rnd() > 0.3 ? '#5fe0a0' : '#4aa8f0', x - 0.3 + j * 0.08, 0.26 + r * 0.21, 8.41, 0.035, 0.035, 0.02, { to: 'glow' }); } });
  const plateA = (g, w, h, d) => { g.fillStyle = '#23252f'; g.fillRect(0, 0, w, h); text(g, 'GitHub Actions', w / 2, 0.16, 0.13, '#fff', { bold: true, align: 'center' }); text(g, 'runs news and summary', w / 2, 0.34, 0.09, '#c9cbe0', { align: 'center' }); };
  sign('cloud', 1.7, 0.48, 10.8, 2.45, 8.42, Math.PI, plateA);
  box('#d9b98f', 13.6, 0.7, 4.6, 1.1, 0.07, 2); [[-0.4, -0.85], [0.4, -0.85], [-0.4, 0.85], [0.4, 0.85]].forEach(([a, b]) => box('#4a3a3a', 13.6 + a, 0, 4.6 + b, 0.07, 0.7, 0.07)); block(13.6, 4.6, 1.1, 2);
  box('#23252f', 13.7, 0.77, 5.25, 0.5, 0.55, 0.25); box('#23252f', 13.85, 0.95, 4.3, 0.06, 0.62, 1.1); box('#23252f', 13.85, 0.77, 4.3, 0.2, 0.18, 0.2);
  sign('pc', 1.02, 0.54, 13.815, 1.26, 4.3, -Math.PI / 2, (g, w, h, d) => { const a = d && d.by.a2; g.fillStyle = INK; g.fillRect(0, 0, w, h); text(g, 'Your PC', 0.06, 0.12, 0.1, '#fff', { bold: true }); if (a) { text(g, a.state === 'ok' ? 'Working' : 'No scan since', 0.06, 0.28, 0.08, DOT[a.state]); text(g, a.last ? new Date(a.last).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'long' }) : 'the start', 0.06, 0.41, 0.09, '#fff', { bold: true }); } }, { px: 260 });

  /* ---------- outside ---------- */
  put(new T.CircleGeometry(60, 40), '#2c4a38', 0, -0.21, 0, { rx: -Math.PI / 2 });
  box('#8b8794', -4, -0.2, 14.6, 2.6, 0.06, 9); box('#8b8794', 4, -0.2, 18.4, 46, 0.06, 2.4); box('#9c7a5a', 3.4, -0.2, 12.2, 8, 0.1, 3.4);
  [[1.8, 12.2], [5.2, 12.2]].forEach(([x, z]) => { cyl('#4a3a3a', x, -0.1, z, 0.05, 0.05, 0.75, 6); cyl('#e9dcc6', x, 0.62, z, 0.55, 0.55, 0.05, 10); block(x, z, 0.9, 0.9); [0, 2.1, 4.2].forEach((a) => cyl('#c94b3b', x + Math.cos(a) * 0.95, -0.1, z + Math.sin(a) * 0.95, 0.2, 0.2, 0.5, 8)); });
  for (let i = 0; i < 130; i++) { const a = rnd() * 6.283, r = 23 + rnd() * 26, x = Math.cos(a) * r, z = Math.sin(a) * r; if (Math.abs(z - 18.4) < 2.4 || (z > 9 && Math.abs(x) < 13)) continue; const s = 0.8 + rnd() * 1.1, col = mix('#1f4a36', '#3b7a50', rnd()); cyl('#4a3528', x, -0.2, z, 0.12 * s, 0.16 * s, 0.7 * s, 5); [0, 1, 2].forEach((k) => put(new T.ConeGeometry((1.15 - k * 0.28) * s, 1.4 * s, 6), col, x, (1 + k * 0.8) * s, z, { ry: k })); }
  [-9, 0, 9].forEach((x) => { cyl('#23252f', x + 1.5, -0.2, 16.8, 0.05, 0.07, 3, 6); ball('#ffe2a8', x + 1.5, 2.9, 16.8, 0.2, 1, { to: 'glow' }); });
  box('#23252f', -11, 1.05, 10.12, 6.4, 1.35, 0.06);
  sign('name', 6.2, 1.2, -11, 1.73, 10.16, 0, (g, w, h) => { g.fillStyle = '#23252f'; g.fillRect(0, 0, w, h); text(g, 'ViZKiD Cortex', w / 2, 0.45, 0.62, '#fff4dc', { bold: true, align: 'center', max: 5.8 }); text(g, 'The daily agents work here', w / 2, 0.95, 0.24, '#ffcf5c', { align: 'center' }); }, { px: 110 });

  /* ---------- a clock that shows real India time ---------- */
  const clock = new T.Group(); clock.position.set(-1.4, 2.1, -9.86);
  const face = new T.Mesh(new T.CylinderGeometry(0.42, 0.42, 0.06, 24).rotateX(Math.PI / 2), new T.MeshLambertMaterial({ color: '#fbfaf5' })); clock.add(face);
  const hand = (w, l, col, z) => { const p = new T.Group(), me = new T.Mesh(new T.BoxGeometry(w, l, 0.01).translate(0, l / 2, 0), new T.MeshBasicMaterial({ color: col })); p.position.z = z; p.add(me); clock.add(p); return p; };
  for (let i = 0; i < 12; i++) { const t = new T.Mesh(new T.BoxGeometry(0.02, 0.06, 0.01), new T.MeshBasicMaterial({ color: '#2a2c3a' })); t.position.set(Math.sin(i * 0.5236) * 0.35, Math.cos(i * 0.5236) * 0.35, 0.035); t.rotation.z = -i * 0.5236; clock.add(t); }
  const hh = hand(0.035, 0.2, '#2a2c3a', 0.042), mm = hand(0.025, 0.3, '#2a2c3a', 0.05); scene.add(clock);

  /* ---------- ceiling, only shown when you walk ---------- */
  box('#8d8078', 0, H, 0, 30.2, 0.1, 20.2, { to: 'roof' });
  [[-12, -5.5], [-6.5, -5.5], [-1, -5.5], [12, -3], [-3, 0], [6, 0], [-12, 8], [12, 5]].forEach(([x, z]) => box('#fff1cf', x, H - 0.03, z, 1.4, 0.03, 0.5, { to: 'panels' }));

  const mk = (k, mat) => { const me = new T.Mesh(mergeGeometries(parts[k]), mat); parts[k].forEach((g) => g.dispose()); scene.add(me); return me; };
  const solid = mk('solid', new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })); solid.castShadow = solid.receiveShadow = true;
  mk('glow', new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false }));
  mk('glass', new T.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.13, depthWrite: false }));
  const roof = mk('roof', new T.MeshLambertMaterial({ vertexColors: true, emissive: '#2e2824' })); roof.visible = false;
  const panels = mk('panels', new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false })); panels.visible = false;

  /* ---------- light ---------- */
  const hemi = new T.HemisphereLight('#ffffff', '#4a3a3a', 1); scene.add(hemi);
  const sun = new T.DirectionalLight('#ffffff', 1); sun.position.set(9, 26, 13); sun.castShadow = true;
  Object.assign(sun.shadow.camera, { left: -20, right: 20, top: 18, bottom: -18, near: 1, far: 60 }); sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03; scene.add(sun);
  const bulbs = [[-10, -5.5], [-2.5, -5.5], [6, -5.4], [12, -5.6], [-11, 5.5], [0.5, 5.2], [12, 5.2]].map(([x, z]) => { const l = new T.PointLight('#ffc98a', 10, 10, 1.6); l.position.set(x, 2.3, z); scene.add(l); return l; });
  function light(night) {
    const sky = night ? '#0d1024' : '#a9d0e6'; scene.background = new T.Color(sky); scene.fog = new T.Fog(sky, night ? 34 : 45, night ? 72 : 85);
    hemi.color.set(night ? '#8d98d8' : '#ffffff'); hemi.groundColor.set(night ? '#3a2c34' : '#8a7a6a'); hemi.intensity = night ? 1.25 : 1.7;
    sun.color.set(night ? '#a9b4ff' : '#fff0d6'); sun.intensity = night ? 0.95 : 2.1; bulbs.forEach((b) => { b.intensity = night ? 13 : 3; });
  }

  /* ---------- finding a way round the furniture ---------- */
  const C = 0.25, W = 160, D = 128, OX = -20, OZ = -12, grid = new Uint8Array(W * D);
  const cell = (x, z) => [Math.floor((x - OX) / C), Math.floor((z - OZ) / C)];
  for (let j = 0; j < D; j++) for (let i = 0; i < W; i++) { const x = OX + (i + 0.5) * C, z = OZ + (j + 0.5) * C; if (walls.some((b) => x > b.x0 - 0.24 && x < b.x1 + 0.24 && z > b.z0 - 0.24 && z < b.z1 + 0.24)) grid[j * W + i] = 1; }
  const open = (i, j) => i >= 0 && j >= 0 && i < W && j < D && !grid[j * W + i];
  function free(x, z) { const [i, j] = cell(x, z); for (let r = 0; r < 12; r++) for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) if (Math.max(Math.abs(a), Math.abs(b)) === r && open(i + a, j + b)) return [i + a, j + b]; return [i, j]; }
  function path(x0, z0, x1, z1) {
    const [si, sj] = free(x0, z0), [ti, tj] = free(x1, z1), prev = new Int32Array(W * D).fill(-1), start = sj * W + si, goal = tj * W + ti, qu = [start]; prev[start] = start;
    for (let h = 0; h < qu.length && prev[goal] < 0; h++) { const n = qu[h], i = n % W, j = (n / W) | 0; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (open(i + a, j + b)) { const k = (j + b) * W + i + a; if (prev[k] < 0) { prev[k] = n; qu.push(k); } } }
    if (prev[goal] < 0) return null;
    const pts = []; for (let n = goal; ; n = prev[n]) { pts.unshift([OX + ((n % W) + 0.5) * C, OZ + (((n / W) | 0) + 0.5) * C]); if (n === start) break; }
    const clear = (p, r) => { const l = Math.hypot(r[0] - p[0], r[1] - p[1]), n = Math.ceil(l / 0.1); for (let k = 0; k <= n; k++) if (!open(...cell(p[0] + ((r[0] - p[0]) * k) / n, p[1] + ((r[1] - p[1]) * k) / n))) return false; return true; };
    const out = [pts[0]]; for (let i = 0; i < pts.length - 1;) { let k = Math.min(pts.length - 1, i + 60); while (k > i + 1 && !clear(pts[i], pts[k])) k--; out.push(pts[k]); i = k; }
    return out;
  }
  /** Keep a round body out of walls and furniture. */
  function push(p, r = 0.28) { for (let n = 0; n < 2; n++) for (const b of walls) { const cx = Math.max(b.x0, Math.min(p.x, b.x1)), cz = Math.max(b.z0, Math.min(p.z, b.z1)), dx = p.x - cx, dz = p.z - cz, l = Math.hypot(dx, dz); if (l < r) { if (l > 1e-4) { p.x = cx + (dx / l) * r; p.z = cz + (dz / l) * r; } else p.x = p.x - b.x0 < b.x1 - p.x ? b.x0 - r : b.x1 + r; } } p.x = Math.max(-22, Math.min(22, p.x)); p.z = Math.max(-13, Math.min(20, p.z)); }
  /** How far a camera can sit behind you before it hits a wall. */
  function reach(x, z, dx, dz, max) { for (let d = 0.3; d < max; d += 0.1) { const px = x + dx * d, pz = z + dz * d; if (walls.some((b) => b.tall && px > b.x0 - 0.15 && px < b.x1 + 0.15 && pz > b.z0 - 0.15 && pz < b.z1 + 0.15)) return Math.max(0.3, d - 0.15); } return max; }

  return {
    light, path, push, reach, ceiling(on) { roof.visible = panels.visible = on; },
    show(d) { Object.values(screens).forEach((f) => f(d)); },
    tick() { const t = Date.now() / 1000 + 19800, mi = (t / 60) % 60, ho = (t / 3600) % 12; mm.rotation.z = -mi * (Math.PI / 30); hh.rotation.z = -ho * (Math.PI / 6); },
  };
}
