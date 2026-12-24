// The low-poly staff. Each body is a small set of boxes on joints; poses only turn the joints.
import * as T from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { DESKS } from './world.js';

const LOOK = {
  a1: { skin: '#c98d66', hair: '#2a1d1a', top: '#f0705a', legs: '#2f3a55', cap: '#c94b3b', bag: '#8a5a3a' },
  a2: { skin: '#e3ae86', hair: '#6b4128', top: '#f2b33d', legs: '#3d4a42', helmet: '#ffd85e', belt: '#7a4b30' },
  a3: { skin: '#8f5b3f', hair: '#171419', top: '#4aa8f0', legs: '#3a3548', phones: '#f4f1ea', long: true },
  a4: { skin: '#f0c5a2', hair: '#b9552f', top: '#a77bf3', legs: '#2b2d3b', glasses: '#22232d', tie: '#ffcf5c' },
  you: { skin: '#c98d66', hair: '#22181a', top: '#f4f1ea', legs: '#34405e', tie: '#e2574c' },
};
const mat = new T.MeshLambertMaterial({ vertexColors: true });
function part(list) { // [color, x, y, z, w, h, d] boxes, or ready geometries with a color
  const c = new T.Color();
  return new T.Mesh(mergeGeometries(list.map(([color, a, y, z, w, h, d]) => {
    let g = typeof a === 'number' ? new T.BoxGeometry(w, h, d).translate(a, y, z) : a; if (g.index) g = g.toNonIndexed(); g.deleteAttribute('uv'); g.computeVertexNormals();
    c.set(color); const n = g.attributes.position.count, col = new Float32Array(n * 3); for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3); g.setAttribute('color', new T.BufferAttribute(col, 3)); return g;
  })), mat);
}
const joint = (parent, x, y, z) => { const g = new T.Group(); g.position.set(x, y, z); parent.add(g); return g; };

export function makePerson(id) {
  const L = LOOK[id], root = new T.Group(), hip = joint(root, 0, 0.84, 0), body = joint(hip, 0, 0, 0), head = joint(body, 0, 0.6, 0), J = { hip, body, head };
  const torso = [[L.top, new T.CylinderGeometry(0.2, 0.17, 0.56, 7).scale(1.12, 1, 0.75).translate(0, 0.3, 0)], [L.legs, 0, 0.02, 0, 0.34, 0.12, 0.23], [L.skin, 0, 0.6, 0, 0.12, 0.1, 0.12]];
  if (L.tie) torso.push([L.tie, 0, 0.36, 0.155, 0.07, 0.34, 0.02]);
  if (L.belt) torso.push([L.belt, 0, 0.07, 0, 0.4, 0.09, 0.29], ['#c9d3d8', 0.2, 0, 0.06, 0.05, 0.16, 0.05]);
  if (L.bag) torso.push([L.bag, -0.25, 0.05, 0, 0.1, 0.24, 0.28], ['#fff4e0', -0.25, 0.2, 0.03, 0.04, 0.1, 0.18]);
  body.add(part(torso));
  const face = [[L.skin, new T.SphereGeometry(0.17, 8, 6).scale(0.94, 1.1, 0.96).translate(0, 0.17, 0)], ['#1d1a22', -0.06, 0.19, 0.155, 0.028, 0.045, 0.02], ['#1d1a22', 0.06, 0.19, 0.155, 0.028, 0.045, 0.02], [L.skin, 0, 0.14, 0.17, 0.035, 0.05, 0.04]];
  if (!L.helmet && !L.cap) face.push([L.hair, new T.SphereGeometry(0.185, 8, 5, 0, 6.3, 0, 1.5).translate(0, 0.19, -0.015)], [L.hair, 0, 0.15, -0.13, 0.28, 0.22, 0.09]);
  else face.push([L.hair, 0, 0.13, -0.12, 0.27, 0.16, 0.1]);
  if (L.long) face.push([L.hair, 0, 0.0, -0.15, 0.27, 0.3, 0.08]);
  if (L.helmet) face.push([L.helmet, new T.SphereGeometry(0.205, 8, 5, 0, 6.3, 0, 1.5).translate(0, 0.21, 0)], [L.helmet, new T.CylinderGeometry(0.25, 0.25, 0.025, 10).translate(0, 0.225, 0.03)]);
  if (L.cap) face.push([L.cap, new T.CylinderGeometry(0.17, 0.19, 0.11, 8).translate(0, 0.31, 0)], ['#22232d', 0, 0.265, 0.19, 0.24, 0.02, 0.15]);
  if (L.phones) face.push([L.phones, -0.185, 0.17, 0, 0.05, 0.13, 0.11], [L.phones, 0.185, 0.17, 0, 0.05, 0.13, 0.11], [L.phones, new T.TorusGeometry(0.195, 0.018, 4, 10, Math.PI).translate(0, 0.19, 0)]);
  if (L.glasses) face.push([L.glasses, 0, 0.195, 0.168, 0.25, 0.018, 0.02], ['#cfe7f5', -0.065, 0.185, 0.17, 0.085, 0.07, 0.01], ['#cfe7f5', 0.065, 0.185, 0.17, 0.085, 0.07, 0.01], ['#1d1a22', -0.065, 0.185, 0.177, 0.03, 0.04, 0.006], ['#1d1a22', 0.065, 0.185, 0.177, 0.03, 0.04, 0.006]);
  head.add(part(face));
  [-1, 1].forEach((s) => {
    const k = s < 0 ? 'L' : 'R', th = (J['leg' + k] = joint(hip, s * 0.095, 0, 0)), sh = (J['shin' + k] = joint(th, 0, -0.42, 0)), up = (J['arm' + k] = joint(body, s * 0.25, 0.5, 0)), lo = (J['fore' + k] = joint(up, 0, -0.27, 0));
    th.add(part([[L.legs, 0, -0.2, 0, 0.145, 0.44, 0.17]])); sh.add(part([[L.legs, 0, -0.17, 0, 0.13, 0.36, 0.15], ['#23202a', 0, -0.38, 0.035, 0.14, 0.08, 0.25]]));
    up.add(part([[L.top, 0, -0.12, 0, 0.115, 0.3, 0.13]])); lo.add(part([[L.skin, 0, -0.12, 0, 0.09, 0.26, 0.1], [L.skin, 0, -0.27, 0, 0.1, 0.09, 0.11]]));
  });
  const cup = part([['#f4f1ea', new T.CylinderGeometry(0.045, 0.035, 0.1, 7).translate(0, -0.28, 0.08)]]); cup.visible = false; J.foreR.add(cup); J.cup = cup;
  const shade = new T.Mesh(new T.CircleGeometry(0.3, 14).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0.28, depthWrite: false })); shade.position.y = 0.035; root.add(shade);
  return { id, root, J };
}

/** Move the joints towards a pose. t is time in seconds, k is how fast to blend. */
export function pose(p, name, t, k) {
  const J = p.J, w = Math.sin(t * 7.5), v = { hip: 0.84, body: 0, head: 0, turn: 0, legL: 0, legR: 0, shinL: 0, shinR: 0, armL: 0.05, armR: 0.05, foreL: -0.15, foreR: -0.15, out: 0.06 };
  if (name === 'walk') Object.assign(v, { hip: 0.84 + Math.abs(w) * 0.03, legL: w * 0.6, legR: -w * 0.6, shinL: Math.max(0, -w) * 0.8, shinR: Math.max(0, w) * 0.8, armL: -w * 0.5, armR: w * 0.5, foreL: -0.4, foreR: -0.4 });
  if (name === 'stand') Object.assign(v, { hip: 0.84 + Math.sin(t * 1.7) * 0.006, turn: Math.sin(t * 0.5) * 0.35 });
  if (name === 'drink') { const s = Math.sin(t * 0.8) > 0.35; Object.assign(v, { armR: s ? -0.7 : -0.35, foreR: s ? -2 : -1.2, head: s ? -0.12 : 0, turn: Math.sin(t * 0.4) * 0.3 }); }
  if (name === 'type') Object.assign(v, { hip: 0.56, legL: -1.5, legR: -1.5, shinL: 1.45, shinR: 1.45, body: 0.08, head: 0.1 + Math.sin(t * 0.9) * 0.04, turn: Math.sin(t * 0.35) * 0.12, armL: -0.62 + Math.sin(t * 11) * 0.025, armR: -0.62 + Math.cos(t * 13) * 0.025, foreL: -0.92, foreR: -0.92, out: -0.08 });
  if (name === 'sit') Object.assign(v, { hip: 0.58, legL: -1.45, legR: -1.45, shinL: 1.3, shinR: 1.3, body: -0.12, turn: Math.sin(t * 0.5) * 0.4, armL: -0.5, armR: -0.5, foreL: -0.6, foreR: -0.6 });
  if (name === 'sleep') Object.assign(v, { hip: 0.56, legL: -1.5, legR: -1.5, shinL: 1.35, shinR: 1.35, body: 0.72 + Math.sin(t * 1.3) * 0.018, head: 0.62, turn: 0.5, armL: -1.75, armR: -1.75, foreL: -0.55, foreR: -0.55, out: 0.12 });
  if (name === 'worry') Object.assign(v, { armL: -2.5, armR: -2.5, foreL: -1.5, foreR: -1.5, out: 0.3, head: 0.15, turn: Math.sin(t * 4) * 0.15 });
  const to = (o, a, x) => { o[a] += (x - o[a]) * k; };
  to(J.hip.position, 'y', v.hip); to(J.body.rotation, 'x', v.body); to(J.head.rotation, 'x', v.head); to(J.head.rotation, 'y', v.turn);
  for (const s of ['L', 'R']) { to(J['leg' + s].rotation, 'x', v['leg' + s]); to(J['shin' + s].rotation, 'x', v['shin' + s]); to(J['arm' + s].rotation, 'x', v['arm' + s]); to(J['fore' + s].rotation, 'x', v['fore' + s]); to(J['arm' + s].rotation, 'z', s === 'L' ? -v.out : v.out); }
  J.cup.visible = name === 'drink';
}

// places to take a break: [stand here first, final place, facing, pose]
const BREAKS = [
  { at: [-12.9, 4.4], to: [-13.4, 4.2], face: -1.57, pose: 'drink' }, { at: [-9, 3.2], to: [-9, 3.4], face: -0.6, pose: 'drink' }, { at: [-11.9, 7.2], to: [-11.9, 7], face: 2, pose: 'drink' },
  { at: [-2.4, 4.6], to: [-0.9, 3.72], face: 0, pose: 'sit' }, { at: [2, 4.6], to: [0.5, 3.72], face: 0, pose: 'sit' },
  { at: [5.4, -8.4], to: [5.2, -9], face: 3.14, pose: 'stand' }, { at: [10.8, 7.2], to: [10.8, 7.5], face: 0, pose: 'stand' }, { at: [5.8, 8.2], to: [5.8, 7.7], face: 3.14, pose: 'stand' },
];
const taken = new Set();

/** Decides what an agent does. Only its state is real; the coffee breaks are there to bring the room to life. */
export class Worker {
  constructor(info, i, world, still) {
    Object.assign(this, makePerson(info.id), { world, still, seat: [DESKS[i][0], DESKS[i][1] - 0.8], door: [DESKS[i][0], DESKS[i][1] - 1.55], mode: 'desk', left: 6 + i * 9 + Math.random() * 12, clock: i * 3.7 });
    this.root.position.set(this.seat[0], 0, this.seat[1]); this.setState(info.state);
  }
  setState(s) { if (s !== this.state) { this.state = s; if (s !== 'ok' && this.mode !== 'desk') this.goDesk(); } }
  route(at, to, face, then) { const p = this.root.position, r = this.world.path(p.x, p.z, at[0], at[1]); this.way = [...(r || []), to]; this.face = face; this.then = then; this.mode = 'walk'; }
  goDesk() { if (this.spot) { taken.delete(this.spot); this.spot = null; } this.route(this.door, this.seat, 0, 'desk'); }
  update(dt, near) {
    this.clock += dt; const p = this.root.position; let name;
    if (this.mode === 'walk') {
      const n = this.way[0], dx = n[0] - p.x, dz = n[1] - p.z, l = Math.hypot(dx, dz), step = 1.35 * dt; name = 'walk';
      if (near) name = 'stand'; else if (l <= step) { p.x = n[0]; p.z = n[1]; this.way.shift(); if (!this.way.length) { this.mode = this.then; this.left = this.mode === 'desk' ? 35 + Math.random() * 45 : 14 + Math.random() * 14; } } else { p.x += (dx / l) * step; p.z += (dz / l) * step; this.aim(Math.atan2(dx, dz), dt); }
    } else {
      name = this.mode === 'break' ? this.spot.pose : this.state === 'late' ? 'sleep' : this.state === 'failed' ? 'worry' : 'type';
      this.aim(this.mode === 'break' ? this.spot.face : this.state === 'failed' ? 3.14 : 0, dt);
      if (this.state === 'ok' && !this.still && !near && (this.left -= dt) < 0) {
        if (this.mode === 'break') this.goDesk(); else { const o = BREAKS.filter((b) => !taken.has(b)); this.spot = o[Math.floor(Math.random() * o.length)]; taken.add(this.spot); this.route(this.spot.at, this.spot.to, this.spot.face, 'break'); }
      }
    }
    if (near && name !== 'sleep' && name !== 'type' && name !== 'sit') this.aim(Math.atan2(near.x - p.x, near.z - p.z), dt);
    this.doing = this.state === 'late' ? 'Asleep at the desk' : this.state === 'failed' ? 'Needs help' : this.mode === 'walk' ? 'Walking' : this.mode === 'break' ? (this.spot.pose === 'drink' ? 'Having a coffee' : 'Taking a break') : 'At the desk';
    pose(this, name, this.clock, this.still ? 1 : Math.min(1, dt * 9));
  }
  aim(a, dt) { let d = a - this.root.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); this.root.rotation.y += d * Math.min(1, dt * 8); }
}
