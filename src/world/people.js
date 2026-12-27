// The people of the City (data/people.json): men, women, boys and girls who walk on the pavements and the station platforms.
// Own designs from simple shapes, the same as ServerStorage.SceneryBuilders.PlainPeople in the Roblox place, and the same walk as CityPeople there.
// One skinned mesh for each person = one draw call.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const HIP = 2.86, KNEE = 1.5, ANKLE = 0.26, HX = 0.27, SHOULDER = 4.42, ELBOW = 3.42, SX = 0.71, NECK = 4.66, THIGH = HIP - KNEE, SHIN = KNEE;
const JOINTS = ['R', 'T', 'H', 'A1', 'A2', 'F1', 'F2', 'U1', 'U2', 'S1', 'S2', 'B1', 'B2'];
const SKIN = { a: 0xf6d6bd, b: 0xe5b894, c: 0xc6926a, d: 0x966544, e: 0x684430 };
const HAIR = { black: 0x1c1818, brown: 0x4a3020, chest: 0x6e3e22, blond: 0xcea662, red: 0x964622, grey: 0xa8a8ac };
const RAD = Math.PI / 180, { sin, cos, max, min, abs } = Math;
const mix = (a, b, t) => new THREE.Color(a).lerp(new THREE.Color(b), t).getHex();

const LOOKS = [
  { skin: 'b', hair: 'brown', long: 1, legC: 0x262e46, shoe: 0x3c261a, sole: 0x1e1814, size: 1.02, x: { jacket: 0x202c48, shirt: 0xf4f6fa, tie: 0xaa222c, case: 0x5c3a22 } },
  { girl: 1, skin: 'd', hair: 'black', style: 'bun', dress: 1, shoe: 0x282224, size: 0.95, x: { bag: 0xc48e52 } },
  { kid: 1, skin: 'c', hair: 'black', shorts: 1, legC: 0x464e5c, shoe: 0xdc3c30, size: 0.72, x: { stripe: 0xffffff, pack: 0xec6828 } },
  { girl: 1, kid: 1, skin: 'a', hair: 'blond', style: 'tails', skirt: 1, legC: 0x4a62b4, shoe: 0xececf0, size: 0.68, eye: 0x3c6ea0, x: { pack: 0xbe54be } },
  { skin: 'e', hair: 'black', long: 1, legC: 0x385480, shoe: 0xf0f0f2, size: 1.04, x: { beard: 1, zip: 0x96969c } },
  { girl: 1, skin: 'b', hair: 'chest', style: 'long', long: 1, legC: 0x2c3448, shoe: 0x96623c, sole: 0x462e1e, size: 0.97, x: { shop: 0xcea674 } },
  { kid: 1, skin: 'e', hair: 'black', style: 'curly', legC: 0x3a4a6e, shoe: 0xf5f5f5, size: 0.8, x: { pack: 0x283c6e } },
  { girl: 1, kid: 1, skin: 'd', hair: 'black', style: 'tail', legC: 0x463c6e, shoe: 0xfafafa, size: 0.76, x: { band: 0xffdc46 } },
  { skin: 'c', hair: 'black', shorts: 1, legC: 0xc4b28c, shoe: 0x464a52, size: 1, x: { cap: 0x243c6e, glasses: 0x1e1e22 } },
  { girl: 1, skin: 'a', hair: 'red', style: 'bob', long: 1, skirt: 1, legC: 0x302e3a, shoe: 0x2c2426, size: 0.94, eye: 0x467850, x: { glasses: 0x5a2832, bag: 0x3c3c46 } },
  { skin: 'a', hair: 'grey', long: 1, legC: 0x786854, shoe: 0x543a28, size: 0.98, eye: 0x5078a0, x: { glasses: 0x3c3c42, shop: 0xececE6 } },
  { girl: 1, skin: 'c', hair: 'black', style: 'long', legC: 0xb23c4c, shoe: 0xeeeef0, size: 0.96, x: { pack: 0x3c7878 } },
];

function buildPerson(o, topC) {
  const list = [], x = o.x, skin = SKIN[o.skin], hair = HAIR[o.hair], lip = mix(skin, 0xb04646, o.girl ? 0.55 : 0.32), legC = o.legC ?? topC;
  let J = 'T';
  const add = (g, c) => {
    g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); if (o.size !== 1) g.scale(o.size, o.size, o.size);
    const n = g.attributes.position.count, k = new THREE.Color(c), a = new Float32Array(n * 3), si = new Uint16Array(n * 4), sw = new Float32Array(n * 4), j = JOINTS.indexOf(J);
    for (let i = 0; i < n; i++) { a[i * 3] = k.r; a[i * 3 + 1] = k.g; a[i * 3 + 2] = k.b; si[i * 4] = j; sw[i * 4] = 1; }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); list.push(g);
  };
  const place = (g, px, py, pz, r = [0, 0, 0]) => g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(r[0] * RAD, r[1] * RAD, r[2] * RAD, 'YXZ')).setPosition(px, py, pz));
  const E = (px, py, pz, a, b, c, h, r) => { const big = max(a, b, c); add(place(new THREE.SphereGeometry(0.5, big > 0.6 ? 12 : big > 0.25 ? 8 : 6, big > 0.6 ? 9 : big > 0.25 ? 6 : 4).scale(a, b, c), px, py, pz, r), h); };
  const B = (px, py, pz, a, b, c, h, r) => add(place(new THREE.BoxGeometry(a, b, c), px, py, pz, r), h);
  const CY = (px, py, pz, len, d, h) => add(place(new THREE.CylinderGeometry(d / 2, d / 2, len, 12), px, py, pz), h);
  const CZ = (px, py, pz, len, d, h) => add(place(new THREE.CylinderGeometry(d / 2, d / 2, len, 12).rotateX(Math.PI / 2), px, py, pz), h);
  const bar = (a, b, d, h) => { const p = new THREE.Vector3(...a), v = new THREE.Vector3(...b).sub(p), l = v.length(); add(new THREE.CylinderGeometry(d / 2, d / 2, l, 9).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.clone().normalize())).translate(p.x + v.x / 2, p.y + v.y / 2, p.z + v.z / 2), h); };
  const both = f => { f(-1); f(1); };
  const w = o.kid || o.girl ? 0.9 : 1, sx = SX * w;

  E(0, 4.02, 0, 1.36 * w, 1.42, 0.84, topC); E(0, 3.42, 0, (o.girl ? 1 : 1.16) * w, 1.3, 0.74, topC); CY(0, 3.6, 0, 0.9, 0.78, topC);
  E(0, 2.98, 0.01, o.girl ? 1.16 : 1.1, 0.86, 0.82, o.dress ? topC : legC); if (!o.dress) CY(0, 3.18, 0, 0.12, 0.86, 0x30241e);
  CY(0, 4.66, 0.02, 0.42, 0.34, skin); CY(0, 4.56, 0.01, 0.16, 0.46, x.shirt ?? topC);
  both(s => E(s * sx * 0.56, 4.33, 0, 0.94, 0.46, 0.56, topC, [0, 0, s * -9]));
  if (o.dress || o.skirt) add(new THREE.CylinderGeometry(0.56, 0.78, 1.12, 14).translate(0, 2.36, 0), legC);
  if (x.jacket) { B(0, 3.86, -0.36, 0.3, 1.1, 0.14, x.shirt, [-4, 0, 0]); both(s => B(s * 0.27, 3.8, -0.38, 0.3, 1.25, 0.1, x.jacket, [-4, 0, s * 9])); B(0, 3.9, -0.45, 0.13, 0.85, 0.05, x.tie, [-4, 0, 0]); }
  if (x.stripe) { CY(0, 3.86, 0, 0.2, 1, x.stripe); B(0, 3.86, 0, 1.24 * w, 0.2, 0.6, x.stripe); }
  if (x.zip) { B(0, 3.8, -0.4, 0.05, 1.2, 0.08, x.zip, [-3, 0, 0]); E(0, 4.5, 0.26, 0.8, 0.4, 0.42, topC); }
  if (x.pack) { E(0, 3.92, 0.62, 0.98 * w, 1.34, 0.62, x.pack); E(0, 3.6, 0.86, 0.66 * w, 0.62, 0.34, mix(x.pack, 0, 0.25)); both(s => B(s * 0.42 * w, 4.05, -0.36, 0.14, 0.95, 0.08, mix(x.pack, 0, 0.3), [-6, 0, 0])); }
  if (x.bag) { B(-0.92, 2.95, 0.02, 0.26, 0.66, 0.82, x.bag); B(-0.92, 3.3, 0.02, 0.28, 0.1, 0.84, mix(x.bag, 0, 0.3)); bar([-0.9, 3.3, 0.02], [0.42, 4.5, -0.08], 0.07, mix(x.bag, 0, 0.3)); }

  J = 'H'; const hc = 5.14;
  E(0, hc, 0, 0.74, 0.94, 0.84, skin); E(0, hc - 0.2, -0.05, 0.6, 0.56, 0.66, skin); E(0, hc - 0.05, -0.41, 0.12, 0.2, 0.17, skin);
  both(s => {
    E(s * 0.37, hc - 0.02, 0.03, 0.1, 0.22, 0.16, skin); E(s * 0.155, hc + 0.05, -0.365, 0.17, 0.1, 0.08, 0xfafafa); E(s * 0.15, hc + 0.05, -0.395, 0.08, 0.09, 0.05, o.eye ?? 0x382418);
    B(s * 0.16, hc + 0.16, -0.38, 0.19, o.girl ? 0.03 : 0.045, 0.06, mix(hair, 0, 0.25), [0, s * -18, s * 5]);
    if (x.glasses) { CZ(s * 0.16, hc + 0.05, -0.43, 0.03, 0.25, x.glasses); CZ(s * 0.16, hc + 0.05, -0.436, 0.03, 0.2, 0x9fb4c0); }
    E(s * 0.1, hc - 0.232, -0.33, 0.1, 0.045, 0.08, lip, [0, 0, s * 28]);
  });
  E(0, hc - 0.25, -0.345, 0.22, 0.07, 0.09, lip);
  if (x.beard) { E(0, hc - 0.27, -0.07, 0.63, 0.5, 0.66, hair); E(0, hc - 0.25, -0.375, 0.24, 0.07, 0.08, lip); }
  E(0, hc + 0.2, 0.07, 0.82, 0.74, 0.86, hair); E(0, hc + 0.02, 0.16, 0.8, 0.84, 0.66, hair); if (!x.cap) E(0.08, hc + 0.36, -0.2, 0.6, 0.3, 0.42, hair, [0, 0, -10]);
  if (o.style === 'long') { E(0, hc - 0.42, 0.28, 0.82, 1.3, 0.4, hair); both(s => E(s * 0.36, hc - 0.2, 0.08, 0.2, 0.95, 0.42, hair)); }
  if (o.style === 'bob') both(s => E(s * 0.35, hc - 0.1, 0.06, 0.24, 0.74, 0.6, hair));
  if (o.style === 'tail') { E(0, hc + 0.12, 0.5, 0.2, 0.2, 0.2, x.band); E(0, hc - 0.28, 0.6, 0.28, 0.95, 0.28, hair, [10, 0, 0]); }
  if (o.style === 'tails') both(s => { E(s * 0.44, hc + 0.02, 0.16, 0.16, 0.16, 0.16, 0xffc428); E(s * 0.5, hc - 0.3, 0.18, 0.24, 0.72, 0.26, hair, [0, 0, s * 10]); });
  if (o.style === 'bun') E(0, hc + 0.52, 0.28, 0.4, 0.38, 0.4, hair);
  if (o.style === 'curly') for (let i = 0; i < 9; i++) { const a = i * 40 * RAD; E(cos(a) * 0.32, hc + 0.34 + (i % 2) * 0.1, 0.1 + sin(a) * 0.3, 0.42, 0.42, 0.42, hair); }
  if (x.cap) { E(0, hc + 0.27, 0.03, 0.88, 0.68, 0.94, x.cap); E(0, hc + 0.24, -0.52, 0.66, 0.08, 0.6, mix(x.cap, 0, 0.2), [-6, 0, 0]); }

  [-1, 1].forEach((s, q) => {
    const i = q + 1, arm = o.long ? topC : skin, bare = o.shorts || o.dress || o.skirt, leg = bare ? skin : legC;
    J = 'A' + i; E(s * sx, 4.34, 0, 0.4, 0.46, 0.44, topC); bar([s * sx, 4.4, 0], [s * (sx + 0.03), o.long ? 3.42 : 3.86, 0], 0.36, topC); if (!o.long) bar([s * (sx + 0.02), 3.9, 0], [s * (sx + 0.04), 3.42, 0], 0.28, skin);
    J = 'F' + i; E(s * (sx + 0.04), 3.42, 0, 0.32, 0.34, 0.34, arm); bar([s * (sx + 0.04), 3.42, 0], [s * (sx + 0.05), 2.62, -0.03], o.long ? 0.33 : 0.25, arm);
    E(s * (sx + 0.05), 2.42, -0.05, 0.17, 0.42, 0.3, skin); E(s * (sx - 0.04), 2.5, -0.17, 0.1, 0.26, 0.12, skin, [20, 0, 0]);
    if (i === 2 && x.shop) { B(s * (sx + 0.06), 1.72, -0.05, 0.42, 0.86, 0.72, x.shop); both(k => bar([s * (sx + 0.06), 2.12, -0.05 + k * 0.2], [s * (sx + 0.06), 2.36, -0.05 + k * 0.06], 0.04, 0x785c3c)); }
    if (i === 2 && x.case) { B(s * (sx + 0.06), 1.9, -0.05, 0.24, 0.66, 0.95, x.case); B(s * (sx + 0.06), 2.27, -0.05, 0.1, 0.1, 0.34, 0x281e18); }
    J = 'U' + i; E(s * HX, 2.8, 0, 0.58, 0.62, 0.68, legC); if (o.shorts) bar([s * HX, 2.82, 0], [s * HX, 1.86, 0], 0.58, legC); bar([s * HX, 2.82, 0], [s * HX, 1.5, 0], bare ? 0.42 : 0.52, leg);
    J = 'S' + i; E(s * HX, 1.5, 0, bare ? 0.4 : 0.47, 0.46, bare ? 0.42 : 0.48, leg); bar([s * HX, 1.5, 0], [s * HX, 0.26, 0.02], bare ? 0.3 : 0.4, leg);
    if (bare) { E(s * HX, 1.12, 0.06, 0.34, 0.66, 0.36, skin); CY(s * HX, 0.42, 0.02, 0.3, 0.33, 0xf5f5f5); }
    J = 'B' + i; E(s * HX, 0.22, -0.14, 0.38, 0.38, 0.86, o.shoe); E(s * HX, 0.08, -0.15, 0.4, 0.16, 0.9, o.sole ?? 0xeeeeec);
  });
  const g = mergeGeometries(list); list.forEach(q => q.dispose()); return g;
}

class Group {            // the people who walk together
  constructor(d, pts) {
    this.pts = pts; this.len = [0]; for (let i = 1; i < pts.length; i++) this.len[i] = this.len[i - 1] + pts[i].distanceTo(pts[i - 1]);
    this.total = this.len[pts.length - 1]; this.s = d.st * this.total; this.dir = (d.st * 7) % 1 > 0.5 ? 1 : -1; this.speed = d.v;
    this.wait = 0; this.walk = 1; this.i = 0; this.side = 0; this.stop = 25 + Math.random() * 45; this.pos = new THREE.Vector3(); this.face = new THREE.Vector3(1, 0, 0); this.moved = 0;
  }
  at(s, out) {
    s = THREE.MathUtils.clamp(s, 0, this.total); let i = this.i; while (i > 0 && this.len[i] > s) i--; while (i < this.pts.length - 2 && this.len[i + 1] < s) i++;
    this.i = i; const seg = this.len[i + 1] - this.len[i]; return out.lerpVectors(this.pts[i], this.pts[i + 1], seg > 0 ? (s - this.len[i]) / seg : 0);
  }
  step(dt, groups) {
    if (this.wait > 0) { this.wait -= dt; if (this.wait <= 0 && this.back) { this.dir = -this.dir; this.back = false; } }
    else {
      this.s += this.dir * this.speed * this.walk * dt; this.stop -= this.speed * dt;
      if ((this.s >= this.total && this.dir > 0) || (this.s <= 0 && this.dir < 0)) { this.s = THREE.MathUtils.clamp(this.s, 0, this.total); this.wait = 1.5 + Math.random() * 2.5; this.back = true; }
      else if (this.stop <= 0) { this.wait = 1.2 + Math.random() * 2.3; this.stop = 45 + Math.random() * 75; }
    }
    this.walk += ((this.wait > 0.25 ? 0 : 1) - this.walk) * (1 - Math.exp(-dt * 6)); this.moved = this.wait > 0 ? 0 : this.speed * this.walk * dt;
    this.at(this.s + this.dir * 1.6, A); this.at(this.s - this.dir * 0.4, B0); A.sub(B0).setY(0); if (A.length() > 0.05) this.face.copy(A).normalize();
    this.at(this.s, this.pos);
    let want = 0; for (const o of groups) if (o !== this && abs(o.pos.x - this.pos.x) < 9 && A.copy(o.pos).sub(this.pos).length() < 9 && A.dot(this.face) > 0 && (o.dir !== this.dir || o.speed < this.speed - 0.05 || o.wait > 0)) want = 0.8;
    this.side += (want - this.side) * (1 - Math.exp(-dt * 2.5));
  }
}
const A = new THREE.Vector3(), B0 = new THREE.Vector3(), M1 = new THREE.Matrix4(), M2 = new THREE.Matrix4(), E1 = new THREE.Euler();
const turn = (out, parent, x, y, k, rx, ry, rz) => out.copy(parent).multiply(M1.makeTranslation(x * k, y * k, 0)).multiply(M2.makeRotationFromEuler(E1.set(rx, ry, rz))).multiply(M1.makeTranslation(-x * k, -y * k, 0));

class Person {
  constructor(d, group, material) {
    const o = LOOKS[d.l - 1]; this.g = group; this.k = o.size; this.lat = d.lat; this.swing = (o.dress || o.skirt ? 19 : 25) * RAD; this.bag = !!o.x.bag; this.phase = Math.random() * 6; this.seed = Math.random() * 50; this.pos = new THREE.Vector3(); this.due = 0;
    this.bones = JOINTS.map(() => { const b = new THREE.Bone(); b.matrixAutoUpdate = b.matrixWorldAutoUpdate = false; return b; });
    this.j = Object.fromEntries(JOINTS.map((n, i) => [n, this.bones[i].matrixWorld]));
    const m = this.mesh = new THREE.SkinnedMesh(buildPerson(o, parseInt(d.top, 16)), material); m.name = 'Person';
    m.bind(new THREE.Skeleton(this.bones, JOINTS.map(() => new THREE.Matrix4())), new THREE.Matrix4()); m.frustumCulled = false; m.matrixAutoUpdate = false; m.castShadow = m.receiveShadow = true; m.visible = false;
  }
  pose(now) {
    const { j, k, g } = this, w = g.walk, a = this.swing * w, ph = this.phase, t1 = a * sin(ph), t2 = -t1, bend = c => (5 + 52 * max(0, c) ** 1.3) * RAD * w, k1 = bend(cos(ph)), k2 = bend(-cos(ph));
    const h = max(THIGH * cos(t1) + SHIN * cos(t1 - k1), THIGH * cos(t2) + SHIN * cos(t2 - k2)) - HIP, br = sin(now * 1.7 + this.seed) * 0.012;
    j.R.makeRotationY(this.yaw).setPosition(this.pos.x, this.pos.y + h * k, this.pos.z);
    turn(j.T, j.R, 0, HIP, k, -2.5 * RAD * w, sin(ph) * 4 * RAD * w, sin(ph) * 1.2 * RAD * w);
    turn(j.H, j.T, 0, NECK, k, 2 * RAD + br, sin(now * 0.37 + this.seed) * sin(now * 0.23 + this.seed * 2) * (w > 0.5 ? 24 : 42) * RAD, 0);
    for (let i = 1; i < 3; i++) {
      const s = i === 1 ? -1 : 1, th = i === 1 ? t1 : t2, kn = i === 1 ? k1 : k2, sw = -th * (this.bag && i === 1 ? 0.35 : 0.85);
      turn(j['A' + i], j.T, s * SX, SHOULDER, k, sw + br, 0, s * 4 * RAD); turn(j['F' + i], j['A' + i], s * SX, ELBOW, k, (10 + 10 * w) * RAD + max(0, sw) * 0.7, 0, 0);
      turn(j['U' + i], j.R, s * HX, HIP, k, th, 0, 0); turn(j['S' + i], j['U' + i], s * HX, KNEE, k, -kn, 0, 0); turn(j['B' + i], j['S' + i], s * HX, ANKLE, k, -(th - kn) * 0.85, 0, 0);
    }
  }
}

export async function loadPeople(scene, base = './', { lowDetail = false } = {}) {
  const data = await (await fetch(base + 'data/people.json')).json(), paths = data.paths.map(p => p.map(q => new THREE.Vector3(...q)));
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78 }), groups = {}, root = new THREE.Group(); root.name = 'CityPeople'; root.matrixAutoUpdate = false; scene.add(root);
  const list = data.people.map(d => { const p = new Person(d, groups[d.g] ??= new Group(d, paths[d.p]), material); root.add(p.mesh); return p; }), all = Object.values(groups);
  const look = new THREE.Vector3();
  let last = 0;
  return {
    list, groups: all, far: lowDetail ? 110 : 190,
    update(camera) {
      const now = performance.now() / 1000, dt = min(now - (last || now), 0.1); last = now; camera.getWorldDirection(look);
      if (camera.position.x < 200) { for (const p of list) p.mesh.visible = false; return; }          // other biomes and the hub
      for (const g of all) g.step(dt, all);
      for (const p of list) {
        const g = p.g, f = g.face, off = p.lat + g.side; p.pos.set(g.pos.x - f.z * off, g.pos.y, g.pos.z + f.x * off);
        const yaw = Math.atan2(-f.x, -f.z); p.yaw ??= yaw; const d = ((yaw - p.yaw + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI; p.yaw += d * (1 - Math.exp(-dt * 5));
        p.phase = (p.phase + g.moved / (4.3 * p.k) * 2 * Math.PI) % (2 * Math.PI);
        A.copy(p.pos).sub(camera.position); const dist = A.length(), seen = dist < this.far && (dist < 14 || A.dot(look) > dist * 0.25);
        p.mesh.visible = seen; if (!seen) continue;
        p.mesh.castShadow = dist < 70; if (++p.due >= (dist < 80 ? 1 : 2)) { p.due = 0; p.pose(now); }
      }
    },
  };
}
