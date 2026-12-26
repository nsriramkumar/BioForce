// Explorer Gear, a port of BioForce's GearClient and GearUnlocks: finding species unlocks tools.
//  - 🔭 Binoculars (3 species): hidden ❓ bubbles glow through walls within 150 studs
//  - 🚲 Trail Bike (7): move 25% faster (SprintController: WalkSpeed x 1.25)
//  - 📘 Field Guide (12): a glowing trail leads to the nearest species you have not found
// The gear panel (🧭 EXPLORER GEAR) and the "NEW GEAR" celebration are here. In Roblox the panel opens from the
// GEAR tile in the left dock; the dock comes with the menus in Phase 7.
import * as THREE from 'three';
import { rgb, css } from '../world/kit.js';

const FONT = "'Fredoka One','Fredoka',system-ui,sans-serif";
const INK = 'rgb(18,32,40)';
function div(c, html = '') { const d = document.createElement('div'); d.style.cssText = c; d.innerHTML = html; return d; }

export class Gear {
  constructor(Gear, hunt, scene, camera, controller) {
    this.G = Gear; this.hunt = hunt; this.scene = scene; this.camera = camera; this.controller = controller;
    this.buildPanel(); this.buildToast();
    this.last = hunt.count();      // no celebration for gear unlocked before this visit
    hunt.onChange(n => this.onFound(n));
    this.applyBike();
    this.glows = new Map();
    this.beam = this.makeBeam();
    this.t = 0;
  }

  has(id) { const g = this.G.ById[id]; return !!g && this.hunt.count() >= g.need; }

  // ---------- panel ----------
  buildPanel() {
    this.shade = div('position:fixed;inset:0;background:rgba(0,0,0,.4);display:none;z-index:70;align-items:center;justify-content:center');
    this.panel = div(`position:relative;width:620px;height:430px;background:rgb(16,41,44);border:4px solid rgb(255,213,108);border-radius:22px;
      box-sizing:border-box;flex:none;transform-origin:50% 50%`);
    this.panel.innerHTML = `
      <div style="position:absolute;left:20px;top:14px;right:80px;height:40px;font:32px ${FONT};color:rgb(255,224,120);display:flex;align-items:center">🧭 EXPLORER GEAR</div>
      <div class="sub" style="position:absolute;left:20px;top:56px;right:20px;height:22px;font:700 16px Gotham,Montserrat,system-ui,sans-serif;color:rgb(220,240,230);white-space:nowrap;overflow:hidden;text-overflow:ellipsis"></div>
      <button class="x" style="position:absolute;right:14px;top:14px;width:44px;height:40px;border:2px solid ${INK};border-radius:12px;background:rgb(255,213,108);font:26px ${FONT};color:${INK};cursor:pointer">X</button>
      <div class="list" style="position:absolute;left:20px;right:20px;top:92px;bottom:16px;display:flex;flex-direction:column;gap:10px"></div>`;
    this.shade.appendChild(this.panel);
    document.body.appendChild(this.shade);
    this.shade.addEventListener('pointerdown', e => e.stopPropagation());
    this.shade.onclick = e => { if (e.target === this.shade) this.hide(); };
    this.panel.querySelector('.x').onclick = () => this.hide();
    this.cards = {};
    for (const g of this.G.List) {
      const col = css(g.color);
      const card = div(`position:relative;height:98px;flex:none;background:rgb(30,70,70);border:3px solid ${col};border-radius:16px;box-sizing:border-box`,
        `<div class="ib" style="position:absolute;left:10px;top:10px;width:78px;height:78px;background:${col};border:3px solid ${INK};border-radius:16px;box-sizing:border-box;display:flex;align-items:center;justify-content:center;font-size:50px">${g.icon}</div>
         <div style="position:absolute;left:100px;top:8px;right:130px;height:28px;font:25px ${FONT};color:#fff;white-space:nowrap">${g.name}</div>
         <div class="ab" style="position:absolute;left:100px;top:36px;right:10px;height:44px;font:700 16px/1.15 Gotham,Montserrat,system-ui,sans-serif;color:rgb(225,240,232);overflow:hidden"></div>
         <div class="st" style="position:absolute;right:10px;top:10px;width:120px;height:26px;border-radius:13px;font:18px ${FONT};color:${INK};display:flex;align-items:center;justify-content:center"></div>
         <div style="position:absolute;left:100px;right:10px;top:82px;height:8px;border-radius:6px;background:rgb(50,80,80)"><div class="bar" style="height:100%;border-radius:6px;background:${col}"></div></div>`);
      this.panel.querySelector('.list').appendChild(card);
      this.cards[g.id] = card;
    }
    addEventListener('resize', () => this.fit());
  }

  fit() {
    // short screens (phones): a lower window with flatter cards, so the letters stay big enough
    const low = innerHeight < 560, H = low ? 346 : 430, edge = low ? 12 : 40, [title, sub, x, list] = this.panel.children;
    this.panel.style.height = H + 'px';
    title.style.top = low ? '4px' : '14px'; sub.style.top = low ? '42px' : '56px'; x.style.top = low ? '6px' : '14px';
    list.style.top = low ? '68px' : '92px'; list.style.bottom = low ? '8px' : '16px'; list.style.gap = low ? '6px' : '10px';
    for (const c of Object.values(this.cards)) {
      c.style.height = low ? '84px' : '98px';
      const [icon, name, ab, st, bar] = c.children, s = low ? '66px' : '78px';
      Object.assign(icon.style, { width: s, height: s, top: low ? '6px' : '10px' }); name.style.top = low ? '0' : '6px'; ab.style.top = low ? '32px' : '37px'; ab.style.height = low ? '35px' : '43px'; st.style.top = low ? '4px' : '10px'; bar.style.top = low ? '69px' : '82px';
    }
    const sc = Math.min(1, Math.max(0.45, Math.min((innerWidth - 40) / (low ? 760 : 620), (innerHeight - edge) / H)));
    this.panel.style.transform = `scale(${sc})`;
    this.panel.style.width = Math.min(low ? 1000 : 900, Math.max(620, Math.floor((innerWidth - 40) / sc))) + 'px';
  }

  render() {
    const n = this.hunt.count();
    let unlocked = 0;
    for (const g of this.G.List) {
      const c = this.cards[g.id], has = n >= g.need;
      if (has) unlocked++;
      const st = c.querySelector('.st');
      st.textContent = has ? '✅ ACTIVE' : `🔒 ${n} / ${g.need}`;
      st.style.background = has ? 'rgb(120,230,140)' : 'rgb(200,205,210)';
      c.querySelector('.bar').style.width = Math.min(100, n / g.need * 100) + '%';
      const ab = c.querySelector('.ab');
      ab.textContent = has ? g.ability : `${g.ability}  💡 ${g.learn}`;
      // TextScaled + TextWrapped: the biggest size that fits the 44-studs-high box
      let size = 16; ab.style.fontSize = size + 'px';
      while (size > 8 && ab.scrollHeight > ab.clientHeight + 1) { size -= 0.5; ab.style.fontSize = size + 'px'; }
      const ic = rgb(g.color);
      c.querySelector('.ib').style.background = `rgba(${ic.map(Math.round).join(',')},${has ? 1 : 0.45})`;   // BackgroundTransparency 0.55
    }
    this.panel.querySelector('.sub').textContent = `Find hidden ❓ species in the courses to unlock gear • ${unlocked} / ${this.G.List.length} unlocked`;
  }

  get open() { return this.shade.style.display !== 'none'; }
  show() { this.badge = false; this.onBadge?.(false); this.shade.style.display = 'flex'; this.fit(); this.render(); }
  hide() { this.shade.style.display = 'none'; }

  // ---------- unlock celebration ----------
  buildToast() {
    this.toast = div(`position:fixed;left:50%;top:106px;width:440px;height:120px;background:rgb(255,249,234);border:4px solid ${INK};border-radius:20px;
      box-sizing:border-box;display:none;z-index:72;pointer-events:none;transform-origin:50% 0`,
      `<div class="i" style="position:absolute;left:14px;top:13px;width:90px;height:90px;font-size:68px;display:flex;align-items:center;justify-content:center"></div>
       <div class="t" style="position:absolute;left:112px;top:12px;right:12px;height:34px;font:24px ${FONT};color:${INK};white-space:nowrap;overflow:hidden"></div>
       <div class="b" style="position:absolute;left:112px;top:48px;right:12px;height:56px;font:700 16px/1.25 Gotham,Montserrat,system-ui,sans-serif;color:rgb(40,60,70)"></div>`);
    document.body.appendChild(this.toast);
  }
  celebrate(g) {
    const t = this.toast;
    t.querySelector('.i').textContent = g.icon;
    t.querySelector('.t').textContent = 'NEW GEAR: ' + g.name.toUpperCase() + '!';
    t.querySelector('.b').textContent = g.ability;
    t.style.display = 'block';
    const fitScale = Math.min(1, Math.max(0.5, (innerWidth - 24) / 440));
    t.animate([{ transform: 'translateX(-50%) scale(0.2)' }, { transform: `translateX(-50%) scale(${fitScale})` }], { duration: 500, easing: 'cubic-bezier(.34,1.56,.64,1)', fill: 'forwards' });
    this.badge = true; this.onBadge?.(true);
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => {
      t.animate([{ transform: `translateX(-50%) scale(${fitScale})` }, { transform: 'translateX(-50%) scale(0)' }], { duration: 250, fill: 'forwards' }).onfinish = () => { t.style.display = 'none'; };
    }, 5000);
  }
  onFound(n) {
    for (const g of this.G.List) if (this.last < g.need && n >= g.need) this.celebrate(g);
    this.last = n;
    this.applyBike();
    if (this.open) this.render();
  }

  // ---------- abilities ----------
  applyBike() { this.controller.speedScale = this.has('bike') ? 1.25 : 1; }

  // Field Guide: a Beam from 1.5 studs under the root part to the bubble, facing the camera,
  // green to yellow, 0.6 to 0.25 studs wide, fading out at the bubble end
  makeBeam() {
    const g = new THREE.BufferGeometry(), N = 24;
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 2 * 3), 3));
    const col = new Float32Array(N * 2 * 4);
    const a = new THREE.Color().setRGB(120 / 255, 1, 150 / 255, THREE.SRGBColorSpace), b = new THREE.Color().setRGB(1, 240 / 255, 120 / 255, THREE.SRGBColorSpace);
    for (let i = 0; i < N; i++) {
      const t = i / (N - 1), c = a.clone().lerp(b, t);
      const alpha = t < 0.8 ? 1 - (0.2 + 0.25 * t) : (1 - 0.4) * (1 - (t - 0.8) / 0.2);
      for (let s = 0; s < 2; s++) col.set([c.r, c.g, c.b, alpha], (i * 2 + s) * 4);
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 4));
    const idx = [];
    for (let i = 0; i < N - 1; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    g.setIndex(idx);
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
    m.frustumCulled = false; m.visible = false; m.userData.N = N;
    this.scene.add(m);
    return m;
  }

  // every frame; the choices themselves are made twice a second, as GearClient does
  update(dt, root, alive) {
    this.t += dt;
    if (this.t >= 0.5) {
      this.t = 0;
      const binos = alive && this.has('binoculars'), guide = alive && this.has('fieldguide');
      let nearest = null, best = 600;
      for (const b of this.hunt.bubbles) {
        const open = b.mesh.visible;
        const d = open && root ? b.mesh.position.distanceTo(root) : Infinity;
        const want = binos && d < 150;
        if (want && !this.glows.has(b)) {
          // Highlight: AlwaysOnTop, the bubble colour at FillTransparency 0.35, white outline
          const c = new THREE.Color().setRGB(b.color[0] / 255, b.color[1] / 255, b.color[2] / 255, THREE.SRGBColorSpace);
          const fill = new THREE.Mesh(b.mesh.geometry, new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.65, depthTest: false, depthWrite: false }));
          const rim = new THREE.Mesh(b.mesh.geometry, new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.BackSide, depthTest: false, depthWrite: false }));
          rim.scale.setScalar(1.08); fill.renderOrder = 21; rim.renderOrder = 20;
          const h = new THREE.Group(); h.add(rim, fill); this.scene.add(h);
          this.glows.set(b, h);
        } else if (!want && this.glows.has(b)) { this.scene.remove(this.glows.get(b)); this.glows.delete(b); }
        if (d < best) { nearest = b; best = d; }
      }
      this.target = guide && nearest ? nearest : null;
    }
    for (const [b, h] of this.glows) h.position.copy(b.mesh.position);
    // the beam follows the player and the bobbing bubble
    const beam = this.beam;
    beam.visible = !!(this.target && root);
    if (beam.visible) {
      const from = root.clone().setY(root.y - 1.5), to = this.target.mesh.position;
      const N = beam.userData.N, pos = beam.geometry.attributes.position.array;
      const dir = to.clone().sub(from), view = new THREE.Vector3();
      for (let i = 0; i < N; i++) {
        const t = i / (N - 1), p = from.clone().addScaledVector(dir, t);
        view.copy(this.camera.position).sub(p);
        const side = dir.clone().cross(view).normalize().multiplyScalar((0.6 + (0.25 - 0.6) * t) / 2);
        pos.set([p.x + side.x, p.y + side.y, p.z + side.z, p.x - side.x, p.y - side.y, p.z - side.z], i * 6);
      }
      beam.geometry.attributes.position.needsUpdate = true;
    }
  }
}
