// The City litter clean-up, a port of BioForce's ServerScriptService.CityEco and CityEcoClient:
//  - litter on the courses (6 / 8 / 10 pieces): walk up and pick it up (E, within 10 studs)
//  - carry up to 3 pieces, then drop each into the right bin at a sorting station
//    (♻️ Recycle / 🌱 Compost / 🗑️ Trash, within 7 studs). Milk jugs need a rinse at the 🚰 tap first (hold 1 s).
//  - +25 Leaves for each piece sorted right, +5 more for the last piece of a course
//  - a sorting station beside every checkpoint and at the finish
// Like the Roblox server, what you picked up and sorted lasts for this visit (a page reload starts fresh).
// Litter and station spots: data/eco_runtime.json (worked out in Studio with CityEco's own rules).
import { topSpace, topCentre } from '../ui/topSpace.js';
import * as THREE from 'three';
import { PartList, SHAPE, CF, ANG, mul, cfToMatrix, posOf, rgb, css, lerp } from '../world/kit.js';

const FONT = "'Fredoka One','Fredoka',system-ui,sans-serif";
const INK = 'rgb(28,24,48)';
const CYL = SHAPE.Cylinder, BALL = SHAPE.Ball;
const up = cf => mul(cf, ANG(0, 0, Math.PI / 2));     // CityEco up(): a cylinder standing up

// Litter lying on the ground (matte, no glow): CityEco SHAPES
const SHAPES = {
  Can(L, cf) {
    L.add({ shape: CYL, size: [1.6, 1, 1], cf: mul(cf, ANG(0, 0.4, 0)), color: [215, 50, 50] });
    L.add({ shape: CYL, size: [0.15, 1.02, 1.02], cf: mul(cf, ANG(0, 0.4, 0), CF(0.8, 0, 0)), color: [190, 190, 200] });
  },
  Bottle(L, cf) {
    L.add({ shape: CYL, size: [2, 1, 1], cf: mul(cf, ANG(0, -0.5, 0)), color: [150, 215, 255], tr: 0.15 });
    L.add({ shape: CYL, size: [0.4, 0.45, 0.45], cf: mul(cf, ANG(0, -0.5, 0), CF(1.15, 0, 0)), color: [40, 110, 230] });
  },
  Paper(L, cf) {
    L.add({ size: [2, 0.25, 1.5], cf: mul(cf, CF(0, -0.35, 0), ANG(0, 0.3, 0.1)), color: [235, 232, 220] });
    L.add({ size: [1.5, 0.27, 0.15], cf: mul(cf, CF(0, -0.35, 0), ANG(0, 0.3, 0.1), CF(0, 0.01, -0.3)), color: [60, 60, 60] });
  },
  MilkJug(L, cf) {
    L.add({ size: [1.3, 1.7, 1.3], cf: mul(cf, CF(0, 0.3, 0)), color: [245, 245, 240] });
    L.add({ shape: CYL, size: [0.35, 0.5, 0.5], cf: up(mul(cf, CF(0, 1.3, 0))), color: [60, 140, 230] });
    L.add({ size: [1.32, 0.5, 1.32], cf: mul(cf, CF(0, 0.1, 0)), color: [70, 150, 235] });
  },
  Banana(L, cf) {
    for (let i = -1; i <= 1; i++) L.add({ size: [0.8, 0.35, 0.45], cf: mul(cf, CF(i * 0.6, -0.35, 0), ANG(0, i * 0.6, 0)), color: [245, 210, 60] });
  },
  Apple(L, cf) {
    L.add({ shape: BALL, size: [0.9, 0.9, 0.9], cf: mul(cf, CF(0, -0.1, 0)), color: [245, 235, 200] });
    L.add({ shape: BALL, size: [0.9, 0.9, 0.9], cf: mul(cf, CF(0, 0.35, 0)), color: [205, 40, 40] });
    L.add({ shape: BALL, size: [0.9, 0.9, 0.9], cf: mul(cf, CF(0, -0.5, 0)), color: [205, 40, 40] });
  },
  ChipBag(L, cf) {
    L.add({ size: [1.4, 0.4, 1.8], cf: mul(cf, CF(0, -0.35, 0), ANG(0, 0.7, 0)), color: [255, 150, 30] });
    L.add({ size: [0.9, 0.42, 0.6], cf: mul(cf, CF(0, -0.34, 0), ANG(0, 0.7, 0)), color: [230, 40, 40] });
  },
  Straw(L, cf) {
    L.add({ shape: CYL, size: [2.2, 0.25, 0.25], cf: mul(cf, CF(0, -0.4, 0), ANG(0, 1.1, 0)), color: [255, 90, 160] });
    L.add({ shape: CYL, size: [1.4, 1.1, 1.1], cf: mul(cf, CF(0.6, -0.2, 0.4), ANG(0, 0, 0.3)), color: [240, 240, 245] });
  },
};

function div(css2, html = '') { const d = document.createElement('div'); d.style.cssText = css2; d.innerHTML = html; return d; }
const touchScreen = () => matchMedia('(pointer: coarse)').matches;
const pickWord = () => touchScreen() ? 'Tap' : 'Press E';

// Everything placed in the world. Built before the collider, because the station decks, bins and taps are solid.
export function buildCityEco(scene, billboards, content, data) {
  const C = content.CityEcoContent;
  const L = new PartList();
  const group = new THREE.Group(); group.name = 'CityEco'; scene.add(group);
  const prompts = [];   // { kind, course, pos, reach, action, object, hold, bin? }
  const items = [];

  for (const course of ['ModernCity_Easy', 'ModernCity_Medium', 'ModernCity_Hard']) {
    const d = data[course];
    // sorting stations: CityEco makeStation, in the frame that faces the platform
    for (const st of d.stations) {
      const face = cfToMatrix(st.face);
      L.add({ size: [11, 1, 8], cf: mul(face, CF(0, -0.5, 0)), color: [205, 210, 220], mat: 'Concrete', collide: true });
      L.add({ size: [11.2, 0.3, 0.4], cf: mul(face, CF(0, 0.1, -3.9)), color: [255, 200, 40] });
      C.BinOrder.forEach((name, k) => {
        const info = C.Bins[name], color = rgb(info.color);
        const bcf = mul(face, CF((k + 1 - 2) * 3.2, 1.6, 2));
        L.add({ size: [2.6, 3.2, 2.4], cf: bcf, color, collide: true });
        L.add({ size: [2.8, 0.35, 2.6], cf: mul(bcf, CF(0, 1.75, 0)), color: lerp(color, [0, 0, 0], 0.25) });
        L.add({ size: [1.4, 0.06, 0.2], cf: mul(bcf, CF(0, 1.95, 0)), color: [30, 30, 40] });
        const pos = posOf(bcf);
        // bin label: 3.1 x 1.05 studs, so the labels of bins standing 3.2 studs apart never cover each other
        const label = div(`display:flex;align-items:center;justify-content:center;box-sizing:border-box;background:${css(color)};color:#fff;
          border:.08em solid ${INK};border-radius:.4em;font:22px ${FONT};white-space:nowrap;overflow:hidden`, info.label);
        billboards.add({ pos: [pos.x, pos.y, pos.z], offset: [0, 3.1, 0], studs: [3.1, 1.05], fontScale: 0.6, maxDistance: 60, el: label });
        prompts.push({ kind: 'bin', bin: name, course, pos, reach: 7, hold: 0, action: 'Drop in ' + name, object: info.label + ' bin' });
      });
      // rinse tap
      const tcf = mul(face, CF(4.6, 0, -1));
      const basin = mul(tcf, CF(0, 1.2, 0));
      L.add({ size: [1.8, 2.4, 1.8], cf: basin, color: [235, 240, 245], collide: true });
      L.add({ shape: CYL, size: [1.4, 0.35, 0.35], cf: up(mul(tcf, CF(0, 3, -0.5))), color: [150, 160, 175] });
      L.add({ size: [0.35, 0.35, 0.9], cf: mul(tcf, CF(0, 3.6, -0.1)), color: [150, 160, 175] });
      prompts.push({ kind: 'rinse', course, pos: posOf(basin), reach: 7, hold: 1, action: 'Rinse', object: '🚰 Rinse tap' });
    }
  }
  for (const m of L.meshes()) group.add(m);

  // litter: one small group each, so a picked-up piece can disappear
  for (const course of ['ModernCity_Easy', 'ModernCity_Medium', 'ModernCity_Hard']) {
    for (const it of data[course].items) {
      const kind = C.Kinds[it.kind];
      const LL = new PartList();
      SHAPES[it.kind](LL, CF(...it.pos));
      const g = new THREE.Group();
      for (let i = 0; i < LL.count; i++) g.add(LL.mesh(i));
      group.add(g);
      const pos = new THREE.Vector3(...it.pos);
      const item = { id: it.id, kind: it.kind, course, pos, group: g };
      items.push(item);
      prompts.push({ kind: 'litter', item, course, pos, reach: 10, hold: 0, action: 'Pick up', object: `${kind.icon} ${kind.name}` });
    }
  }
  return { group, items, prompts, solid: L.forCollider() };
}

// The clean-up rules (CityEco server) and screen (CityEcoClient)
export class CityEco {
  constructor(world, content, wallet) {
    this.world = world; this.C = content.CityEcoContent; this.wallet = wallet;
    this.collected = new Set(); this.sorted = new Set(); this.carried = []; this.bonus = new Set();
    this.totals = {};
    for (const it of world.items) this.totals[it.course] = (this.totals[it.course] || 0) + 1;
    this.course = null; this.cardOpen = () => false;
    this.buildHud();
  }

  sortedCount(course) { let n = 0; for (const id of this.sorted) if (this.world.items.find(i => i.id === id)?.course === course) n++; return n; }

  // ---- the server side ----
  pickUp(item) {
    if (this.collected.has(item.id)) return;
    if (this.carried.length >= this.C.Carry) { this.onEvent('full', this.C.Carry); return; }
    this.collected.add(item.id);
    this.carried.push({ id: item.id, kind: item.kind, rinsed: false, course: item.course });
    item.group.visible = false;   // hideItem
    this.onEvent('picked', item.kind);
  }

  dropInBin(binName) {
    const K = this.C.Kinds;
    if (!this.carried.length) { this.onEvent('empty', binName); return; }
    // the first carried piece that belongs in this bin, otherwise the first piece (wrong bin)
    const pick = this.carried.findIndex(c => K[c.kind].bin === binName && (!K[c.kind].rinse || c.rinsed));
    if (pick < 0) {
      const c = this.carried[0], kind = K[c.kind];
      let hint;
      if (kind.rinse && !c.rinsed && kind.bin === binName) hint = `Rinse the ${kind.name} at the 🚰 tap first — dirty containers can't be recycled!`;
      else if (kind.bin === 'Recycle') hint = `The ${kind.name} can be made into something new. Which bin does that?`;
      else if (kind.bin === 'Compost') hint = `The ${kind.name} is food. Food can turn back into soil!`;
      else hint = `The ${kind.name} can't be recycled or composted.`;
      this.onEvent('wrong', c.kind, binName, hint);
      return;
    }
    const [c] = this.carried.splice(pick, 1);
    this.sorted.add(c.id);
    let reward = this.C.RewardCorrect, bonus = false;
    const done = this.sortedCount(c.course), total = this.totals[c.course] || 0;
    if (total > 0 && done >= total && !this.bonus.has(c.course)) { this.bonus.add(c.course); reward += this.C.RewardCourse; bonus = true; }
    this.wallet(reward);
    this.onEvent('sorted', c.kind, reward, bonus);
  }

  rinse() {
    const c = this.carried.find(x => this.C.Kinds[x.kind].rinse && !x.rinsed);
    if (c) { c.rinsed = true; this.onEvent('rinsed', c.kind); } else this.onEvent('nothingToRinse');
  }

  trigger(p) {
    if (p.kind === 'litter') this.pickUp(p.item);
    else if (p.kind === 'bin') this.dropInBin(p.bin);
    else this.rinse();
  }

  // the prompts in reach of the player's root part (a picked-up piece has no prompt any more)
  candidates(root) {
    const out = [];
    for (const p of this.world.prompts) {
      if (p.kind === 'litter' && this.collected.has(p.item.id)) continue;
      const d = root.distanceTo(p.pos);
      if (d <= p.reach) out.push({ ...p, d, id: p.kind + (p.item?.id || '') + p.pos.x.toFixed(1) + p.pos.z.toFixed(1), onTrigger: () => this.trigger(p) });
    }
    return out;
  }

  // ---- the screen ----
  buildHud() {
    // sorted counter + carry slots (top centre, under the level pill)
    this.hud = div(`position:fixed;left:50%;top:110px;width:384px;height:64px;transform-origin:50% 0;background:rgba(24,30,52,.88);
      border:3px solid rgb(110,230,150);border-radius:16px;box-sizing:border-box;display:none;z-index:20;pointer-events:none`);
    this.hud.innerHTML = `<div class="count" style="position:absolute;left:12px;top:5px;width:200px;height:24px;font:21px ${FONT};color:#fff;white-space:nowrap"></div>
      <div class="hint" style="position:absolute;left:12px;top:33px;width:200px;height:20px;font:16px ${FONT};color:rgb(215,245,225);white-space:nowrap;overflow:hidden"></div>`;
    this.slots = [];
    for (let i = 0; i < this.C.Carry; i++) {
      const s = div(`position:absolute;top:6px;right:${12 + (this.C.Carry - 1 - i) * 52}px;width:46px;height:46px;border:2.5px solid ${INK};
        border-radius:12px;box-sizing:border-box;background:rgb(255,249,234);display:flex;align-items:center;justify-content:center;font-size:28px`,
        `<span class="ic"></span><span class="bd" style="position:absolute;right:-4px;top:-7px;font-size:14px"></span>`);
      this.hud.appendChild(s); this.slots.push(s);
    }
    document.body.appendChild(this.hud);

    this.toast = div(`position:fixed;left:50%;top:220px;width:440px;min-height:74px;padding:4px 10px 8px 66px;transform-origin:50% 0;background:rgb(255,249,234);
      border:4px solid ${INK};border-radius:18px;box-sizing:border-box;display:none;z-index:21;pointer-events:none`,
      `<div class="ic" style="position:absolute;left:6px;top:5px;width:60px;height:60px;display:flex;align-items:center;justify-content:center;font-size:40px"></div>
       <div class="t" style="height:26px;font:20px ${FONT};color:${INK};white-space:nowrap;overflow:hidden;text-overflow:ellipsis"></div>
       <div class="b" style="font:500 16px/1.2 Gotham,Montserrat,system-ui,sans-serif;color:rgb(60,55,80)"></div>`);
    document.body.appendChild(this.toast);
    this.toastToken = 0;
    addEventListener('resize', () => this.refresh());
  }

  showToast(icon, title, body, color, seconds) {
    const my = ++this.toastToken, t = this.toast;
    t.querySelector('.ic').textContent = icon; t.querySelector('.t').textContent = title; t.querySelector('.b').textContent = body || '';
    t.style.borderColor = color || INK;
    const base = Math.min(1, Math.max(0.6, (innerWidth - 30) / 470));
    t.style.display = 'block';
    t.style.top = Math.max(8, Math.min(220, innerHeight - t.offsetHeight * base - 12)) + 'px';
    t.animate([{ transform: `translateX(-50%) scale(${base * 0.8})` }, { transform: `translateX(-50%) scale(${base})` }],
      { duration: 250, easing: 'cubic-bezier(.34,1.56,.64,1)', fill: 'forwards' });
    setTimeout(() => { if (this.toastToken === my) t.style.display = 'none'; }, (seconds || 4) * 1000);
  }

  onEvent(action, a, b, c) {
    const K = this.C.Kinds;
    if (action === 'picked') {
      const kind = K[a];
      this.showToast(kind.icon, 'Picked up: ' + kind.name, kind.rinse ? 'Rinse it at the 🚰 tap, then recycle it.' : 'Carry it to the sorting bins at the next checkpoint.', 'rgb(255,196,60)', 3.5);
    } else if (action === 'sorted') {
      const kind = K[a], bin = this.C.Bins[kind.bin];
      this.showToast('✅', `Correct! ${kind.name} → ${bin.label}  +${b} 🍃`, (c ? '🏆 You cleaned up the whole course! ' : '') + kind.fact, 'rgb(70,190,95)', 6);
    } else if (action === 'wrong') {
      this.showToast('🤔', `Not the ${this.C.Bins[b].label} bin!`, c, 'rgb(235,90,95)', 5);
    } else if (action === 'rinsed') {
      this.showToast('🚰', `Rinsed the ${K[a].name}!`, 'Clean containers can be recycled. Now drop it in ♻️ Recycle.', 'rgb(45,130,235)', 4);
    } else if (action === 'nothingToRinse') {
      this.showToast('🚰', 'Nothing to rinse', 'Milk jugs and food containers need a rinse before recycling.', INK, 3);
    } else if (action === 'full') {
      this.showToast('🎒', 'Your hands are full!', `You can carry ${a} pieces. Sort them at the bins first.`, 'rgb(255,160,40)', 3.5);
    } else if (action === 'empty') {
      this.showToast('🗑️', 'Nothing to drop', `Pick up litter on the course first (${pickWord().toLowerCase()}).`, INK, 3);
    }
    this.refresh();
  }

  // every frame: redraw only when a lesson or quiz opens or closes
  tick() { const want = !!this.course && !this.cardOpen(); if (want !== this.shown) this.refresh(); }

  setCourse(name) { this.course = name; this.refresh(); }

  // the counter steps aside while a lesson or quiz card is open
  refresh() {
    const total = this.course ? this.totals[this.course] || 0 : 0;
    const show = !!this.course && total > 0 && !this.cardOpen();
    this.hud.style.display = show ? 'block' : 'none';
    const scale = Math.min(1, Math.max(0.78, Math.min((innerWidth - 40) / 400, (innerHeight - 200) / 300)));
    this.hud.style.transform = `translateX(-50%) scale(${scale})`;
    const top = innerHeight < 480 ? 56 : 110;
    this.hud.style.top = top + 'px'; this.hud.style.left = topCentre(topSpace(top, top + 64 * scale), 384 * scale) + 'px';
    this.hud.querySelector('.count').textContent = `♻️ Sorted ${this.course ? this.sortedCount(this.course) : 0}/${total}`;
    this.slots.forEach((s, i) => {
      const c = this.carried[i], kind = c && this.C.Kinds[c.kind];
      s.querySelector('.ic').textContent = kind ? kind.icon : '';
      s.querySelector('.bd').textContent = kind && kind.rinse ? (c.rinsed ? '✨' : '💧') : '';
      s.style.background = kind ? 'rgb(255,236,170)' : 'rgb(255,249,234)';
    });
    const hint = this.hud.querySelector('.hint');
    hint.textContent = !this.carried.length ? pickWord() + ' to pick up litter'
      : this.carried.length >= this.C.Carry ? 'Hands full! Find the bins' : 'Sort it at the bins ♻️🌱🗑️';
    this.shown = show;
  }
}
