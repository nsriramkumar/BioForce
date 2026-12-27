// The HICOP obby at the top of the Majestic Staircase, the same as in the Roblox game (data/hicop.json, read from the place
// 2026-12-27): five zones H, I, C, O, P with their own platforms and gates, a card at each letter platform, the letter trails,
// moving scenes beside the course, and a quiz with 10 questions at the end. Rules from HICOPObbyScript and Logic.HICOPQuiz:
//  - checkpoints on the start platform and on platforms 5, 9, 14, 17 and 20; a fall goes back to the last one
//  - 3 Leaves per right answer, 10 for finishing with 8 or more right, then straight back to the hub
// Everything is loaded the first time the hub is open, so the start of the game does not wait for it.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { buildParts, shapeGeometry, materialFor } from '../world/parts.js';
import { partTriangles, meshFromTriangles } from '../world/collision.js';
import { addTrees, animalGeometry, animalMaterial } from '../world/life.js';

const { sin, cos, abs, max, min, exp, PI } = Math, V = (x, y, z) => new THREE.Vector3(x, y, z);
export const THREATS = [
  { letter: 'H', name: 'Habitat Destruction', example: 'A forest is cut down to build a mall. The animals there lose their homes.' },
  { letter: 'I', name: 'Invasive Species', example: 'Pet pythons were let loose in Florida. Now they eat many of the animals that belong there.' },
  { letter: 'C', name: 'Climate Change', example: 'The ocean gets too warm. Coral reefs turn white and can die.' },
  { letter: 'O', name: 'Overexploitation', example: 'People catch fish faster than new fish can grow up. Soon very few are left.' },
  { letter: 'P', name: 'Pollution', example: 'Plastic trash washes into the ocean. Sea turtles eat it and get sick.' },
];
const QUIZ = [
  { wrong: ['Heavy Rain', 'Hungry Animals', 'Hot Weather'], why: 'H is for Habitat Destruction: the place where animals live is ruined.', example: 'Cutting down a forest to build a mall', exampleWhy: 'Without the forest, the animals there lose their homes.' },
  { wrong: ['Insect Bites', 'Icy Winters', 'Injured Animals'], why: 'I is for Invasive Species: living things from somewhere else that cause harm.', example: 'Pet pythons let loose in Florida', exampleWhy: 'Pythons do not belong in Florida, and they eat many of the animals that do.' },
  { wrong: ['Crowded Cities', 'Cloudy Skies', 'Cold Nights'], why: 'C is for Climate Change: the whole Earth is getting warmer.', example: 'Ocean water getting too warm for coral reefs', exampleWhy: 'In water that is too warm, corals turn white and can die.' },
  { wrong: ['Ocean Waves', 'Old Trees', 'Open Fields'], why: 'O is for Overexploitation: people take more from nature than can grow back.', example: 'Catching fish faster than new fish can grow up', exampleWhy: 'When too many are caught, soon very few fish are left.' },
  { wrong: ['Predators', 'Poison Ivy', 'Pouring Rain'], why: 'P is for Pollution: harmful things get into the air, water, or ground.', example: 'Plastic trash washing into the ocean', exampleWhy: 'Sea turtles and other animals eat the trash and get sick.' },
];
export const LEAVES_PER_QUESTION = 3, COMPLETION_LEAVES = 10, PASS_SCORE = 8;
export function questions() {
  const list = QUIZ.map((q, i) => ({ question: `What does the ${THREATS[i].letter} in HICOP stand for?`, options: [THREATS[i].name, ...q.wrong], correctIndex: 1, explanation: q.why }));
  QUIZ.forEach((q, i) => {               // the wrong answers are examples of the other letters
    const others = QUIZ.filter((_, k) => k !== i).map(o => o.example); others.splice(Math.floor(Math.random() * others.length), 1);
    list.push({ question: `Which one is an example of ${THREATS[i].name}?`, options: [q.example, ...others], correctIndex: 1, explanation: q.exampleWhy });
  });
  return list;                           // the quiz card shuffles the answers
}

const S = V(-253.64810180664062, 157.04981994628906, -0.3520088195800781), E = V(-454.876953125, 128.5917510986328, 200.87692260742188);
const LENGTH = E.distanceTo(S), DIR = E.clone().sub(S).normalize();
const FAR = 190;

const M = () => new THREE.Matrix4();
const cf = a => M().set(a[3], a[4], a[5], a[0], a[6], a[7], a[8], a[1], a[9], a[10], a[11], a[2], 0, 0, 0, 1);
const E0 = new THREE.Euler(), R0 = M(), T0 = M(), T1 = M(), ang = (x, y, z) => R0.makeRotationFromEuler(E0.set(x, y, z, 'XYZ'));
const Q = new THREE.Quaternion(), UP = V(0, 1, 0), ONE = V(1, 1, 1);

// the film look of the web version (ACES) darkens strong blue and yellow: these are the main colours here, so they are lifted
// until they look as bright as in Roblox. Greens, browns and greys stay as they are.
function vivid(data) {
  for (let o = 0; o < data.length; o += 17) {
    const r = data[o + 11], g = data[o + 12], b = data[o + 13], blue = b > 0.4 && b > r * 2 && b > g * 1.6, yellow = r > 0.8 && g > 0.65 && b < 0.35;
    if (blue) { data[o + 11] = r * 0.6 + 0.05; data[o + 12] = min(1, g * 1.28 + 0.06); data[o + 13] = min(1, b * 1.3 + 0.06); }
    else if (yellow) { data[o + 11] = 1; data[o + 12] = min(1, g * 1.09); data[o + 13] = b + 0.06; }
  }
  return data;
}

// many parts that move together -> one mesh with coloured corners (one draw call for see-through and one for solid parts)
const ROUND = [shapeGeometry[0], shapeGeometry[1], new THREE.CylinderGeometry(0.5, 0.5, 1, 14).rotateZ(PI / 2), new THREE.SphereGeometry(0.5, 14, 10)];
const paint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }), clear = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.25, transparent: true, opacity: 0.72 });
function merged(flat, inverse) {
  const lists = [[], []], m = M(), c = new THREE.Color();
  for (let o = 0; o < flat.length; o += 17) {
    let g = ROUND[flat[o]]; g = g.index ? g.toNonIndexed() : g.clone(); g.deleteAttribute('uv');
    m.compose(V(flat[o + 1], flat[o + 2], flat[o + 3]), Q.set(flat[o + 4], flat[o + 5], flat[o + 6], flat[o + 7]), V(flat[o + 8], flat[o + 9], flat[o + 10])).premultiply(inverse); g.applyMatrix4(m);
    c.setRGB(flat[o + 11], flat[o + 12], flat[o + 13], THREE.SRGBColorSpace); const n = g.attributes.position.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(a, 3)); lists[flat[o + 15] > 0.15 ? 1 : 0].push(g);
  }
  return lists.map((l, i) => { if (!l.length) return null; const mesh = new THREE.Mesh(mergeGeometries(l), i ? clear : paint); mesh.castShadow = !i; mesh.receiveShadow = true; return mesh; }).filter(Boolean);
}
function animal([kind, p, q, s], inverse = null) {
  const mesh = new THREE.Mesh(animalGeometry(kind), animalMaterial()); mesh.name = kind; mesh.castShadow = true; mesh.matrixAutoUpdate = false;
  mesh.matrix.compose(V(...p), Q.set(...q), V(...s)); if (inverse) mesh.matrix.premultiply(inverse); return mesh;
}
function group(matrix) { const g = new THREE.Group(); g.matrixAutoUpdate = false; if (matrix) g.matrix.copy(matrix); return g; }

// a palm: a bent trunk with rings, long hanging leaves and coconuts
function palm([x, base, z, h, w], i) {
  const list = [], add = (g, hex, k = 1) => { g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let j = 0; j < n; j++) { const s = 0.86 + 0.28 * ((j * 7 % 11) / 11) * k; a.set([c.r * s, c.g * s, c.b * s], j * 3); } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); list.push(g); };
  const lean = i * 2.1, at = t => V(cos(lean) * w * 0.16 * t * t, h * 0.8 * t, sin(lean) * w * 0.16 * t * t), N = 9;
  for (let k = 0; k < N; k++) { const a = at(k / N), b = at((k + 1) / N), v = b.clone().sub(a); add(new THREE.CylinderGeometry(0.36 - k * 0.018, 0.42 - k * 0.018, v.length() * 1.04, 9).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, v.normalize())).translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2), k % 2 ? 0x8d6f4e : 0x7a5e41); }
  const top = at(1);
  for (let k = 0; k < 11; k++) {
    const a = k * 2.399, up = 0.55 + (k % 3) * 0.16, long = w * 0.62, pos = [], P = [];
    for (let s = 0; s <= 6; s++) { const t = s / 6; P.push(V(cos(a) * long * t, up * long * t * (1 - t) * 1.9 - long * 0.55 * t * t * t, sin(a) * long * t)); }
    const side = V(-sin(a), 0, cos(a));
    for (let s = 0; s < 6; s++) for (const d of [-1, 1]) {      // two halves that hang down a little from the rib
      const w0 = 0.2 + 0.72 * sin(PI * min(1, s / 6 + 0.12)), w1 = 0.2 + 0.72 * sin(PI * min(1, (s + 1) / 6 + 0.06)) * (s === 5 ? 0.1 : 1);
      const p0 = P[s], p1 = P[s + 1], q0 = p0.clone().addScaledVector(side, d * w0).add(V(0, -w0 * 0.45, 0)), q1 = p1.clone().addScaledVector(side, d * w1).add(V(0, -w1 * 0.45, 0));
      for (const v of d > 0 ? [p0, q0, p1, p1, q0, q1] : [p0, p1, q0, p1, q1, q0]) pos.push(v.x, v.y, v.z);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); add(g.translate(top.x, top.y, top.z), k % 2 ? 0x4f8f35 : 0x3f7d2e);
  }
  for (let k = 0; k < 4; k++) add(new THREE.SphereGeometry(0.34, 9, 7).translate(top.x + cos(k * 1.6) * 0.45, top.y - 0.3, top.z + sin(k * 1.6) * 0.45), 0x6a4a2c, 0.4);
  const mesh = new THREE.Mesh(mergeGeometries(list), animalMaterial()); mesh.position.set(x, base, z); mesh.castShadow = mesh.receiveShadow = true; mesh.name = 'Palm'; return mesh;
}

// soft clouds far below the course: it hangs high in the sky
function clouds() {
  const c = document.createElement('canvas'), n = c.width = c.height = 256, g = c.getContext('2d');
  for (let i = 0; i < 46; i++) { const a = i * 2.4, d = Math.sqrt(i / 46) * 74, x = n / 2 + cos(a) * d * 1.15, y = n / 2 + sin(a) * d * 0.8, r = 26 + (i * 37 % 22), f = g.createRadialGradient(x, y, 0, x, y, r); f.addColorStop(0, 'rgba(255,255,255,.2)'); f.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = f; g.fillRect(0, 0, n, n); }
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, fog: false, opacity: 0.85 }), 34), m = M(), e = new THREE.Euler();
  for (let i = 0; i < 34; i++) { const t = (i * 0.618) % 1, side = ((i * 0.381) % 1 - 0.5) * 420, size = 110 + (i * 53 % 120); m.compose(V(S.x + (E.x - S.x) * (t * 1.5 - 0.25) + side * 0.7, 40 + (i * 29 % 36), S.z + (E.z - S.z) * (t * 1.5 - 0.25) + side * 0.7), Q.setFromEuler(e.set(0, i * 1.7, 0)), V(size, 1, size * 0.62)); mesh.setMatrixAt(i, m); }
  mesh.frustumCulled = false; mesh.renderOrder = -1; mesh.name = 'Clouds'; return mesh;
}

// the name boards on the gates: "ZONE 1" in yellow over the name in white
function board(p) {
  const [w, h, d] = p.size, k = Math.min(1600 / w, 40), c = document.createElement('canvas'), g = c.getContext('2d');
  c.width = Math.round(w * k); c.height = Math.round(h * k); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  for (const [text, y, high, r, gr, b] of p.t) {
    let px = high * c.height * 0.92; g.font = `900 ${px}px Montserrat,'Fredoka',system-ui,sans-serif`; const wide = g.measureText(text).width, room = c.width * 0.94;
    if (wide > room) { px *= room / wide; g.font = `900 ${px}px Montserrat,'Fredoka',system-ui,sans-serif`; }
    const at = (y + high / 2) * c.height + px * 0.04; g.strokeStyle = 'rgb(4,16,44)'; g.lineWidth = px * 0.16; g.strokeText(text, c.width / 2, at); g.fillStyle = `rgb(${r},${gr},${b})`; g.fillText(text, c.width / 2, at);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, transparent: true, polygonOffset: true, polygonOffsetFactor: -2, toneMapped: false }));
  mesh.matrixAutoUpdate = false; mesh.matrix.copy(cf(p.cf)).multiply(p.face === 'Front' ? M().makeRotationY(PI).multiply(M().makeTranslation(0, 0, d / 2 + 0.05)) : M().makeTranslation(0, 0, d / 2 + 0.05)); mesh.name = 'Board'; return mesh;
}

// ---------- what moves (HICOPDecorMotion): the tree falls, the python crawls, fish swim, ice and bottles bob, the net swings ----------
class Mover {
  constructor(d, lowDetail) {
    this.d = d; this.kind = d.kind; this.base = cf(d.pivot); this.inverse = this.base.clone().invert(); this.root = group(this.base); this.root.name = 'HICOP' + d.kind;
    this.box = V(d.box[0], d.box[1], d.box[2]); this.at = d.Center ? V(...d.Center) : this.box;
    if (d.kind === 'Crawl') { this.buildCrawl(); return; }
    if (d.kind === 'Heat') { const p = d.parts; this.red = new THREE.Mesh(shapeGeometry[0], materialFor('neon', [p[11], p[12], p[13]])); this.red.matrixAutoUpdate = false; this.root.add(this.red); return; }
    if (d.parts.length) this.root.add(...merged(d.parts, this.inverse));
    for (const a of d.models) this.root.add(animal(a, this.inverse));
    if (d.trees.length) {
      const g = group(this.inverse); addTrees(g, d.trees, lowDetail); this.root.add(g); this.fades = [];
      g.traverse(o => { if (!o.isMesh) return; const from = o.material; o.material = from.clone(); o.material.onBeforeCompile = from.onBeforeCompile; o.material.customProgramCacheKey = () => 'falling-' + from.type + from.alphaTest; o.material.transparent = true; this.fades.push([o, from.alphaTest]); });
    }
    if (d.kind === 'Swim') { const c = cf(d.Center), rot = c.clone().setPosition(0, 0, 0); this.center = c; this.rot = rot; this.rel = rot.clone().setPosition(this.box).invert().multiply(this.base); }
    if (d.kind === 'Fall') { this.hinge = cf(d.Hinge); this.unhinge = this.hinge.clone().invert().multiply(this.base); }
  }
  buildCrawl() {
    const { parts, names } = this.d, n = names.length, by = [[], [], [], []]; this.body = []; this.root.matrix.identity(); this.items = [];
    for (let i = 0; i < n; i++) {
      const o = i * 17, k = /^([SM])(\d+)$/.exec(names[i]), m = M().compose(V(parts[o + 1], parts[o + 2], parts[o + 3]), new THREE.Quaternion(parts[o + 4], parts[o + 5], parts[o + 6], parts[o + 7]), ONE);
      const it = { m, now: M(), size: V(parts[o + 8], parts[o + 9], parts[o + 10]), color: new THREE.Color().setRGB(parts[o + 11], parts[o + 12], parts[o + 13], THREE.SRGBColorSpace) };
      if (k?.[1] === 'S') { it.kind = 'S'; this.body[+k[2]] = it; } else if (k) { it.kind = 'M'; it.on = +k[2]; it.off = M().makeTranslation(0, it.size.x * 0.125, 0); } else it.kind = 'H';
      by[parts[o]].push(it); this.items.push(it);
    }
    this.body = this.body.filter(Boolean); const first = Object.keys(this.d.names).length && Math.min(...names.map(x => /^S(\d+)$/.exec(x)?.[1]).filter(Boolean).map(Number)); this.first = first;
    this.order = names.map((x, i) => [/^S(\d+)$/.exec(x)?.[1], this.items[i]]).filter(x => x[0]).map(([k, it]) => ({ k: +k, it })); this.byNumber = Object.fromEntries(this.order.map(o => [o.k, o.it]));
    const head = this.byNumber[first].m.clone().invert(); for (const it of this.items) if (it.kind === 'H') it.off = head.clone().multiply(it.m);
    this.meshes = by.map((list, s) => { if (!list.length) return null; const mesh = new THREE.InstancedMesh(ROUND[s], materialFor('smoothplastic', null), list.length); list.forEach((it, i) => mesh.setColorAt(i, it.color)); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; this.root.add(mesh); return { mesh, list }; }).filter(Boolean);
    this.at = V(this.d.pivot[0], this.d.pivot[1], this.d.pivot[2]);
  }
  move(now) {
    const d = this.d, m = this.root.matrix;
    if (this.kind === 'Fall') {
      const u = now % 13; let a = 0, seen = 1;
      if (u < 6) { a = 0.012 * max(0, sin((now * 0.55 % 1) * 2 * PI)); seen = min(1, u / 0.8); } else if (u < 8) a = 1.501 * ((u - 6) / 2) ** 2.6;
      else { const v = u - 8; a = 1.501 - abs(sin(v * 7)) * 0.07 * exp(-v * 3); seen = 1 - THREE.MathUtils.clamp((v - 4) / 0.9, 0, 1); }
      m.copy(this.hinge).multiply(ang(0, 0, -a)).multiply(this.unhinge);
      if (seen !== this.seen) { this.seen = seen; for (const [o, test] of this.fades) { o.material.opacity = seen; o.material.alphaTest = test * seen; o.visible = seen > 0.02; } }
    } else if (this.kind === 'Look') this.about(ang(0, sin(now * 0.5) * sin(now * 0.23) * 0.3, 0));
    else if (this.kind === 'Bob') {
      const ph = now * (d.Speed ?? 1) + (d.Phase ?? 0), r = d.Roll ?? 0;
      this.about(ang(sin(ph * 0.8) * r, sin(ph * 0.4) * (d.Turn ?? 0), cos(ph * 0.7) * r)); m.elements[13] += sin(ph) * (d.Up ?? 0.2);
    } else if (this.kind === 'Swim') {
      const ph = d.Phase + now * d.Speed / d.R, p = V(cos(ph) * d.R, d.Flat ? 0 : sin(now * 0.9 + d.Phase * 3) * 0.35, sin(ph) * d.R * 0.6).applyMatrix4(this.center), dir = V(-sin(ph), 0, cos(ph) * 0.6).applyMatrix4(this.rot);
      m.lookAt(p, dir.add(p), UP).setPosition(p).multiply(ang(0, sin(now * 5 + d.Phase) * 0.07, 0)).multiply(this.rel);
    } else if (this.kind === 'Swing') m.copy(this.base).multiply(ang(sin(now * 1.1) * 0.05, sin(now * 0.4) * 0.12, sin(now * 0.9) * 0.07));
    else if (this.kind === 'Heat') { const h = 3.5 + 8 * (0.5 - 0.5 * cos(now * 0.55)); this.red.matrix.makeScale(1.1, h, 0.5).setPosition(0, h / 2, 0); this.red.matrixWorldNeedsUpdate = true; }
    else if (this.kind === 'Crawl') {
      const w = now * 0.2, point = a => V(cos(a) * 11.5, 0, sin(a) * 5.4 + sin(a * 7) * 0.5).applyMatrix4(this.base);
      for (const { k, it } of this.order) { const a = w - k * 0.062, p = point(a); it.now.lookAt(p, point(a + 0.05), UP).setPosition(p); }
      const head = this.byNumber[this.first].now;
      for (const it of this.items) if (it.kind === 'H') it.now.multiplyMatrices(head, it.off); else if (it.kind === 'M') it.now.multiplyMatrices(this.byNumber[it.on].now, it.off);
      for (const { mesh, list } of this.meshes) { list.forEach((it, i) => mesh.setMatrixAt(i, T0.copy(it.now).scale(it.size))); mesh.instanceMatrix.needsUpdate = true; }
    }
    this.root.matrixWorldNeedsUpdate = true;
  }
  about(turn) { const p = this.box; this.root.matrix.makeTranslation(p.x, p.y, p.z).multiply(turn).multiply(T1.makeTranslation(-p.x, -p.y, -p.z)).multiply(this.base); }
}

// the people in the scenes: they fish and chop. The body turns at the hips, the arms at the shoulders.
class Worker {
  constructor(d) {
    const base = this.base = cf(d.base), inv = base.clone().invert(), k = d.scale; this.d = d; this.seed = d.seed; this.root = group(base); this.root.name = 'HICOPPerson'; this.at = V(d.base[0], d.base[1] + 3, d.base[2]);
    const part = (list, y) => { const g = group(); if (list.length) g.add(...merged(list, M().makeTranslation(0, -y, 0).multiply(inv))); return g; };
    this.hip = 2.95 * k; this.shoulder = 4.38 * k; this.legs = part(d.groups.legs, 0); this.body = part(d.groups.body, this.hip); this.arms = part(d.groups.arms, this.shoulder); this.line = part(d.groups.line, 0);
    this.body.add(this.arms); this.root.add(this.legs, this.body, this.line);
  }
  move(now) {
    const s = this.seed, breath = sin(now * 1.6 + s) * 0.012; let lean = 0, twist = 0, arm = 0;
    if (this.d.pose === 'Chop') {                    // in time with the falling tree: chop, then watch it fall
      const u = now % 13;
      if (u < 5.7) { const t = (u % 1.42) / 1.42, down = t < 0.62 ? 0 : t < 0.76 ? ((t - 0.62) / 0.14) ** 2 : 1 - THREE.MathUtils.smoothstep(t, 0.82, 1); arm = -1.35 * down; lean = -0.3 * down; twist = 0.22 * down; }
      else { lean = 0.05; twist = sin((u - 5.7) * 0.5) * 0.16; arm = -0.2; }
    } else { twist = sin(now * 0.31 + s) * 0.05; lean = sin(now * 0.7 + s) * 0.015; const tug = max(0, sin(now * 0.45 + s * 2) - 0.8) * 5; arm = 0.02 * sin(now * 0.9 + s) + tug * 0.05 * (0.6 + 0.4 * sin(now * 9)); }
    this.body.matrix.copy(ang(lean + breath, twist, 0)).setPosition(0, this.hip, 0); this.arms.matrix.copy(ang(arm, 0, 0)).setPosition(0, this.shoulder - this.hip, 0);
    this.line.matrix.makeTranslation(0, sin(now * 1.3 + s) * 0.05, 0); this.root.matrixWorldNeedsUpdate = true;
  }
}

export class HicopWorld {
  constructor(data, scene, billboards, { lowDetail = false } = {}) {
    this.group = new THREE.Group(); this.group.name = 'HICOPObby'; this.group.visible = false; scene.add(this.group);
    const parts = vivid(Float32Array.from(data.parts)), count = data.solid.length, g = this.group;
    for (const m of buildParts({ stride: 17, count, materials: data.materials }, parts, { oneGroup: true }).meshes) { if (m.userData.invisible) m.visible = false; m.matrixAutoUpdate = false; g.add(m); }
    addTrees(g, data.trees, lowDetail); data.palms.forEach((p, i) => g.add(palm(p, i))); for (const a of data.models) g.add(animal(a)); for (const p of data.plates) g.add(board(p));
    this.moving = [...data.movers.map(d => new Mover(d, lowDetail)), ...data.people.map(d => new Worker(d))]; for (const m of this.moving) { g.add(m.root); m.move(0); }
    const solid = [], seen = [];
    for (let i = 0; i < count; i++) { const o = i * 17, a = partTriangles(parts, o); if (data.solid[i]) solid.push(a); if (parts[o + 15] < 0.25 && (data.solid[i] || max(parts[o + 8], parts[o + 9], parts[o + 10]) > 3)) seen.push(a); }
    this.collider = meshFromTriangles(solid); this.cameraCollider = meshFromTriangles(seen); g.add(this.collider, this.cameraCollider);
    g.add(clouds());
    this.marks = data.marks; this.platform = name => { const p = data.marks[name], m = M().compose(V(p[0], p[1], p[2]), new THREE.Quaternion(p[3], p[4], p[5], p[6]), ONE); return { pos: V(p[0], p[1], p[2]), inv: m.invert(), half: V(p[7] / 2, p[8] / 2, p[9] / 2) }; };
    this.far = lowDetail ? 120 : FAR; this.look = V(0, 0, 0); this.to = V(0, 0, 0);
    // signs: the checkpoints (only the nearest one shows) and the five letter trails
    const box = css => { const e = document.createElement('div'); e.style.cssText = `display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;color:#fff;background:rgba(18,32,48,.92);border:2.5px solid rgb(255,212,36);border-radius:12px;box-sizing:border-box;${css}`; return e; };
    this.checks = ['', 'H', 'I', 'C', 'O', 'P'].map((l, i) => { const el = box('font:700 15px/1.2 Gotham,Montserrat,system-ui,sans-serif'), p = data.marks['HICOPCheckpoint' + l]; return { i, el, pos: V(p[0], p[1], p[2]), item: billboards.add({ pos: p.slice(0, 3), offset: [0, 8.5, 0], px: [170, 46], maxDistance: 120, el }) }; });
    this.trails = [['DOUBLE H', [-257.85, 155.51, 20.82]], ['I JUMP', [-327.28, 149.49, 36.51]], ['C CURVE', [-332.28, 144.12, 107.47]], ['OVERDO', [-392.57, 137.96, 134.32]], ['P TRAIL', [-411.31, 134.06, 170.6]]].map(([name, pos]) => {
      const el = box('font:700 18px/1.15 Gotham,Montserrat,system-ui,sans-serif'); el.innerHTML = `<span data-keep-color style="color:rgb(255,220,70)">${name}</span><span style="font-size:15px">Extended trail</span>`; return billboards.add({ pos, offset: [0, 5, 0], px: [190, 54], maxDistance: 48, el }); });
    this.show(false);
  }
  show(on) { this.group.visible = on; for (const c of this.checks) c.item.visible = false; for (const t of this.trails) t.visible = on; }
  // small screens get smaller signs, so they cover less of the course
  fitSigns() {
    const small = innerHeight < 480; if (this.small === small) return; this.small = small;
    const set = (item, px, font, sub) => { item.px = px; item.el.style.width = px[0] + 'px'; item.el.style.height = px[1] + 'px'; item.el.style.fontSize = font; item.el.style.borderWidth = small ? '2px' : '2.5px'; if (sub) item.el.lastElementChild.style.fontSize = sub; };
    for (const c of this.checks) set(c.item, small ? [136, 36] : [170, 46], small ? '12.5px' : '15px');
    for (const t of this.trails) set(t, small ? [126, 38] : [190, 54], small ? '14px' : '18px', small ? '12.5px' : '15px');
  }
  signs(letters, camera, feet) {
    this.fitSigns();
    let near = null, best = Infinity; for (const c of this.checks) { const d = c.pos.distanceToSquared(camera.position); if (d < best) { best = d; near = c; } }
    for (const c of this.checks) {
      c.item.visible = c === near && !(this.small && c.pos.distanceToSquared(feet) < 36); if (c !== near) continue;   // on small screens not over the player's own head
      const state = c.i < letters ? 'Reached' : c.i === letters ? 'Current checkpoint' : 'Checkpoint ahead', key = c.i + state; if (c.key === key) continue; c.key = key;
      c.el.innerHTML = (c.i ? `<span data-keep-color style="color:rgb(255,220,70)">Zone ${c.i} / 5</span>` : '<span data-keep-color style="color:rgb(255,220,70)">Start</span>') + `<span>${state}</span>`;
    }
  }
  update(now, camera) {
    camera.getWorldDirection(this.look);
    for (const m of this.moving) {
      this.to.copy(m.at).sub(camera.position); const d = this.to.length(), near = d < this.far && (d < 30 || this.to.dot(this.look) > d * 0.2);
      m.root.visible = d < this.far * 1.6; if (near && (d < 70 || (m.skip = !m.skip))) m.move(now);
    }
  }
}

// ---------- one run ----------
export class HicopRun {
  constructor({ controller, character, rcam, run, onHub }) { Object.assign(this, { controller, character, rcam, base: run, onHub }); this.on = false; this.waiting = []; this.root = V(0, 0, 0); }
  use(world) {
    this.world = world; this.start0 = world.platform('SlideStartPlatform'); this.end = world.platform('EndPlatform'); this.pad = world.platform('TeleportPad');
    this.points = [5, 9, 14, 17, 20].map(n => { const p = world.platform('Platform' + n); p.along = p.pos.clone().sub(S).dot(DIR); return p; });
  }
  get alive() { return this.on; }
  get movementLocked() { return false; }
  start() {
    const c = this.controller; this.on = true; this.letters = 0; this.zone = 1; this.falls = 0; this.quizzing = false; this.waiting = []; this.done = false;
    this.city = { collider: c.collider, dynamic: c.dynamic, camera: this.rcam.collider }; c.collider = this.world.collider; c.dynamic = []; this.rcam.collider = this.world.cameraCollider;
    this.world.show(true); this.putOn(this.start0); this.bar();
    this.base.hud.toast('🛡️ HICOP Obby', 'Jump to each letter and learn what it stands for');
  }
  stop() {
    if (!this.on) return; this.on = false; this.base.hud.levelHigh = false; this.waiting = []; this.world.show(false);
    this.controller.collider = this.city.collider; this.controller.dynamic = this.city.dynamic; this.rcam.collider = this.city.camera; this.controller.ground = null;
  }
  bar() { const h = this.base.hud; h.levelHigh = true;      // the empty top edge, so the bar does not cover the name on the next gate
    h.levelText = [`🛡️ ${THREATS[this.zone - 1].name} · Zone ${this.zone}/5`, `🛡️ Zone ${this.zone}/5`]; h.level.textContent = h.levelText[0]; requestAnimationFrame(() => h.fitLevel()); setTimeout(() => { if (this.on) h.fitLevel(); }, 600); }
  putOn(p) {
    const feet = p.pos.clone().add(V(0, 3, 0)), yaw = Math.atan2(-DIR.x, -DIR.z); this.controller.teleport(feet); this.character.root.visible = true; this.character.facing = yaw; this.character.body.rotation.y = yaw;
    this.rcam.yaw = yaw; this.rcam.pitch = -0.2; this.rcam.distance = Math.hypot(13, 4); this.rcam.target.copy(feet).add(V(0, 4.5, 0));
  }
  recover() { this.falls++; this.putOn(this.quizzing ? this.end : this.letters > 0 ? this.points[this.letters - 1] : this.start0); }
  standsOn(p) { const at = this.root.clone().applyMatrix4(p.inv); return abs(at.x) < p.half.x + 1 && abs(at.z) < p.half.z + 1 && at.y > 0 && at.y < p.half.y + 9; }
  card(i) {
    if (this.base.lesson.open) { this.waiting.push(i); return; }
    const t = THREATS[i]; this.base.lesson.showLetter(t, () => { if (this.on && this.waiting.length) this.card(this.waiting.shift()); });
  }
  update(dt, now, camera) {
    const c = this.controller, r = this.root.copy(c.position); r.y += 3;
    const rel = r.clone().sub(S), along = rel.dot(DIR), lateral = rel.addScaledVector(DIR, -along).length(), above = r.y - (S.y + DIR.y * along), floor = c.grounded;
    this.world.signs(this.letters, camera, c.position);
    // walked back down the staircase: that is the way to the hub
    if (along <= 2 && floor && r.y < S.y - 45 && abs(r.z - S.z) < 13) { this.onHub(); return; }
    const stairs = r.x > S.x + 4 && r.x < -140 && abs(r.z - S.z) < 13 && r.y > 6;
    if (above < -14 && along > 2 || along <= 2 && !floor && !stairs && r.y < S.y - 14 || lateral > 150 || r.y < 0) { this.recover(); return; }
    if (this.quizzing || !floor || along <= 2) return;
    if (lateral < 34 && above > -2 && above < 14) {
      while (this.letters < 5) { const p = this.points[this.letters]; if (!this.standsOn(p) && along < p.along + 4) break; this.letters++; this.card(this.letters - 1); }
      const zone = this.letters === 0 || along > this.points[this.letters - 1].along + 4 ? this.letters + 1 : this.letters;
      if (zone > this.zone && zone <= 5) { this.zone = zone; this.bar(); }
    }
    if ((this.standsOn(this.end) || this.standsOn(this.pad)) && !this.base.lesson.open && !this.waiting.length) this.startQuiz();
  }
  startQuiz() {
    this.quizzing = true; const run = this.base; let paid = 0;
    run.quiz.start({
      hicop: true, title: 'HICOP Quiz', icon: '🛡️', difficulty: 'HICOP', questions: questions(), passScore: PASS_SCORE, leavesPerQuestion: LEAVES_PER_QUESTION, completionLeaves: COMPLETION_LEAVES,
      onAnswer: (score, complete) => { if (score > paid) { run.payQuiet((score - paid) * LEAVES_PER_QUESTION); paid = score; } if (complete && score >= PASS_SCORE) run.payQuiet(COMPLETION_LEAVES); },
    }, () => { this.quizzing = false; if (this.on) this.onHub(); });
  }
}

export async function loadHicop(scene, billboards, base = './', options = {}) { return new HicopWorld(await (await fetch(base + 'data/hicop.json')).json(), scene, billboards, options); }
