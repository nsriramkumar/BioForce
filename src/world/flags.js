// The US and North Carolina flags at the start of each City level, like workspace.BiomeScenery.ModernCity_Flags in the
// Roblox game (2026-12-26): same places, official proportions and colours, and the same wind (ReplicatedStorage.FlagWave).
// The cloth is a row of narrow upright strips that share their edges; only the flags of the level in view move.
import * as THREE from 'three';

const RED = '#B31942', BLUE = '#0A3161', WHITE = '#FFFFFF', GOLD = '#F2B632', INK = '#16161A';
const TALL = 15, STRIP = 0.75, PX = 48;            // studs, studs, canvas points per stud
const POLE_X = 590, WIND = THREE.MathUtils.degToRad(8);

function star(c, x, y, r) {
  c.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.382 : r;
    c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q);
  }
  c.closePath(); c.fill();
}

function drawUS(c, w, h) {
  for (let i = 0; i < 13; i++) { c.fillStyle = i % 2 ? WHITE : RED; c.fillRect(0, i * h / 13, w, h / 13 + 1); }
  const u = w * 0.4;
  c.fillStyle = BLUE; c.fillRect(0, 0, u, h * 7 / 13);
  c.fillStyle = WHITE;
  for (let r = 1; r <= 9; r++) for (let k = 0; k < (r % 2 ? 6 : 5); k++) star(c, (r % 2 ? 2 * k + 1 : 2 * k + 2) * u / 12, r * 0.054 * h, 0.0308 * h);
}

// Letters along a gentle arc on a gold ribbon. bend: +1 like a rainbow, -1 like a smile
function ribbon(c, text, cx, cy, width, thick, bend) {
  const rise = width * 0.13, R = (width * width / 4 + rise * rise) / (2 * rise), half = Math.asin(width / 2 / R);
  const oy = cy + bend * (R - rise / 2);           // middle of the circle the ribbon follows
  c.strokeStyle = GOLD; c.lineWidth = thick;
  c.beginPath();
  if (bend > 0) c.arc(cx, oy, R, -Math.PI / 2 - half, -Math.PI / 2 + half);
  else c.arc(cx, oy, R, Math.PI / 2 - half, Math.PI / 2 + half);
  c.stroke();
  c.fillStyle = INK; c.font = `800 ${Math.round(thick * 0.72)}px Gotham, system-ui, sans-serif`;
  c.textAlign = 'center'; c.textBaseline = 'middle';
  const sizes = [...text].map(ch => c.measureText(ch).width), sum = sizes.reduce((a, b) => a + b, 0);
  const squeeze = (width * 0.93) / sum;            // the words fill the ribbon
  let x = -sum / 2;
  [...text].forEach((ch, i) => {
    const a = (x + sizes[i] / 2) * squeeze / R; x += sizes[i];
    c.save();
    c.translate(cx + Math.sin(a) * R, oy - bend * Math.cos(a) * R); c.rotate(bend * a);
    c.fillText(ch, 0, 0); c.restore();
  });
}

function drawNC(c, w, h, mirrored) {
  c.fillStyle = RED; c.fillRect(0, 0, w, h / 2);
  c.fillStyle = WHITE; c.fillRect(0, h / 2, w, h / 2);
  const u = w / 3;
  c.save();
  if (mirrored) { c.translate(u, 0); c.scale(-1, 1); }   // the far side reads from left to right too
  c.fillStyle = BLUE; c.fillRect(0, 0, u, h);
  c.fillStyle = WHITE; star(c, u / 2, h / 2 + u * 0.015, u * 0.175);
  c.fillStyle = GOLD; c.font = `700 ${Math.round(u * 0.36)}px Georgia, 'Times New Roman', serif`;
  c.textAlign = 'center'; c.textBaseline = 'alphabetic';
  c.fillText('N', u * 0.18, h / 2 + u * 0.125); c.fillText('C', u * 0.82, h / 2 + u * 0.125);
  ribbon(c, 'May 20th, 1775', u / 2, h * 0.27, u * 0.9, h * 0.075, 1);
  ribbon(c, 'April 12th, 1776', u / 2, h * 0.73, u * 0.9, h * 0.075, -1);
  c.restore();
}

function texture(strips, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = strips * STRIP * PX; canvas.height = TALL * PX;
  draw(canvas.getContext('2d'), canvas.width, canvas.height);
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

class Flag {
  constructor(kind, base, z, clothTop, onGround, seed, skins) {
    this.strips = kind === 'US' ? 38 : 30; this.seed = seed; this.due = 0;
    this.group = new THREE.Group(); this.group.name = `Flag ${kind}`;
    const x = this.x = onGround ? 564 : POLE_X;
    this.along = new THREE.Vector3(Math.sin(WIND), 0, Math.cos(WIND));
    this.side = new THREE.Vector3(-this.along.z, 0, this.along.x);          // towards the start: the front side
    this.top = new THREE.Vector3(x, clothTop, z).addScaledVector(this.along, 0.75);
    this.middle = this.top.clone().addScaledVector(this.along, this.strips * STRIP / 2).setY(clothTop - TALL / 2);

    const n = this.strips + 1, g = this.geometry = new THREE.BufferGeometry();
    const uv = new Float32Array(n * 4), index = [];
    for (let i = 0; i < n; i++) uv.set([i / (n - 1), 1, i / (n - 1), 0], i * 4);
    for (let i = 0; i < n - 1; i++) { const a = i * 2; index.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); }
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 6), 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 6), 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(index);
    g.boundingSphere = new THREE.Sphere(this.middle.clone(), this.strips * STRIP * 0.75);
    for (const [map, side] of skins) {
      const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map, side, roughness: 0.85, metalness: 0 }));
      m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false; this.group.add(m);
    }
    this.pole(x, z, base, clothTop + 2.2, onGround);
    this.pose(3);
  }

  pole(x, z, base, top, onGround) {
    const steel = new THREE.MeshStandardMaterial({ color: 0xced2d8, roughness: 0.35, metalness: 0.35 });
    const gilt = new THREE.MeshStandardMaterial({ color: 0xdeac38, roughness: 0.3, metalness: 0.45 });
    const stone = new THREE.MeshStandardMaterial({ color: onGround ? 0xc4c2bc : 0x464c56, roughness: 0.8 });
    const add = (geo, mat, y, px = x, pz = z) => { const m = new THREE.Mesh(geo, mat); m.position.set(px, y, pz); m.castShadow = m.receiveShadow = true; m.updateMatrix(); m.matrixAutoUpdate = false; this.group.add(m); };
    const cyl = (r, h, r2 = r) => new THREE.CylinderGeometry(r2, r, h, 16);
    const h = top - base;
    add(cyl(0.55, h, 0.38), steel, base + h / 2);
    add(cyl(0.6, 0.35), gilt, top + 0.1);
    add(new THREE.SphereGeometry(0.85, 20, 14), gilt, top + 1);
    if (onGround) { add(cyl(1.4, 0.9), stone, base + 0.45); add(cyl(1.05, 0.7), stone, base + 1.2); add(cyl(0.8, 0.8), gilt, base + 1.9); }
    else for (const y of [0.8, 2.6]) add(new THREE.BoxGeometry(1.7, 0.5, 1.5), stone, base + y, x, z + Math.sign(z) * 0.2);
    const rx = x + this.along.x * 0.62, rz = z + this.along.z * 0.62;
    add(cyl(0.05, h - 6), new THREE.MeshStandardMaterial({ color: 0xece8dc, roughness: 0.9 }), base + (h - 6) / 2 + 5, rx, rz);
    for (const y of [0.5, TALL / 2, TALL - 0.5]) add(new THREE.BoxGeometry(0.2, 0.22, 0.5), gilt, this.top.y - y, rx, rz);
  }

  // The same wave as FlagWave.pose in the Roblox game
  pose(t) {
    const { along, side, seed, strips } = this, long = strips * STRIP;
    const pos = this.geometry.attributes.position, nor = this.geometry.attributes.normal;
    const gust = 1 + 0.22 * Math.sin(t * 0.37 + seed) + 0.12 * Math.sin(t * 0.9 + seed * 2);
    const turnAt = s => Math.sqrt(s / long) * gust * (0.62 * Math.sin(0.55 * s - 3.1 * t + seed) + 0.22 * Math.sin(1.05 * s - 5.2 * t + seed + 1));
    let x = this.top.x, z = this.top.z;
    for (let i = 0; i <= strips; i++) {
      const s = i * STRIP, y = this.top.y - 0.9 * (s / long) ** 1.5, a = turnAt(s), ca = Math.cos(a), sa = Math.sin(a);
      const nx = side.x * ca - along.x * sa, nz = side.z * ca - along.z * sa;
      pos.setXYZ(i * 2, x, y, z); pos.setXYZ(i * 2 + 1, x, y - TALL, z);
      nor.setXYZ(i * 2, nx, 0, nz); nor.setXYZ(i * 2 + 1, nx, 0, nz);
      const m = turnAt(s + STRIP / 2), cm = Math.cos(m), sm = Math.sin(m);
      x += (along.x * cm + side.x * sm) * STRIP; z += (along.z * cm + side.z * sm) * STRIP;
    }
    pos.needsUpdate = nor.needsUpdate = true;
  }
}

export async function loadFlags(scene) {
  await Promise.all([document.fonts.load('800 40px Gotham').catch(() => {})]);
  const us = texture(38, drawUS), nc = texture(30, (c, w, h) => drawNC(c, w, h, false)), ncBack = texture(30, (c, w, h) => drawNC(c, w, h, true));
  const skins = { US: [[us, THREE.DoubleSide]], NC: [[nc, THREE.FrontSide], [ncBack, THREE.BackSide]] };
  const group = new THREE.Group(); group.name = 'Flags';
  const flags = [];
  for (const [base, z, top, ground] of [[-5, 48.6, 41, true], [196.4, 64.35, 237, false], [416.4, 64.35, 459, false]]) {
    for (const kind of ['US', 'NC']) flags.push(new Flag(kind, base, kind === 'US' ? -z : z, top, ground, flags.length * 1.7, skins[kind]));
  }
  for (const f of flags) group.add(f.group);
  scene.add(group);
  const to = new THREE.Vector3(), look = new THREE.Vector3();
  return {
    group, flags,
    update(camera) {
      const clock = performance.now() / 1000;
      camera.getWorldDirection(look);
      for (const f of flags) {
        to.subVectors(f.middle, camera.position);
        const far = to.length();
        if (clock < f.due || far > 520 || Math.abs(to.y) > 130 || (far > 40 && to.dot(look) < 0)) continue;
        f.due = clock + (far < 150 ? 1 / 45 : 1 / 12);
        f.pose(Date.now() / 1000 % 3600);
      }
    },
  };
}
