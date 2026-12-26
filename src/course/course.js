// The City courses as the running Roblox game has them. data/course_runtime.json comes from running
// BioForce's own builders in Studio (tools/build_course.py):
//  - ObbyMechanics: bounce pads (every 5th platform) and sliding platforms (every 3rd)
//  - BiomeObstacles: the toxic sweeper, barrier hop, stepping discs and other pieces
//  - CourseExpansion: the side routes (Rooftop Hop, Hover Pads, Spring Roofs, Turntables, Window Lifts)
//  - HabitatBridge: the "Green the city" pocket park you plant to cross
//  - StageBorders: the invisible stage fences
// This file draws them and moves them; src/course/run.js has the rules.
import * as THREE from 'three';
import { buildParts, shapeGeometry, materialFor } from '../world/parts.js';
import { partTriangles, meshFromTriangles } from '../world/collision.js';

export const ROUTE_STYLES = { // CourseExpansion THEME.ModernCity.names, ICON and STARS
  Islands: ['🏝️', 'Rooftop Hop', 1], Drift: ['🛶', 'Hover Pads', 2], Bounce: ['🦘', 'Spring Roofs', 3],
  Spin: ['🌀', 'Turntables', 3], Rise: ['↕', 'Window Lifts', 2],
};
const ACCENT = 'rgb(120,214,236)';         // THEME.ModernCity.accent, light enough to read on the dark sign
const BLADE = [214 / 255, 52 / 255, 40 / 255]; // BiomeObstacles danger bar: clear red (was green)

export function cfMatrix(cf) {
  return new THREE.Matrix4().set(cf[3], cf[4], cf[5], cf[0], cf[6], cf[7], cf[8], cf[1], cf[9], cf[10], cf[11], cf[2], 0, 0, 0, 1);
}

// ObbyMechanics BounceMark: an orange frame and the word BOUNCE on top of the mat, readable for a player walking along `way`
const bouncePictures = new Map();
function bounceMark(b, way) {
  const m = cfMatrix(b.cf), x = new THREE.Vector3(), y = new THREE.Vector3(), z = new THREE.Vector3();
  m.extractBasis(x, y, z);
  const alongX = Math.abs(x.dot(way)) > Math.abs(z.dot(way));
  const on = (alongX ? x : z).clone(); if (on.dot(way) < 0) on.negate();
  const w = alongX ? b.size[2] : b.size[0], h = alongX ? b.size[0] : b.size[2];
  const key = `${w.toFixed(1)}|${h.toFixed(1)}`;
  if (!bouncePictures.has(key)) {
    const c = document.createElement('canvas'), g = c.getContext('2d'), k = 40;
    c.width = Math.round(w * k); c.height = Math.round(h * k);
    g.strokeStyle = 'rgb(236,142,44)'; g.lineWidth = 16; g.beginPath(); g.roundRect(22, 22, c.width - 44, c.height - 44, 10); g.stroke();
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = '900 100px Montserrat,system-ui,sans-serif';
    g.font = `900 ${Math.floor(100 * Math.min(c.width * 0.74 / g.measureText('BOUNCE').width, c.height * 0.4 / 100, 1.5))}px Montserrat,system-ui,sans-serif`;
    g.fillText('BOUNCE', c.width / 2, c.height / 2);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; bouncePictures.set(key, t);
  }
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: bouncePictures.get(key), transparent: true, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -2 }));
  const right = on.clone().cross(y);
  mesh.matrixAutoUpdate = false;
  mesh.matrix.makeBasis(right, on, y).setPosition(new THREE.Vector3(b.cf[0], b.cf[1], b.cf[2]).addScaledVector(y, b.size[1] / 2 + 0.03));
  mesh.receiveShadow = true; mesh.name = 'BounceMark';
  return mesh;
}

export function partMesh(p, materials, origin = null) {
  const mesh = new THREE.Mesh(shapeGeometry[p[0]], materialFor(materials[p[14]], [p[11], p[12], p[13]], p[15]));
  mesh.position.set(p[1], p[2], p[3]);
  if (origin) mesh.position.sub(origin);
  mesh.quaternion.set(p[4], p[5], p[6], p[7]);
  mesh.scale.set(p[8], p[9], p[10]);
  mesh.castShadow = mesh.receiveShadow = p[15] < 0.5;
  mesh.visible = p[15] < 1;
  return mesh;
}

// Roblox TweenService EasingStyle.Back, direction Out
const backOut = t => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * (t - 1) ** 3 + c1 * (t - 1) ** 2; };

function el(html, css) { const d = document.createElement('div'); d.innerHTML = html; d.style.cssText = css; return d; }

export async function loadCourses(scene, city, billboards, base = './') {
  const rt = await (await fetch(base + 'data/course_runtime.json')).json();
  const materials = rt.materials;

  // 1. hide the exported parts that the running game rebuilds, moves or recolours
  const where = new Map();
  for (const group of city.groups.values()) group.traverse(o => {
    if (o.isInstancedMesh && o.userData.indices) o.userData.indices.forEach((i, k) => where.set(i, [o, k]));
  });
  const zero = new THREE.Matrix4().makeScale(0, 0, 0);
  const hidden = new Set();
  for (const c of Object.values(rt.courses)) for (const i of c.hide) {
    hidden.add(i);
    const w = where.get(i);
    if (w) { w[0].setMatrixAt(w[1], zero); w[0].instanceMatrix.needsUpdate = true; }
  }
  city.hiddenParts = hidden;

  // 2. the static parts the scripts add, drawn the same way as the rest of the city
  const flat = [], solid = [];
  for (const c of Object.values(rt.courses)) { for (const p of c.add) flat.push(...p); solid.push(...c.addSolid); }
  const data = Float32Array.from(flat);
  const count = solid.length;
  city.runtimeParts = { data, count, solid: Uint8Array.from(solid) };
  for (const m of buildParts({ stride: 17, count, materials, groups: city.meta.groups }, data).meshes) {
    city.groups.get(city.meta.groups[m.userData.group]).add(m);
    if (m.userData.invisible) m.visible = false;
  }

  const courses = {};
  for (const [name, c] of Object.entries(rt.courses)) courses[name] = new CourseRuntime(name, c, materials, city.groups.get(name), billboards);
  return courses;
}

export class CourseRuntime {
  constructor(name, c, materials, group, billboards) {
    this.name = name; this.data = c; this.billboards = billboards;
    this.difficulty = name.replace('ModernCity_', '');
    this.movers = [];
    for (const m of c.movers) {
      const origin = new THREE.Vector3(...m.origin);
      const object = new THREE.Group();
      object.position.copy(origin);
      const chunks = [];
      for (const p of m.parts) {
        object.add(partMesh(p, materials, origin));
        if (p[17]) chunks.push(partTriangles(p, 0, origin));
      }
      group.add(object);
      this.movers.push({ ...m, originV: origin, axisV: new THREE.Vector3(...m.axis), object,
        collider: chunks.length ? { object, mesh: meshFromTriangles(chunks), carry: m.carry } : null });
    }

    // the toxic sweeper's red bar
    this.blades = c.blades.map(b => {
      const mesh = new THREE.Mesh(shapeGeometry[0], materialFor('neon', BLADE, 0));
      mesh.matrixAutoUpdate = false;
      group.add(mesh);
      return { ...b, mesh, base: cfMatrix(b.support).multiply(cfMatrix(b.offset)), sizeV: new THREE.Vector3(...b.size), world: new THREE.Matrix4() };
    });

    // Leaf pickups on the harder routes: +1 Leaf, back 20 seconds after it is taken
    this.leaves = c.leaves.map(pos => {
      const mesh = partMesh([3, ...pos, 0, 0, 0, 1, 2.2, 2.2, 2.2, 150 / 255, 215 / 255, 130 / 255, materials.indexOf('glass'), 0.45, 0], materials);
      group.add(mesh);
      const sign = billboards.add({ pos, el: el('🍃', 'display:flex;align-items:center;justify-content:center;line-height:1'), studs: [3, 3], maxDistance: 90, fontScale: 0.8 });
      return { pos: new THREE.Vector3(...pos), mesh, sign, back: 0, lastTaken: -Infinity };
    });

    // bounce mats: a black trampoline with an orange edge and the word BOUNCE, facing the player on the way in
    for (const b of c.bounce) group.add(bounceMark(b, new THREE.Vector3(...c.routeDir)));

    // route signs (CourseExpansion sign(): 9 x 2.7 studs, 7 studs above the first pad, seen within 60)
    for (const s of c.signs) {
      const [icon, title, stars] = ROUTE_STYLES[s.style];
      const sub = '★'.repeat(stars) + '☆'.repeat(3 - stars) + (s.leaves ? `  •  🍃 x${s.leaves}` : '');
      billboards.add({
        pos: s.pos, offset: [0, 7, 0], studs: [9, 2.7], maxDistance: 60,
        el: el(`<div style="height:58%;display:flex;align-items:center;justify-content:center;color:#fff;font-weight:800;white-space:nowrap">${icon} ${title.toUpperCase()}</div>
          <div style="height:34%;display:flex;align-items:center;justify-content:center;color:${ACCENT};font-weight:700;font-size:85%;white-space:nowrap">${sub}</div>`,
          `box-sizing:border-box;background:rgba(20,32,40,.9);border:3px solid ${ACCENT};border-radius:12px;font-family:'Fredoka One','Fredoka',system-ui,sans-serif;overflow:hidden`),
      });
    }
    // obstacle hints (BiomeObstacles label(): 210 x 48 px, seen within 42)
    for (const l of c.labels) {
      billboards.add({
        pos: l.pos, offset: [0, l.up, 0], px: [210, 48], maxDistance: l.max,
        el: el(l.text.replace('\n', '<br>'), 'display:flex;align-items:center;justify-content:center;text-align:center;background:rgba(22,29,34,.8);color:#fff;font:700 13px Gotham,Montserrat,system-ui,sans-serif;line-height:1.15;padding:2px 4px;box-sizing:border-box'),
      });
    }

    if (c.habitat) this.habitat = new Habitat(c.habitat, materials, group, billboards);
  }

  // Colliders the player controller must know about
  colliders() {
    const list = this.movers.filter(m => m.collider).map(m => m.collider);
    if (this.habitat) list.push(this.habitat.collider);
    return list;
  }

  update(t, now, playerPos) {
    for (const m of this.movers) {
      if (m.kind === 'spin') m.object.rotation.y = t * m.speed;
      else m.object.position.copy(m.originV).addScaledVector(m.axisV, Math.sin(t * m.speed + m.phase) * m.amp);
    }
    const rot = new THREE.Matrix4(), scl = new THREE.Matrix4();
    for (const b of this.blades) {
      rot.makeRotationY(t * b.speed + b.phase);
      b.world.multiplyMatrices(b.base, rot);
      b.mesh.matrix.multiplyMatrices(b.world, scl.makeScale(b.sizeV.x, b.sizeV.y, b.sizeV.z));
    }
    for (const l of this.leaves) {
      const show = now >= l.back;
      l.mesh.visible = show; l.sign.visible = show;
    }
    if (this.habitat) this.habitat.update(now, playerPos);
  }
}

// HabitatBridge + HabitatBridgeClient: the platform starts paved over (see-through, not solid).
// Holding the seed box prompt grows a pocket park: the platform turns to grass and becomes solid,
// two young trees grow, and after 40 seconds it goes back to bare, but never while you stand near it.
class Habitat {
  constructor(h, materials, group, billboards) {
    this.h = h; this.materials = materials;
    const t = h.target;
    this.origin = new THREE.Vector3(t[1], t[2], t[3]);
    this.object = new THREE.Group(); this.object.position.copy(this.origin);
    this.mesh = partMesh(t, materials, this.origin);
    this.mesh.material = this.mesh.material.clone();
    this.mesh.visible = true;
    this.object.add(this.mesh);
    group.add(this.object);
    this.collider = { object: this.object, mesh: meshFromTriangles([partTriangles(t, 0, this.origin)]), carry: false, enabled: false };
    this.parts = {};
    for (const { name, p } of h.parts) {
      const m = partMesh(p, materials);
      if (name === 'Trunk1' || name === 'Trunk2' || name === 'Crown1' || name === 'Crown2') m.material = m.material.clone();
      group.add(m);
      (this.parts[name] ||= []).push(m);
    }
    this.size = Math.max(t[8], t[10]);
    this.boxPos = new THREE.Vector3(...h.box);
    this.label = el('', `display:flex;align-items:center;justify-content:center;text-align:center;background:rgb(238,248,225);color:rgb(31,60,36);
      border-radius:10px;padding:4px 8px;box-sizing:border-box;font:700 15px 'Fredoka One','Fredoka',system-ui,sans-serif;line-height:1.1`);
    billboards.add({ pos: h.box, offset: [0, 5, 0], px: [230, 58], maxDistance: 70, el: this.label });
    this.base = [h.base1, h.base2].map(cf => {
      const m = new THREE.Matrix4().set(cf[3], cf[4], cf[5], cf[0], cf[6], cf[7], cf[8], cf[1], cf[9], cf[10], cf[11], cf[2], 0, 0, 0, 1);
      const pos = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
      m.decompose(pos, q, s);
      return { pos, q, up: new THREE.Vector3(0, 1, 0).applyQuaternion(q) };
    });
    this.setBare();
  }

  setBare() {
    this.grown = false; this.growAt = null;
    const t = this.h.target;
    this.mesh.material.color.setRGB(120 / 255, 95 / 255, 65 / 255, THREE.SRGBColorSpace);
    this.setOpacity(1 - 0.85);
    this.collider.enabled = false;
    for (const n of ['Trunk1', 'Trunk2', 'Crown1', 'Crown2']) for (const m of this.parts[n] || []) m.visible = false;
    for (const n of ['Stem', 'Leaf']) for (const m of this.parts[n] || []) m.visible = true;
    this.label.innerHTML = this.h.bare.replace('\n', '<br>');
  }

  setOpacity(o) {
    const m = this.mesh.material;
    m.opacity = o; m.transparent = o < 1; m.depthWrite = o >= 0.99;
  }

  // ProximityPrompt.Triggered
  grow(now) {
    if (this.grown) { this.closeAt = now + this.h.openTime; return; }
    this.grown = true; this.growAt = now; this.closeAt = now + this.h.openTime;
    this.label.innerHTML = this.h.grown.replace('\n', '<br>');
    for (const n of ['Stem', 'Leaf']) for (const m of this.parts[n] || []) m.visible = false;
    const g = this.h.targetGrownColor;
    this.mesh.material.color.setRGB(g[0], g[1], g[2], THREE.SRGBColorSpace);
    this.collider.enabled = true;
    for (const n of ['Trunk1', 'Trunk2', 'Crown1', 'Crown2']) for (const m of this.parts[n] || []) m.visible = true;
  }

  update(now, playerPos) {
    if (!this.grown) return;
    const e = now - this.growAt;
    this.setOpacity(Math.min(1, 0.15 + 0.85 * Math.min(1, e / 0.8)));
    // trunks: 0.6 x 0.1 x 0.6 -> 0.8 x 4.4 x 0.8 and up 2.2 over 1.2 s; crowns: 0.1 -> 4 over 1.4 s (Back easing)
    const a = backOut(Math.min(1, e / 1.2)), b = backOut(Math.min(1, e / 1.4));
    this.base.forEach((base, i) => {
      const trunk = this.parts['Trunk' + (i + 1)]?.[0], crown = this.parts['Crown' + (i + 1)]?.[0];
      if (trunk) {
        trunk.scale.set(0.6 + 0.2 * a, 0.1 + 4.3 * a, 0.6 + 0.2 * a);
        trunk.position.copy(base.pos).addScaledVector(base.up, 2.2 * a);
        trunk.quaternion.copy(base.q);
      }
      if (crown) { const s = 0.1 + 3.9 * b; crown.scale.set(s, s, s); }
    });
    if (now > this.closeAt) {
      if (playerPos && playerPos.distanceTo(this.origin) < this.size + 6) this.closeAt = now + 5;
      else this.setBare();
    }
  }
}
