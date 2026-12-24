// Realistic people: loads the models in web/public/people and moves their skeletons.
// Every bone in those files starts without rotation, so "rotate about X" always means "lean forwards or backwards" for every bone.
import * as T from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { lit } from './surfaces.js';

const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), Q = () => new T.Quaternion(), X = V(1), Y = V(0, 1), Z = V(0, 0, 1), RAD = Math.PI / 180;
const FILES = '3'; // raise when the models change, so browsers fetch them again

export async function loadBody(id) {
  const { scene } = await new GLTFLoader().loadAsync(`people/${id}.glb?v=${FILES}`), B = {}, meshes = [];
  scene.traverse((o) => { if (o.isBone) B[o.name.replace('.', '')] = o; if (o.isSkinnedMesh) meshes.push(o); });
  for (const o of meshes) {
    const m = o.material, kind = m.name; if (m.map) m.map.anisotropy = 4; o.boundingSphere = new T.Sphere(V(0, 0.9, 0), 1.6); lit(m); m.envMapIntensity = kind === 'skin' ? 0.8 : 1;
    if (kind === 'eyebrows' || kind === 'eyelashes') { m.alphaTest = 0.02; m.transparent = true; m.depthWrite = false; }
    if (kind === 'hair') { // solid strands first, then a soft see-through fringe on top, so the hairline has no hard edge
      m.alphaTest = 0.7; m.side = T.DoubleSide; const soft = lit(m.clone()); soft.alphaTest = 0.03; soft.transparent = true; soft.depthWrite = false;
      const f = new T.SkinnedMesh(o.geometry, soft); f.boundingSphere = o.boundingSphere; o.parent.add(f); f.bind(o.skeleton, o.bindMatrix); f.renderOrder = 2;
    }
  }
  scene.updateMatrixWorld(true); const at = (n) => B[n].getWorldPosition(V()), P = {}; for (const n in B) P[n] = at(n);
  const R = { scene, B, P, rest: {}, from: {}, to: {}, fade: 1, name: '', phase: 0, root0: B.root.position.clone() };
  for (const n in B) { R.to[n] = Q(); R.from[n] = Q(); }
  const dir = (a, b) => P[b].clone().sub(P[a]).normalize();
  for (const s of ['L', 'R']) {
    const k = s === 'L' ? 1 : -1, sh = 'upperarm01' + s, el = 'lowerarm01' + s, wr = 'wrist' + s, u = dir(sh, el), f = dir(el, wr), h = dir(wr, 'finger3-1' + s), hang = V(k * 0.13, -1, 0.03).normalize();
    const palm = V().crossVectors(P['finger2-1' + s].clone().sub(P[wr]), P['finger5-1' + s].clone().sub(P[wr])).normalize().multiplyScalar(-k); // points out of the palm
    const hinge = V().crossVectors(u, f).normalize(), qA = Q().setFromUnitVectors(u, hang), qF = Q().setFromUnitVectors(f, hang.clone().applyQuaternion(qA.clone().invert()));
    const hip = 'upperleg01' + s, kn = 'lowerleg01' + s, ft = 'foot' + s, down = V(k * 0.03, -1, 0).normalize(), qT = Q().setFromUnitVectors(dir(hip, kn), down), qS = Q().setFromUnitVectors(dir(kn, ft), down.clone().applyQuaternion(qT.clone().invert()));
    const curl = {}; for (let i = 1; i <= 5; i++) curl[i] = V().crossVectors(dir(`finger${i}-1${s}`, `finger${i}-3${s}`), palm).normalize();
    R[s] = { k, u, f, h, palm, hinge, qA, qF, qT, qS, curl, a: P[sh].distanceTo(P[el]), b: P[el].distanceTo(P[wr]), thigh: P[hip].distanceTo(P[kn]), shin: P[kn].distanceTo(P[ft]), ankle: P[ft].y, ball: P['toe1-1' + s].z - P[ft].z, sole: P['toe1-1' + s].y };
  }
  R.hip = P.upperleg01L.y; return R;
}

/* ---------- helpers ---------- */
const curve = (pts) => (t) => { t = ((t % 1) + 1) % 1; let i = 0; while (i < pts.length - 2 && pts[i + 1][0] <= t) i++; const [a, p] = pts[i], [b, q] = pts[i + 1], m = (k) => { const w = pts.length - 1, u = pts[(k - 1 + w) % w], v = pts[(k + 1) % w || (k + 1 === w ? w : 1)]; let d = v[0] - u[0]; if (d <= 0) d += 1; return (v[1] - u[1]) / d; }, h = b - a, x = (t - a) / h; return (2 * x ** 3 - 3 * x ** 2 + 1) * p + (x ** 3 - 2 * x ** 2 + x) * h * m(i % (pts.length - 1)) + (-2 * x ** 3 + 3 * x ** 2) * q + (x ** 3 - x ** 2) * h * m((i + 1) % (pts.length - 1)); };
// how far the arm hangs forward or back, in degrees, over one full step cycle
const ARM = curve([[0, 14], [0.12, 11], [0.3, -3], [0.5, -19], [0.62, -15], [0.8, 3], [0.92, 13], [1, 14]]);

/* The walk. A foot is planted on the floor and stays there while the body passes over it, then it swings to the next spot.
   Knees and hips follow from where the foot is, so feet never slide. Distances are in metres, one cycle is two steps. */
const mixer = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); }, blend = (a, b, t) => a + (b - a) * t;
const hermite = (a, b, ma, mb, t) => (2 * t ** 3 - 3 * t ** 2 + 1) * a + (t ** 3 - 2 * t ** 2 + t) * ma + (3 * t ** 2 - 2 * t ** 3) * b + (t ** 3 - t ** 2) * mb;
const HEEL = 0.055; // how far the heel sits behind the ankle
/** Length of one cycle at a speed: slow walking takes short steps, faster walking longer ones. */
export const strideOf = (R, v) => { const run = mixer(2.1, 3, v); return R.hip * blend(0.8 + 0.44 * v, 0.95 + 0.43 * v, run); };
/** Where one ankle is, seen from the hip: forward, up from the floor, and how far the toes point down. */
function footAt(S, c, stride, run) {
  const plant = blend(0.61, 0.37, run), front = stride * blend(0.252, 0.15, run), h = S.ankle, BALL = S.ball, up0 = h - S.sole, land = blend(-0.3, -0.08, run), off = blend(0.88, 0.95, run);
  const planted = (u) => { // u: 0 heel lands, 1 toe leaves
    const flat = front - u * plant * stride, down = land * (1 - mixer(0, 0.17, u)), up = off * mixer(0.52, 1.06, u) ** 1.15 / mixer(0.52, 1.06, 1) ** 1.15;
    if (down < -1e-4) { const t = down; return [flat - HEEL + HEEL * Math.cos(t) + h * Math.sin(t), HEEL * Math.sin(-t) + h * Math.cos(t), t]; } // rolls over the heel
    const t = up; return [flat + BALL - BALL * Math.cos(t) + up0 * Math.sin(t), S.sole + BALL * Math.sin(t) + up0 * Math.cos(t), t]; // rolls over the ball of the foot
  };
  if (c < plant) return [...planted(c / plant), c / plant];
  const u = (c - plant) / (1 - plant), A = planted(1), Z1 = planted(0), back = -stride * (1 - plant), e = 0.004, B = planted(1 - e), rate = (1 - plant) / plant / e;
  const lift = blend(0.02, 0.16, run) * Math.sin(Math.PI * Math.min(1, u * 1.15)) ** 2;
  const pitch = u < 0.55 ? hermite(A[2], blend(0.03, 0.2, run), 0.25, -0.35, u / 0.55) : hermite(blend(0.03, 0.2, run), Z1[2], -0.3, 0, (u - 0.55) / 0.45);
  const toe = Math.max(0, pitch), clear = (BALL + 0.065) * Math.sin(toe) + h * Math.cos(pitch) + 0.016 * Math.sin(Math.PI * u); // keeps the toes just off the floor
  return [hermite(A[0], Z1[0], (A[0] - B[0]) * rate * 0.7, back * 0.85, u), blend(A[1], Math.max(clear, hermite(A[1], Z1[1], Math.min(0.32, (A[1] - B[1]) * rate * 0.55), -0.03, u) + lift), mixer(0, 0.22, u)), pitch, -u];
}
/** Height of the hips so that both planted legs can reach: highest when one leg is straight below, lowest between steps. */
function hipHeight(S, R, stride, run) {
  const L = S.thigh + S.shin, tall = S.ankle + L * 0.986, f = footAt(S, 0, stride, 0), low = f[1] + Math.sqrt(Math.max(0.1, (L * 0.989) ** 2 - f[0] ** 2)), wave = Math.cos((R.phase - 0.025) * 4 * Math.PI);
  return blend(low + (tall - low) * (0.5 - 0.5 * wave) ** 0.85, tall - 0.075 - 0.032 * Math.cos((R.phase - 0.18) * 4 * Math.PI), run);
}
const q1 = Q(), q2 = Q(), q3 = Q(), m1 = new T.Matrix4(), m2 = new T.Matrix4(), va = V(), vb = V(), vc = V();
const turn = (q, axis, a) => q.multiply(q3.setFromAxisAngle(axis, a));
/** Rotation that carries one pair of directions onto another. */
function frame(out, a0, b0, a1, b1) { m1.makeBasis(a0, b0, va.crossVectors(a0, b0).normalize().clone()); m2.makeBasis(a1, b1, va.crossVectors(a1, b1).normalize().clone()); return out.setFromRotationMatrix(m2.multiply(m1.transpose())); }

/** What each pose looks like. Hands are places in metres: [out to the side, height, forward], palm direction, finger direction. */
function shape(R, name, t, amp) {
  const o = { lean: 0, twist: 0, sway: 0, nod: 0, look: 0, tilt: 0, hip: null, legs: null, hands: null, curl: 0.32 }, breathe = Math.sin(t * 1.5) * 0.008, still = R.P.wristL.y;
  if (name === 'walk') { const c = Math.cos(R.phase * 6.2832), s = Math.sin(R.phase * 6.2832); Object.assign(o, { lean: 0.035 + 0.1 * Math.max(0, amp - 1.1), twist: -c * 0.055 * amp, sway: s * 0.022, list: s * 0.035, nod: -0.02, curl: 0.42 + 0.4 * Math.max(0, amp - 1.1) }); }
  if (name === 'stand') Object.assign(o, { lean: breathe, look: Math.sin(t * 0.5) * 0.3 * Math.sin(t * 0.13), tilt: Math.sin(t * 0.31) * 0.03, sway: Math.sin(t * 0.37) * 0.012 });
  if (name === 'drink') { const s = 0.5 + 0.5 * Math.tanh(Math.sin(t * 0.8) * 5 - 2), y = R.P.head.y; Object.assign(o, { lean: breathe, look: Math.sin(t * 0.4) * 0.25 * (1 - s), nod: -0.12 * s, hands: { R: [[0.13 - 0.04 * s, y - 0.3 + 0.24 * s, 0.27 - 0.08 * s], [1, 0, 0.1], [0.3, 0.35 + 0.2 * s, 0.9]] }, curl: 0.75, cup: s }); }
  if (name === 'type') { const a = Math.sin(t * 9) * 0.006 * (Math.sin(t * 0.9) > -0.6), b = Math.cos(t * 11) * 0.006 * (Math.sin(t * 0.9) > -0.6); Object.assign(o, { hip: 0.62, lean: 0.1 + breathe, nod: 0.12 + Math.sin(t * 0.7) * 0.05, look: -0.14 + Math.sin(t * 0.35) * 0.16, hands: { L: [[0.13, 0.855 + a, 0.45], [0, -1, 0.05], [-0.2, -0.12, 1]], R: [[0.13, 0.855 + b, 0.45], [0, -1, 0.05], [-0.2, -0.12, 1]] }, curl: 0.5 + a * 20, legs: [0.12, 0.06] }); }
  if (name === 'sit') Object.assign(o, { hip: 0.625, lean: -0.13 + breathe, nod: 0.1, look: Math.sin(t * 0.5) * 0.4, hands: { L: [[0.13, 0.735, 0.3], [0.1, -1, 0], [-0.25, -0.1, 1]], R: [[0.13, 0.735, 0.27], [0.1, -1, 0], [-0.25, -0.1, 1]] }, legs: [0.05, 0.28] });
  if (name === 'sleep') Object.assign(o, { hip: 0.62, lean: 0.86 + Math.sin(t * 1.2) * 0.012, nod: 0.5, look: 0.55, tilt: 0.25, hands: { L: [[0.02, 0.815, 0.66], [0, -1, 0], [-1, 0, 0.25]], R: [[-0.02, 0.825, 0.56], [0, -1, 0], [-1, 0, 0.25]] }, curl: 0.3, legs: [0.02, 0.1], wide: 0.9 });
  if (name === 'worry') { const y = R.P.head.y + 0.1; Object.assign(o, { nod: 0.1, look: Math.sin(t * 3) * 0.12, hands: { L: [[0.13, y, 0.05], [-1, 0, 0.1], [-0.2, 1, -0.2]], R: [[0.13, y, 0.05], [-1, 0, 0.1], [-0.2, 1, -0.2]] }, curl: 0.4, wide: 1.4 }); }
  return o;
}

/** Works out every joint for a pose, then blends from the pose before it. t: seconds, k: blend step, amp: how brisk the walk is. */
export function poseBody(p, name, t, k, amp = 1) {
  const R = p.R, { B, P, to } = R, o = shape(R, name, t, amp);
  if (R.name !== name) { for (const n in B) R.from[n].copy(B[n].quaternion); R.drop0 = B.root.position.clone(); R.fade = R.name ? 0 : 1; R.name = name; }
  R.fade = k >= 1 ? 1 : Math.min(1, R.fade + k / 2.6); const e = R.fade * R.fade * (3 - 2 * R.fade);
  for (const n in B) to[n].identity();
  // legs
  const walk = name === 'walk', v = p.v || 1.2, run = walk ? mixer(2.1, 3, v) : 0, stride = walk ? strideOf(R, v) : 0, yaw = walk ? -o.twist * 0.8 : 0; let drop = 0;
  if (walk) drop = hipHeight(R.L, R, stride, run);
  for (const s of ['L', 'R']) {
    const S = R[s], i = s === 'L' ? 0 : 1; let hip = 0.02, knee = 0.04, pitch = 0, toes = 0, out = 0;
    if (walk) {
      const c = (((R.phase + (i ? 0.5 : 0)) % 1) + 1) % 1, [z, y, tip, on] = footAt(S, c, stride, run), dz = z + S.k * 0.1 * Math.sin(yaw), dy = drop - y, a = S.thigh, b2 = S.shin, full = (a + b2) * 0.997, ease = (a + b2) * 0.007, far = Math.hypot(dz, dy), d = far < full - ease ? far : full - ease * Math.exp(-(far - full + ease) / ease); // never snaps straight
      hip = Math.atan2(dz, dy) + Math.acos(Math.max(-1, Math.min(1, (a * a + d * d - b2 * b2) / (2 * a * d)))); knee = Math.PI - Math.acos(Math.max(-1, Math.min(1, (a * a + b2 * b2 - d * d) / (2 * a * b2)))); pitch = tip;
      toes = Math.max(0, tip) * (on >= 0 ? 1 : 1 - mixer(0, 0.3, -on)); out = -(R.P['upperleg01' + s].x * S.k - 0.048) / (a + b2) - 0.03;
    } else if (o.hip) { const lean = o.legs[i]; hip = Math.acos(Math.max(-1, Math.min(1, (o.hip - S.ankle - S.shin * Math.cos(lean)) / S.thigh))); knee = hip + lean * (i ? -1 : 1) * -0.6; out = 0.09; }
    else { out = -0.035; drop = Math.max(drop, S.thigh * Math.cos(hip) + S.shin * Math.cos(hip - knee) + S.ankle); }
    to['upperleg01' + s].setFromAxisAngle(Y, -yaw).multiply(q1.setFromAxisAngle(Z, S.k * out)).multiply(q1.setFromAxisAngle(X, -hip)).multiply(S.qT);
    q2.copy(S.qT).invert(); to['lowerleg01' + s].copy(q2).multiply(q1.setFromAxisAngle(X, knee)).multiply(S.qT).multiply(S.qS);
    q2.copy(S.qT).multiply(S.qS).invert(); to['foot' + s].copy(q2).multiply(q1.setFromAxisAngle(X, hip - knee)).multiply(q1.setFromAxisAngle(Z, -S.k * out)).multiply(q1.setFromAxisAngle(X, pitch));
    to['toe1-1' + s].setFromAxisAngle(X, -toes);
  }
  const hipY = o.hip || drop, rx = R.root0.x + o.sway, ry = R.root0.y + hipY - R.hip;
  // back, neck and head
  turn(to.root, Y, yaw);
  for (const [n, w] of [['spine05', 0.3], ['spine03', 0.36], ['spine01', 0.34]]) { turn(to[n], X, o.lean * w); if (o.list) turn(to[n], Z, o.list * w); turn(to[n], Y, o.twist * w * (name === 'walk' ? 2.2 : 1)); }
  for (const [n, w] of [['neck01', 0.42], ['head', 0.58]]) { turn(to[n], Y, (o.look - (name === 'walk' ? o.twist * 1.4 : 0)) * w); turn(to[n], X, o.nod * w); turn(to[n], Z, o.tilt * w); }
  const dart = Math.floor(t * 0.7 + (R.root0.x + P.head.y) * 9), gaze = (Math.sin(dart * 12.9898) * 43758.5453) % 1; turn(to.eyeL, Y, gaze * 0.12); turn(to.eyeR, Y, gaze * 0.12);
  // arms
  const spine = q1.copy(to.root).multiply(to.spine05).multiply(to.spine03).multiply(to.spine01).clone(), base = V(rx, ry, R.root0.z); let hand = null;
  const chest = P.spine01.clone().sub(P.spine03).applyQuaternion(q2.copy(to.root).multiply(to.spine05).multiply(to.spine03)).add(P.spine03.clone().sub(P.spine05).applyQuaternion(q2.copy(to.root).multiply(to.spine05))).add(P.spine05.clone().sub(P.root).applyQuaternion(to.root)).add(base);
  for (const s of ['L', 'R']) {
    const S = R[s], up = 'upperarm01' + s, lo = 'lowerarm01' + s, wr = 'wrist' + s, h = o.hands && o.hands[s];
    if (h) { // reach for a point: two bones and a bent elbow
      const [pt, palm, fingers] = h, target = V(S.k * pt[0], pt[1], pt[2]), sh = P[up].clone().sub(P.spine01).applyQuaternion(spine).add(chest), d = target.clone().sub(sh), L = Math.min(d.length(), (S.a + S.b) * 0.995); d.normalize();
      const pole = V(S.k * (o.wide || 0.35), -1, -0.35).addScaledVector(d, -V(S.k * (o.wide || 0.35), -1, -0.35).dot(d)).normalize(), c = (S.a * S.a + L * L - S.b * S.b) / (2 * S.a * L), u = d.clone().multiplyScalar(c).addScaledVector(pole, Math.sqrt(Math.max(0, 1 - c * c))).normalize();
      const wrist = sh.clone().addScaledVector(d, L), f = wrist.clone().sub(sh.clone().addScaledVector(u, S.a)).normalize(), hinge = V().crossVectors(u, f).normalize();
      const w1 = frame(Q(), S.u, S.hinge, u, hinge), w2 = frame(Q(), S.f, S.hinge, f, hinge), fd = V(S.k * fingers[0], fingers[1], fingers[2]).normalize(), pl = V(S.k * palm[0], palm[1], palm[2]); if (s === 'R' && name === 'drink') pl.x = -S.k; pl.addScaledVector(fd, -pl.dot(fd)).normalize();
      const w3 = frame(Q(), S.h, S.palm.clone().addScaledVector(S.h, -S.palm.dot(S.h)).normalize(), fd, pl);
      to[up].copy(q2.copy(spine).invert()).multiply(w1); to[lo].copy(q2.copy(w1).invert()).multiply(w2);
      // share the forearm's twist between elbow and wrist, as real arms do
      const rel = w2.clone().invert().multiply(w3), tw = Q().set(S.f.x * vb.set(rel.x, rel.y, rel.z).dot(S.f), S.f.y * vb.dot(S.f), S.f.z * vb.dot(S.f), rel.w).normalize(), half = Q().slerp(tw, 0.55);
      to['lowerarm02' + s].copy(half); to[wr].copy(half.clone().invert()).multiply(rel);
      if (name === 'drink') hand = wrist.clone().addScaledVector(fd, 0.085).addScaledVector(pl, 0.052);
    } else {
      const ph = R.phase + (s === 'L' ? 0.5 : 0), sw = name === 'walk' ? ARM(ph + 0.02) * RAD * amp : -0.02, bend = name === 'walk' ? 0.2 + 0.5 * Math.max(0, sw) + (amp - 1) * 1.3 : 0.2;
      to[up].copy(q2.setFromAxisAngle(X, -sw)).multiply(S.qA); q2.copy(S.qA).invert(); to[lo].copy(q2).multiply(q3.setFromAxisAngle(X, -bend)).multiply(S.qA).multiply(S.qF);
      turn(to['lowerarm02' + s], S.f, S.k * 0.12); turn(to[wr], S.f, S.k * 0.08); // palms towards the thighs
    }
    for (let i = 1; i <= 5; i++) for (let j = 1; j <= 3; j++) { const n = `finger${i}-${j}${s}`; if (B[n]) turn(to[n], S.curl[i], o.curl * (i === 1 ? 0.35 : 0.75 + i * 0.05)); }
  }
  for (const n in B) B[n].quaternion.slerpQuaternions(R.from[n], to[n], e);
  B.root.position.set(rx, ry, R.root0.z); if (e < 1 && R.drop0) B.root.position.lerpVectors(R.drop0, vc.set(rx, ry, R.root0.z), e);
  if (p.cup) { p.cup.visible = !!hand && e > 0.6; if (hand) p.cup.position.copy(hand); }
}
