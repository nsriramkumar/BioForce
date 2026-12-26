// The Avatars page of the BioForce shop (GameMenu "Avatars" tab + the server's buy/avatar/crate rules).
//  - Mystery Avatar Crate, 250 Leaves: weighted by rarity (LeafCatalog weight), anything can come out,
//    a repeat gives back floor(250 / 4) = 62 Leaves, and the prize is worn straight away.
//  - "Wear my own look — Free".
//  - 20 avatar cards: tap one you don't own to buy it (if you have the Leaves) and wear it; tap one you own to wear it.
// Owned avatars and the one you wear are saved in this browser.
import { RARITY_COLORS } from './avatars.js';

const ORDER = ['leafRanger', 'beeKeeper', 'turtleDiver', 'tuna', 'ladybug', 'tree', 'foxScout', 'butterfly', 'penguin', 'bush',
  'owlSage', 'ecoBot', 'lionKing', 'treeSpirit', 'whale', 'liger', 'nightBat', 'bugMix', 'fireWolf', 'megaBot'];
const CRATE = { name: 'Mystery Avatar Crate', icon: '🎁', price: 275 };
const SPIN = ['🍃', '🐝', '🐢', '🐟', '🐞', '🦊', '🦋', '🐧', '🦉', '🤖', '🦁', '🌳', '🐋', '🐯', '🌿', '🦇', '🐛', '🐺'];
const C = { bg: [16, 41, 44], panel: [32, 77, 70], leaf: [112, 211, 145], gold: [255, 213, 108], text: [243, 249, 238] };
const INK = 'rgb(18,32,40)';
const FONT = "'Fredoka One','Fredoka',system-ui,sans-serif";
const css = a => `rgb(${a[0]},${a[1]},${a[2]})`;
const lerp = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
const caption = 'color:#fff;font-family:' + FONT + ';-webkit-text-stroke:1px ' + INK + ';paint-order:stroke fill';

export class AvatarShop {
  constructor({ designs, wearer, wallet }) {
    Object.assign(this, { designs, wearer, wallet });
    this.owned = new Set(JSON.parse(localStorage.getItem('bioforce.owned') || '[]'));
    this.avatar = localStorage.getItem('bioforce.avatar') || '';
    if (this.avatar && this.owned.has(this.avatar)) wearer.apply(this.avatar); else this.avatar = '';
    this.message = 'Leaves only. No Robux purchases.';
    this.build();
  }

  save() {
    localStorage.setItem('bioforce.owned', JSON.stringify([...this.owned]));
    localStorage.setItem('bioforce.avatar', this.avatar);
  }

  build() {
    const shade = this.shade = document.createElement('div');
    shade.style.cssText = 'position:fixed;inset:0;z-index:40;display:none;background:rgba(0,0,0,.35)';
    const panel = this.panel = document.createElement('div');
    panel.style.cssText = `position:absolute;inset:0;background:${css(C.bg)};color:${css(C.text)};font-family:Gotham,Montserrat,system-ui,sans-serif;overflow:hidden`;
    shade.appendChild(panel);
    document.body.appendChild(shade);
    for (const ev of ['pointerdown', 'pointermove', 'pointerup', 'wheel', 'touchstart', 'touchmove', 'keydown']) shade.addEventListener(ev, e => e.stopPropagation());
  }

  open() { this.shade.style.display = 'block'; this.render(); }
  close() { this.shade.style.display = 'none'; }
  get isOpen() { return this.shade.style.display !== 'none'; }

  say(text) { this.message = text; this.render(); }

  render() {
    const p = this.panel;
    p.innerHTML = '';
    const el = (tag, style, html = '') => { const e = document.createElement(tag); e.style.cssText = style; e.innerHTML = html; return e; };
    // Leaves counter, top-left (green pill with a dark outline)
    p.appendChild(el('div', `position:absolute;left:16px;top:10px;width:110px;height:32px;border-radius:12px;background:rgb(88,200,80);border:2px solid ${INK};
      box-sizing:border-box;display:flex;align-items:center;justify-content:center;font:20px ${FONT};${caption}`, '🍃 ' + this.wallet.get()));
    // LEAVE button, top-right
    const leave = el('button', `position:absolute;right:12px;top:8px;width:130px;height:40px;border:0;border-radius:12px;background:rgb(235,85,85);
      color:#fff;font:20px ${FONT};cursor:pointer`, '🚪 LEAVE');
    leave.onclick = () => this.close();
    p.appendChild(leave);
    // Tab bar: the Avatars tab (Trails, Power Ups and Daily arrive with the full shop in Phase 7)
    const tabs = el('div', `position:absolute;left:20px;right:20px;top:52px;height:42px;border-bottom:3px solid ${css(C.text)};display:flex;align-items:flex-end`);
    tabs.appendChild(el('div', `width:25%;height:100%;border-radius:12px 12px 0 0;background:${css(C.text)};color:${css(C.bg)};display:flex;align-items:center;
      justify-content:center;font:700 16px Gotham,Montserrat,system-ui,sans-serif`, '🦊 Avatars'));
    p.appendChild(tabs);
    // Page content
    const content = el('div', 'position:absolute;left:20px;right:20px;top:100px;bottom:30px;overflow-y:auto;display:flex;flex-direction:column;gap:8px;padding-right:4px');
    p.appendChild(content);
    const odds = { Legendary: 0, Mythical: 0 }; let total = 0;
    for (const a of Object.values(this.designs)) { total += a.weight ?? 10; if (a.rarity in odds) odds[a.rarity] += a.weight ?? 10; }
    const row = (text, color, height, onClick) => {
      const b = el('button', `flex:none;width:100%;min-height:${height}px;border:0;border-radius:12px;background:${css(color)};color:${css(C.bg)};
        font:700 16px Gotham,Montserrat,system-ui,sans-serif;cursor:pointer;white-space:pre-line;padding:4px 8px`, text);
      b.onclick = onClick; content.appendChild(b); return b;
    };
    row(`🎁  MYSTERY AVATAR CRATE — ${CRATE.price} Leaves\nWin a random avatar! Legendary: ${odds.Legendary} in ${total} • Mythical: ${odds.Mythical} in ${total} • Repeat? Get ${Math.floor(CRATE.price / 4)} back`,
      [255, 170, 220], 52, () => this.openCrate());
    row('🙂  Wear my own look — Free', C.gold, 36, () => this.wear(''));
    this.renderCards(content);
    // Notice line at the bottom
    p.appendChild(el('div', `position:absolute;left:16px;right:16px;bottom:4px;height:24px;font:700 14px Gotham,Montserrat,system-ui,sans-serif;color:${css(C.text)};text-align:center;
      white-space:nowrap;overflow:hidden;text-overflow:ellipsis`, this.message));
  }


  // the 20 avatar cards (also used by the full shop's Avatars tab)
  renderCards(holder) {
    const el = (tag, style, html = '') => { const e = document.createElement(tag); e.style.cssText = style; e.innerHTML = html; return e; };
    const grid = el('div', `display:grid;grid-template-columns:repeat(auto-fill,minmax(${innerHeight < 560 ? 112 : 130}px,1fr));gap:8px;flex:none`);
    holder.appendChild(grid);
    ORDER.forEach(id => {
      const a = this.designs[id]; if (!a) return;
      const rc = RARITY_COLORS[a.rarity], owned = this.owned.has(id), wearing = this.avatar === id;
      const card = el('button', `position:relative;height:124px;border-radius:12px;background:${css(lerp(rc, C.bg, 0.66))};border:${wearing ? 4 : 2}px solid ${css(rc)};
        box-sizing:border-box;cursor:pointer;padding:0;overflow:hidden`);
      card.appendChild(el('div', 'position:absolute;left:0;right:0;top:6px;height:46px;font-size:38px;line-height:46px;text-align:center', a.icon));
      card.appendChild(el('div', `position:absolute;left:4px;right:4px;top:54px;height:18px;font-size:15px;line-height:18px;text-align:center;white-space:nowrap;overflow:hidden;${caption}`, a.name));
      card.appendChild(el('div', `position:absolute;left:4px;right:4px;top:73px;height:14px;font:12px ${FONT};line-height:14px;text-align:center;color:${css(rc)};-webkit-text-stroke:1px ${INK};paint-order:stroke fill`, a.rarity));
      card.appendChild(el('div', `position:absolute;left:8px;right:8px;bottom:5px;height:22px;border-radius:12px;border:2px solid ${INK};box-sizing:border-box;
        background:${owned ? 'rgb(120,135,150)' : 'rgb(88,200,80)'};font-size:14px;line-height:18px;text-align:center;white-space:nowrap;overflow:hidden;${caption}`,
        wearing ? '✅ WEARING' : owned ? 'Owned • Wear' : '🍃 ' + a.price));
      card.onclick = () => this.wear(id);
      grid.appendChild(card);
      const name = card.children[1]; for (let px = 15; px > 11 && name.scrollWidth > name.clientWidth; ) name.style.fontSize = (px -= 0.5) + 'px';   // long names
    });
  }

  // GameMenu server: action "avatar" (buy first if not owned, then wear)
  wear(id) {
    const a = this.designs[id];
    if (id && !a) return;
    if (id && !this.owned.has(id)) {
      if (this.wallet.get() < a.price) { if (this.tooFew) this.tooFew(a.price); else this.say('Not enough Leaves.'); return; }
      this.wallet.spend(a.price);
      this.owned.add(id);
    }
    this.avatar = id;
    this.wearer.apply(id);
    this.save();
    this.say(id === '' ? 'Back to your own look.' : `${a.icon} You are now the ${a.name}!`);
  }

  // DailyRewards wallet: action "crate"
  openCrate() {
    if (this.revealing) return;
    if (this.wallet.get() < CRATE.price) { if (this.tooFew) this.tooFew(CRATE.price); else this.say('Not enough Leaves.'); return; }
    const pool = Object.values(this.designs).map(a => ({ id: a.id, w: a.weight ?? 10 })).sort((a, b) => (a.id < b.id ? -1 : 1));
    const total = pool.reduce((s, p) => s + p.w, 0);
    let roll = Math.random() * total, pick = pool[pool.length - 1].id;
    for (const p of pool) { roll -= p.w; if (roll <= 0) { pick = p.id; break; } }
    this.wallet.spend(CRATE.price);
    let refund = 0;
    if (this.owned.has(pick)) { refund = Math.floor(CRATE.price / 4); this.wallet.add(refund); }
    this.owned.add(pick);
    this.avatar = pick;
    this.wearer.apply(pick);
    this.save();
    const prize = this.designs[pick];
    const what = `${prize.icon} ${prize.name} (${prize.rarity})`;
    this.say(refund > 0 ? `🎁 You unboxed ${what} again! You already had it, so ${refund} Leaves came back to you.` : `🎁 You unboxed ${what}! It is now equipped.`);
    this.reveal(prize, refund);
  }

  // Crate reveal: icons spin, then the prize pops in, and the box goes after 3 seconds
  async reveal(prize, refund) {
    this.revealing = true;
    const box = document.createElement('div');
    box.style.cssText = `position:fixed;left:50%;top:50%;width:300px;height:260px;transform:translate(-50%,-50%);background:rgb(40,30,70);
      border:4px solid ${css(C.gold)};border-radius:12px;box-sizing:border-box;z-index:60;text-align:center`;
    box.innerHTML = `<div class="big" style="height:150px;margin-top:10px;font-size:110px;line-height:150px">🎁</div>
      <div class="nm" style="height:34px;font-size:28px;line-height:34px;${caption}">Opening...</div>
      <div class="rr" style="height:24px;font-size:18px;line-height:24px;font-family:${FONT}"></div>`;
    document.body.appendChild(box);
    const big = box.querySelector('.big'), nm = box.querySelector('.nm'), rr = box.querySelector('.rr');
    const wait = s => new Promise(r => setTimeout(r, s * 1000));
    for (let i = 1; i <= 18; i++) { big.textContent = SPIN[i % SPIN.length]; await wait(0.05 + i * 0.008); }
    big.textContent = prize.icon; nm.textContent = prize.name;
    rr.textContent = refund > 0 ? `Already yours • +${refund} 🍃 back` : `⭐ ${prize.rarity} avatar!`;
    const col = { Mythical: [255, 80, 170], Legendary: [255, 200, 60], Epic: [200, 130, 255], Rare: [110, 180, 255] }[prize.rarity] || [150, 220, 130];
    rr.style.color = css(col);
    await wait(3);
    box.remove();
    this.revealing = false;
  }
}
