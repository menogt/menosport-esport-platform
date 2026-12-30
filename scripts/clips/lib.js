import * as THREE from "three";
export { THREE };
export const PAL = { pine: "#002219", pine2: "#002e23", panel: "#093e31", lift: "#195142", ink: "#001c14", text: "#f2f9f0", apricot: "#fdb85b", ice: "#8adcf1", coral: "#fc7e76", mint: "#92e2b7" };
export const rng = seed => () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const out = (a, b, x) => 1 - Math.pow(1 - clamp((x - a) / (b - a)), 3);
export const mix = (a, b, t) => a + (b - a) * t;
export const keys = (t, ...k) => { if (t <= k[0][0]) return k[0][1]; for (let i = 1; i < k.length; i++) if (t <= k[i][0]) return mix(k[i - 1][1], k[i][1], ss(k[i - 1][0], k[i][0], t)); return k[k.length - 1][1]; };
export const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0, flatShading: true, ...o });
export const glow = (color, k = 2, o = {}) => new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), toneMapped: false, ...o });
export const box = (w, h, d, m, x = 0, y = 0, z = 0) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.castShadow = b.receiveShadow = true; return b; };

/** A chunky armoured figure. pose(run phase, options) moves it. */
export function fighter(main, dark, light = PAL.text, scale = 1) {
  const g = new THREE.Group(), M = mat(main), D = mat(dark), V = glow(light, 1.6);
  const hips = new THREE.Group(); hips.position.y = 0.95; g.add(hips);
  const chest = new THREE.Group(); hips.add(chest);
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.22, 0.62, 6), M); torso.position.y = 0.36; torso.scale.z = 0.72; torso.castShadow = true; chest.add(torso);
  chest.add(box(0.34, 0.3, 0.18, D, 0, 0.4, 0.26));
  const pads = [-1, 1].map(s => { const p = new THREE.Mesh(new THREE.DodecahedronGeometry(0.19, 0), D); p.position.set(s * 0.41, 0.6, 0); p.castShadow = true; chest.add(p); return p; });
  const head = new THREE.Group(); head.position.y = 0.9; chest.add(head);
  const skull = new THREE.Mesh(new THREE.IcosahedronGeometry(0.21, 0), D); skull.castShadow = true; head.add(skull); head.add(box(0.27, 0.07, 0.1, V, 0, 0.02, -0.16));
  const legs = [-1, 1].map(s => { const l = new THREE.Group(); l.position.set(s * 0.15, 0, 0); l.add(box(0.2, 0.5, 0.24, M, 0, -0.25, 0)); const k = new THREE.Group(); k.position.y = -0.48; k.add(box(0.17, 0.46, 0.2, D, 0, -0.22, 0), box(0.2, 0.1, 0.34, D, 0, -0.44, -0.06)); l.add(k); hips.add(l); return { l, k }; });
  const arms = [-1, 1].map(s => { const a = new THREE.Group(); a.position.set(s * 0.4, 0.55, 0); a.add(box(0.14, 0.42, 0.16, M, 0, -0.2, 0)); const f = new THREE.Group(); f.position.y = -0.4; f.add(box(0.12, 0.38, 0.13, D, 0, -0.17, 0)); a.add(f); chest.add(a); return { a, f }; });
  const gun = new THREE.Group(); gun.add(box(0.09, 0.14, 0.95, mat(PAL.ink), 0, 0, -0.3), box(0.07, 0.24, 0.1, mat(PAL.ink), 0, -0.15, 0), box(0.1, 0.03, 0.5, V, 0, 0.09, -0.25)); gun.position.set(0.1, 0.38, -0.36); chest.add(gun);
  g.scale.setScalar(scale);
  g.pose = (p, { run = 1, aim = true, lean = 0.18, hold = 0 } = {}) => { const s = Math.sin(p), c = Math.cos(p); hips.position.y = 0.95 + Math.abs(c) * 0.07 * run; legs[0].l.rotation.x = s * 0.95 * run + hold; legs[1].l.rotation.x = -s * 0.95 * run - hold * 0.6; legs[0].k.rotation.x = -Math.max(0, -c) * 1.25 * run - 0.12; legs[1].k.rotation.x = -Math.max(0, c) * 1.25 * run - 0.12 - hold; chest.rotation.x = -lean; chest.rotation.y = s * 0.12 * run; head.rotation.x = lean * 0.6; if (aim) { arms[0].a.rotation.set(1.15, 0, 0.55); arms[0].f.rotation.x = 0.5; arms[1].a.rotation.set(0.75, 0, -0.1); arms[1].f.rotation.x = 1.0; } else { arms[0].a.rotation.set(-s * 0.9 * run, 0, -0.12); arms[1].a.rotation.set(s * 0.9 * run, 0, 0.12); arms[0].f.rotation.x = arms[1].f.rotation.x = 1.1; } gun.visible = aim; };
  g.parts = { hips, chest, head, legs, arms, gun }; g.pose(0, { run: 0 }); return g;
}

/** Fragments whose position depends only on time, so blur sub-frames agree. */
export function shards(n, colors, { seed = 1, speed = 5, up = 3, size = 0.13, life = 1.1, gravity = 9, spread = 1, geo } = {}) {
  const r = rng(seed), m = new THREE.InstancedMesh(geo ?? new THREE.TetrahedronGeometry(size), new THREE.MeshBasicMaterial({ toneMapped: false }), n); m.frustumCulled = false;
  const p = Array.from({ length: n }, (_, i) => { const a = r() * 6.283, e = (r() - 0.35) * 2; m.setColorAt(i, new THREE.Color(colors[Math.floor(r() * colors.length)]).multiplyScalar(0.9 + r() * 1.3)); return { v: new THREE.Vector3(Math.cos(a) * speed * (0.3 + r()) * spread, up * (0.3 + r()) + e, Math.sin(a) * speed * (0.3 + r()) * spread), ax: new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize(), w: (r() - 0.5) * 24, s: 0.4 + r() * 1.3, o: new THREE.Vector3((r() - 0.5) * 0.5, (r() - 0.2) * 1.2, (r() - 0.5) * 0.5) }; });
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3();
  m.at = (t, origin) => { m.visible = t > 0 && t < life; if (!m.visible) return; p.forEach((q, i) => { P.copy(q.v).multiplyScalar(t * (1 - t * 0.28 / life)).add(q.o).add(origin); P.y -= gravity * t * t * 0.5; Q.setFromAxisAngle(q.ax, q.w * t); S.setScalar(q.s * (1 - Math.pow(t / life, 2))); m.setMatrixAt(i, M.compose(P, Q, S)); }); m.instanceMatrix.needsUpdate = true; };
  return m;
}
export function ring(color, k = 2.4) { const m = new THREE.Mesh(new THREE.RingGeometry(0.86, 1, 48), glow(color, k, { transparent: true, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })); m.rotation.x = -Math.PI / 2; m.at = (t, life, size) => { m.visible = t > 0 && t < life; if (m.visible) { const u = t / life; m.scale.setScalar(0.1 + size * (1 - Math.pow(1 - u, 3))); m.material.opacity = Math.pow(1 - u, 1.4); } }; return m; }
export function flash(color) { const s = new THREE.Shape(); for (let i = 0; i < 14; i++) { const a = (i / 14) * 6.283, r = i % 2 ? 0.16 : i % 4 ? 0.42 : 0.62; s[i ? "lineTo" : "moveTo"](Math.cos(a) * r, Math.sin(a) * r); } const m = new THREE.Mesh(new THREE.ShapeGeometry(s), glow(color, 3.2, { side: THREE.DoubleSide, transparent: true, depthWrite: false })); m.light = new THREE.PointLight(color, 0, 14, 1.6); m.add(m.light); m.on = (o, spin = 0) => { m.visible = o > 0.02; m.scale.setScalar(0.12 + o * 0.62); m.rotation.z = spin; m.light.intensity = o * 34; }; return m; }
export function tracer(color) { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1, 5), glow(color, 6)); m.geometry.rotateX(Math.PI / 2); m.span = (a, b, u) => { m.visible = u > 0 && u < 1; if (!m.visible) return; const p = a.clone().lerp(b, clamp(u * 1.3 - 0.3)), q = a.clone().lerp(b, clamp(u * 1.3)); m.position.copy(p).lerp(q, 0.5); m.lookAt(q); m.scale.z = Math.max(0.01, p.distanceTo(q)); }; return m; }
