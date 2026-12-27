// Course HUD, styled after BioForce's Roblox UI:
//  - the level pill at the top (ClientController: "🏙️ Modern City · Easy · Stage 1/5", FredokaOne 20,
//    dark 75% fill, green outline, fully rounded, 310 x 40, 64 px from the top)
//  - the Leaves balance pill (GameMenu "Balance": 🍃 and the count, gold outline)
//  - Leaves toasts, a centred panel for choices, and the ProximityPrompt for the habitat bridge
import { topSpace, topCentre } from './topSpace.js';
const FONT = "'Fredoka One','Fredoka',system-ui,sans-serif";

function div(css, html = '') { const d = document.createElement('div'); d.style.cssText = css; d.innerHTML = html; return d; }

export class Hud {
  constructor(billboards) {
    this.root = div('position:fixed;inset:0;pointer-events:none;z-index:10');
    document.body.appendChild(this.root);
    this.level = div(`position:absolute;left:50%;top:64px;transform:translateX(-50%);width:310px;max-width:calc(100vw - 24px);height:40px;
      display:block;line-height:35px;text-align:center;border-radius:20px;background:rgba(20,30,40,.75);
      border:2.5px solid rgb(110,230,150);box-sizing:border-box;color:#fff;font:700 18px/35px Gotham,Montserrat,system-ui,sans-serif;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding:0 8px;
      text-shadow:0 0 2px rgba(10,20,30,.7)`);
    this.root.appendChild(this.level);
    new ResizeObserver(() => this.fitLevel()).observe(this.level);   // shown again, or the window resized
    this.balance = div(`position:absolute;left:16px;top:12px;width:152px;height:44px;border-radius:12px;background:rgb(24,44,58);
      border:3px solid rgb(255,200,60);box-sizing:border-box;display:flex;align-items:center;gap:6px;padding-left:8px;color:#fff;
      font:24px ${FONT};-webkit-text-stroke:1px rgb(18,32,40)`, '<span>🍃</span><span id="bf-leaves">0</span>');
    this.root.appendChild(this.balance);
    this.toasts = div('position:absolute;left:50%;top:116px;transform:translateX(-50%);display:flex;flex-direction:column;align-items:center;gap:6px');
    this.root.appendChild(this.toasts);
    this.panel = div(`position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:min(460px,calc(100vw - 32px));display:none;
      background:rgb(255,248,232);border:4px solid rgb(28,24,48);border-radius:24px;padding:18px;box-sizing:border-box;
      text-align:center;color:rgb(28,24,48);font:16px Gotham,Montserrat,system-ui,sans-serif;pointer-events:auto`);
    this.root.appendChild(this.panel);
    this.prompt = new Prompt(billboards);
  }

  setLevel(difficulty, stage) {
    this.levelText = [`🏙️ Modern City · ${difficulty} · Stage ${stage}/5`, `${difficulty} · Stage ${stage}/5`];
    this.level.textContent = this.levelText[0];
    // the web fonts run wider than Roblox's GothamBold 18: shrink a little so the stage number always shows
    requestAnimationFrame(() => this.fitLevel());
  }
  fitLevel() {
    const el = this.level, top = innerHeight < 480 || this.levelHigh ? 10 : 64;   // phones held sideways: use the empty top edge, so the player stays in view
    const span = topSpace(top, top + 40), width = Math.min(310, span.width);
    el.style.top = top + 'px'; el.style.width = width + 'px'; el.style.left = topCentre(span, width) + 'px';
    // the smallest phones have little room beside the Music button: the biome name steps aside there, the stage never does
    for (const text of this.levelText || [el.textContent]) {
      if (el.textContent !== text) el.textContent = text;
      // measured from the words themselves: scrollWidth rounds, and half a pixel too much already turns "2/5" into "2…"
      const words = document.createRange(); words.selectNodeContents(el);
      for (let px = 18; px >= 14; px--) { el.style.fontSize = px + 'px'; if (words.getBoundingClientRect().width <= el.clientWidth - 18) return; }
    }
  }
  setLeaves(n) { this.balance.querySelector('#bf-leaves').textContent = String(n); }

  toast(title, sub = '') {
    const t = div(`background:rgba(20,30,40,.85);border:2.5px solid rgb(255,200,60);border-radius:16px;padding:6px 14px;color:#fff;
      font:18px ${FONT};text-align:center;transition:opacity .4s`, `${title}${sub ? `<div style="font:13px Gotham,Montserrat,system-ui,sans-serif;opacity:.85">${sub}</div>` : ''}`);
    this.toasts.appendChild(t);
    setTimeout(() => { t.style.opacity = '0'; }, 2200);
    setTimeout(() => t.remove(), 2700);
  }

  showPanel({ title, text, buttons }) {
    this.panel.innerHTML = `<div style="font:26px ${FONT};margin-bottom:8px">${title}</div><div style="margin-bottom:14px;color:rgb(70,64,90)">${text}</div>`;
    for (const [label, fn] of buttons) {
      const b = document.createElement('button');
      b.textContent = label;
      b.style.cssText = `display:block;width:100%;margin:8px 0 0;min-height:48px;border:3px solid rgb(28,24,48);border-radius:14px;
        background:rgb(46,190,90);color:#fff;font:18px ${FONT};cursor:pointer`;
      b.onclick = e => { e.target.blur(); fn(); };
      this.panel.appendChild(b);
    }
    this.panel.style.display = 'block';
  }
  hidePanel() { this.panel.style.display = 'none'; }
}

// Roblox ProximityPrompt (default look): key tile on the left, ObjectText over ActionText, a ring that fills
// while you hold (since 2026-12-27 every prompt fires on one tap, hold: 0). Keys: E, or F for the Eco Yard decoys.
export class Prompt {
  constructor(billboards, key = 'E') {
    this.el = div(`display:flex;align-items:center;gap:10px;background:rgba(0,0,0,.55);border-radius:10px;padding:8px 12px 8px 8px;
      box-sizing:border-box;color:#fff;pointer-events:auto;touch-action:none;user-select:none;cursor:pointer`);
    this.el.innerHTML = `<div style="position:relative;width:44px;height:44px;flex:none">
        <svg width="44" height="44" style="position:absolute;inset:0;transform:rotate(-90deg)"><circle cx="22" cy="22" r="19" fill="none" stroke="rgba(255,255,255,.25)" stroke-width="4"/>
        <circle class="ring" cx="22" cy="22" r="19" fill="none" stroke="#fff" stroke-width="4" stroke-dasharray="119.4" stroke-dashoffset="119.4"/></svg>
        <div class="key" style="position:absolute;inset:7px;border-radius:50%;background:#fff;color:#111;display:flex;align-items:center;justify-content:center;font:700 16px Gotham,Montserrat,system-ui,sans-serif">${key}</div></div>
      <div><div class="obj" style="font:13px Gotham,Montserrat,system-ui,sans-serif;opacity:.8;white-space:nowrap"></div><div class="act" style="font:700 17px Gotham,Montserrat,system-ui,sans-serif;white-space:nowrap"></div></div>`;
    this.item = billboards.add({ pos: [0, 0, 0], el: this.el, px: [250, 60], maxDistance: Infinity });
    this.item.visible = false;
    this.held = false; this.start = 0; this.done = false;
    const down = () => {
      if (this.held) return;
      this.held = true; this.start = this.now ?? 0;
      // HoldDuration 0 fires on the press itself, so a quick tap (down and up in one frame) still counts
      const info = this.info;
      if (info && this.item.visible && !(info.hold > 0) && !this.done) { this.done = true; (info.onTrigger || this.onTrigger)?.(); }
    };
    const up = () => { this.held = false; this.done = false; };
    addEventListener('keydown', e => { if (e.code === 'Key' + key && !e.repeat && this.item.visible) down(); });
    addEventListener('keyup', e => { if (e.code === 'Key' + key) up(); });
    this.el.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); down(); });
    addEventListener('pointerup', up);
    if (matchMedia('(pointer: coarse)').matches) this.el.querySelector('.key').textContent = '👆';
  }

  show(info, now, pos) {
    this.now = now;
    this.info = info;
    if (!info) { this.item.visible = false; this.held = false; return; }
    if (pos) this.item.pos.copy(pos);
    this.item.visible = true;
    this.el.querySelector('.obj').textContent = info.object;
    this.el.querySelector('.act').textContent = info.action;
    const id = info.id ?? info.object + '|' + info.action;
    // a different prompt took this one's place: like Roblox, the hold ends and the new prompt needs a new press
    if (id !== this.shownId) { this.shownId = id; this.done = false; this.held = false; }
    const p = this.held && !this.done ? (info.hold > 0 ? Math.min(1, (now - this.start) / info.hold) : 1) : 0;
    this.el.querySelector('.ring').setAttribute('stroke-dashoffset', String(119.4 * (1 - p)));
    if (p >= 1) { this.done = true; (info.onTrigger || this.onTrigger)?.(); }
  }
}
