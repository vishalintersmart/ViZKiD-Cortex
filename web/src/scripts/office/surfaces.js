// What things are made of: wood, cloth, plaster, metal and so on. Every texture is painted here in code, so nothing is downloaded.
import * as T from 'three';

let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const S = 512;
function canvas(w, h, paint) { const c = document.createElement('canvas'); c.width = w; c.height = h; paint(c.getContext('2d'), w, h); return c; }
function tex(c, repeat = true) { const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; if (repeat) t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; return t; }
/** Soft cloudy noise that repeats without a seam. */
function clouds(n, cells, amp) {
  const g = Array.from({ length: cells * cells }, rnd), out = new Float32Array(n * n), s = (t) => t * t * (3 - 2 * t);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const u = (x / n) * cells, v = (y / n) * cells, i = u | 0, j = v | 0, a = s(u - i), b = s(v - j), k = (p, q) => g[(q % cells) * cells + (p % cells)]; out[y * n + x] = ((k(i, j) * (1 - a) + k(i + 1, j) * a) * (1 - b) + (k(i, j + 1) * (1 - a) + k(i + 1, j + 1) * a) * b - 0.5) * amp; }
  return out;
}
function noise(base, layers, grain) { // a near-white picture that darkens the color it is laid over
  const l = layers.map(([c, a]) => clouds(S, c, a));
  return canvas(S, S, (g) => { const im = g.createImageData(S, S); for (let i = 0; i < S * S; i++) { let v = base + (rnd() - 0.5) * grain; for (const a of l) v += a[i]; im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = v; im.data[i * 4 + 3] = 255; } g.putImageData(im, 0, 0); });
}
const wood = () => canvas(S, S, (g) => { // grain runs top to bottom
  const wob = clouds(S, 4, 34), wide = clouds(S, 6, 1), im = g.createImageData(S, S), ring = Float32Array.from({ length: S }, () => rnd());
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const i = y * S + x, u = (x + wob[i] + S * 2) % S, f = ring[u | 0] * (1 - (u % 1)) + ring[((u | 0) + 1) % S] * (u % 1), r = Math.sin((u / S) * 6.2832 * 9 + wide[i] * 5); const v = 226 + r * 13 - f * 34; im.data[i * 4] = v; im.data[i * 4 + 1] = v - 4; im.data[i * 4 + 2] = v - 9; im.data[i * 4 + 3] = 255; }
  g.putImageData(im, 0, 0);
});
const cloth = () => canvas(256, 256, (g) => { const im = g.createImageData(256, 256); for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) { const i = (y * 256 + x) * 4, over = ((x >> 2) + (y >> 2)) % 2, p = over ? x % 4 : y % 4, v = 238 - (p === 0 ? 46 : p === 3 ? 26 : 0) - rnd() * 22; im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = 255; } g.putImageData(im, 0, 0); });
const brick = () => canvas(S, S, (g) => { // 1 m wide, 1 m high: 4 bricks by 12 rows
  g.fillStyle = '#c9beb2'; g.fillRect(0, 0, S, S); const w = S / 4, h = S / 12;
  for (let r = 0; r < 12; r++) for (let k = -1; k < 5; k++) { const seedOf = ((k + 4) % 4) * 7 + r * 13, v = 0.74 + ((seedOf * 37) % 100) / 400; g.fillStyle = `rgb(${255 * v},${236 * v},${226 * v})`; g.fillRect(k * w + (r % 2) * (w / 2) + 3, r * h + 3, w - 6, h - 6); }
  for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(60,30,20,${rnd() * 0.14})`; g.fillRect(rnd() * S, rnd() * S, 2, 2); }
});
const grass = () => canvas(S, S, (g) => {
  g.fillStyle = '#c4c9ab'; g.fillRect(0, 0, S, S); const big = clouds(S, 5, 1);
  for (let i = 0; i < 16000; i++) { const x = rnd() * S, y = rnd() * S, l = 3 + rnd() * 7, b = big[(y | 0) * S + (x | 0)] * 40, v = 150 + rnd() * 100 + b; g.strokeStyle = `rgba(${v * 0.95},${v},${v * 0.66},.55)`; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rnd() - 0.5) * 5, y - l); g.stroke(); }
});
const leaves = (dark, light, n, long) => canvas(512, 512, (g) => { // a spray of leaves on a clear background
  const a = new T.Color(dark), b = new T.Color(light), c = new T.Color();
  for (let i = 0; i < n; i++) { const t = rnd() * 6.283, r = Math.sqrt(rnd()) * 222 * (0.72 + 0.28 * Math.sin(t * 5 + 1)), x = 256 + Math.cos(t) * r, y = 256 + Math.sin(t) * r; c.copy(a).lerp(b, (i / n) * 0.75 + rnd() * 0.25); g.fillStyle = '#' + c.getHexString(); g.save(); g.translate(x, y); g.rotate(rnd() * 6.283); g.beginPath(); g.ellipse(0, 0, 13 * long + rnd() * 4, 6.5 + rnd() * 2, 0, 0, 6.3); g.fill(); g.restore(); }
});
export const softDot = () => tex(canvas(128, 128, (g) => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(0,0,0,.62)'); r.addColorStop(0.45, 'rgba(0,0,0,.36)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); }), false);

export function skyTexture(night) {
  const c = canvas(1024, 512, (g, w, h) => {
    const s = g.createLinearGradient(0, 0, 0, h); (night ? [[0, '#050914'], [0.35, '#0e1830'], [0.5, '#27324c'], [1, '#1a2030']] : [[0, '#3f77b8'], [0.3, '#7fb0dc'], [0.48, '#d5e3ea'], [0.52, '#c9d6d8'], [1, '#93a48f']]).forEach(([p, k]) => s.addColorStop(p, k)); g.fillStyle = s; g.fillRect(0, 0, w, h);
    if (night) { for (let i = 0; i < 420; i++) { g.fillStyle = `rgba(255,255,255,${rnd() * 0.75})`; const r = rnd() * 0.8 + 0.4; g.fillRect(rnd() * w, rnd() * h * 0.46, r, r); } return; }
    for (let i = 0; i < 26; i++) { const x = rnd() * w, y = h * (0.18 + rnd() * 0.25), n = 14 + rnd() * 22, z = 0.4 + rnd() * 0.8; for (let k = 0; k < n; k++) { const px = x + (rnd() - 0.5) * 170 * z, py = y + (rnd() - 0.6) * 24 * z, r = (10 + rnd() * 24) * z; for (const o of [-w, 0, w]) { const q = g.createRadialGradient(px + o, py, 0, px + o, py, r); q.addColorStop(0, 'rgba(255,255,255,.2)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(px + o - r, py - r, r * 2, r * 2); } } }
  });
  const t = tex(c, false); t.mapping = T.EquirectangularReflectionMapping; return t;
}

/* ---------- lamp light and soft corner shadows ----------
   One small top-down picture of the site: red, green and blue hold the lamp light that reaches each spot (it stops at room walls),
   alpha holds how open the spot is. One look-up per pixel, so twenty-five lamps cost no more than one. */
export const GROUND = { x: -24, z: -14, w: 48, d: 36 };
const shared = { uGround: { value: null }, uLamp: { value: 1 }, uFill: { value: 1 } };
export const lamplight = (v, fill) => { shared.uLamp.value = v; shared.uFill.value = fill; };
export function bakeGround(lamps, rooms, blocks) {
  const C = 0.08, W = GROUND.w / C, D = GROUND.d / C, rgb = new Float32Array(W * D * 3), ao = new Float32Array(W * D), roomOf = (x, z) => rooms.findIndex((r) => x > r[0] && x < r[2] && z > r[1] && z < r[3]);
  const id = new Int8Array(W * D); for (let j = 0; j < D; j++) for (let i = 0; i < W; i++) id[j * W + i] = roomOf(GROUND.x + (i + 0.5) * C, GROUND.z + (j + 0.5) * C);
  const same = (a, b) => a === b || (a >= 0 && b >= 0 && rooms[a][4] && rooms[a][4] === rooms[b][4]);
  for (const [x, z, h, r, g, b] of lamps) {
    const me = roomOf(x, z), R = 7, i0 = Math.max(0, ((x - R - GROUND.x) / C) | 0), i1 = Math.min(W, ((x + R - GROUND.x) / C) | 0), j0 = Math.max(0, ((z - R - GROUND.z) / C) | 0), j1 = Math.min(D, ((z + R - GROUND.z) / C) | 0);
    for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) { const n = j * W + i; if (!same(id[n], me)) continue; const dx = GROUND.x + (i + 0.5) * C - x, dz = GROUND.z + (j + 0.5) * C - z, d2 = dx * dx + dz * dz, e = Math.max(0, 1 - d2 / (R * R)), f = (h * h * e) / (h * h + d2); rgb[n * 3] += r * f; rgb[n * 3 + 1] += g * f; rgb[n * 3 + 2] += b * f; }
  }
  for (const b of blocks) { const i0 = Math.max(0, Math.round((b.x0 - GROUND.x) / C)), i1 = Math.min(W, Math.round((b.x1 - GROUND.x) / C)), j0 = Math.max(0, Math.round((b.z0 - GROUND.z) / C)), j1 = Math.min(D, Math.round((b.z1 - GROUND.z) / C)); for (let j = j0; j < Math.max(j1, j0 + 1); j++) for (let i = i0; i < Math.max(i1, i0 + 1); i++) ao[j * W + i] = 1; }
  const tmp = new Float32Array(W * D), blur = (r) => { for (let j = 0; j < D; j++) { let s = 0; for (let i = -r; i < W; i++) { s += i + r < W ? ao[j * W + i + r] : 0; if (i - r - 1 >= 0) s -= ao[j * W + i - r - 1]; if (i >= 0) tmp[j * W + i] = s / (2 * r + 1); } } for (let i = 0; i < W; i++) { let s = 0; for (let j = -r; j < D; j++) { s += j + r < D ? tmp[(j + r) * W + i] : 0; if (j - r - 1 >= 0) s -= tmp[(j - r - 1) * W + i]; if (j >= 0) ao[j * W + i] = s / (2 * r + 1); } } };
  blur(3); blur(3); blur(2);
  const px = new Uint8Array(W * D * 4); for (let n = 0; n < W * D; n++) { for (let k = 0; k < 3; k++) px[n * 4 + k] = Math.min(255, (rgb[n * 3 + k] / 2) * 255); px[n * 4 + 3] = 255 * (1 - 0.78 * Math.min(1, ao[n] * 1.25)); }
  const t = new T.DataTexture(px, W, D, T.RGBAFormat); t.minFilter = t.magFilter = T.LinearFilter; t.needsUpdate = true; shared.uGround.value = t;
}
/** Adds that picture to a normal three.js material. */
export function lit(mat) {
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, shared);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt; varying vec3 vUp;').replace('#include <project_vertex>', `#include <project_vertex>
      { vec4 a = vec4(transformed, 1.0); vec3 n = objectNormal;
      #ifdef USE_INSTANCING
        a = instanceMatrix * a; n = mat3(instanceMatrix) * n;
      #endif
        vAt = (modelMatrix * a).xyz; vUp = mat3(modelMatrix) * n; }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt; varying vec3 vUp; uniform sampler2D uGround; uniform float uLamp; uniform float uFill;').replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
      vec3 upN = normalize(vUp); vec4 spot = texture2D(uGround, (vAt.xz + upN.xz * 0.14 - vec2(${GROUND.x.toFixed(1)}, ${GROUND.z.toFixed(1)})) / vec2(${GROUND.w.toFixed(1)}, ${GROUND.d.toFixed(1)}));
      float open = mix(spot.a, 1.0, smoothstep(0.0, 0.8, vAt.y)); irradiance *= uFill;
      #if defined( USE_ENVMAP ) && defined( STANDARD )
        radiance *= mix(0.45, 1.0, uFill);
      #endif
      irradiance += spot.rgb * uLamp * (0.62 + 0.38 * upN.y);`).replace('#include <aomap_fragment>', '#include <aomap_fragment>\nreflectedLight.indirectDiffuse *= open; reflectedLight.indirectSpecular *= open; reflectedLight.directDiffuse *= mix(1.0, open, 0.45);');
  };
  return mat;
}

/* ---------- the materials ---------- */
// size: metres one picture covers [across, along]; world: lines up from piece to piece, like bricks do
export const SIZE = { wood: [0.7, 2], cloth: [0.22, 0.22], carpet: [1, 1], plaster: [2, 2], paint: [2, 2], metal: [1, 1], tile: [1.3, 1.3], brick: [1, 1], stone: [1.6, 1.6], grass: [3.2, 3.2], soft: [0.5, 0.5] };
export const ALIGNED = new Set(['carpet', 'plaster', 'brick', 'stone', 'grass', 'tile']);
export function makeMaterials(fine) {
  const M = (map, roughness, bump = 0, extra = {}) => { const t = map && tex(map); return lit(new T.MeshStandardMaterial({ vertexColors: true, map: t, roughness, metalness: 0, ...(fine && bump ? { bumpMap: t, bumpScale: bump } : {}), ...extra })); };
  const plaster = noise(243, [[7, 9], [30, 6]], 9), carpet = noise(196, [[24, 26], [90, 40]], 86), stone = noise(216, [[5, 30], [22, 24], [80, 18]], 24), marble = noise(240, [[3, 16], [9, 12]], 5), weave = cloth();
  return {
    wood: M(wood(), 0.5, 0.6), cloth: M(weave, 0.95, 1.2), carpet: M(carpet, 1, 1.6), plaster: M(plaster, 0.93, 0.5), paint: M(null, 0.55), metal: M(null, 0.36, 0, { metalness: 0.75 }),
    tile: M(marble, 0.22), brick: M(brick(), 0.92, 3), stone: M(stone, 0.95, 1.5), grass: M(grass(), 1), soft: M(null, 0.8), leaf: lit(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, side: T.DoubleSide })),
  };
}
export const treeMaterial = (dark, light, long) => lit(new T.MeshStandardMaterial({ map: tex(leaves(dark, light, 900, long), false), alphaTest: 0.4, roughness: 0.9, side: T.DoubleSide }));

/** A smooth body from oval rings: [height, half width, half depth, x, z]. Used for limbs, clothes, seats and vases. */
export function loft(rings, seg = 14, square = 1) {
  const p = [], ix = [], n = rings.length, rnd2 = (v) => Math.sign(v) * Math.pow(Math.abs(v), square);
  rings.forEach(([y, a, b, x = 0, z = 0]) => { for (let i = 0; i < seg; i++) { const t = (i / seg) * Math.PI * 2; p.push(x + rnd2(Math.sin(t)) * a, y, z + rnd2(Math.cos(t)) * b); } });
  for (let r = 0; r < n - 1; r++) for (let i = 0; i < seg; i++) { const a = r * seg + i, b = r * seg + ((i + 1) % seg), c = a + seg, d = b + seg; rings[r + 1][0] >= rings[r][0] ? ix.push(a, b, c, b, d, c) : ix.push(a, c, b, b, c, d); }
  const up = rings[n - 1][0] >= rings[0][0]; [[0, !up], [n - 1, up]].forEach(([r, top]) => { const [y, , , x = 0, z = 0] = rings[r], c = p.length / 3; p.push(x, y, z); for (let i = 0; i < seg; i++) { const a = r * seg + i, b = r * seg + ((i + 1) % seg); top ? ix.push(c, a, b) : ix.push(c, b, a); } });
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
