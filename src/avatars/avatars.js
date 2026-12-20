// BioForce avatar costumes, ported from ServerScriptService.Logic.LeafAvatars (A.apply / A.remove).
// data/avatars.json is LeafAvatars.Designs, Outfits, PartColors and HideHats with the LeafCatalog entries,
// exported from Studio. Each piece: [bodyPart, shape B|W|C|S, material, rgb, transparency, fit,
// sx, sy, sz, x, y, z, rx, ry, rz (degrees, CFrame.Angles order), fire?].
import * as THREE from 'three';
import { shapeGeometry, materialFor } from '../world/parts.js';

const SHAPE = { B: 0, W: 1, C: 2, S: 3 };
// LeafAvatars LIMB: outfit colour slots 1 torso, 2 arms, 3 legs, 4 head
const SLOT = { UpperTorso: 1, LowerTorso: 1, LeftUpperArm: 2, LeftLowerArm: 2, LeftHand: 2, RightUpperArm: 2, RightLowerArm: 2, RightHand: 2,
  LeftUpperLeg: 3, LeftLowerLeg: 3, LeftFoot: 3, RightUpperLeg: 3, RightLowerLeg: 3, RightFoot: 3, Head: 4 };
// The sparkle aura on the premium avatars (LeafAvatars.apply, ParticleEmitter "AvatarAura")
const AURA = {
  treeSpirit: [180, 255, 120], lionKing: [255, 210, 80], ecoBot: [90, 240, 230], owlSage: [255, 240, 160], whale: [140, 210, 255],
  liger: 'gradient', bugMix: 'gradient', nightBat: [170, 110, 255], fireWolf: [255, 130, 30], megaBot: [255, 70, 40],
};
const AURA_FAST = new Set(['liger', 'bugMix', 'nightBat', 'fireWolf', 'megaBot']); // Rate 8 instead of 4
const GRADIENT = [[0, [255, 140, 40]], [0.5, [255, 225, 90]], [1, [255, 80, 200]]];

export const RARITY_COLORS = { Common: [140, 200, 120], Rare: [90, 160, 255], Epic: [190, 110, 255], Legendary: [255, 190, 50], Mythical: [255, 80, 170] };

export async function loadAvatars(base = './') {
  const list = await (await fetch(base + 'data/avatars.json')).json();
  return Object.fromEntries(list.map(a => [a.id, a]));
}

function sparkleTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,1)'); grad.addColorStop(0.25, 'rgba(255,255,255,0.6)'); grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad; g.fillRect(0, 0, 64, 64);
  g.fillStyle = 'rgba(255,255,255,0.9)'; // four-point star like sparkles_main
  g.beginPath(); g.moveTo(32, 0); g.lineTo(36, 28); g.lineTo(64, 32); g.lineTo(36, 36); g.lineTo(32, 64); g.lineTo(28, 36); g.lineTo(0, 32); g.lineTo(28, 28); g.closePath(); g.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function flameTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(32, 36, 0, 32, 36, 30);
  grad.addColorStop(0, 'rgba(255,255,255,1)'); grad.addColorStop(0.5, 'rgba(255,255,255,0.45)'); grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad; g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// Small world-space particle pool (Roblox ParticleEmitter / Fire stand-in)
class Particles {
  constructor(scene, texture, max) {
    this.items = [];
    for (let i = 0; i < max; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
      s.visible = false; scene.add(s);
      this.items.push({ s, life: 0, age: 0, v: new THREE.Vector3(), acc: 0, size0: 0, size1: 0, color: null });
    }
  }
  emit(pos, v, life, size0, size1, color, acc = 0) {
    const p = this.items.find(p => !p.s.visible);
    if (!p) return;
    p.s.position.copy(pos); p.v.copy(v); p.life = life; p.age = 0; p.size0 = size0; p.size1 = size1; p.color = color; p.acc = acc;
    p.s.visible = true;
  }
  update(dt) {
    for (const p of this.items) {
      if (!p.s.visible) continue;
      p.age += dt;
      if (p.age >= p.life) { p.s.visible = false; continue; }
      const k = p.age / p.life;
      p.v.y += p.acc * dt;
      p.s.position.addScaledVector(p.v, dt);
      const size = p.size0 + (p.size1 - p.size0) * k;
      p.s.scale.set(size, size, 1);
      const c = typeof p.color === 'function' ? p.color(k) : p.color;
      p.s.material.color.copy(c);
      p.s.material.opacity = p.fade ? 1 - k : 1;
    }
  }
  clear() { for (const p of this.items) p.s.visible = false; }
}

const rgb = a => new THREE.Color().setRGB(a[0] / 255, a[1] / 255, a[2] / 255, THREE.SRGBColorSpace);
function gradientAt(k) {
  for (let i = 1; i < GRADIENT.length; i++) {
    if (k <= GRADIENT[i][0]) {
      const [k0, c0] = GRADIENT[i - 1], [k1, c1] = GRADIENT[i];
      return rgb(c0).lerp(rgb(c1), (k - k0) / (k1 - k0));
    }
  }
  return rgb(GRADIENT[GRADIENT.length - 1][1]);
}

export class AvatarWearer {
  constructor(scene, character, designs) {
    this.scene = scene; this.character = character; this.designs = designs;
    this.id = '';
    this.pieces = [];
    this.fires = [];
    this.sparkles = new Particles(scene, sparkleTexture(), 24);
    this.flames = new Particles(scene, flameTexture(), 60);
    this.auraT = 0;
  }

  // A.remove: take the costume off and give back the body colours
  remove() {
    for (const p of this.pieces) p.parent.remove(p);
    for (const f of this.fires) f.light.parent?.remove(f.light);
    this.pieces = []; this.fires = [];
    for (const name of Object.keys(this.character.parts)) this.character.setPartColor(name, null);
    this.sparkles.clear(); this.flames.clear();
    this.id = '';
  }

  // A.apply(character, id). '' means "Wear my own look".
  apply(id) {
    this.remove();
    const d = this.designs[id];
    if (!d) return false;
    const ch = this.character;
    if (d.outfit) for (const [name, slot] of Object.entries(SLOT)) { const c = d.outfit[String(slot)]; if (c) ch.setPartColor(name, c); }
    if (d.partColors) for (const [name, c] of Object.entries(d.partColors)) ch.setPartColor(name, c); // R6 names ("Left Arm") find nothing, as in Roblox on R15
    // HideHats: the web character has no hats, so there is nothing to hide.
    for (const e of d.pieces) {
      const [at, shape, mat, color, tr, fit, sx, sy, sz, x, y, z, rx, ry, rz, fire] = e;
      const base = ch.parts[at === 'Torso' ? 'UpperTorso' : at];
      if (!base) continue;
      const bs = base.size;
      const mesh = new THREE.Mesh(shapeGeometry[SHAPE[shape]], materialFor(mat.toLowerCase(), [color[0] / 255, color[1] / 255, color[2] / 255], tr));
      if (fit) { mesh.scale.set(bs.x * sx, bs.y * sy, bs.z * sz); mesh.position.set(bs.x * x, bs.y * y, bs.z * z); }
      else { mesh.scale.set(sx, sy, sz); mesh.position.set(x, y, z); }
      mesh.rotation.set(THREE.MathUtils.degToRad(rx), THREE.MathUtils.degToRad(ry), THREE.MathUtils.degToRad(rz), 'XYZ');
      mesh.castShadow = tr < 0.5;
      base.frame.add(mesh);
      this.pieces.push(mesh);
      if (fire) {
        // Fire (Heat, Size) + PointLight(255,140,40), Range 12, Brightness 2
        const light = new THREE.PointLight(rgb([255, 140, 40]), 6, 12, 1.5);
        mesh.add(light);
        this.fires.push({ mesh, light, heat: fire[0], size: fire[1], t: 0 });
      }
    }
    this.id = id;
    this.aura = AURA[id] || null;
    return true;
  }

  update(dt, rootPos) {
    const w = new THREE.Vector3();
    for (const f of rootPos ? this.fires : []) {
      f.t += dt * 45; // flame puffs per second
      f.mesh.getWorldPosition(w);
      while (f.t >= 1) {
        f.t -= 1;
        const r = f.size * 0.2;
        const pos = w.clone().add(new THREE.Vector3((Math.random() - 0.5) * r, (Math.random() - 0.2) * r, (Math.random() - 0.5) * r));
        const v = new THREE.Vector3((Math.random() - 0.5) * 0.6, f.heat * (0.7 + Math.random() * 0.5), (Math.random() - 0.5) * 0.6);
        this.flames.emit(pos, v, 0.35 + Math.random() * 0.25, f.size * 0.9, f.size * 0.25,
          k => rgb([255, 220, 60]).lerp(rgb([255, 110, 20]), Math.min(1, k * 1.6)).multiplyScalar(1 - k * 0.7));
      }
    }
    if (this.aura && rootPos) {
      const rate = AURA_FAST.has(this.id) ? 8 : 4;
      this.auraT += dt * rate;
      while (this.auraT >= 1) {
        this.auraT -= 1;
        const dir = new THREE.Vector3().randomDirection(); // SpreadAngle 180, 180
        const speed = 0.5 + Math.random();
        const color = this.aura === 'gradient' ? gradientAt : rgb(this.aura);
        this.sparkles.emit(rootPos, dir.multiplyScalar(speed), 1 + Math.random() * 0.6, 0.5, 0, color, this.id === 'fireWolf' ? 4 : 0);
      }
    }
    this.flames.update(dt);
    this.sparkles.update(dt);
  }
}
