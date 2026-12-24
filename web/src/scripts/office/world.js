// The office building. Everything is built from simple shapes and merged into one mesh per material, so it draws fast on phones.
import * as T from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { ALIGNED, SIZE, bakeGround, lamplight, lit as shaded, loft, makeMaterials, skyTexture, softDot, treeMaterial } from './surfaces.js';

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

// which colors are which material; anything not listed is painted
const MADE = {};
const made = (k, ...c) => c.forEach((x) => { MADE[x] = k; });
made('wood', '#d9b98f', '#7a4b30', '#5e3a2a', '#4b2d20', '#8a5a3a', '#9c7a5a');
made('metal', '#4a3a3a', '#26232e', '#8d93a8', '#c9d3d8', '#2a2c38');
made('cloth', '#4a6670', '#8f4a42', '#3a4350', '#5a5f70', '#a88452', '#3f6072', '#476b7f', '#8d4c45', '#b98f4a', '#9a4b43', '#d9cbb2');

export function buildWorld(scene, fine = true) {
  const parts = { glow: [], glass: [], roof: [], panels: [] }, walls = [], lamps = []; // walls: boxes you cannot walk through
  const m = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), one = new T.Vector3(1, 1, 1), c = new T.Color();

  const N = new T.Vector3(), A = new T.Vector3(), B = new T.Vector3();
  function put(geo, color, x, y, z, { ry = 0, rx = 0, rz = 0, to, shade = 0 } = {}) {
    const g = geo.index ? geo.toNonIndexed() : geo; to = to || MADE[color] || 'paint';
    const P = g.attributes.position, n = P.count, uv = new Float32Array(n * 2), [su, sv] = SIZE[to] || [1, 1], line = ALIGNED.has(to), ou = line ? 0 : rnd(), ov = line ? 0 : rnd();
    g.computeBoundingBox(); const size = g.boundingBox.getSize(new T.Vector3()), long = line ? 1 : size.x >= size.y && size.x >= size.z ? 0 : size.y >= size.z ? 1 : 2;
    const at = m.compose(new T.Vector3(x, y, z), q.setFromEuler(e.set(rx, ry, rz)), one); if (line) g.applyMatrix4(at);
    for (let i = 0; i < n; i += 3) { // lay the picture flat on each side, with wood grain along the longest edge
      A.fromBufferAttribute(P, i + 1).sub(N.fromBufferAttribute(P, i)); B.fromBufferAttribute(P, i + 2).sub(N); A.cross(B); const ax = Math.abs(A.x), ay = Math.abs(A.y), az = Math.abs(A.z), f = ay >= ax && ay >= az ? 1 : ax >= az ? 0 : 2;
      for (let k = i; k < i + 3; k++) { const v = [P.getX(k), P.getY(k), P.getZ(k)]; let [a, b] = f === 1 ? [0, 2] : f === 0 ? [2, 1] : [0, 1]; if (!line && a === long) [a, b] = [b, a]; uv[k * 2] = v[a] / su + ou; uv[k * 2 + 1] = v[b] / sv + ov; }
    }
    if (!line) g.applyMatrix4(at); g.setAttribute('uv', new T.BufferAttribute(uv, 2));
    c.set(color); const col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const h = P.getY(i), k = shade ? 1 - shade * (Math.max(0, 1 - h / 0.5) ** 2 * 0.3 + Math.max(0, 1 - (H - h) / 0.5) ** 2 * 0.22) : 1; col.set([c.r * k, c.g * k, c.b * k], i * 3); }
    g.setAttribute('color', new T.BufferAttribute(col, 3)); (parts[to] ??= []).push(g);
  }
  const box = (color, x, y, z, w, h, d, o = {}) => { const k = Math.min(w, h, d), flat = k < 0.035 || o.flat; put(flat ? new T.BoxGeometry(w, h, d, 1, o.shade ? 8 : 1, 1) : new RoundedBoxGeometry(w, h, d, o.r ? 3 : 1, o.r || Math.min(0.014, k * 0.3)), color, x, y + h / 2, z, o); };
  const cyl = (color, x, y, z, r1, r2, h, seg = 8, o) => put(new T.CylinderGeometry(r1, r2, h, Math.max(seg, r1 > 0.12 ? 28 : r1 > 0.03 ? 16 : 8)), color, x, y + h / 2, z, o);
  const ball = (color, x, y, z, r, d = 0, o) => put(new T.SphereGeometry(r, 18, 12), color, x, y, z, o);
  const block = (x, z, w, d, tall = false) => walls.push({ x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2, tall });
  const mix = (a, b, t) => '#' + new T.Color(a).lerp(new T.Color(b), t).getHexString();
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  /* ---------- floors ---------- */
  function planks(x0, z0, x1, z1, a, b, w = 0.2, l = 1.9) {
    for (let x = x0, r = 0; x < x1 - 0.01; x += w, r++) for (let z = z0 - ((r * 5) % 7) * 0.27; z < z1; z += l) {
      const s = Math.max(z, z0), t = Math.min(z + l, z1); if (t - s < 0.05) continue;
      const ww = Math.min(w, x1 - x); put(new T.PlaneGeometry(ww - 0.005, t - s - 0.005), mix(a, b, rnd()), x + ww / 2, 0.02, (s + t) / 2, { rx: -Math.PI / 2, to: 'wood' });
    }
  }
  function tiles(x0, z0, x1, z1, a, b, s = 1, check = false, to = 'carpet') {
    for (let x = x0, i = 0; x < x1 - 0.01; x += s, i++) for (let z = z0, j = 0; z < z1 - 0.01; z += s, j++) {
      const w = Math.min(s, x1 - x), d = Math.min(s, z1 - z);
      put(new T.PlaneGeometry(w - (check ? 0.008 : 0), d - (check ? 0.008 : 0)), mix(a, b, rnd()), x + w / 2, 0.02, z + d / 2, { rx: -Math.PI / 2, to });
    }
  }
  box('#6b645c', 0, -0.2, 0, 30.4, 0.2, 20.4, { to: 'stone', flat: true });
  tiles(-15, -10, 3, -1, '#6f7f88', '#7b8b93', 0.5);
  planks(3, -10, 9, -1, '#94643f', '#a87650');
  planks(9, -10, 15, -1, '#6d452e', '#7d5238');
  planks(-15, -1, 15, 1, '#b78c60', '#c79c70');
  planks(-7, 1, 9, 10, '#b78c60', '#c79c70');
  tiles(-15, 1, -7, 10, '#d8d2c8', '#cdc6ba', 0.75, true, 'tile');
  tiles(9, 1, 15, 10, '#82878d', '#8b9096', 0.6, true, 'tile');

  /* ---------- walls ---------- */
  const brick = '#a0705f', plum = '#7a5f63', sand = '#e6ddd0', teal = '#a9babb', grey = '#a4a9ae';
  const TH = 0.16, skin = (col) => (col === brick ? 'brick' : 'plaster');
  function wall(ax, az, bx, bz, { color = '#c9a27e', glass = false, doors = [], low = 0.95 } = {}) {
    const alongX = az === bz, len = alongX ? bx - ax : bz - az;
    const seg = (s, t, y, h, col, to, th = TH) => { const mid = (s + t) / 2; alongX ? box(col, ax + mid, y, az, t - s, h, th, { to, flat: true, shade: to === 'glass' || to === 'metal' ? 0 : 1 }) : box(col, ax, y, az + mid, th, h, t - s, { to, flat: true, shade: to === 'glass' || to === 'metal' ? 0 : 1 }); };
    const hit = (s, t) => { const mid = (s + t) / 2; alongX ? block(ax + mid, az, t - s, TH, true) : block(ax, az + mid, TH, t - s, true); };
    let at = 0;
    const stretch = (s, t) => {
      if (t - s < 0.02) return;
      hit(s, t);
      if (!glass) { seg(s, t, 0, H, color, skin(color)); if (color !== brick) seg(s, t, 0.02, 0.1, '#e8e4dc', 'paint', TH + 0.03); return; }
      seg(s, t, 0, low, color, skin(color)); seg(s, t, H - 0.35, 0.35, color, skin(color)); seg(s, t, low, H - 0.35 - low, '#d8ecf2', 'glass', 0.03);
      const n = Math.max(1, Math.round((t - s) / 1.5));
      for (let i = 0; i <= n; i++) { const p = s + ((t - s) * i) / n; seg(Math.max(s, p - 0.05), Math.min(t, p + 0.05), low, H - 0.35 - low, '#4a3a3a', 'metal', 0.1); }
    };
    doors.sort((x, y) => x[0] - y[0]).forEach(([mid, w]) => { stretch(at, mid - w / 2); seg(mid - w / 2, mid + w / 2, 2.2, H - 2.2, color, skin(color)); [-1, 1].forEach((k) => seg(mid + (k * w) / 2 - 0.05, mid + (k * w) / 2 + 0.05, 0, 2.2, '#4a3a3a', 'metal', 0.22)); at = mid + w / 2; });
    stretch(at, len);
  }
  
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
    const mesh = new T.Mesh(new T.PlaneGeometry(w, h), lit ? new T.MeshBasicMaterial({ map: tex, toneMapped: false }) : shaded(new T.MeshStandardMaterial({ map: tex, roughness: 0.35 })));
    mesh.position.set(x, y, z); mesh.rotation.y = ry; scene.add(mesh);
    const paint = (d) => { const g = cv.getContext('2d'); g.setTransform(px, 0, 0, px, 0, 0); g.clearRect(0, 0, w, h); draw(g, w, h, d); tex.needsUpdate = true; };
    paint(null); screens[name] = paint; return mesh;
  }
  const text = (g, s, x, y, size, color, { bold = false, align = 'left', max } = {}) => { g.font = `${bold ? 'bold ' : ''}${size}px ${FONT}`; g.fillStyle = color; g.textAlign = align; g.textBaseline = 'middle'; g.fillText(s, x, y, max); };
  function lines(g, s, x, y, size, color, width, gap = 1.45) { g.font = `${size}px ${FONT}`; let line = '', n = 0; for (const w of String(s).split(' ')) { if (g.measureText(line + w).width > width && line) { text(g, line, x, y + n++ * size * gap, size, color); line = ''; } line += w + ' '; } text(g, line, x, y + n * size * gap, size, color); }
  const INK = '#151725', DOT = { ok: '#5fe0a0', late: '#ffcf5c', failed: '#ff8a8a', free: '#8b90a5' };

  /* ---------- plants, lamps, chairs ---------- */
  function leaf(len, wide, bend) { // one long leaf, folded along the middle and drooping at the tip
    const p = [], ix = []; for (let i = 0; i <= 6; i++) { const t = i / 6, w = wide * Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.88)) ** 0.8, y = len * (t - bend * t * t * 0.45), z = len * bend * t * t * 0.75; p.push(-w, y, z + w * 0.35, 0, y, z, w, y, z + w * 0.35); }
    for (let i = 0; i < 6; i++) for (const k of [0, 1]) { const a = i * 3 + k; ix.push(a, a + 1, a + 3, a + 1, a + 4, a + 3); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
  }
  const plant = (x, z, s = 1) => {
    put(loft([[0, 0.17 * s, 0.17 * s], [0.04 * s, 0.2 * s, 0.2 * s], [0.4 * s, 0.26 * s, 0.26 * s], [0.42 * s, 0.25 * s, 0.25 * s], [0.37 * s, 0.22 * s, 0.22 * s]], 24), '#dcd8d0', x, 0.02, z, { to: 'paint' }); cyl('#3b2b22', x, 0.34 * s, z, 0.22 * s, 0.22 * s, 0.04, 16, { to: 'carpet' });
    for (let i = 0; i < 20; i++) { const a = i * 2.4 + rnd() * 0.4, t = i / 20; put(leaf((0.62 + rnd() * 0.35) * s * (1 - t * 0.1), (0.045 + rnd() * 0.025) * s, 0.95 - t * 0.6).rotateX(0.62 - t * 0.55), mix('#2f5a34', '#6f9a55', rnd()), x + Math.sin(a) * 0.06 * s, (0.36 + t * 0.22) * s, z + Math.cos(a) * 0.06 * s, { ry: a, to: 'leaf' }); }
    block(x, z, 0.5 * s, 0.5 * s);
  };
  const chair = (x, z, ry, color) => {
    const sn = Math.sin(ry), cs = Math.cos(ry), go = (a, b) => [x + a * cs + b * sn, z - a * sn + b * cs];
    for (let i = 0; i < 5; i++) { const a = ry + i * 1.2566, lx = Math.sin(a), lz = Math.cos(a); put(new RoundedBoxGeometry(0.045, 0.035, 0.29, 1, 0.012), '#2a2c38', x + lx * 0.15, 0.1, z + lz * 0.15, { ry: a, rx: 0.12 }); ball('#1c1d22', x + lx * 0.28, 0.045, z + lz * 0.28, 0.035); }
    cyl('#8d93a8', x, 0.1, z, 0.025, 0.03, 0.33, 10); box('#1c1d22', x, 0.4, z, 0.26, 0.05, 0.26, { ry });
    box(color, x, 0.43, z, 0.5, 0.1, 0.5, { ry, r: 0.045 });
    const [bx, bz] = go(0, -0.27), [sx, sz] = go(0, -0.3); box('#1c1d22', sx, 0.42, sz, 0.07, 0.3, 0.03, { ry }); box(color, bx, 0.6, bz, 0.46, 0.55, 0.08, { ry, rx: -0.1, r: 0.038 });
    [-1, 1].forEach((k) => { const [ax, az] = go(k * 0.275, -0.05); box('#1c1d22', ax, 0.62, az, 0.05, 0.03, 0.26, { ry }); box('#1c1d22', ax, 0.44, az, 0.03, 0.2, 0.05, { ry }); });
  };
  const lamp = (x, z, y = 2.05, r = 0.28) => { cyl('#26232e', x, y + 0.24, z, 0.008, 0.008, H - y - 0.24, 6); put(loft([[0, r, r], [0.05, r * 0.96, r * 0.96], [0.13, r * 0.72, r * 0.72], [0.2, r * 0.3, r * 0.3], [0.25, 0.03, 0.03]], 28), '#2b2a2c', x, y + 0.02, z, { to: 'metal' }); ball('#ffe9c4', x, y + 0.03, z, 0.075, 0, { to: 'glow' }); lamps.push([x, z, 1.7, 1.25, 0.86, 0.52]); };

  /* ---------- workspace ---------- */
  DESKS.forEach(([x, z], i) => {
    const used = i < 4, t = TINT[i];
    box('#d9b98f', x, 0.7, z, 2.5, 0.07, 0.9); [[-1.15, -0.35], [1.15, -0.35], [-1.15, 0.35], [1.15, 0.35]].forEach(([a, b]) => box('#4a3a3a', x + a, 0, z + b, 0.07, 0.7, 0.07));
    box(mix(t, '#80868a', 0.62), x, 0.25, z + 0.4, 2.4, 0.45, 0.04, { to: 'cloth' }); block(x, z, 2.5, 0.9);
    [-1, 1].forEach((k) => { box('#4a6670', x + k * 1.6, 0, z - 0.4, 0.08, 1.15, 1.75); box('#e9dcc6', x + k * 1.6, 1.15, z - 0.4, 0.11, 0.05, 1.8); block(x + k * 1.6, z - 0.4, 0.12, 1.75); });
    const mx = x + 0.66; box('#23252f', mx, 0.77, z + 0.16, 0.24, 0.03, 0.2); box('#23252f', mx, 0.78, z + 0.18, 0.06, 0.2, 0.05); box('#23252f', mx, 0.9, z + 0.2, 0.92, 0.54, 0.05);
    sign('mon' + i, 0.86, 0.48, mx, 1.17, z + 0.17, Math.PI, (g, w, h, d) => { const a = d && d.agents[i]; g.fillStyle = used ? INK : '#0d0e15'; g.fillRect(0, 0, w, h); if (!a || a.state === 'free') return; g.fillStyle = t; g.fillRect(0, 0, w, 0.07); text(g, a.name, 0.05, 0.15, 0.07, '#fff', { bold: true }); for (let k = 0; k < 5; k++) { g.fillStyle = k % 2 ? '#454a66' : '#6f78a8'; g.fillRect(0.05 + (k % 3) * 0.05, 0.23 + k * 0.045, 0.2 + ((k * 37 + i * 13) % 50) / 100, 0.018); } g.fillStyle = DOT[a.state]; g.beginPath(); g.arc(w - 0.08, 0.15, 0.03, 0, 7); g.fill(); }, { px: 220 });
    sign('plate' + i, 0.92, 0.3, mx, 1.17, z + 0.232, 0, (g, w, h, d) => { const a = d && d.agents[i]; g.fillStyle = '#23252f'; g.fillRect(0, 0, w, h); text(g, used ? '0' + (i + 1) : 'Free desk', w / 2, h / 2, used ? 0.22 : 0.12, used ? t : '#a9adbf', { bold: true, align: 'center' }); if (a && used) { g.fillStyle = DOT[a.state]; g.fillRect(0, h - 0.04, w, 0.04); } }, { px: 180 });
    if (used) { box('#e8e6f0', x, 0.77, z - 0.18, 0.5, 0.02, 0.16); box('#e8e6f0', x + 0.34, 0.77, z - 0.18, 0.08, 0.025, 0.12); cyl(mix(t, '#80868a', 0.35), x - 0.62, 0.77, z - 0.1, 0.05, 0.045, 0.11, 7); }
    chair(x, z - 0.85, 0, used ? '#3a4350' : '#5a5f70');
  });
  // something on each desk that belongs to that agent's job
  box('#8e3b32', -12.95, 0.77, -7.25, 0.36, 0.26, 0.3); box('#fff4e0', -12.95, 1.0, -7.2, 0.26, 0.09, 0.02, { rx: -0.2 }); box('#fff4e0', -12.45, 0.77, -7.0, 0.3, 0.05, 0.2, { ry: 0.3 });
  box('#8f3028', -7.45, 0.77, -7.25, 0.42, 0.16, 0.22); box('#e8e6f0', -7.45, 0.93, -7.25, 0.22, 0.05, 0.03); cyl('#8d93a8', -6.8, 0.79, -7.0, 0.02, 0.02, 0.3, 5, { rz: 1.57, ry: 0.5 });
  [0, 1, 2, 3].forEach((k) => box(k % 2 ? '#f4efe2' : '#ddd5c2', -1.95, 0.77 + k * 0.035, -7.25, 0.4, 0.033, 0.3, { ry: k * 0.12 })); ball('#3b6f95', -1.45, 0.95, -7.05, 0.13, 1); cyl('#4a3a3a', -1.45, 0.77, -7.05, 0.07, 0.09, 0.06, 7);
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
  [-6.5, -5.4, -4.3].forEach((z) => { chair(4.8, z, Math.PI / 2, '#8f4a42'); chair(7.2, z, -Math.PI / 2, '#8f4a42'); block(4.75, z, 0.5, 0.5); block(7.25, z, 0.5, 0.5); });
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
  put(new T.CylinderGeometry(2.1, 2.1, 0.02, 64), '#c9b795', 12, 0.035, -5.6, { to: 'carpet' }); put(new T.CylinderGeometry(1.95, 1.95, 0.02, 64), '#7d8f8a', 12, 0.04, -5.6, { to: 'carpet' });
  box('#5e3a2a', 12, 0.72, -6, 2.4, 0.09, 1); box('#4b2d20', 11, 0, -6, 0.3, 0.72, 0.9); box('#4b2d20', 13, 0, -6, 0.3, 0.72, 0.9); box('#4b2d20', 12, 0.2, -5.6, 1.8, 0.5, 0.05); block(12, -6, 2.4, 1);
  chair(12, -7.1, 0, '#2a2c38'); box('#23252f', 11.6, 0.81, -6, 0.5, 0.02, 0.34); box('#23252f', 11.6, 0.82, -5.84, 0.5, 0.32, 0.03, { rx: 0.2 }); cyl('#f0705a', 12.8, 0.81, -6.2, 0.05, 0.045, 0.11, 7);
  chair(11.2, -4.2, Math.PI, '#a88452'); chair(12.8, -4.2, Math.PI, '#a88452');
  box('#4b2d20', 14.55, 0, -7.8, 0.5, 2.2, 2.4); block(14.55, -7.8, 0.5, 2.4, true);
  [0.1, 0.62, 1.14, 1.66].forEach((y) => box('#2c1b13', 14.32, y, -7.8, 0.06, 0.46, 2.26, { to: 'wood', flat: true })); for (let r = 0; r < 4; r++) for (let k = 0; k < 22; k++) if (rnd() > 0.14) box(['#8c4038', '#b08a45', '#3c5a72', '#5d5470', '#d8cdb8', '#4d6b58', '#33363d'][Math.floor(rnd() * 7)], 14.26, 0.13 + r * 0.52, -8.88 + k * 0.1, 0.12, 0.26 + rnd() * 0.13, 0.05 + rnd() * 0.04, { flat: true });
  sign('next', 2.7, 1.1, 11.4, 1.75, -9.88, 0, (g, w, h, d) => { g.fillStyle = INK; g.fillRect(0, 0, w, h); text(g, 'Next job', 0.15, 0.22, 0.13, '#c9cbe0'); if (!d || !d.soon) return; text(g, d.soon.name, 0.15, 0.52, 0.26, '#fff', { bold: true }); text(g, d.soon.next.toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: 'numeric', minute: '2-digit' }) + ', ' + d.soon.role, 0.15, 0.85, 0.13, '#ffcf5c', { max: 2.4 }); });
  plant(9.6, -9.4, 1.2); plant(14.4, -1.6); lamp(12, -6, 2, 0.36);

  /* ---------- lounge ---------- */
  box('#8d4c45', -0.2, 0.02, 5.4, 5, 0.03, 3.6); box('#d9cbb2', -0.2, 0.03, 5.4, 4.6, 0.03, 3.2); box('#8d4c45', -0.2, 0.04, 5.4, 4.3, 0.03, 2.9);
  box('#3f6072', -0.2, 0.12, 3.6, 3, 0.34, 0.95, { r: 0.05 }); box('#3f6072', -0.2, 0.4, 3.2, 3, 0.5, 0.25, { r: 0.1 }); [-1, 1].forEach((k) => box('#3f6072', -0.2 + k * 1.5, 0.12, 3.6, 0.26, 0.6, 0.97, { r: 0.1 })); [-0.7, 0.7].forEach((k) => box('#476b7f', -0.2 + k, 0.42, 3.68, 1.34, 0.17, 0.76, { r: 0.07 })); [-0.7, 0.7].forEach((k) => box('#476b7f', -0.2 + k, 0.56, 3.36, 1.3, 0.42, 0.18, { r: 0.08, rx: -0.16 })); [[-1.35, '#b98f4a'], [0.95, '#9a4b43']].forEach(([k, col]) => box(col, -0.2 + k, 0.6, 3.52, 0.4, 0.38, 0.13, { r: 0.06, rx: -0.3 })); block(-0.2, 3.5, 3.2, 1.1);
  box('#7a4b30', -0.2, 0.3, 5.3, 1.5, 0.06, 0.7); [-0.6, 0.6].forEach((k) => box('#4a3a3a', -0.2 + k, 0.05, 5.3, 0.06, 0.26, 0.5)); box('#fbf8ef', 0, 0.36, 5.3, 0.3, 0.02, 0.22, { ry: 0.4 }); cyl('#5fb88a', -0.6, 0.36, 5.25, 0.05, 0.045, 0.1, 7); block(-0.2, 5.3, 1.5, 0.7);
  [[-1.6, 6.6, '#9a4b43'], [1.3, 6.7, '#b98f4a']].forEach(([x, z, col]) => { put(new T.SphereGeometry(0.55, 28, 18).scale(1, 0.62, 1), col, x, 0.32, z); });
  box('#2f7d5f', 5.8, 0.72, 5.6, 1.6, 0.06, 2.9); box('#f4f1ea', 5.8, 0.785, 5.6, 0.03, 0.004, 2.86); box('#f4f1ea', 5.8, 0.78, 5.6, 1.7, 0.15, 0.02); [[-0.6, -1.2], [0.6, -1.2], [-0.6, 1.2], [0.6, 1.2]].forEach(([a, b]) => box('#3a3f55', 5.8 + a, 0, 5.6 + b, 0.07, 0.72, 0.07)); block(5.8, 5.6, 1.6, 2.9); box('#e2574c', 5.5, 0.785, 4.6, 0.16, 0.02, 0.18); box('#4aa8f0', 6.1, 0.785, 6.7, 0.16, 0.02, 0.18); ball('#ffffff', 5.95, 0.82, 6.1, 0.03, 1);
  plant(-6.4, 9.3, 1.2); plant(8.4, 9.3, 1.3); plant(8.4, 1.7, 1.1); plant(-6.4, 1.8, 0.9); lamp(-0.9, 5.3, 2, 0.3); lamp(0.5, 5.3, 2, 0.3); lamp(5.8, 5, 2, 0.3); lamp(5.8, 6.3, 2, 0.3);

  /* ---------- kitchen ---------- */
  box('#8f9c93', -14.55, 0, 5.4, 0.75, 0.88, 6.2); box('#e6e3dd', -14.53, 0.88, 5.4, 0.82, 0.05, 6.3, { to: 'tile' }); for (let k = 0; k < 8; k++) { box('#dfe2dc', -14.165, 0.1, 2.72 + k * 0.77, 0.02, 0.74, 0.74, { flat: true }); box('#4a3a3a', -14.14, 0.72, 2.72 + k * 0.77, 0.02, 0.02, 0.3); }; block(-14.55, 5.4, 0.8, 6.3); box('#c9d3d8', -14.5, 0.93, 6.6, 0.5, 0.03, 0.7); cyl('#8d93a8', -14.75, 0.94, 6.6, 0.025, 0.025, 0.3, 6);
  box('#23252f', -14.55, 0.94, 4.2, 0.42, 0.5, 0.46); box('#c94b3b', -14.33, 1.28, 4.2, 0.02, 0.1, 0.36); box('#5fe0a0', -14.32, 1.18, 4.32, 0.02, 0.04, 0.04, { to: 'glow' }); [0, 1, 2].forEach((k) => cyl(TINT[k], -14.5, 0.94, 3.2 + k * 0.16, 0.05, 0.045, 0.1, 7));
  box('#c3c8cb', -14.45, 0, 1.75, 0.85, 1.95, 0.8, { to: 'metal', r: 0.03 }); box('#e9e4da', -14.01, 1.1, 2.0, 0.04, 0.45, 0.05); block(-14.45, 1.75, 0.85, 0.8, true);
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
  put(new T.CircleGeometry(110, 48), '#79905c', 0, -0.21, 0, { rx: -Math.PI / 2, to: 'grass' });
  box('#b9b4aa', -4, -0.2, 14.6, 2.6, 0.06, 9, { to: 'stone', flat: true }); box('#b9b4aa', 4, -0.2, 18.4, 90, 0.06, 2.4, { to: 'stone', flat: true }); for (let k = 0; k < 17; k++) box(mix('#96714c', '#a88460', rnd()), 3.4, -0.2, 10.6 + k * 0.2, 8, 0.1, 0.19, { to: 'wood' });
  [[1.8, 12.2], [5.2, 12.2]].forEach(([x, z]) => { cyl('#4a3a3a', x, -0.1, z, 0.05, 0.05, 0.75, 6); cyl('#e9dcc6', x, 0.62, z, 0.55, 0.55, 0.05, 10); block(x, z, 0.9, 0.9); [0, 2.1, 4.2].forEach((a) => cyl('#c94b3b', x + Math.cos(a) * 0.95, -0.1, z + Math.sin(a) * 0.95, 0.2, 0.2, 0.5, 8)); });
  // trees: cards of painted leaves around a trunk, copied with instancing
  function tree(kind) {
    const pine = kind === 1, pos = [], nor = [], uv = [], ix = [], n = pine ? 64 : 70, Q = new T.Quaternion(), V = new T.Vector3(), O = new T.Vector3();
    for (let i = 0; i < n; i++) {
      const t = i / n, a = i * 2.39996, r = pine ? (1 - t) * 1.15 : Math.sqrt(1 - (2 * t - 1) ** 2) * 1.35, cy = pine ? 0.8 + t * 3.4 : 2.7 + (t - 0.5) * 2.3, k = 0.45 + rnd() * 0.45, h = pine ? 0.42 + (1 - t) * 0.42 : 0.72 + rnd() * 0.25; O.set(Math.cos(a) * r * (pine ? 0.62 : k + 0.2), cy, Math.sin(a) * r * (pine ? 0.62 : k + 0.2));
      Q.setFromEuler(e.set(pine ? -1.1 : rnd() * 3, pine ? -a + 1.57 : rnd() * 6, pine ? 0 : rnd() * 3, 'YXZ')); const b = pos.length / 3; [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([u, v]) => { V.set(u * h, v * h, 0).applyQuaternion(Q).add(O); pos.push(V.x, V.y, V.z); V.sub(new T.Vector3(0, pine ? cy - 0.9 : 2.3, 0)).normalize(); nor.push(V.x, V.y, V.z); uv.push((u + 1) / 2, (v + 1) / 2); }); ix.push(b, b + 1, b + 2, b, b + 2, b + 3);
    }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(ix); return g;
  }
  const spots = [[], []]; for (let i = 0; i < 260; i++) { const a = rnd() * 6.283, r = 23 + rnd() * 42, x = Math.cos(a) * r, z = Math.sin(a) * r; if (Math.abs(z - 18.4) < 3.4 || (z > 9 && Math.abs(x) < 15 && z < 40)) continue; spots[rnd() > 0.6 ? 1 : 0].push([x, z, 1 + rnd() * 0.9, rnd() * 6]); }
  const trunk = shaded(new T.MeshStandardMaterial({ color: '#5b4636', roughness: 1 })), ground = new T.MeshBasicMaterial({ map: softDot(), transparent: true, depthWrite: false }), all = spots.flat();
  const many = (g, mat, list, y = -0.2, turn = true) => { const im = new T.InstancedMesh(g, mat, list.length), k = new T.Matrix4(), t = new T.Color(); list.forEach(([x, z, s, a], i) => { im.setMatrixAt(i, k.compose(new T.Vector3(x, y, z), q.setFromEuler(e.set(0, turn ? a : 0, 0, 'XYZ')), new T.Vector3(s, s * (0.9 + (a % 1) * 0.3), s))); if (turn) im.setColorAt(i, t.setHSL(0.2 + (a % 0.7) * 0.08, 0.16, 0.78 + (a % 0.5) * 0.4)); }); im.frustumCulled = false; scene.add(im); };
  many(tree(0), treeMaterial('#2c4420', '#86a150', 0.9), spots[0]); many(tree(1), treeMaterial('#1f3823', '#577a48', 1.3), spots[1]); many(new T.CylinderGeometry(0.06, 0.16, 2.6, 9).translate(0, 1.3, 0), trunk, all); many(new T.CircleGeometry(2, 20).rotateX(-Math.PI / 2), ground, all, -0.195, false);
  [-9, 0, 9].forEach((x) => { cyl('#23252f', x + 1.5, -0.2, 16.8, 0.05, 0.07, 3, 6); ball('#ffe9c4', x + 1.5, 2.9, 16.8, 0.16, 1, { to: 'glow' }); lamps.push([x + 1.5, 16.8, 2, 0.95, 0.68, 0.42]); });
  box('#23252f', -11, 1.05, 10.12, 6.4, 1.35, 0.06);
  sign('name', 6.2, 1.2, -11, 1.73, 10.16, 0, (g, w, h) => { g.fillStyle = '#23252f'; g.fillRect(0, 0, w, h); text(g, 'ViZKiD Cortex', w / 2, 0.45, 0.62, '#fff4dc', { bold: true, align: 'center', max: 5.8 }); text(g, 'The daily agents work here', w / 2, 0.95, 0.24, '#ffcf5c', { align: 'center' }); }, { px: 110 });

  /* ---------- a clock that shows real India time ---------- */
  const clock = new T.Group(); clock.position.set(-1.4, 2.1, -9.86);
  const face = new T.Mesh(new T.CylinderGeometry(0.42, 0.42, 0.06, 24).rotateX(Math.PI / 2), shaded(new T.MeshStandardMaterial({ color: '#fbfaf5', roughness: 0.4 }))); clock.add(face);
  const hand = (w, l, col, z) => { const p = new T.Group(), me = new T.Mesh(new T.BoxGeometry(w, l, 0.01).translate(0, l / 2, 0), new T.MeshBasicMaterial({ color: col })); p.position.z = z; p.add(me); clock.add(p); return p; };
  for (let i = 0; i < 12; i++) { const t = new T.Mesh(new T.BoxGeometry(0.02, 0.06, 0.01), new T.MeshBasicMaterial({ color: '#2a2c3a' })); t.position.set(Math.sin(i * 0.5236) * 0.35, Math.cos(i * 0.5236) * 0.35, 0.035); t.rotation.z = -i * 0.5236; clock.add(t); }
  const hh = hand(0.035, 0.2, '#2a2c3a', 0.042), mm = hand(0.025, 0.3, '#2a2c3a', 0.05); scene.add(clock);

  /* ---------- ceiling, only shown when you walk ---------- */
  box('#f1efea', 0, H, 0, 30.2, 0.1, 20.2, { to: 'roof', flat: true });
  for (let x = -14.4; x < 15; x += 1.2) box('#cfccc5', x, H - 0.012, 0, 0.03, 0.012, 20, { to: 'roof' }); for (let z = -9.6; z < 10; z += 1.2) box('#cfccc5', 0, H - 0.012, z, 30, 0.012, 0.03, { to: 'roof' });
  [[-12.6, -7.2], [-7.8, -7.2], [-3, -7.2], [1.2, -7.2], [-12.6, -3.6], [-7.8, -3.6], [-3, -3.6], [1.2, -3.6], [10.2, -2.4], [13.8, -2.4], [10.2, -8.4], [-10.2, 0], [-4.2, 0], [1.8, 0], [7.8, 0], [-13.8, 3], [-8.4, 3], [-13.8, 8.4], [-4.2, 3.6], [-4.2, 8.4], [3, 3.6], [3, 8.4], [11.4, 3], [11.4, 6.6]].forEach(([x, z]) => { box('#fffaf0', x, H - 0.03, z, 1.15, 0.02, 0.55, { to: 'panels' }); lamps.push([x, z, 2.2, 0.62, 0.58, 0.5]); });

  const skins = makeMaterials(fine), mk = (k, mat) => { const me = new T.Mesh(mergeGeometries(parts[k]), mat); parts[k].forEach((g) => g.dispose()); scene.add(me); return me; };
  Object.keys(skins).forEach((k) => { if (!parts[k]) return; const me = mk(k, skins[k]); me.receiveShadow = true; me.castShadow = k !== 'grass'; });
  mk('glow', new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false }));
  mk('glass', new T.MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: 0.14, roughness: 0.04, metalness: 0.1, depthWrite: false }));
  const roof = mk('roof', shaded(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, emissive: '#fff4e4', emissiveIntensity: 0.16 }))); roof.visible = false;
  const panels = mk('panels', new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false })); panels.visible = false;
  bakeGround(lamps, [[-15, -10, 3, -1], [3, -10, 9, -1], [9, -10, 15, -1], [-15, -1, 15, 1, 'hall'], [-7, 1, 9, 10, 'hall'], [-15, 1, -7, 10], [9, 1, 15, 10]], walls);

  /* ---------- light ---------- */
  const hemi = new T.HemisphereLight('#ffffff', '#4a3a3a', 1); scene.add(hemi);
  const sun = new T.DirectionalLight('#ffffff', 1); sun.castShadow = true; scene.add(sun);
  Object.assign(sun.shadow.camera, { left: -21, right: 21, top: 19, bottom: -19, near: 1, far: 70 }); sun.shadow.mapSize.set(fine ? 4096 : 2048, fine ? 4096 : 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.025; sun.shadow.radius = 2.2;
  const skies = {}; let dark = false, inside = false;
  function light(night = dark, walk = inside) {
    dark = night; inside = walk; const far = night ? '#27324c' : '#cddbe0'; scene.background = skies[night] ??= skyTexture(night); scene.fog = new T.Fog(far, night ? 34 : 46, night ? 100 : 120);
    hemi.color.set(night ? '#7f92c8' : '#dfeaf5'); hemi.groundColor.set(night ? '#2a2830' : '#a39a88'); hemi.intensity = night ? 0.5 : 0.9; scene.environmentIntensity = night ? 0.22 : 0.42;
    sun.position.set(...(walk ? [13, 13, 19] : [11, 24, 15])); sun.color.set(night ? '#9db4ff' : '#ffe9cb'); sun.intensity = night ? 0.45 : 3.1; lamplight(night ? 2.7 : walk ? 1.7 : 0.75, walk ? (night ? 0.55 : 0.8) : 1);
    roof.material.emissiveIntensity = night ? 0.1 : 0.2; roof.visible = panels.visible = roof.castShadow = walk;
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
    light, path, push, reach, ceiling(on) { light(dark, on); },
    show(d) { Object.values(screens).forEach((f) => f(d)); },
    tick() { const t = Date.now() / 1000 + 19800, mi = (t / 60) % 60, ho = (t / 3600) % 12; mm.rotation.z = -mi * (Math.PI / 30); hh.rotation.z = -ho * (Math.PI / 6); },
  };
}
