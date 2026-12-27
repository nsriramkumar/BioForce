// The Canopy Park of the City (data/park.json): visitors who eat, read, rest and chat, and the two dogs that walk beside their owners.
// The same poses and steps as ReplicatedStorage.ParkPeoplePose and StarterPlayerScripts.CanopyParkWalkers in the Roblox place.
// The dog owners themselves walk with people.js. One skinned mesh for each person or dog = one draw call.
import * as THREE from 'three';
import { sculptor, skinned, turn } from './sculpt.js';
import { buildPerson, JOINTS, HIP, KNEE, ANKLE, HX, SHOULDER, ELBOW, NECK, THIGH } from './people.js';

const SX = 0.71, RAD = Math.PI / 180, { sin, cos, asin, sqrt, exp, max, min, PI } = Math;
const clamp = THREE.MathUtils.clamp, smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const V = (x, y, z) => new THREE.Vector3(x, y, z), X = V(1, 0, 0), Z = V(0, 0, 1);

// what they hold hangs on a joint, like every other shape
const HOLD = {
  Eat(k) { k.at('F2'); k.B(0.68, 2.2, -0.12, 0.16, 0.36, 0.42, 0xdeb878); k.B(0.68, 2.2, -0.12, 0.09, 0.4, 0.46, 0x7ab04e); k.B(0.68, 2.19, -0.12, 0.05, 0.38, 0.44, 0xce523e); },
  Read(k) { k.at('T'); k.both(s => { k.B(s * 0.27, 3.56, -1.04, 0.54, 0.06, 0.74, 0x2c5c96, [38, 0, s * 9]); k.B(s * 0.26, 3.6, -1.02, 0.49, 0.06, 0.68, 0xf8f4e8, [38, 0, s * 9]); }); },
};

// ---------- the visitors ----------
const up = V(0, 0, 0), right = V(0, 0, 0), back = V(0, 0, 0), L = new THREE.Matrix4(), P1 = new THREE.Matrix4();
function limb(dir) {      // turns a limb that hangs down at rest into this direction
  up.copy(dir).negate(); right.copy(X).addScaledVector(up, -up.x); if (right.length() > 0.05) right.normalize(); else right.copy(Z);
  return L.makeBasis(right, up, back.crossVectors(right, up));
}
const S0 = V(0, 0, 0), U0 = V(0, 0, 0), E0 = V(0, 0, 0), pole = V(0, 0, 0), D = V(0, 0, 0), hand1 = V(0, 0, 0), hand2 = V(0, 0, 0), goal = V(0, 0, 0);
function arm(j, i, s, k, hand) {      // the hand goes to a point of the body's own space; the elbow points down and out
  S0.set(s * SX, SHOULDER, 0); U0.copy(hand).sub(S0); const len = clamp(U0.length(), 0.25, 1.98); U0.normalize();
  pole.set(s * 0.45, -1, 0.35); pole.addScaledVector(U0, -pole.dot(U0)).normalize();
  const a = clamp(len / 2, 0, 1); E0.copy(S0).addScaledVector(U0, a).addScaledVector(pole, sqrt(1 - a * a));
  j['A' + i].copy(j.T).multiply(P1.makeTranslation(S0.x * k, S0.y * k, S0.z * k)).multiply(limb(D.copy(E0).sub(S0).normalize())).multiply(P1.makeTranslation(-S0.x * k, -S0.y * k, -S0.z * k));
  j['F' + i].copy(j.T).multiply(P1.makeTranslation(E0.x * k, E0.y * k, E0.z * k)).multiply(limb(D.copy(S0).addScaledVector(U0, len).sub(E0).normalize())).multiply(P1.makeTranslation(-s * SX * k, -ELBOW * k, 0));
}

class Visitor {
  constructor(d, material) {
    Object.assign(this, d); this.k = d.look.size; this.pos = V(...d.at); this.base = new THREE.Matrix4().makeRotationY(Math.atan2(-d.face[0], -d.face[1])).setPosition(this.pos); this.due = 0;
    Object.assign(this, skinned(JOINTS, buildPerson(d.look, parseInt(d.top, 16), HOLD[d.kind]), material, 'ParkPerson'));
  }
  pose(now) {
    const { j, k, seed, mate, seat, kind } = this, breathe = sin(now * 1.6 + seed) * 0.014, slow = sin(now * 0.31 + seed) * sin(now * 0.19 + seed * 2);
    if (seat > 0) {
      const hip = seat + 0.3 * k, small = hip > 1.68 * k;                // a child: the feet do not reach the ground
      j.R.copy(this.base).multiply(P1.makeTranslation(0, hip - HIP * k, 0));
      turn(j.T, j.R, 0, HIP, k, (kind === 'Eat' ? -0.13 : kind === 'Rest' ? 0.08 : 0.02) + breathe * 0.5, slow * 0.06, slow * 0.02);
      for (let i = 1; i < 3; i++) {
        const s = i === 1 ? -1 : 1, th = small ? 84 * RAD : 90 * RAD - asin(clamp((hip - KNEE * k) / (THIGH * k), -0.35, 0.5));
        const kn = small ? th - sin(now * 2.3 + seed + i * PI) * 0.24 : th - (i === 1 ? 0.16 : -0.1) - slow * 0.03;
        turn(j['U' + i], j.R, s * HX, HIP, k, th, 0, s * 0.07); turn(j['S' + i], j['U' + i], s * HX, KNEE, k, -kn, 0, 0); turn(j['B' + i], j['S' + i], s * HX, ANKLE, k, small ? -0.15 : kn - th, 0, 0);
      }
    } else {
      j.R.copy(this.base); turn(j.T, j.R, 0, HIP, k, breathe * 0.4, slow * 0.12, slow * 0.035);
      for (let i = 1; i < 3; i++) {
        const s = i === 1 ? -1 : 1;
        turn(j['U' + i], j.R, s * HX, HIP, k, i === 1 ? 0.05 : -0.03, 0, s * 0.035); turn(j['S' + i], j['U' + i], s * HX, KNEE, k, i === 1 ? -0.07 : 0, 0, 0); turn(j['B' + i], j['S' + i], s * HX, ANKLE, k, i === 1 ? 0.02 : 0.03, 0, 0);
      }
    }
    let nod = breathe, look = slow * 34 * RAD;
    if (kind === 'Eat') {
      const y = HIP + (this.table - seat) / k - 0.13, u = (now / 8.5 + seed) % 1, lift = smooth(u / 0.13) * (1 - smooth((u - 0.3) / 0.13));
      hand1.set(-0.42, y, -1.02); hand2.set(0.44, y + 0.06, -0.98).lerp(goal.set(0.4, 4.56, -0.78), lift); hand2.y += sin(lift * PI) * 0.1;
      nod = -0.1 - lift * 0.06 + (u > 0.2 && u < 0.62 ? sin(now * 9) * 0.02 : 0); look *= 1 - lift;
    } else if (kind === 'Read') {
      hand1.set(-0.36, 3.5, -0.98); hand2.set(0.36, 3.5, -0.98); nod = -0.42 + breathe; look = 9 * RAD * (((now / 11 + seed) % 1) * 2 - 1);
    } else if (kind === 'Rest') {
      const talk = smooth(sin(now * 0.4 + seed * 3) * 2.2 - 0.8);
      hand1.set(-0.36, 3.24, -0.76); hand2.set(0.36, 3.24, -0.76).lerp(goal.set(0.56, 3.75 + sin(now * 3.1) * 0.1, -0.82 + sin(now * 2.3) * 0.08), talk);
      look = look * 0.5 + 46 * RAD * mate * smooth(sin(now * 0.33 + (mate > 0 ? 0 : 0.5)) * 2 + 0.2);
    } else {
      const mine = smooth(sin(now * 0.42 + (mate > 0 ? 0 : PI)) * 2.4);      // they speak in turns
      hand1.set(-0.8, 2.46, -0.08).lerp(goal.set(-0.5, 3.6 + sin(now * 2.7) * 0.12, -0.78), clamp(mine * (0.55 + 0.45 * sin(now * 0.9)), 0, 1));
      hand2.set(0.8, 2.46, -0.08).lerp(goal.set(0.52, 3.72 + sin(now * 3.3) * 0.14, -0.84 + sin(now * 2.1) * 0.1), mine);
      nod = breathe + (1 - mine) * sin(now * 2.4) * 0.05 * smooth(sin(now * 0.8) * 3); look *= 0.35;
    }
    arm(j, 1, -1, k, hand1); arm(j, 2, 1, k, hand2); turn(j.H, j.T, 0, NECK, k, nod, look, slow * 0.05);
  }
}

// ---------- the dogs: front = -Z, paws at y = 0 ----------
const DOG = ['R', 'H', 'W', 'U1', 'U2', 'U3', 'U4', 'S1', 'S2', 'S3', 'S4'], STEP = [0, PI, PI * 1.25, PI * 0.25];      // a dog walks with four beats
function buildDog(c) {
  const k = sculptor(DOG, c.size), { E, B, bar } = k, paw = c.paw ?? c.coat;
  k.at('R'); E(0, 1.26, -0.36, 0.62, 0.8, 0.92, c.coat); E(0, 1.3, 0.1, 0.56, 0.64, 1.2, c.coat); E(0, 1.3, 0.52, 0.56, 0.66, 0.66, c.coat); E(0, 1.1, -0.42, 0.46, 0.6, 0.74, c.light); E(0, 1.13, 0.12, 0.42, 0.44, 0.96, c.light);
  k.at('H'); bar([0, 1.36, -0.6], [0, 1.86, -0.98], 0.42, c.coat); E(0, 1.42, -0.74, 0.36, 0.56, 0.34, c.light); bar([0, 1.585, -0.77], [0, 1.635, -0.81], 0.46, c.collar); E(0, 1.42, -0.96, 0.09, 0.1, 0.05, 0xe6be46);
  E(0, 1.98, -1.08, 0.46, 0.46, 0.54, c.coat); E(0, 1.92, -1.3, 0.3, 0.3, 0.36, c.coat); E(0, 1.88, -1.46, 0.23, 0.2, 0.42, c.light); E(0, 1.79, -1.42, 0.17, 0.1, 0.34, c.light); E(0, 1.795, -1.52, 0.11, 0.035, 0.24, 0xec7882); E(0, 1.94, -1.65, 0.115, 0.09, 0.09, 0x1a1818);
  if (c.blaze) E(0, 2.08, -1.26, 0.12, 0.2, 0.3, c.blaze, [-30, 0, 0]);
  k.both(s => { E(s * 0.135, 2.03, -1.3, 0.085, 0.085, 0.06, 0x281a12); E(s * 0.125, 2.05, -1.332, 0.024, 0.024, 0.02, 0xffffff); E(s * 0.235, 1.95, -1, 0.1, 0.46, 0.28, c.ear, [0, 0, s * 10]); E(s * 0.2, 2.13, -1.02, 0.16, 0.14, 0.24, c.ear); });
  for (let i = 1; i < 5; i++) {
    const x = i % 2 ? -0.2 : 0.2, hind = i > 2, z = hind ? 0.74 : -0.46;
    k.at('U' + i); if (hind) { E(x * 1.06, 1.08, 0.54, 0.26, 0.66, 0.5, c.coat); bar([x, 0.92, 0.5], [x, 0.62, 0.74], 0.18, c.coat); } else { E(x, 1.12, -0.46, 0.24, 0.6, 0.36, c.coat); bar([x, 1, -0.48], [x, 0.6, -0.46], 0.18, c.coat); }
    k.at('S' + i); E(x, hind ? 0.62 : 0.6, z, 0.17, 0.18, 0.18, paw); bar([x, 0.61, z], [x, 0.1, z - 0.03], 0.135, paw); E(x, 0.075, z - 0.09, 0.18, 0.15, 0.28, paw);
  }
  k.at('W'); bar([0, 1.46, 0.76], [0, 1.72, 1.12], 0.15, c.coat); E(0, 1.68, 1.1, 0.2, 0.26, 0.56, c.coat, [-36, 0, 0]); E(0, 1.86, 1.32, 0.13, 0.15, 0.26, c.light, [-40, 0, 0]);
  return k.geometry();
}

class Dog {
  constructor(d, i, owner, material) {
    this.k = d.size; this.owner = owner; this.seed = i * 3 + d.size * 10; this.phase = 0; this.walk = 0; this.pos = V(0, 0, 0); this.last = 0; this.due = 0;
    Object.assign(this, skinned(DOG, buildDog(d), material, 'ParkDog'));
    this.leash = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 1), new THREE.MeshStandardMaterial({ color: d.collar, roughness: 0.7 })); this.leash.name = 'Leash'; this.leash.matrixAutoUpdate = false; this.leash.frustumCulled = false; this.leash.visible = false;
  }
  move(now) {
    const { k, j, owner, seed, pos } = this, dt = min(now - (this.last || now), 0.2), first = !this.last; this.last = now;
    const lx = -sin(owner.yaw), lz = -cos(owner.yaw), a = 1.4 + sin(now * 0.23 + seed) * 0.16, b = 1.3 + sin(now * 0.31 + seed) * 0.35;      // on the right of the owner, a little ahead
    goal.set(owner.pos.x - lz * a + lx * b, owner.pos.y, owner.pos.z + lx * a + lz * b); const jump = first || goal.distanceTo(pos) > 6;
    D.copy(pos); if (jump) pos.copy(goal); else pos.lerp(goal, 1 - exp(-dt * 5)); const step = jump ? 0 : D.distanceTo(pos);
    this.walk += (clamp((dt > 0 ? step / dt : 0) / 2.2, 0, 1) - this.walk) * (1 - exp(-dt * 6)); this.phase = (this.phase + step / (2.1 * k) * 2 * PI) % (2 * PI);
    this.yaw ??= owner.yaw; const d = ((owner.yaw - this.yaw + PI) % (2 * PI) + 2 * PI) % (2 * PI) - PI; this.yaw += d * (1 - exp(-dt * 4));
    const w = this.walk, ph = this.phase, sniff = max(0, sin(now * 0.37 + seed) * 2 - 1.1) * (1 - w * 0.6);      // now and then the nose goes to the ground
    P1.makeTranslation(pos.x, pos.y + sin(ph * 2) * 0.025 * w * k, pos.z); turn(j.R, P1, 0, 0, 1, sin(ph * 2) * 0.012 * w, this.yaw, sin(ph) * 0.03 * w);
    turn(j.H, j.R, 0, 1.42, k, -0.75 * min(sniff, 1) + sin(ph * 2) * 0.035 * w + sin(now * 1.9) * 0.015, sin(now * 0.53 + seed) * sin(now * 0.29) * 0.55, 0, -0.62);
    turn(j.W, j.R, 0, 1.46, k, 0.1, sin(now * (7 + 3 * w)) * 0.42, 0, 0.78);
    for (let i = 1; i < 5; i++) {
      const c = ph + STEP[i - 1], swing = sin(c) * 24 * RAD * w, bend = max(0, cos(c)) * 42 * RAD * w, x = i % 2 ? -0.2 : 0.2, hind = i > 2;
      turn(j['U' + i], j.R, x, hind ? 1.12 : 1.1, k, swing, 0, 0, hind ? 0.52 : -0.48); turn(j['S' + i], j['U' + i], x, hind ? 0.62 : 0.6, k, -bend - swing * 0.25, 0, 0, hind ? 0.74 : -0.46);
    }
    // the leash: from the owner's hand to the collar
    const o = owner.k; hand1.set(owner.handX * o, 2.42 * o, -0.05 * o).applyMatrix4(owner.j.F2); hand2.set(0, 1.61 * k, -0.79 * k).applyMatrix4(j.H); hand2.y += 0.2 * k;
    D.copy(hand1).add(hand2).multiplyScalar(0.5); this.leash.matrix.lookAt(hand2, hand1, up.set(0, 1, 0)).setPosition(D).scale(S0.set(1, 1, hand1.distanceTo(hand2))); this.leash.matrixWorldNeedsUpdate = true;
  }
}

export function buildPark(people, { lowDetail = false } = {}) {
  const { park, material, root } = people, owners = people.list.slice(-park.walkers.length), to = V(0, 0, 0), look = V(0, 0, 0), far = lowDetail ? 110 : 190;
  const visitors = park.visitors.map(d => new Visitor(d, material)), dogs = park.dogs.map((d, i) => new Dog(d, i, owners[d.owner], material));
  for (const p of visitors) root.add(p.mesh); for (const d of dogs) root.add(d.mesh, d.leash);
  return {
    visitors, dogs, owners,
    update(camera) {
      const now = performance.now() / 1000, away = camera.position.x < 200; camera.getWorldDirection(look);      // away: other biomes and the hub
      for (const p of visitors) if (sees(p)) p.pose(now);
      for (const d of dogs) { if (d.owner.yaw !== undefined && sees(d)) d.move(now); d.leash.visible = d.mesh.visible && d.owner.mesh.visible; }
      function sees(p) {
        to.copy(p.owner ? p.owner.pos : p.pos).sub(camera.position); const dist = to.length(), seen = !away && dist < far && (dist < 14 || to.dot(look) > dist * 0.25);
        p.mesh.visible = seen; if (!seen) return false;
        p.mesh.castShadow = dist < 70; if (++p.due < (dist < 80 ? 1 : 2)) return false; p.due = 0; return true;
      }
    },
  };
}
