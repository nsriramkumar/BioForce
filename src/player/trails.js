// Leaf Shop trails, a port of BioForce's ServerScriptService.GameMenu cosmetic() (the ribbon) and
// StarterPlayerScripts.TrailExtras (the extras):
//  - the ribbon: a Trail between two attachments 1 stud left and right of the root part, 0.3 below it,
//    facing the camera, 0.9 s long, head colour to tail colour, full width to 35%, fading out at the end
//  - forestTrail: little green leaves flutter down behind you
//  - cityTrail: tiny Art Deco skyscrapers pop up along your path
//  - batTrail / bugTrail / foxTrail / botTrail: bats, bugs, fox heads or robot heads on each side
// waterTrail and meadowTrail are the ribbon only. Extras appear only while you move faster than 3 studs/s.
// The Leaf Shop (where trails are bought and equipped) comes in Phase 7; play.html has a test picker.
import * as THREE from 'three';
import { materialFor, shapeGeometry } from '../world/parts.js';

const RGB = (r, g, b) => [r, g, b];
const col = c => new THREE.Color().setRGB(c[0] / 255, c[1] / 255, c[2] / 255, THREE.SRGBColorSpace);
const rnd = (a, b) => a + Math.random() * (b - a);
const rint = (a, b) => Math.floor(rnd(a, b + 1));

// GameMenu TRAIL_LOOK: head and tail colours
export const TRAIL_LOOK = {
  forestTrail: [[90, 215, 95], [30, 140, 60]],
  waterTrail: [[70, 170, 255], [10, 80, 225]],
  meadowTrail: [[255, 232, 40], [255, 180, 0]],
  cityTrail: [[165, 105, 255], [95, 45, 235]],
  batTrail: [[34, 26, 46], [0, 0, 0]],
  bugTrail: [[255, 170, 40], [255, 110, 0]],
  foxTrail: [[245, 115, 30], [185, 60, 15]],
  botTrail: [[175, 180, 190], [95, 100, 112]],
};

const MAX_PARTS = 420, LEAF_EVERY = 0.035, TOWER_EVERY = 2.6, TOWER_SIDE = 2.3, TOWER_HOLD = 1.7;
const SH = { Block: 0, Wedge: 1, Cylinder: 2, Ball: 3, Oval: 3 };

// ---- part specs (TrailExtras) ----
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const P = (size, pos, color, extra = {}) => ({ ...extra, size, pos, color });
function pair(list, s) {
  list.push(s);
  const m = { ...s, pos: V(-s.pos.x, s.pos.y, s.pos.z) };
  if (s.ang) m.ang = [s.ang[0], -s.ang[1], -s.ang[2]];
  if (s.hinge) { m.hinge = V(-s.hinge.x, s.hinge.y, s.hinge.z); m.side = -s.side; }
  list.push(m);
}
function ear(list, cx, baseY, z, w, h, thick, color) {
  list.push(P(V(thick, h, w / 2), V(cx - w / 4, baseY + h / 2, z), color, { shape: 'Wedge', ang: [0, Math.PI / 2, 0] }));
  list.push(P(V(thick, h, w / 2), V(cx + w / 4, baseY + h / 2, z), color, { shape: 'Wedge', ang: [0, -Math.PI / 2, 0] }));
}
const BAT = (() => {
  const body = RGB(38, 30, 48), wing = RGB(22, 16, 30), eye = RGB(255, 214, 40), l = [];
  l.push(P(V(0.62, 0.62, 0.62), V(0, -0.05, 0), body, { shape: 'Ball' }));
  l.push(P(V(0.46, 0.46, 0.46), V(0, 0.42, -0.04), body, { shape: 'Ball' }));
  pair(l, P(V(0.1, 0.26, 0.12), V(0.13, 0.72, -0.02), body, { ang: [0, 0, -0.3] }));
  pair(l, P(V(0.1, 0.1, 0.1), V(0.1, 0.46, -0.25), eye, { shape: 'Ball', mat: 'neon' }));
  pair(l, P(V(0.95, 0.55, 0.05), V(0.72, 0.05, 0), wing, { hinge: V(0.25, 0.08, 0), side: 1 }));
  pair(l, P(V(0.55, 0.42, 0.05), V(1.4, 0.16, 0), wing, { ang: [0, 0, 0.35], hinge: V(0.25, 0.08, 0), side: 1 }));
  return { specs: l, axis: 'Z', speed: 31, amp: 0.7, bias: 0.15, aim: 'full' };
})();
const LADYBUG = (() => {
  const red = RGB(225, 35, 35), black = RGB(25, 22, 22), white = RGB(255, 255, 255), clear = RGB(235, 240, 255), l = [];
  l.push(P(V(0.7, 0.7, 0.7), V(0, 0, 0), red, { shape: 'Ball' }));
  l.push(P(V(0.36, 0.36, 0.36), V(0, -0.02, -0.36), black, { shape: 'Ball' }));
  pair(l, P(V(0.16, 0.16, 0.16), V(0.17, 0.26, 0.02), black, { shape: 'Ball' }));
  pair(l, P(V(0.16, 0.16, 0.16), V(0.2, 0.12, 0.22), black, { shape: 'Ball' }));
  pair(l, P(V(0.08, 0.08, 0.08), V(0.08, 0.04, -0.52), white, { shape: 'Ball' }));
  pair(l, P(V(0.55, 0.03, 0.32), V(0.42, 0.22, 0.05), clear, { alpha: 0.35, hinge: V(0.15, 0.22, 0.05), side: 1 }));
  return { specs: l, axis: 'Z', speed: 75, amp: 0.5, bias: 0.3, aim: 'travel' };
})();
const BEE = (() => {
  const yellow = RGB(255, 205, 20), black = RGB(30, 25, 20), white = RGB(255, 255, 255), clear = RGB(235, 240, 255), l = [];
  l.push(P(V(0.5, 0.5, 0.85), V(0, 0, 0), yellow, { shape: 'Oval' }));
  l.push(P(V(0.1, 0.5, 0.5), V(0, 0, 0.1), black, { shape: 'Cylinder', ang: [0, Math.PI / 2, 0] }));
  l.push(P(V(0.1, 0.49, 0.49), V(0, 0, -0.14), black, { shape: 'Cylinder', ang: [0, Math.PI / 2, 0] }));
  l.push(P(V(0.32, 0.32, 0.32), V(0, 0.02, -0.5), black, { shape: 'Ball' }));
  l.push(P(V(0.06, 0.06, 0.16), V(0, 0, 0.49), black));
  pair(l, P(V(0.09, 0.09, 0.09), V(0.11, 0.08, -0.6), white, { shape: 'Ball' }));
  pair(l, P(V(0.42, 0.03, 0.3), V(0.25, 0.27, 0.02), clear, { alpha: 0.3, hinge: V(0.05, 0.25, 0.02), side: 1 }));
  return { specs: l, axis: 'Z', speed: 80, amp: 0.55, bias: 0.25, aim: 'travel' };
})();
function butterfly(c1, c2) {
  const dark = RGB(35, 28, 28), white = RGB(255, 255, 255), l = [];
  l.push(P(V(0.1, 0.62, 0.1), V(0, 0, 0), dark));
  l.push(P(V(0.16, 0.16, 0.16), V(0, 0.37, 0), dark, { shape: 'Ball' }));
  pair(l, P(V(0.62, 0.52, 0.03), V(0.37, 0.14, 0), c1, { hinge: V(0.05, 0, 0), side: 1 }));
  pair(l, P(V(0.46, 0.4, 0.03), V(0.29, -0.2, 0), c2, { hinge: V(0.05, 0, 0), side: 1 }));
  pair(l, P(V(0.16, 0.54, 0.035), V(0.62, 0.14, 0), dark, { hinge: V(0.05, 0, 0), side: 1 }));
  pair(l, P(V(0.08, 0.08, 0.08), V(0.62, 0.3, -0.03), white, { shape: 'Ball', hinge: V(0.05, 0, 0), side: 1 }));
  pair(l, P(V(0.025, 0.3, 0.025), V(0.06, 0.52, 0), dark, { ang: [0, 0, -0.3] }));
  return { specs: l, axis: 'Y', speed: 25, amp: 0.6, bias: 0.6, aim: 'full' };
}
const FOX = (() => {
  const orange = RGB(240, 115, 30), white = RGB(250, 244, 232), dark = RGB(35, 28, 28), l = [];
  l.push(P(V(1.4, 1, 1.05), V(0, 0.62, 0), orange));
  pair(l, P(V(0.5, 0.45, 1.07), V(0.46, 0.335, -0.01), white));
  l.push(P(V(0.56, 0.4, 0.5), V(0, 0.33, -0.76), white));
  l.push(P(V(0.24, 0.17, 0.1), V(0, 0.48, -1.04), dark));
  pair(l, P(V(0.17, 0.22, 0.06), V(0.3, 0.78, -0.54), dark));
  for (const cx of [0.42, -0.42]) {
    ear(l, cx, 1.1, 0.05, 0.5, 0.62, 0.22, orange);
    ear(l, cx, 1.1 + 0.62 * 0.62, 0.05, 0.5 * 0.38, 0.62 * 0.38, 0.24, dark);
  }
  return { specs: l, aim: 'half' };
})();
const BOT = (() => {
  const grey = RGB(170, 175, 186), dark = RGB(38, 42, 52), red = RGB(255, 45, 35), bolt = RGB(100, 105, 118), l = [];
  l.push(P(V(1.2, 1, 1), V(0, 0, 0), grey, { mat: 'metal' }));
  l.push(P(V(0.98, 0.5, 0.06), V(0, 0.08, -0.52), dark));
  pair(l, P(V(0.24, 0.16, 0.05), V(0.23, 0.1, -0.56), red, { mat: 'neon', ang: [0, 0, 0.35] }));
  l.push(P(V(0.5, 0.1, 0.05), V(0, -0.3, -0.52), dark));
  pair(l, P(V(0.16, 0.38, 0.38), V(0.68, 0, 0), bolt, { shape: 'Cylinder', mat: 'metal' }));
  l.push(P(V(0.06, 0.42, 0.06), V(0, 0.71, 0), bolt, { mat: 'metal' }));
  l.push(P(V(0.2, 0.2, 0.2), V(0, 0.98, 0), red, { shape: 'Ball', mat: 'neon', blink: true }));
  return { specs: l, aim: 'full', scale: 0.9 };
})();
const CREATURES = {
  batTrail: { variants: [BAT], every: 2.2, side: 2.6, life: 1.6, scale: 0.85, start: () => 0.8 + rnd(0, 0.6),
    move: (c, age) => V(0, 1.5 * age + 0.3 * Math.sin(age * 7 + c.phase), 0).addScaledVector(c.out, 0.9 * age).addScaledVector(c.dir, 3 * age),
    tilt: (c, age) => 0.3 * Math.sin(age * 5 + c.phase) },
  bugTrail: { variants: [LADYBUG, BEE, butterfly(RGB(255, 95, 190), RGB(255, 160, 225)), butterfly(RGB(60, 140, 255), RGB(120, 190, 255))],
    every: 1.9, side: 2.4, life: 1.6, scale: 1.6, start: () => rnd(-0.9, 0.9),
    move: (c, age) => V(0, 0.45 * Math.sin(age * 9 + c.phase), 0).addScaledVector(c.out, 0.35 * Math.sin(age * 5 + c.phase * 2)).addScaledVector(c.dir, 4.5 * age) },
  foxTrail: { variants: [FOX], every: 2.6, side: 2.9, life: 1.8, ground: true, scale: 1.25,
    move: (c, age) => V(0, 0.5 * Math.abs(Math.sin(age * 6 + c.phase)), 0).addScaledVector(c.dir, 2 * age),
    tilt: (c, age) => 0.2 * Math.sin(age * 4 + c.phase) },
  botTrail: { variants: [BOT], every: 2.6, side: 2.9, life: 1.8, scale: 1.3, start: () => 0.2 + rnd(0, 0.5),
    move: (c, age) => V(0, 0.3 * Math.sin(age * 4 + c.phase), 0).addScaledVector(c.dir, 4 * age),
    tilt: (c, age) => 0.15 * Math.sin(age * 3 + c.phase) },
};
for (const kind of Object.values(CREATURES)) for (const v of kind.variants) for (const sp of v.specs) {
  if (sp.ang) sp.rot = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(sp.ang[0], sp.ang[1], sp.ang[2], 'XYZ'));
  sp.material = materialFor(sp.mat || 'smoothplastic', sp.color.map(x => x / 255), sp.alpha || 0);
}
const FLAP = {
  X: a => new THREE.Matrix4().makeRotationX(-a),
  Y: a => new THREE.Matrix4().makeRotationY(-a),
  Z: a => new THREE.Matrix4().makeRotationZ(a),
};

// tiny Art Deco tower, pivot at the bottom centre
const STONE = RGB(118, 124, 140), GLOW = RGB(255, 196, 64);
function towerTemplate() {
  const g = new THREE.Group();
  const block = (size, y, color = STONE, mat = 'smoothplastic', x = 0, z = 0) => {
    const m = new THREE.Mesh(shapeGeometry[0], materialFor(mat, color.map(c => c / 255), 0));
    m.scale.set(...size); m.position.set(x, y, z); g.add(m);
  };
  block([1.2, 0.5, 1], 0.25); block([0.75, 1.8, 0.62], 1.4); block([0.54, 0.45, 0.46], 2.525); block([0.4, 0.32, 0.34], 2.91);
  block([0.26, 0.36, 0.26], 3.25, GLOW, 'neon'); block([0.07, 0.7, 0.07], 3.78, RGB(230, 232, 240), 'metal');
  for (const z of [-0.315, 0.315]) for (const x of [-0.22, 0, 0.22]) block([0.07, 1.5, 0.02], 1.45, GLOW, 'neon', x, z);
  return g;
}
const LEAF_GREENS = [RGB(95, 210, 60), RGB(40, 170, 60), RGB(150, 225, 60), RGB(25, 135, 50)];
const backOut = x => { x -= 1; return 1 + 2.70158 * x ** 3 + 1.70158 * x ** 2; };
function popScale(age, life) {
  if (age < 0.22) return backOut(age / 0.22);
  if (age > life - 0.3) { const x = (age - (life - 0.3)) / 0.3; return 1 - x * x; }
  return 1;
}

export class Trails {
  constructor(scene, camera, collider) {
    this.scene = scene; this.camera = camera; this.collider = collider;
    this.equipped = localStorage.getItem('bioforce.trail') || '';
    this.group = new THREE.Group(); this.group.name = 'TrailExtras'; scene.add(this.group);
    this.ray = new THREE.Raycaster(); this.ray.firstHitOnly = true;
    this.tower = towerTemplate();
    this.items = [];   // leaves, towers, critters: { kind, obj, born, ... }
    this.live = 0;
    this.s = null;
    this.buildRibbon();
  }

  equip(id) {
    this.equipped = TRAIL_LOOK[id] ? id : '';
    localStorage.setItem('bioforce.trail', this.equipped);
    this.points.length = 0; this.s = null;
    this.ribbon.visible = false;
  }

  // ---- the Trail ribbon ----
  buildRibbon() {
    const N = 64;
    this.points = [];
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 2 * 3), 3));
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(N * 2 * 4), 4));
    const idx = [];
    for (let i = 0; i < N - 1; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    g.setIndex(idx);
    this.ribbon = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
    this.ribbon.frustumCulled = false; this.ribbon.visible = false; this.ribbon.userData.N = N;
    this.scene.add(this.ribbon);
  }
  updateRibbon(now, center) {
    const look = TRAIL_LOOK[this.equipped], P = this.points, N = this.ribbon.userData.N;
    if (!look || !center) { this.ribbon.visible = false; P.length = 0; return; }
    const last = P[P.length - 1];
    if (!last || last.p.distanceTo(center) >= 0.05) P.push({ p: center.clone(), t: now });   // MinLength 0.05
    else last.t = now;
    while (P.length && now - P[0].t > 0.9) P.shift();                                     // Lifetime 0.9
    while (P.length > N) P.shift();
    if (P.length < 2) { this.ribbon.visible = false; return; }
    this.ribbon.visible = true;
    const head = col(look[0]), tail = col(look[1]);
    const pos = this.ribbon.geometry.attributes.position.array, cl = this.ribbon.geometry.attributes.color.array;
    const dir = new THREE.Vector3(), view = new THREE.Vector3(), side = new THREE.Vector3(), c = new THREE.Color();
    for (let i = 0; i < N; i++) {
      const k = Math.min(i, P.length - 1), pt = P[k];
      const age = Math.min(1, (now - pt.t) / 0.9);                 // 0 at the player, 1 at the end
      const a = P[Math.max(0, k - 1)].p, b = P[Math.min(P.length - 1, k + 1)].p;
      dir.subVectors(b, a); if (dir.lengthSq() < 1e-6) dir.set(1, 0, 0);
      view.subVectors(this.camera.position, pt.p);
      side.crossVectors(dir, view).normalize().multiplyScalar(1 * (1 + (0.35 - 1) * age));  // 2 studs wide x WidthScale
      pos.set([pt.p.x + side.x, pt.p.y + side.y, pt.p.z + side.z, pt.p.x - side.x, pt.p.y - side.y, pt.p.z - side.z], i * 6);
      const tr = age < 0.6 ? 0.15 * age / 0.6 : 0.15 + 0.85 * (age - 0.6) / 0.4;
      c.copy(head).lerp(tail, age);
      for (let s = 0; s < 2; s++) cl.set([c.r, c.g, c.b, i < P.length ? 1 - tr : 0], (i * 2 + s) * 4);
    }
    this.ribbon.geometry.attributes.position.needsUpdate = true;
    this.ribbon.geometry.attributes.color.needsUpdate = true;
  }

  ground(from, down) {
    this.ray.set(from, new THREE.Vector3(0, -1, 0)); this.ray.far = down;
    const hit = this.ray.intersectObject(this.collider, false)[0];
    return hit ? hit.point : null;
  }

  // ---- extras ----
  spawnLeaf(rootPos, look, right) {
    const mat = materialFor('smoothplastic', LEAF_GREENS[rint(0, 3)].map(c => c / 255), 0).clone();
    mat.transparent = true;
    const m = new THREE.Mesh(shapeGeometry[3], mat);
    m.scale.set(0.65, 0.06, 1.1);
    const start = rootPos.clone().addScaledVector(look, -1.3).addScaledVector(right, rnd(-1, 1)); start.y += rnd(-1.2, 0.4);
    const spin = new THREE.Quaternion().setFromEuler(new THREE.Euler(rnd(0, 6.28), rnd(0, 6.28), rnd(0, 6.28)));
    const turn = new THREE.Quaternion().setFromEuler(new THREE.Euler(rnd(-3, 3), rnd(-3, 3), rnd(-3, 3)));
    m.position.copy(start); m.quaternion.copy(spin);
    this.group.add(m); this.live++;
    this.items.push({ kind: 'leaf', obj: m, born: this.now, start, drift: V(rnd(-1.5, 1.5), -rnd(1.5, 2.5), rnd(-1.5, 1.5)), spin, end: spin.clone().multiply(turn) });
  }
  spawnTower(at, dir) {
    const m = this.tower.clone();
    m.position.copy(at);
    m.rotation.set(0, Math.atan2(-dir.x, -dir.z) + rnd(-0.3, 0.3), 0);   // CFrame.lookAt along dir
    m.scale.setScalar(0.05);
    this.group.add(m); this.live += 12;
    this.items.push({ kind: 'tower', obj: m, born: this.now });
  }
  spawnCritter(kind, rootPos, dir, side) {
    const variant = kind.variants[rint(0, kind.variants.length - 1)];
    const out = V(-dir.z, 0, dir.x).multiplyScalar(side);
    let spot = rootPos.clone().addScaledVector(dir, -1.2).addScaledVector(out, kind.side);
    if (kind.ground) { const hit = this.ground(spot.clone().setY(spot.y + 2), 9); if (!hit) return; spot = hit.clone(); }
    else spot.y += kind.start();
    const g = new THREE.Group();
    const parts = variant.specs.map(sp => {
      const m = new THREE.Mesh(shapeGeometry[SH[sp.shape || 'Block']], sp.blink ? sp.material.clone() : sp.material);
      m.matrixAutoUpdate = false; g.add(m); return m;
    });
    this.group.add(g); this.live += parts.length;
    this.items.push({ kind: 'critter', type: kind, variant, obj: g, parts, base: spot, out, dir: dir.clone(), born: this.now,
      phase: rnd(0, 6.28), scale: (kind.scale || 1) * (variant.scale || 1) });
  }

  update(dt, now, rootPos, velocity, facing) {
    this.now = now;
    const kind = this.equipped;
    this.updateRibbon(now, rootPos && TRAIL_LOOK[kind] ? rootPos.clone().setY(rootPos.y - 0.3) : null);
    const creature = CREATURES[kind];
    if (rootPos && (kind === 'forestTrail' || kind === 'cityTrail' || creature) && rootPos.distanceTo(this.camera.position) <= 160) {
      const s = this.s || (this.s = { leaf: 0, last: rootPos.clone(), side: 1 });
      const flat = V(velocity.x, 0, velocity.z);
      if (flat.length() > 3) {
        const moved = Math.hypot(rootPos.x - s.last.x, rootPos.z - s.last.z);
        const dir = flat.clone().normalize();
        if (kind === 'forestTrail') {
          s.leaf = Math.min(s.leaf + dt, LEAF_EVERY * 3);
          const look = facing.clone().setY(0).normalize(), right = V(-look.z, 0, look.x);
          while (s.leaf >= LEAF_EVERY) { s.leaf -= LEAF_EVERY; if (this.live < MAX_PARTS) this.spawnLeaf(rootPos, look, right); }
        } else if (kind === 'cityTrail') {
          if (moved >= TOWER_EVERY) {
            s.last.copy(rootPos);
            if (this.live + 12 <= MAX_PARTS) {
              s.side = -s.side;
              const from = rootPos.clone().addScaledVector(dir, -1.6).addScaledVector(V(-dir.z, 0, dir.x), TOWER_SIDE * s.side);
              const hit = this.ground(from, 8);
              if (hit) this.spawnTower(hit, dir);
            }
          }
        } else if (moved >= creature.every) {
          s.last.copy(rootPos); s.side = -s.side;
          if (this.live + 16 <= MAX_PARTS) this.spawnCritter(creature, rootPos, dir, s.side);
        }
      } else s.leaf = 0;
    } else this.s = null;
    this.animate(now);
  }

  animate(now) {
    const cam = this.camera.position, aim = new THREE.Matrix4(), m = new THREE.Matrix4(), t = new THREE.Matrix4();
    const up = V(0, 1, 0);
    this.items = this.items.filter(it => {
      const age = now - it.born;
      if (it.kind === 'leaf') {
        // fall: 1.3 s Sine Out; fade over 0.5 s after 0.8 s
        const k = Math.min(1, age / 1.3), e = Math.sin(k * Math.PI / 2);
        it.obj.position.copy(it.start).addScaledVector(it.drift, e);
        it.obj.quaternion.slerpQuaternions(it.spin, it.end, e);
        it.obj.material.opacity = 1 - Math.min(1, Math.max(0, (age - 0.8) / 0.5));
        if (age >= 1.3) { this.drop(it, 1); return false; }
        return true;
      }
      if (it.kind === 'tower') {
        let s;
        if (age < 0.22) s = 0.05 + (1 - 0.05) * backOut(age / 0.22);
        else if (age < TOWER_HOLD) s = 1;
        else { const x = Math.min(1, (age - TOWER_HOLD) / 0.35); s = 1 + (0.01 - 1) * x * x; }
        it.obj.scale.setScalar(Math.max(s, 0.01));
        if (age >= TOWER_HOLD + 0.35) { this.drop(it, 12); return false; }
        return true;
      }
      const kind = it.type, variant = it.variant;
      if (age >= kind.life) { this.drop(it, it.parts.length); return false; }
      const s = Math.max(popScale(age, kind.life), 0.02) * it.scale;
      const pos = it.base.clone().add(kind.move(it, age));
      let to;
      if (variant.aim === 'travel') to = it.dir.clone();
      else {
        to = cam.clone().sub(pos);
        if (variant.aim === 'half') to.y *= 0.5;
        if (Math.hypot(to.x, to.z) < 0.3) to = it.dir.clone().negate();
      }
      aim.lookAt(pos, pos.clone().add(to), up); aim.setPosition(pos);
      if (kind.tilt) aim.multiply(t.makeRotationZ(kind.tilt(it, age)));
      it.obj.matrixAutoUpdate = false; it.obj.matrix.copy(aim); it.obj.matrixWorldNeedsUpdate = true;
      const flap = variant.axis && FLAP[variant.axis];
      const a = flap && variant.bias + variant.amp * Math.sin(age * variant.speed + it.phase);
      variant.specs.forEach((sp, j) => {
        const p = it.parts[j];
        if (flap && sp.hinge) m.makeTranslation(sp.hinge.x * s, sp.hinge.y * s, sp.hinge.z * s).multiply(flap(a * sp.side)).multiply(t.makeTranslation((sp.pos.x - sp.hinge.x) * s, (sp.pos.y - sp.hinge.y) * s, (sp.pos.z - sp.hinge.z) * s));
        else m.makeTranslation(sp.pos.x * s, sp.pos.y * s, sp.pos.z * s);
        if (sp.rot) m.multiply(sp.rot);
        m.multiply(t.makeScale(sp.size.x * s, sp.size.y * s, sp.size.z * s));
        p.matrix.copy(m);
        if (sp.blink) { p.material.transparent = true; p.material.opacity = (age * 4) % 1 < 0.5 ? 1 : 0.15; }
      });
      return true;
    });
  }
  drop(it, n) { this.group.remove(it.obj); this.live -= n; if (it.kind === 'leaf') it.obj.material.dispose(); }
}
