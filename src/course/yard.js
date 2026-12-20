// The City Eco Yards ("CITY CONSERVATION LAB"), one at the back of each course's Extended Trail.
// BioForce builds them with ServerScriptService.Logic.EcoActionWorld and keeps them saved in the place;
// data/yard_runtime.json comes from tools/build_yard.py. The yard itself is already part of the exported city.
// This file adds what changes while you play, as EcoActionClient does on your screen:
//  - the station signs (StationSign BillboardGui: 150 x 32, 5.5 studs up, seen within 40; the arch 260 x 46)
//  - the two ProximityPrompts of a station: E for the eco choice, F for the decoy, within 9 studs, held 0 / 0.3 / 0.8 s
//  - the yellow Highlight and the bobbing ⬇️ arrow on the station of the current step
//  - switchOff after a step: "Running" parts go, new plants (AfterActionTransparency) appear, bulbs go grey
//    and dark, the station's prompts switch off and a ✅ shows over it. A new run puts everything back.
import * as THREE from 'three';
import { partMesh } from './course.js';
import { Prompt } from '../ui/hud.js';

const FONT = "'Fredoka One','Fredoka',system-ui,sans-serif";
const PROMPT_REACH = 9;                 // ProximityPrompt.MaxActivationDistance
const zero = new THREE.Matrix4().makeScale(0, 0, 0);
const v = new THREE.Vector3();

const measure = document.createElement('canvas').getContext('2d');
function fitText(text, w, h) {
  let size = Math.floor(h * 0.9);
  for (; size > 6; size--) { measure.font = `${size}px ${FONT}`; if (measure.measureText(text).width <= w) break; }
  return size;
}

function el(html, css) { const d = document.createElement('div'); d.innerHTML = html; d.style.cssText = css; return d; }

export async function loadYards(scene, city, billboards, base = './') {
  const rt = await (await fetch(base + 'data/yard_runtime.json')).json();
  await document.fonts?.ready;   // the sign text is measured in Fredoka One
  const where = new Map();
  for (const group of city.groups.values()) group.traverse(o => {
    if (o.isInstancedMesh && o.userData.indices) o.userData.indices.forEach((i, k) => where.set(i, [o, k]));
  });
  const yards = {};
  for (const [name, y] of Object.entries(rt.courses)) yards[name] = new Yard(name, y, rt.materials, scene, where, billboards);
  return yards;
}

class Yard {
  constructor(name, y, materials, scene, where, billboards) {
    this.name = name; this.billboards = billboards;
    this.group = new THREE.Group(); this.group.name = name + '_EcoYard';
    scene.add(this.group);
    const a = y.arrival;   // YardArrival: Position, and its LookVector (the CFrame's -Z column)
    this.arrival = { feet: new THREE.Vector3(a[0], a[1] + 2, a[2]), look: [-a[5], 0, -a[11]] };

    // the city draws these parts once; hide them there and draw them here so they can change
    for (const i of y.hide) {
      const w = where.get(i);
      if (w) { w[0].setMatrixAt(w[1], zero); w[0].instanceMatrix.needsUpdate = true; }
    }
    this.dynamic = y.dynamic.map(d => {
      const mesh = partMesh(d.part, materials);
      if (d.kind === 'bulb') mesh.material = mesh.material.clone();
      this.group.add(mesh);
      const out = { ...d, mesh, material0: mesh.material, color: mesh.material.color?.clone() };
      if (d.light) {
        // PointLight Brightness 2, Range 14 (the same mapping as the avatar torch)
        const l = new THREE.PointLight(new THREE.Color().setRGB(...d.light.color.map(c => c / 255), THREE.SRGBColorSpace), d.light.brightness * 3, d.light.range, 1.5);
        l.position.copy(mesh.position); this.group.add(l); out.lightObj = l;
      }
      return out;
    });

    this.stations = {};
    for (const [key, st] of Object.entries(y.stations)) {
      // a yellow see-through fill drawn on top of everything, with white edges (Highlight, FillTransparency 0.75)
      const hl = new THREE.Group(); hl.visible = false; hl.renderOrder = 10;
      const fill = new THREE.MeshBasicMaterial({ color: 0xffdc3c, transparent: true, opacity: 0.25, depthTest: false, depthWrite: false });
      const edge = new THREE.LineBasicMaterial({ color: 0xffffff, depthTest: false, transparent: true });
      for (const p of st.parts) {
        if (p[15] >= 1) continue;
        const m = partMesh(p, materials); m.material = fill; m.castShadow = m.receiveShadow = false; m.renderOrder = 10;
        const lines = new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry), edge); lines.renderOrder = 11;
        m.add(lines); hl.add(m);
      }
      this.group.add(hl);
      this.stations[key] = { ...st, key, highlight: hl, off: false,
        targetPos: new THREE.Vector3(...st.target), decoyPos: st.decoy && new THREE.Vector3(...st.decoy) };
    }

    for (const s of y.signs) {
      // TextScaled: the biggest font that fits the box (inside the 6 px padding)
      const size = fitText(s.text, s.size[0] - 12 - 6, s.size[1] - 6);
      const label = el(s.text, `display:flex;align-items:center;justify-content:center;box-sizing:border-box;background:rgb(255,249,234);
        color:rgb(28,24,48);border:3px solid rgb(28,24,48);border-radius:12px;padding:0 6px;font:${size}px ${FONT};white-space:nowrap;overflow:hidden`);
      billboards.add({ pos: s.at, offset: s.offset, px: s.size, maxDistance: s.maxDistance, el: label });
    }

    // ✅ over finished stations, and the guide arrow (60 x 60, 11 studs over the target, bobbing)
    this.ticks = [];
    this.arrowEl = el('⬇️', 'display:flex;align-items:center;justify-content:center;font-size:44px;line-height:1');
    this.arrow = billboards.add({ pos: [0, 0, 0], px: [60, 60], el: this.arrowEl });
    this.arrow.visible = false; this.arrowBase = new THREE.Vector3();
    this.guide = null;
  }

  setGuide(key) {
    for (const st of Object.values(this.stations)) st.highlight.visible = st.key === key;
    const st = key && this.stations[key];
    this.guide = st || null;
    this.arrow.visible = !!st;
    if (st) this.arrowBase.copy(st.targetPos);
  }

  // switchOff(station) in EcoActionClient
  switchOff(key) {
    const st = this.stations[key];
    if (!st || st.off) return;
    st.off = true;
    for (const d of this.dynamic) {
      if (d.station !== key) continue;
      if (d.kind === 'running') d.mesh.visible = false;
      if (d.kind === 'after') {
        const t = Math.min(1, Math.max(0, d.afterTransparency));
        d.mesh.visible = t < 1;
        // the saved part is see-through (Transparency 1): give it its after-action transparency
        const m = d.mesh.material.clone();
        m.opacity = 1 - t; m.transparent = t > 0; m.depthWrite = t === 0;
        d.mesh.material = m;
      }
      if (d.kind === 'bulb') { d.mesh.material.color.setRGB(120 / 255, 120 / 255, 120 / 255, THREE.SRGBColorSpace); if (d.lightObj) { d.lightObj.userData.on ??= d.lightObj.intensity; d.lightObj.intensity = 0; } }   // dim, not remove: a change in the number of lights rebuilds every shader
    }
    const tick = this.billboards.add({ pos: st.target, offset: [0, 4, 0], px: [46, 46], el: el('✅', 'display:flex;align-items:center;justify-content:center;font-size:36px;line-height:1') });
    this.ticks.push(tick);
  }

  // restoreAll(): a new run puts the yard back the way it was saved
  restore() {
    for (const st of Object.values(this.stations)) st.off = false;
    for (const d of this.dynamic) {
      d.mesh.visible = d.part[15] < 1;
      if (d.kind === 'after') d.mesh.material = d.material0;   // the saved look (transparency 1)
      if (d.kind === 'bulb') { d.mesh.material.color.copy(d.color); if (d.lightObj) d.lightObj.intensity = d.lightObj.userData.on ?? d.lightObj.intensity; }
    }
    for (const t of this.ticks) this.billboards.remove(t);
    this.ticks = [];
    this.setGuide(null);
  }

  // the prompts in reach of the player's root part: the nearest eco choice (E) and decoy (F)
  promptsNear(root) {
    let best = null, bestDecoy = null, d1 = PROMPT_REACH, d2 = PROMPT_REACH;
    for (const st of Object.values(this.stations)) {
      if (st.off) continue;
      for (const p of st.prompts) {
        const d = root.distanceTo(v.set(...p.at));
        if (p.correct && d <= d1) { d1 = d; best = { ...p, station: st.key }; }
        if (!p.correct && d <= d2) { d2 = d; bestDecoy = { ...p, station: st.key }; }
      }
    }
    return [best, bestDecoy];
  }

  update(now) {
    if (this.arrow.visible) this.arrow.pos.copy(this.arrowBase).setY(this.arrowBase.y + 11 + Math.sin(now * 4) * 0.8);
  }
}

// The two prompt bubbles shared by all yards
export class YardPrompts {
  constructor(billboards) {
    this.e = new Prompt(billboards, 'E');
    this.f = new Prompt(billboards, 'F');
    this.cache = new Map();
  }

  info(p, onAction) {
    if (!p) return null;
    const id = p.station + (p.correct ? ':do' : ':decoy');
    let i = this.cache.get(id);
    if (!i) this.cache.set(id, i = { id, object: p.object, action: p.action, hold: p.hold, pos: new THREE.Vector3(...p.at) });
    i.onTrigger = () => onAction(p.station, p.correct);
    return i;
  }

  update(yard, root, now, onAction) {
    const [best, decoy] = yard ? yard.promptsNear(root) : [null, null];
    const a = this.info(best, onAction), b = this.info(decoy, onAction);
    this.e.show(a, now, a && a.pos);
    this.f.show(b, now, b && b.pos);
  }

  // After the billboards are placed: if the two bubbles cover each other on screen, the decoy one moves just
  // below the eco one, so each can still be tapped (web only; in Roblox they can overlap from some angles)
  separate() {
    const E = this.e.el, F = this.f.el;
    if (E.style.display === 'none' || F.style.display === 'none') return;
    const a = E.getBoundingClientRect(), b = F.getBoundingClientRect();
    if (a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top) return;
    F.style.transform = `translate(${a.left.toFixed(1)}px,${(a.bottom + 6).toFixed(1)}px)`;
  }
}
