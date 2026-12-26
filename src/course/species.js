// The species hunt, a port of BioForce's ServerScriptService.SpeciesHunt and SpeciesClient:
//  - a glowing ❓ bubble above checkpoints 2, 3 and 4 of every course (ball 3.2 studs, the rarity colour,
//    Transparency 0.35, sparkles, a ❓ tag seen within 120). They bob 0.45 studs.
//  - touching one adds that species to your Species Book (saved in this browser) and pays its Leaves:
//    Common 5 (Easy), Rare 10 (Medium), Epic 15 (Hard)
//  - a finished biome page (9 species) pays 250 once; the whole book (36) pays 500 once
//  - the species card (top right): tap it to read the fact and how you can help. It waits while a lesson,
//    the quiz or the star card is showing.
// Only the 9 City species can be found here (the other biomes are not in the web version).
import * as THREE from 'three';
import { rgb, css, lerp } from '../world/kit.js';

const FONT = "'Fredoka One','Fredoka',system-ui,sans-serif";
const INK = [18, 32, 40];
const KEY = 'bioforce.species', GRANTS = 'bioforce.grants';

function div(c, html = '') { const d = document.createElement('div'); d.style.cssText = c; d.innerHTML = html; return d; }

// the sparkle texture (rbxasset sparkles_main: a soft four-point star)
function sparkleTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,1)'); grad.addColorStop(0.25, 'rgba(255,255,255,.6)'); grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad; g.fillRect(0, 0, 64, 64);
  g.fillStyle = 'rgba(255,255,255,.9)';
  g.beginPath(); g.moveTo(32, 0); g.lineTo(36, 28); g.lineTo(64, 32); g.lineTo(36, 36); g.lineTo(32, 64); g.lineTo(28, 36); g.lineTo(0, 32); g.lineTo(28, 28); g.fill();
  return new THREE.CanvasTexture(c);
}

export class SpeciesHunt {
  constructor(scene, billboards, content, data, wallet) {
    this.Book = content.SpeciesBook; this.wallet = wallet;
    this.found = new Set((localStorage.getItem(KEY) || '').split(',').filter(id => this.Book.ById[id]));
    this.grants = new Set(JSON.parse(localStorage.getItem(GRANTS) || '[]'));
    this.listeners = [];
    this.bubbles = [];
    const tex = sparkleTexture();
    const geo = new THREE.SphereGeometry(1.6, 32, 16);
    for (const b of data.bubbles) {
      const s = this.Book.ById[b.id], color = rgb(this.Book.Rarity[s.level].color);
      const c3 = new THREE.Color().setRGB(color[0] / 255, color[1] / 255, color[2] / 255, THREE.SRGBColorSpace);
      // SmoothPlastic at Transparency 0.35, lit from inside by its PointLight (Range 10, Brightness 1.2)
      const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: c3, roughness: 0.45, transparent: true, opacity: 0.65, depthWrite: false, emissive: c3, emissiveIntensity: 0.35 }));
      const base = new THREE.Vector3(...b.pos);
      mesh.position.copy(base);
      scene.add(mesh);
      // Sparkle: Rate 6, Lifetime 0.8-1.4 s, Speed 1-2.5, every direction, Size 0.5 -> 0, LightEmission 1
      const N = 12, pg = new THREE.BufferGeometry();
      pg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
      const sc = lerp(color, [255, 255, 255], 0.4);
      const pts = new THREE.Points(pg, new THREE.PointsMaterial({ map: tex, size: 0.9, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        color: new THREE.Color().setRGB(sc[0] / 255, sc[1] / 255, sc[2] / 255, THREE.SRGBColorSpace) }));
      pts.frustumCulled = false;
      scene.add(pts);
      const tag = div('display:flex;align-items:center;justify-content:center;line-height:1', '❓');
      const item = billboards.add({ pos: b.pos, el: tag, studs: [3, 3], maxDistance: 120, fontScale: 0.85 });
      this.bubbles.push({ id: b.id, course: b.course, s, base, mesh, pts, tag: item, color,
        phase: base.x * 0.13 + base.z * 0.07, sparks: Array.from({ length: N }, () => ({ age: 9, life: 1, v: new THREE.Vector3(), p: new THREE.Vector3() })), spawn: 0 });
    }
    this.buildCard();
    this.refreshBubbles();
  }

  count() { return this.found.size; }
  onChange(fn) { this.listeners.push(fn); }

  save() { localStorage.setItem(KEY, this.Book.List.filter(s => this.found.has(s.id)).map(s => s.id).join(',')); }

  // refreshBubbles: found ones go invisible, with no tag, light or sparkles
  refreshBubbles() {
    for (const b of this.bubbles) {
      const got = this.found.has(b.id);
      b.mesh.visible = !got; b.pts.visible = !got; b.tag.visible = !got;
    }
  }

  // SpeciesHunt collect()
  collect(b) {
    const s = b.s;
    if (this.found.has(s.id)) return;
    this.found.add(s.id);
    this.save();
    const rarity = this.Book.Rarity[s.level];
    this.wallet(rarity.leaves, 'species');
    const got = this.Book.List.filter(o => o.biome === s.biome && this.found.has(o.id)).length;
    const biomeDone = got === (this.Book.BiomeTotal[s.biome] || 0);
    let biomeBonus = 0, allBonus = 0;
    const bk = 'speciesBiome1000_' + s.biome, ak = 'speciesBook36_2000';     // the Roblox grant keys
    if (biomeDone && !this.grants.has(bk)) { biomeBonus = this.Book.BiomeBonus; this.grants.add(bk); this.wallet(biomeBonus, 'page'); }
    const allDone = this.found.size >= this.Book.Total;
    if (allDone && !this.grants.has(ak)) { allBonus = this.Book.AllBonus; this.grants.add(ak); this.wallet(allBonus, 'book'); }
    localStorage.setItem(GRANTS, JSON.stringify([...this.grants]));
    this.refreshBubbles();
    this.queue.push({ id: s.id, count: this.found.size, total: this.Book.Total, leaves: rarity.leaves, biomeDone, biomeBonus, allDone, allBonus });
    for (const fn of this.listeners) fn(this.found.size);
  }

  // test helper: forget every find (not the paid page bonuses, like Roblox's saved grants)
  reset() { this.found.clear(); this.save(); this.refreshBubbles(); for (const fn of this.listeners) fn(0); }

  update(dt, now, feet, alive) {
    for (const b of this.bubbles) {
      if (!b.mesh.visible) continue;
      b.mesh.position.set(b.base.x, b.base.y + Math.sin(now * 2 + b.phase) * 0.45, b.base.z);
      b.tag.pos.copy(b.mesh.position);
      // sparkles
      b.spawn += dt * 6;
      const arr = b.pts.geometry.attributes.position.array;
      for (const [k, p] of b.sparks.entries()) {
        if (p.age >= p.life && b.spawn >= 1) {
          b.spawn -= 1; p.age = 0; p.life = 0.8 + Math.random() * 0.6;
          p.v.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize().multiplyScalar(1 + Math.random() * 1.5);
          p.p.copy(b.mesh.position);
        }
        p.age += dt;
        if (p.age < p.life) { p.p.addScaledVector(p.v, dt); arr[k * 3] = p.p.x; arr[k * 3 + 1] = p.p.y; arr[k * 3 + 2] = p.p.z; }
        else { arr[k * 3] = arr[k * 3 + 1] = arr[k * 3 + 2] = 1e9; }
      }
      b.pts.geometry.attributes.position.needsUpdate = true;
      b.pts.material.size = 0.9;
      // Touched: any part of a living character (R15 body: about 2 x 5.2 x 1.6 studs) touches the ball
      if (alive && feet) {
        const c = b.mesh.position;
        const dx = Math.max(Math.abs(c.x - feet.x) - 1, 0), dz = Math.max(Math.abs(c.z - feet.z) - 1, 0);
        const dy = c.y < feet.y ? feet.y - c.y : c.y > feet.y + 5.2 ? c.y - feet.y - 5.2 : 0;
        if (dx * dx + dy * dy + dz * dz <= 1.6 * 1.6) this.collect(b);
      }
    }
    this.cardTick(now);
  }

  // ---------- the species card ----------
  buildCard() {
    this.queue = []; this.showing = null; this.expanded = false; this.hideAt = 0;
    this.busy = () => false;
    this.card = div(`position:fixed;right:12px;top:68px;width:360px;box-sizing:border-box;padding:10px 14px 12px;background:rgb(255,249,236);
      border:4px solid rgb(18,32,40);border-radius:20px;display:none;flex-direction:column;align-items:center;gap:4px;z-index:70;
      transform-origin:100% 0;cursor:pointer;pointer-events:auto;user-select:none`);
    this.card.innerHTML = `
      <div class="badge" style="width:250px;height:26px;border-radius:13px;color:#fff;font:900 15px Gotham,Montserrat,system-ui,sans-serif;display:flex;align-items:center;justify-content:center;white-space:nowrap"></div>
      <div style="width:100%;height:64px;display:flex;align-items:center;gap:8px">
        <div class="icon" style="width:64px;height:64px;font-size:50px;display:flex;align-items:center;justify-content:center;flex:none"></div>
        <div class="name" style="flex:1;font:30px ${FONT};color:rgb(18,32,40);line-height:1.05"></div></div>
      <div class="fact" style="width:100%;font:500 17px/1.25 Gotham,Montserrat,system-ui,sans-serif;color:rgb(18,32,40)"></div>
      <div class="help" style="width:100%;font:700 16px/1.25 Gotham,Montserrat,system-ui,sans-serif;color:rgb(30,120,70)"></div>
      <div class="foot" style="width:100%;min-height:22px;font:700 15px/1.3 Gotham,Montserrat,system-ui,sans-serif;color:rgb(90,90,100);text-align:center;white-space:pre-line"></div>
      <div class="tap" style="height:20px;font:16px ${FONT};color:rgb(105,75,185)">Tap to learn more</div>`;
    document.body.appendChild(this.card);
    this.card.addEventListener('pointerdown', e => e.stopPropagation());
    this.card.onclick = () => {
      if (this.expanded) { this.hide(); return; }
      this.setExpanded(true); this.fit(); this.hideAt = performance.now() / 1000 + 12;
    };
    addEventListener('resize', () => this.fit());
  }
  q(s) { return this.card.querySelector(s); }
  setExpanded(on) {
    this.expanded = on;
    this.q('.fact').style.display = this.q('.help').style.display = on ? 'block' : 'none';
    this.q('.tap').textContent = on ? 'Tap to close' : 'Tap to learn more';
  }
  fit() {
    // phones: an opened card is wider and starts at the top, so all its text fits at a readable size
    const low = innerHeight < 440, wide = low && this.expanded, W = wide ? 520 : 360, top = wide ? 8 : 68;
    this.card.style.width = W + 'px'; this.card.style.top = top + 'px';
    const sc = Math.min(1, Math.max(0.55, Math.min((innerWidth - 24) / W * (wide ? 1 : 0.55), (innerHeight - top - 8) / (this.card.offsetHeight || 300))));
    this.card.style.transform = `scale(${sc})`;
    return sc;
  }
  hide() { this.card.style.display = 'none'; this.showing = null; }
  show(info) {
    const s = this.Book.ById[info.id], r = this.Book.Rarity[s.level], col = rgb(r.color);
    this.q('.badge').style.background = css(lerp(col, INK, 0.15));
    this.q('.badge').textContent = info.allDone ? '🏆 ALL SPECIES FOUND!' : 'NEW SPECIES FOUND! • ' + r.name.toUpperCase();
    this.card.style.borderColor = css(lerp(col, INK, 0.35));
    this.q('.icon').textContent = s.icon; this.q('.name').textContent = s.name;
    this.q('.fact').textContent = s.fact; this.q('.help').textContent = '💚 How you can help: ' + s.help;
    const plus = n => n > 0 ? ' +' + n : '';
    let bonus = info.biomeDone ? '  •  🏆 Biome page complete!' + plus(info.biomeBonus) : '';
    if (info.allDone) bonus = '\n🏆 Biome page' + plus(info.biomeBonus) + '  •  Whole book' + plus(info.allBonus) + (info.biomeBonus + info.allBonus > 0 ? ' 🍃' : '');
    this.q('.foot').textContent = `+${info.leaves} 🍃   📖 ${info.count}/${info.total} in your Species Book${bonus}`;
    this.setExpanded(false);
    this.card.style.display = 'flex';
    this.showing = info;
    this.hideAt = performance.now() / 1000 + (info.allDone ? 10 : 6);
    const sc = this.fit();
    this.card.animate([{ transform: `scale(${sc * 0.7})` }, { transform: `scale(${sc})` }], { duration: 350, easing: 'cubic-bezier(.34,1.56,.64,1)' });
  }
  cardTick() {
    const t = performance.now() / 1000;
    if (this.showing && this.busy()) { const again = this.showing; this.hide(); this.queue.unshift(again); }   // back in line
    if (!this.showing && this.queue.length && !this.busy()) this.show(this.queue.shift());
    if (this.showing && t >= this.hideAt) this.hide();
  }
}
