// The staff: who they are, what they do and where they go. Real models come from bodies.js; the simple bodies drawn here
// show for the first moment and stay if a model cannot load.
import * as T from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { loadBody, poseBody, strideOf } from './bodies.js';
import { lit, loft, softDot } from './surfaces.js';
import { DESKS } from './world.js';

const LOOK = {
  a1: { skin: '#b87c58', hair: '#1f1613', top: '#a8523f', legs: '#2c3444', shoe: '#2a211c', beard: true, card: true },
  a2: { skin: '#dba583', hair: '#5a3823', top: '#b98a35', legs: '#3a3f3c', shoe: '#4a3426', rolled: true, build: 1.06 },
  a3: { skin: '#87563c', hair: '#120f12', top: '#3f7396', legs: '#26262e', shoe: '#e6e2da', phones: '#d9d7d2', long: true, slim: true },
  a4: { skin: '#ecc3a4', hair: '#8f4526', top: '#6d5c93', legs: '#2b2d38', shoe: '#1d1b1f', glasses: '#1b1b20', jacket: '#383c48', slim: true, bun: true },
  you: { skin: '#b87c58', hair: '#17110f', top: '#dfe3e8', legs: '#2d3a52', shoe: '#5a3d2a', rolled: true },
};
let skinMat; const mat = () => (skinMat ??= lit(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.72 })));
const smooth = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const dark = (c, k) => '#' + new T.Color(c).multiplyScalar(k).getHexString();
function part(list) { // [color, geometry, optional function that tints each point]
  const c = new T.Color();
  return new T.Mesh(mergeGeometries(list.map(([color, geo, tint]) => {
    const g = geo.index ? geo.toNonIndexed() : geo; g.deleteAttribute('uv'); c.set(color); const P = g.attributes.position, col = new Float32Array(P.count * 3);
    for (let i = 0; i < P.count; i++) { const k = tint ? tint(P.getX(i), P.getY(i), P.getZ(i)) : 1; Array.isArray(k) ? col.set([c.r * k[0], c.g * k[1], c.b * k[2]], i * 3) : col.set([c.r * k, c.g * k, c.b * k], i * 3); } g.setAttribute('color', new T.BufferAttribute(col, 3)); return g;
  })), mat());
}
const joint = (parent, x, y, z) => { const g = new T.Group(); g.position.set(x, y, z); parent.add(g); return g; };
const oval = (a, b, c, x, y, z, n = 14) => new T.SphereGeometry(1, n, Math.round(n * 0.75)).scale(a, b, c).translate(x, y, z);

/* The head is a ball pushed into shape: narrower jaw, brow, eye hollows, nose and chin. Hair uses the same shape, a little larger, so it always fits. */
function headShape(grow = 0, keep) {
  const g = new T.SphereGeometry(1, 40, 32), P = g.attributes.position, v = new T.Vector3(), bump = (x, y, a, b, sx, sy) => Math.exp(-(((x - a) / sx) ** 2) - ((y - b) / sy) ** 2);
  for (let i = 0; i < P.count; i++) {
    v.fromBufferAttribute(P, i); const ux = v.x, uy = v.y, uz = v.z, front = smooth(0, 0.75, uz), jaw = smooth(0.05, -0.95, uy);
    let x = ux * 0.078 * (1 - jaw * 0.36), y = uy * 0.118, z = uz * 0.098 * (1 - jaw * (uz < 0 ? 0.42 : 0.1)) + jaw * 0.012 * front;
    if (uz < 0) { z *= 1 + smooth(-0.3, 0.5, uy) * 0.1; }
    const X = x / 0.078, Y = y / 0.118, ax = Math.abs(X);
    if (uz > 0) z += front * (0.021 * bump(ax, Y, 0, -0.13, 0.15, 0.11) + 0.012 * bump(ax, Y, 0, 0.04, 0.11, 0.2) + 0.005 * bump(ax, Y, 0.36, 0.24, 0.32, 0.08) - 0.0085 * bump(ax, Y, 0.42, 0.06, 0.2, 0.1) + 0.004 * bump(ax, Y, 0.55, -0.17, 0.22, 0.17) + 0.005 * bump(ax, Y, 0, -0.42, 0.28, 0.07) - 0.004 * bump(ax, Y, 0, -0.6, 0.3, 0.05) + 0.007 * bump(ax, Y, 0, -0.84, 0.25, 0.13));
    if (grow || keep) { const k = keep ? keep(X, Y, uz) : 1, out = -0.006 + (grow + 0.006) * k; const l = Math.hypot(ux, uy, uz) || 1; x += (ux / l) * out; y += (uy / l) * out; z += (uz / l) * out; }
    P.setXYZ(i, x, y, z);
  }
  g.computeVertexNormals(); return g.translate(0, 0.135, 0.012);
}
const strands = (x, y, z) => 0.8 + 0.32 * Math.abs(Math.sin(Math.atan2(x, z + 0.02) * 23 + Math.sin(y * 40) * 0.7)) + y * 0.5;

export function makePerson(id) {
  const L = LOOK[id], w = (L.build || 1) * (L.slim ? 0.9 : 1), coat = L.jacket || L.top, root = new T.Group(), hip = joint(root, 0, 0.84, 0), body = joint(hip, 0, 0, 0), head = joint(body, 0, 0.6, 0), J = { hip, body, head };
  // clothes: soft folds are only darker lines, which reads well at this size
  const fold = (x, y, z) => 0.95 + 0.06 * Math.sin(y * 46 + x * 14) * Math.sin(y * 17 - z * 20 + 1), sh = L.slim ? 0.168 : 0.19;
  const torso = [
    [coat, loft([[-0.03, 0.155 * w, 0.112], [0.02, 0.16 * w, 0.118], [0.12, (L.slim ? 0.132 : 0.152) * w, 0.106], [0.24, 0.155 * w, 0.118, 0, 0.004], [0.36, 0.172 * w, 0.126, 0, 0.006], [0.45, sh * w, 0.112, 0, 0], [0.5, 0.17 * w, 0.092, 0, -0.006], [0.535, 0.11 * w, 0.074, 0, -0.01], [0.56, 0.066, 0.062, 0, -0.008]], 26, 0.86), fold],
    [L.legs, loft([[-0.12, 0.13 * w, 0.1], [-0.06, 0.158 * w, 0.116], [0.0, 0.152 * w, 0.11]], 22, 0.9)], ['#241c18', loft([[-0.022, 0.157 * w, 0.1155], [0.006, 0.157 * w, 0.1155]], 22, 0.9)],
    [L.skin, loft([[0.5, 0.056, 0.058, 0, -0.01], [0.57, 0.05, 0.053, 0, -0.003], [0.66, 0.051, 0.056, 0, 0.004]], 16)],
  ];
  if (L.jacket) torso.push([L.top, loft([[0.22, 0.008, 0.03, 0, 0.094], [0.34, 0.034, 0.03, 0, 0.107], [0.44, 0.05, 0.034, 0, 0.092], [0.52, 0.054, 0.034, 0, 0.06]], 12)], ...[-1, 1].map((k) => [dark(L.jacket, 0.72), new T.BoxGeometry(0.03, 0.27, 0.012).rotateZ(k * -0.2).rotateX(-0.12).translate(k * 0.05, 0.38, 0.126)]));
  else torso.push(...[-1, 1].map((k) => [dark(coat, 1.12), new T.BoxGeometry(0.058, 0.026, 0.014).rotateZ(k * 0.55).rotateX(-0.45).translate(k * 0.036, 0.548, 0.054)]), ...[0.14, 0.24, 0.34, 0.43].map((y) => ['#efe9df', oval(0.006, 0.006, 0.004, 0, y, y > 0.4 ? 0.117 : y > 0.3 ? 0.132 : y > 0.2 ? 0.123 : 0.108, 6)]));
  if (L.card) torso.push(['#2f5f8f', new T.BoxGeometry(0.008, 0.25, 0.004).rotateZ(0.2).translate(-0.04, 0.42, 0.13)], ['#2f5f8f', new T.BoxGeometry(0.008, 0.25, 0.004).rotateZ(-0.2).translate(0.04, 0.42, 0.13)], ['#f1efe9', new T.BoxGeometry(0.06, 0.085, 0.005).translate(0, 0.25, 0.14)], ['#a8523f', new T.BoxGeometry(0.06, 0.02, 0.006).translate(0, 0.28, 0.14)]);
  body.add(part(torso));

  // face
  const lips = (x, y, z) => { const Y = (y - 0.135) / 0.118, X = Math.abs(x) / 0.078, f = z > 0.06 ? 1 : 0, m = f * Math.exp(-((X / 0.27) ** 4) - ((Y + 0.43) / 0.075) ** 2), ch = f * Math.exp(-(((X - 0.6) / 0.25) ** 2) - ((Y + 0.2) / 0.2) ** 2), eye = f * Math.exp(-(((X - 0.42) / 0.2) ** 2) - ((Y - 0.1) / 0.13) ** 2), b = L.beard ? smooth(-0.2, -0.42, Y - X * 0.16) * (1 - m) * smooth(-0.02, 0.03, z) * 0.62 : 0; return [1 - m * 0.2 - eye * 0.16 - b, 1 - m * 0.55 - ch * 0.08 - eye * 0.2 - b, 1 - m * 0.48 - ch * 0.07 - eye * 0.18 - b]; };
  const face = [[L.skin, headShape(), lips]];
  for (const k of [-1, 1]) {
    face.push(['#f3efea', oval(0.0135, 0.0088, 0.009, k * 0.033, 0.1465, 0.0935, 14)], [id === 'a4' ? '#4a7a6a' : '#3a2418', oval(0.0066, 0.0068, 0.004, k * 0.0325, 0.1465, 0.1003, 12)], ['#0b0909', oval(0.0032, 0.0034, 0.0025, k * 0.0325, 0.1465, 0.1028, 8)], [L.skin, oval(0.0155, 0.0062, 0.0095, k * 0.033, 0.1545, 0.0945, 12), () => 0.8], ['#1a1210', oval(0.0145, 0.0014, 0.003, k * 0.033, 0.1518, 0.1025, 8)],
      [dark(L.hair, 0.8), new T.CapsuleGeometry(0.0033, 0.024, 3, 6).rotateZ(1.5708 - k * 0.12).rotateY(k * 0.28).translate(k * 0.034, 0.1685, 0.104)], [L.skin, oval(0.009, 0.027, 0.016, k * 0.079, 0.138, 0.008, 12).rotateY(0), () => [0.96, 0.88, 0.86]], ['#3a1f18', oval(0.0032, 0.0022, 0.002, k * 0.0075, 0.1085, 0.1205, 6)]);
  }
  // hair: grows out above the hairline and hides under the skin below it
  const line = (X, Y, uz) => { const f = smooth(-0.15, 0.55, uz), low = L.long || L.bun ? -0.45 : -0.32, edge = low * (1 - f) + (0.55 - Math.abs(X) * 0.16 + (L.slim ? Math.abs(X - 0.25) * 0.12 : Math.sin(X * 5) * 0.03)) * f; return smooth(edge - 0.05, edge + 0.14, Y) * (0.72 + 0.28 * smooth(0.1, 0.9, Y)); };
  face.push([L.hair, headShape(L.slim ? 0.021 : 0.018, line), strands]);
  if (L.long) face.push([L.hair, loft([[-0.14, 0.05, 0.016, 0, -0.082], [-0.1, 0.082, 0.028, 0, -0.082], [0, 0.092, 0.036, 0, -0.074], [0.1, 0.09, 0.05, 0, -0.054], [0.17, 0.082, 0.05, 0, -0.04]], 20), strands], ...[-1, 1].map((k) => [L.hair, loft([[-0.09, 0.012, 0.018, k * 0.082, -0.01], [0, 0.02, 0.032, k * 0.088, -0.018], [0.1, 0.018, 0.036, k * 0.082, -0.012], [0.19, 0.01, 0.03, k * 0.07, 0]], 12), strands]));
  if (L.bun) face.push([L.hair, oval(0.042, 0.04, 0.036, 0, 0.215, -0.105, 18), strands]);
  if (L.phones) face.push(...[-1, 1].flatMap((k) => [[L.phones, oval(0.017, 0.042, 0.036, k * 0.103, 0.138, 0.004, 16)], ['#2a2a2e', oval(0.013, 0.036, 0.031, k * 0.093, 0.138, 0.004, 14)]]), [L.phones, new T.TorusGeometry(0.106, 0.0085, 8, 28, Math.PI).scale(1, 1.22, 1.5).translate(0, 0.15, 0.0)]);
  if (L.glasses) for (const k of [-1, 1]) face.push([L.glasses, new T.TorusGeometry(0.021, 0.0021, 6, 24).scale(1.08, 0.9, 1).translate(k * 0.034, 0.146, 0.112)], [L.glasses, new T.BoxGeometry(0.003, 0.004, 0.105).rotateY(k * 0.2).translate(k * 0.069, 0.15, 0.06)], [L.glasses, new T.BoxGeometry(0.012, 0.003, 0.003).translate(k * 0.006, 0.15, 0.114)]);
  head.add(part(face)); head.scale.setScalar(1.05);

  [-1, 1].forEach((s) => {
    const k = s < 0 ? 'L' : 'R', th = (J['leg' + k] = joint(hip, s * 0.085 * w, 0, 0)), shin = (J['shin' + k] = joint(th, 0, -0.42, 0)), up = (J['arm' + k] = joint(body, s * (L.slim ? 0.176 : 0.2) * w, 0.47, 0)), lo = (J['fore' + k] = joint(up, 0, -0.27, 0));
    th.add(part([[L.legs, loft([[0.05, 0.06, 0.09], [0.0, 0.082 * w, 0.102], [-0.14, 0.08 * w, 0.092], [-0.32, 0.062, 0.068, 0, 0.002], [-0.42, 0.057, 0.063, 0, 0.004], [-0.465, 0.045, 0.05, 0, 0.002]], 18), fold]]));
    shin.add(part([[L.legs, loft([[0.05, 0.045, 0.048, 0, 0.004], [0, 0.057, 0.062, 0, 0.003], [-0.12, 0.057, 0.063, 0, -0.008], [-0.28, 0.049, 0.053, 0, -0.004], [-0.372, 0.052, 0.06, 0, 0]], 18), fold],
      [L.shoe, loft([[-0.335, 0.036, 0.045, 0, 0], [-0.365, 0.043, 0.075, 0, 0.024], [-0.39, 0.046, 0.118, 0, 0.05], [-0.408, 0.047, 0.127, 0, 0.055]], 20, 0.85)], ['#1a1715', loft([[-0.405, 0.049, 0.13, 0, 0.055], [-0.42, 0.049, 0.13, 0, 0.055]], 20, 0.85)]]));
    up.add(part([[coat, loft([[0.052, 0.03, 0.034, -s * 0.024, 0], [0.03, 0.054, 0.055, -s * 0.012, 0], [-0.02, 0.058, 0.06], [-0.13, 0.05, 0.053], [-0.25, 0.043, 0.046], [-0.3, 0.036, 0.038]], 16), fold]]));
    const skin = L.skin, arm = L.rolled ? [[coat, loft([[0.035, 0.036, 0.038], [0, 0.044, 0.046], [-0.05, 0.047, 0.048], [-0.058, 0.044, 0.045]], 16), fold], [skin, loft([[-0.04, 0.038, 0.04], [-0.12, 0.034, 0.036], [-0.225, 0.025, 0.029]], 14)]] : [[coat, loft([[0.035, 0.036, 0.038], [0, 0.043, 0.046], [-0.12, 0.039, 0.041], [-0.21, 0.034, 0.037], [-0.222, 0.031, 0.034]], 16), fold], [skin, loft([[-0.2, 0.024, 0.028], [-0.235, 0.024, 0.029]], 12)]];
    arm.push([skin, loft([[-0.222, 0.021, 0.027], [-0.25, 0.019, 0.038], [-0.29, 0.017, 0.042], [-0.312, 0.014, 0.039]], 14, 0.85)], [skin, new T.CapsuleGeometry(0.0098, 0.042, 3, 8).rotateX(-0.55).translate(-s * 0.004, -0.272, 0.047)]);
    for (let f = 0; f < 4; f++) arm.push([skin, new T.CapsuleGeometry(0.0088 - (f === 3 ? 0.0012 : 0), [0.05, 0.057, 0.053, 0.04][f], 3, 8).rotateZ(-s * 0.2).translate(-s * 0.007, -0.335 - (f === 1 ? 0.004 : f === 3 ? -0.007 : 0), 0.029 - f * 0.0192), () => [0.98, 0.94, 0.93]]);
    lo.add(part(arm));
  });
  const cup = part([['#ece8e0', loft([[-0.045, 0.03, 0.03], [-0.04, 0.034, 0.034], [0.045, 0.04, 0.04], [0.047, 0.036, 0.036], [0.03, 0.034, 0.034]], 20)], ['#3a2216', new T.CylinderGeometry(0.034, 0.034, 0.004, 18).translate(0, 0.034, 0)]]); cup.visible = false; cup.position.set(-0.02, -0.29, 0.066); J.foreR.add(cup); J.cup = cup;
  const shade = new T.Mesh(new T.CircleGeometry(0.46, 24).rotateX(-Math.PI / 2), (makePerson.shade ??= new T.MeshBasicMaterial({ map: softDot(), transparent: true, depthWrite: false }))); shade.position.y = 0.032; root.add(shade);
  return { id, root, J, phase: 0, v: PACE };
}
/** Swaps the simple body for the realistic one once it has loaded. */
export function dress(p) {
  return loadBody(p.id).then((R) => { p.J.hip.visible = false; p.cup = new T.Mesh(p.J.cup.geometry, p.J.cup.material); p.cup.visible = false; p.root.add(R.scene, p.cup); p.J = { ...p.J, head: R.B.head }; p.R = R; }).catch((e) => console.warn('Using the simple body for ' + p.id + ':', e.message));
}
/** Moves the step cycle on by the distance walked, so feet do not slide. */
export function stepOn(p, metres) { p.phase += metres / (p.R ? strideOf(p.R, p.v) : 1.3); }

/** Move the joints towards a pose. t is time in seconds, k is how fast to blend. */
export function pose(p, name, t, k, amp = 1) {
  if (p.R) { p.R.phase = p.phase; return poseBody(p, name, t, k, amp); }
  const J = p.J, w = Math.sin(p.phase * 6.2832), v = { hip: 0.84, body: 0, head: 0, turn: 0, legL: 0, legR: 0, shinL: 0, shinR: 0, armL: 0.05, armR: 0.05, foreL: -0.15, foreR: -0.15, out: 0.06 };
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
  J.cup.visible = name === 'drink'; J.cup.rotation.x = -(J.armR.rotation.x + J.foreR.rotation.x + J.body.rotation.x); // the cup stays level
}

// places to take a break: [stand here first, final place, facing, pose]
const BREAKS = [
  { at: [-12.9, 4.4], to: [-13.4, 4.2], face: -1.57, pose: 'drink' }, { at: [-9, 3.2], to: [-9, 3.4], face: -0.6, pose: 'drink' }, { at: [-11.9, 7.2], to: [-11.9, 7], face: 2, pose: 'drink' },
  { at: [-2.4, 4.6], to: [-0.9, 3.72], face: 0, pose: 'sit' }, { at: [2, 4.6], to: [0.5, 3.72], face: 0, pose: 'sit' },
  { at: [5.4, -8.4], to: [5.2, -9], face: 3.14, pose: 'stand' }, { at: [10.8, 7.2], to: [10.8, 7.5], face: 0, pose: 'stand' }, { at: [5.8, 8.2], to: [5.8, 7.7], face: 3.14, pose: 'stand' },
];
const taken = new Set();
export const PACE = 1.2, TOP = 1.8; // walking speeds in metres a second: the agents, and you with the joystick pushed right out

/** Decides what an agent does. Only its state is real; the coffee breaks are there to bring the room to life. */
export class Worker {
  constructor(info, i, world, still) {
    Object.assign(this, makePerson(info.id), { world, still, seat: [DESKS[i][0], DESKS[i][1] - 0.8], door: [DESKS[i][0], DESKS[i][1] - 1.55], mode: 'desk', left: 6 + i * 9 + Math.random() * 12, clock: i * 3.7 });
    this.root.position.set(this.seat[0], 0, this.seat[1]); this.setState(info.state); dress(this);
  }
  setState(s) { if (s !== this.state) { this.state = s; if (s !== 'ok' && this.mode !== 'desk') this.goDesk(); } }
  route(at, to, face, then) { const p = this.root.position, r = this.world.path(p.x, p.z, at[0], at[1]); this.way = [...(r || []), to]; this.face = face; this.then = then; this.mode = 'walk'; }
  goDesk() { if (this.spot) { taken.delete(this.spot); this.spot = null; } this.route(this.door, this.seat, 0, 'desk'); }
  update(dt, near) {
    this.clock += dt; const p = this.root.position; let name;
    if (this.mode === 'walk') {
      const n = this.way[0], dx = n[0] - p.x, dz = n[1] - p.z, l = Math.hypot(dx, dz), step = PACE * dt; name = 'walk';
      if (near) name = 'stand'; else if (l <= step) { p.x = n[0]; p.z = n[1]; this.way.shift(); if (!this.way.length) { this.mode = this.then; this.left = this.mode === 'desk' ? 35 + Math.random() * 45 : 14 + Math.random() * 14; } } else { p.x += (dx / l) * step; p.z += (dz / l) * step; stepOn(this, step); this.aim(Math.atan2(dx, dz), dt); }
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
