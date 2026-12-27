// BioForce's left dock and its pages, after StarterPlayerScripts.GameMenu (client), ServerScriptService.GameMenu
// (rules), Logic.DailyRewards + the DailyRewards client, StageLearningScript (HELP / LESSONS tiles) and GearClient.
//  - The dock: the Leaves pill on top, then icon tiles (68 px, ink outline, colour gradient, white caption).
//    Two columns centred on the left edge on computers; three columns hung from the top-left on touch screens.
//    In a course: HUB, SPECIES, SKIP, HELP, LESSONS, SHOP, SETTINGS, RATE. In the hub: SPECIES, GEAR, HELP, LESSONS,
//    SHOP, LEADERS, SETTINGS, RATE. The dock hides while a lesson, the briefing, the quiz or the tutorial is open.
//  - Pages in the centred panel: Settings, Rate, Leaderboards, Skip Stage. SPECIES and GEAR open their own pages.
//  - The shop fills the screen, with browser-style tabs (Trails, Power Ups, Daily, Avatars) and a LEAVE button.
//  - Music and Hide GUI pills at the top.
//  - After a level: the "🎉 Level complete!" star rating pop-up.
// Left out on the web (they need Roblox or a server): MUTATE and TROLL (other players, the 3D hub), INVITE,
// SURVEY and BUG (they send to the team's server), HICOP (the hub obby).
import { Save, Wallet } from '../game/save.js';
import { RESOLUTIONS } from '../world/quality.js';

const C = { bg: [16, 41, 44], panel: [32, 77, 70], leaf: [112, 211, 145], gold: [255, 213, 108], text: [243, 249, 238] };
const INK = 'rgb(18,32,40)';
const FONT = "'Fredoka One','Fredoka',system-ui,sans-serif";
const GOTHAM = "'Gotham','Montserrat',system-ui,sans-serif";
const css = a => `rgb(${a[0]},${a[1]},${a[2]})`;
const lerp = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
// the brighter and the deeper colour of a tile, a small step round the colour circle to each side
function twoTone([r, g, b]) {
  const v = Math.max(r, g, b), d = v - Math.min(r, g, b), sat = v ? d / v : 0;
  const hue = (d === 0 ? 0 : v === r ? ((g - b) / d + 6) % 6 : v === g ? (b - r) / d + 2 : (r - g) / d + 4) / 6;
  const shade = (turn, s, l) => {
    const h = (((hue + turn) % 1 + 1) % 1) * 6, S = Math.min(1, sat * s), V = Math.min(255, v * l);
    const f = n => { const k = (n + h) % 6; return Math.round(V - V * S * Math.max(0, Math.min(k, 4 - k, 1))); };
    return [f(5), f(3), f(1)];
  };
  const warm = hue > 0.03 && hue < 0.2;                     // orange and gold turn to red, not to green
  return [shade(warm ? 0.03 : -0.05, 0.72, 1.3), shade(warm ? -0.045 : 0.05, 1.18, 0.74)];
}
const capStyle = `color:#fff;font-family:${FONT};-webkit-text-stroke:2px ${INK};paint-order:stroke fill`;
function el(tag, style, html = '') { const e = document.createElement(tag); e.style.cssText = style; e.innerHTML = html; return e; }
// phones (always sideways) and very low windows: tighter bars and more cards side by side, so little or nothing scrolls
const short = () => innerHeight < 560;
const stopKeys = node => { for (const ev of ['pointerdown', 'pointermove', 'pointerup', 'wheel', 'touchstart', 'touchmove', 'keydown']) node.addEventListener(ev, e => e.stopPropagation()); };

// Dock tiles: [id, icon, caption, colour, order, where] — where: 'both' | 'course' | 'hub'
const TILES = [
  ['hub', '🏠', 'HUB', [40, 160, 190], 5, 'course'],
  ['species', '📖', 'SPECIES', [20, 170, 150], 10, 'both'],
  ['gear', '🧭', 'GEAR', [240, 170, 50], 12, 'hub'],
  ['skip', '⏭', 'SKIP', [245, 168, 30], 20, 'course'],
  ['help', '❓', 'HELP', [90, 160, 255], 21, 'both'],
  ['lessons', '📚', 'LESSONS', [255, 170, 60], 22, 'both'],
  ['shop', '🛒', 'SHOP', [255, 116, 52], 25, 'both'],
  ['leaders', '🏆', 'LEADERS', [86, 92, 230], 31, 'hub'],
  ['settings', '⚙️', 'SETTINGS', [150, 178, 216], 90, 'both'],
  ['rate', '⭐', 'RATE', [140, 84, 232], 94, 'both'],
];
const SHOP_TABS = [{ page: 'Store', icon: '🌈', text: 'Trails' }, { page: 'Leaf Shop', icon: '⚡', text: 'Power Ups' },
  { page: 'Daily', icon: '🎁', text: 'Daily' }, { page: 'Avatars', icon: '🦊', text: 'Avatars' }];
const TRAIL_ORDER = ['forestTrail', 'waterTrail', 'meadowTrail', 'cityTrail', 'batTrail', 'bugTrail', 'foxTrail', 'botTrail'];
const TRAIL_CARD = {
  forestTrail: ['🍃', [70, 200, 90], 'Green + tiny leaves'], waterTrail: ['💧', [40, 130, 255], 'Bold blue trail'],
  meadowTrail: ['🌼', [255, 212, 0], 'Bold yellow trail'], cityTrail: ['🏙️', [150, 120, 255], 'Tiny skyscrapers'],
  batTrail: ['🦇', [125, 85, 175], 'Black + flapping bats'], bugTrail: ['🐞', [255, 150, 30], 'Ladybugs, butterflies, bees'],
  foxTrail: ['🦊', [240, 110, 25], 'Orange + fox heads'], botTrail: ['🤖', [150, 160, 175], 'Gray + robot heads'],
};
const TRAIL_SPIN = ['🍃', '💧', '🌼', '🏙️', '🦇', '🐞', '🦊', '🤖'];
// Logic.DailyRewards + the DailyRewards client
const DAILY = { rewards: [10, 15, 20, 25, 30, 40, 60], cooldown: 3 * 60 * 60, title: 'Habitat Guardian',
  names: ['Seedling', 'River Keeper', 'Meadow Friend', 'Forest Helper', 'Reef Restorer', 'City Gardener', 'Habitat Guardian'],
  palette: [[59, 107, 71], [37, 112, 147], [147, 122, 50], [59, 107, 71], [37, 112, 147], [78, 89, 107], [147, 122, 50]] };
const LB_BOARDS = [{ kind: 'Leaves', title: '🍃 Most Leaves' }, { kind: 'Playtime', title: '⏱️ Most Playtime' },
  { kind: 'Tasks', title: '♻️ Most Eco Tasks' }, { kind: 'Quiz', title: '🧠 Most Quiz Answers Right' }];
const MESSAGES = { insufficient: 'Not enough Leaves.', owned: 'You already own this item.', 'no-pass': 'You need a Stage Pass.' };

export class GameMenu {
  constructor(o) {
    // o: { catalog, wallet, avatarShop, trails, powerUps, run, book, gear, quality, audio, speciesTotal, earnLine, onHub, onHelp, onLessons, inCourse }
    Object.assign(this, o);
    this.page = 'Store'; this.shopLast = 'Store';
    this.message = 'Leaves only. No Robux purchases.';
    this.hiddenGui = false;
    this.buildDock();
    this.buildPanel();
    this.buildPills();
    this.avatarShop.tooFew = price => this.tooFew(price);
    this.avatarShop.say = msg => { this.message = msg; if (this.isOpen) this.render(); };
    addEventListener('resize', () => this.fitDock());
    // playtime for the local leaderboard (counted while the page is in front)
    setInterval(() => { if (!document.hidden) Save.add('playSeconds', 1); }, 1000);
  }

  // ---------------- dock ----------------
  buildDock() {
    const dock = this.dock = el('div', 'position:fixed;z-index:20;transform-origin:top left;user-select:none');
    dock.className = 'bf-dock';
    stopKeys(dock);
    this.balance = el('div', `position:relative;height:44px;border-radius:18px;border:3px solid transparent;box-sizing:border-box;
      background:linear-gradient(rgb(38,78,88),rgb(14,30,42)) padding-box,linear-gradient(rgb(255,238,168),rgb(222,156,52)) border-box;
      display:flex;align-items:center;gap:6px;padding-left:6px;font-size:26px;${capStyle}`, '<span style="-webkit-text-stroke:0">🍃</span><span class="n">0</span>');
    dock.appendChild(this.balance);
    this.grid = el('div', 'display:grid;margin-top:14px');
    dock.appendChild(this.grid);
    this.tiles = {};
    for (const [id, icon, text, color, order, where] of TILES) {
      // the raised button of the Roblox game (UITheme.iconTile, look of 2026-12-26): two bright colours in a white frame, a big icon
      // that stands out over the top edge, two small stars, and the word on its own dark label. It sinks when pressed.
      const white = [255, 255, 255], ink = [18, 32, 40];
      const [light, deep] = twoTone(color);
      const b = el('button', `position:relative;width:68px;height:68px;padding:0;border:0;background:none;cursor:pointer;order:${order};transition:transform .16s cubic-bezier(.3,1.6,.5,1)`);
      b.innerHTML = `<div style="position:absolute;left:-1px;top:4px;width:70px;height:54px;border-radius:20px;background:${css(lerp(deep, ink, 0.55))};box-shadow:0 0 0 2px ${INK}"></div>
        <div class="face" style="position:absolute;left:0;top:0;width:68px;height:52px;border-radius:18px;transition:transform .12s,box-shadow .16s;
          box-shadow:0 0 0 2.5px #fff;background:linear-gradient(150deg,${css(light)},${css(color)} 48%,${css(deep)})">
          <div style="position:absolute;left:9px;top:0;width:50px;height:50px;border-radius:50%;background:linear-gradient(rgba(255,255,255,.5),rgba(255,255,255,0))"></div>
          <div style="position:absolute;left:5px;top:3px;right:5px;height:46%;border-radius:14px;background:linear-gradient(rgba(255,255,255,.42),rgba(255,255,255,.03))"></div>
          <div style="position:absolute;inset:2px;border-radius:16px;box-shadow:inset 0 1.5px 0 rgba(255,255,255,.8)"></div>
          <div style="position:absolute;left:17px;bottom:5px;width:34px;height:8px;border-radius:50%;background:rgba(18,32,40,.26)"></div>
          <svg viewBox="0 0 68 52" width="68" height="52" style="position:absolute;left:0;top:0" fill="#fff"><path d="M9 5.5l1.5 3.6 3.6 1.5-3.6 1.5L9 15.700l-1.500-3.600L3.900 10.600l3.600-1.500z"/><path d="M60 27l1.100 2.700 2.700 1.100-2.700 1.100L60 34.600l-1.100-2.700-2.700-1.100 2.700-1.100z" opacity=".9"/></svg>
          <div class="ic" style="position:absolute;left:0;right:0;top:-7px;height:52px;display:flex;align-items:center;justify-content:center;font-size:37px;box-sizing:border-box;filter:drop-shadow(0 2.5px 1.5px rgba(10,20,30,.4))">${icon}</div></div>
        <div class="badge" style="display:none;position:absolute;right:-6px;top:-6px;min-width:22px;height:22px;border-radius:11px;background:rgb(205,35,50);border:2px solid #fff;
          box-sizing:border-box;font:13px ${FONT};color:#fff;line-height:18px">!</div>
        <div style="position:absolute;left:50%;bottom:-3px;transform:translateX(-50%);padding:0 5px;height:1.4em;line-height:1.4em;border-radius:9px;white-space:nowrap;
          font-family:${FONT};font-size:15px;color:#fff;background:${css(lerp(ink, deep, 0.3))};box-shadow:0 0 0 1.5px ${css(lerp(color, white, 0.3))}">${text}</div>`;
      const face = b.querySelector('.face'), glow = css(lerp(color, white, 0.35));
      const pose = (size, down, lit) => {
        b.style.transform = size === 1 ? '' : `scale(${size})`; face.style.transform = down ? `translateY(${down}px)` : '';
        face.style.boxShadow = '0 0 0 2.5px #fff' + (lit ? `,0 0 0 7px ${glow.replace('rgb(', 'rgba(').replace(')', ',.5)')}` : '');
      };
      b.onpointerenter = () => pose(1.07, -1, true);
      b.onpointerleave = () => pose(1, 0, false);
      b.onpointerdown = () => pose(0.97, 4, true);
      b.onpointerup = b.onpointercancel = () => pose(1, 0, false);
      b.onclick = e => { e.currentTarget.blur(); this.tile(id); };
      b.dataset.where = where;
      this.grid.appendChild(b);
      this.tiles[id] = b;
    }
    document.body.appendChild(dock);
    this.gear.onBadge = on => { this.tiles.gear.querySelector('.badge').style.display = on ? 'block' : 'none'; };
    this.refresh();
  }

  setLeaves(n) { this.balance.querySelector('.n').textContent = String(n); if (this.isOpen && this.shopPage) this.shopLeaves.textContent = '🍃 ' + n; }

  // which tiles show (applyCourseMode, refreshHelpButtons) and whether the dock shows at all (visibility)
  refresh() {
    const inCourse = this.inCourse();
    for (const [id, b] of Object.entries(this.tiles)) {
      const w = b.dataset.where;
      let show = w === 'both' || (w === 'course' && inCourse) || (w === 'hub' && !inCourse);
      if (id === 'lessons') show = show && this.onLessons.count() > 0;
      if (id === 'skip') show = show && !this.inObby?.();   // the HICOP obby has no stages to skip
      b.style.display = show ? 'block' : 'none';
    }
    this.fitDock();
  }

  setHidden(hide) {
    this.busy = hide;
    this.dock.style.display = hide || this.hiddenGui || this.offscreen ? 'none' : 'block';
    this.onFit?.();
    if (hide && this.isOpen && !this.shopPage) this.close();
  }

  fitDock() {
    const touch = matchMedia('(pointer: coarse)').matches;
    // the dock is drawn smaller on small screens: its captions grow a little so they stay readable
    const captions = s => { for (const b of Object.values(this.tiles)) { const c = b.lastElementChild, px = Math.min(22, Math.max(15, 11.5 / s)); c.style.fontSize = px + 'px'; const room = 68 + (matchMedia('(pointer: coarse)').matches ? 16 : 14) - 5; if (c.offsetWidth > room) c.style.fontSize = Math.max(11, (px * (room - 10)) / (c.offsetWidth - 10)).toFixed(1) + 'px'; } };
    const h = innerHeight, w = innerWidth;
    const low = !touch && h < 560; // short computer windows: three columns, so the tiles and their words stay big enough
    const cols = touch || low ? 3 : 2, gap = touch ? 16 : 14, topGap = touch ? 8 : gap, TILE = 68, BAL = 44;
    const shown = Object.values(this.tiles).filter(b => b.style.display !== 'none').length;
    this.grid.style.gridTemplateColumns = `repeat(${cols},${TILE}px)`;
    this.grid.style.gap = gap + 'px';
    this.grid.style.marginTop = topGap + 'px';
    const width = TILE * cols + gap * (cols - 1);
    const content = BAL + topGap + Math.ceil(Math.max(shown, 1) / cols) * (TILE + gap) - gap;
    this.dock.style.width = width + 'px';
    if (touch) {
      const s = Math.min(Math.max(Math.min((h * 0.72 - 8) / content, (w * 0.3) / width, 1), 0.4), 1);
      captions(s);
      // upright phones: below the level pill (it spans most of the width there)
      this.dock.style.left = '10px'; this.dock.style.top = (h > w * 1.25 ? 112 : 8) + 'px'; this.dock.style.transform = `scale(${s})`;
    } else {
      const s = Math.min(Math.max(Math.min((h - (low ? 70 : 110)) / content, (w * (low ? 0.24 : 0.18)) / width, 1), 0.45), 1);
      captions(s);
      this.dock.style.left = '16px'; this.dock.style.top = `calc(50% + 10px - ${content * s / 2}px)`; this.dock.style.transform = `scale(${s})`;
    }
    this.onFit?.();   // the panels along the top make room (main.js)
  }

  tile(id) {
    if (id === 'hub') { this.close(); this.onHub(); return; }
    if (id === 'species') { this.close(); this.book.show(); return; }
    if (id === 'gear') { this.close(); this.gear.show(); return; }
    if (id === 'help') { this.close(); this.onHelp(); return; }
    if (id === 'lessons') { this.close(); this.onLessons.next(); return; }
    const pages = { shop: this.inCourse() ? 'Leaf Shop' : this.shopLast, leaders: 'Leaderboard', settings: 'Settings', rate: 'Rate', skip: 'Skip Stage' };
    this.page = pages[id];
    this.message = 'Leaves only. No Robux purchases.';
    this.open();
  }

  // ---------------- panel ----------------
  buildPanel() {
    const shade = this.shade = el('div', 'position:fixed;inset:0;z-index:40;display:none;background:rgba(0,0,0,.35)');
    stopKeys(shade);
    shade.onclick = e => { if (e.target === shade && !this.shopPage) this.close(); };
    const panel = this.panel = el('div', `position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);background:${css(C.bg)};color:${css(C.text)};
      border-radius:12px;font-family:${GOTHAM};overflow:hidden;box-sizing:border-box`);
    shade.appendChild(panel);
    document.body.appendChild(shade);
  }

  get isOpen() { return this.shade.style.display !== 'none'; }
  get shopPage() { return SHOP_TABS.some(t => t.page === this.page); }
  open() { this.shade.style.display = 'block'; this.render(); }
  close() { this.shade.style.display = 'none'; }

  say(msg) { this.message = msg; this.render(); }
  // a card at the top says how many Leaves are missing (the same card as in the Roblox game)
  tooFew(price) {
    const more = Math.max(1, price - this.wallet.get());
    this.say(MESSAGES.insufficient);
    this.toast?.remove();
    const t = this.toast = el('div', `position:fixed;left:50%;top:70px;transform:translateX(-50%);width:min(440px,calc(100vw - 20px));box-sizing:border-box;z-index:60;padding:9px 14px 11px;
      border-radius:14px;border:3px solid rgb(80,200,120);background:rgb(20,48,52);color:#fff;text-align:center;pointer-events:none`,
    `<div style="font:26px/1.2 ${FONT};color:rgb(255,214,90)">🍃 Not enough Leaves</div>
     <div style="margin-top:4px;font:700 15px/1.3 ${GOTHAM}">You need ${more} more. Finish courses and quizzes to earn Leaves!</div>`);
    document.body.appendChild(t);
    setTimeout(() => t.remove(), 6000);
  }

  render() {
    const p = this.panel, shop = this.shopPage;
    p.innerHTML = '';
    const low = short();
    if (shop) Object.assign(p.style, { width: '100vw', height: '100vh', borderRadius: '0' });
    else if (low) Object.assign(p.style, { width: 'min(900px, calc(100vw - 16px))', height: 'calc(100vh - 12px)', borderRadius: '12px' });
    else Object.assign(p.style, { width: 'min(660px, calc(100vw - 64px))', height: 'min(560px, calc(100vh - 96px))', borderRadius: '12px' });
    const titles = { Settings: 'BIOFORCE • SETTINGS', Rate: '⭐ RATE BIOFORCE', Leaderboard: '🏆 LEADERBOARDS', 'Skip Stage': 'BIOFORCE • SKIP STAGE' };
    p.appendChild(el('div', `position:absolute;left:0;right:0;top:0;height:${low ? 42 : 48}px;font:700 ${low ? 22 : 26}px ${GOTHAM};display:flex;align-items:center;justify-content:center;
      ${shop ? 'pointer-events:none' : ''}`, shop ? '🛒 BIOFORCE SHOP' : titles[this.page]));
    const close = el('button', shop
      ? `position:absolute;right:12px;top:${low ? 3 : 8}px;width:${low ? 110 : 130}px;height:${low ? 38 : 40}px;border:0;border-radius:12px;background:rgb(206,40,62);color:#fff;font:700 ${low ? 18 : 20}px ${GOTHAM};white-space:nowrap;padding:0;cursor:pointer`
      : `position:absolute;right:12px;top:${low ? 4 : 8}px;width:40px;height:36px;border:0;border-radius:12px;background:${css(C.gold)};color:${css(C.bg)};font:700 16px ${GOTHAM};cursor:pointer`,
    shop ? '🚪 LEAVE' : 'X');
    close.onclick = () => this.close();
    p.appendChild(close);
    const notice = el('div', shop
      ? `position:absolute;left:16px;right:16px;bottom:4px;height:${low ? 20 : 24}px;font:700 ${low ? 12.5 : 15}px ${GOTHAM};text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis`
      : `position:absolute;left:16px;right:16px;top:${low ? 40 : 48}px;height:${low ? 26 : 42}px;font:700 ${low ? 13 : 15}px/${low ? 1 : 1.3} ${GOTHAM};text-align:center;display:flex;align-items:center;justify-content:center`, '');
    p.appendChild(notice);
    this.notice = notice;
    const content = this.content = el('div', `position:absolute;left:20px;right:20px;${shop ? (low ? 'top:86px;bottom:26px' : 'top:100px;bottom:30px') : (low ? 'top:68px;bottom:8px' : 'top:98px;bottom:22px')};overflow-y:auto;
      display:flex;flex-direction:column;gap:8px;padding-right:4px`);
    p.appendChild(content);
    if (shop) this.renderTabs(p);
    notice.textContent = this.message;
    ({ Store: () => this.renderTrails(), 'Leaf Shop': () => this.renderPowerUps(), Daily: () => this.renderDaily(), Avatars: () => this.renderAvatars(),
      Settings: () => this.renderSettings(), Rate: () => this.renderRate(), Leaderboard: () => this.renderLeaderboard(), 'Skip Stage': () => this.renderSkip() })[this.page]();
  }

  renderTabs(p) {
    this.shopLeaves = el('div', `position:absolute;left:16px;top:${short() ? 5 : 10}px;width:110px;height:32px;border-radius:12px;background:rgb(88,200,80);border:2px solid ${INK};
      box-sizing:border-box;display:flex;align-items:center;justify-content:center;font-size:20px;${capStyle};-webkit-text-stroke:1px ${INK}`, '🍃 ' + this.wallet.get());
    p.appendChild(this.shopLeaves);
    const bar = el('div', `position:absolute;left:20px;right:20px;top:${short() ? 42 : 52}px;height:${short() ? 38 : 42}px;border-bottom:3px solid ${css(C.text)};display:flex;gap:6px;align-items:flex-end`);
    for (const t of SHOP_TABS) {
      const on = t.page === this.page;
      const b = el('button', `width:calc(25% - 5px);height:${on ? 100 : 86}%;border:0;border-radius:12px 12px 0 0;background:${css(on ? C.text : C.panel)};
        color:${css(on ? C.bg : C.text)};font:clamp(12px,2.2vw,20px) ${FONT};cursor:pointer;white-space:nowrap;overflow:hidden`, `${t.icon}  ${t.text}`);
      b.onclick = () => { if (on) return; this.page = t.page; this.shopLast = t.page; this.message = 'Leaves only. No Robux purchases.'; this.render(); };
      bar.appendChild(b);
    }
    p.appendChild(bar);
  }

  // a full-width menu row (GameMenu button(): GothamBold 16, leaf green, dark text)
  row(text, onClick, color = C.leaf, height = 48) {
    const b = el('button', `flex:none;width:100%;min-height:${height}px;border:0;border-radius:12px;background:${css(color)};color:${css(C.bg)};
      font:700 16px ${GOTHAM};cursor:${onClick ? 'pointer' : 'default'};white-space:pre-line;padding:4px 8px`, text);
    if (onClick) b.onclick = onClick;
    this.content.appendChild(b);
    return b;
  }
  label(text, size = 17, color = C.text) {
    const l = el('div', `flex:none;font:700 ${size}px/1.3 ${GOTHAM};color:${css(color)};text-align:center`, text);
    this.content.appendChild(l);
    return l;
  }
  // as many cards side by side as fit, in even rows
  cardGrid(count) {
    const most = Math.max(2, Math.floor((this.content.clientWidth + 4) / ((short() ? 92 : 150) + 8))), rows = Math.ceil(count / most);
    const g = el('div', `display:grid;grid-template-columns:repeat(${Math.ceil(count / rows)},minmax(0,1fr));gap:8px;flex:none`); this.content.appendChild(g); return g;
  }
  // two menu rows beside each other on short screens
  pair(a, b) { if (!short()) return; const w = el('div', 'display:flex;gap:8px;flex:none;align-items:stretch'); a.before(w); w.append(a, b); a.style.flex = '3 1 0'; b.style.flex = '2 1 0'; a.style.width = b.style.width = 'auto'; }
  shopCard(grid, icon, name, sub, color, price, buyable, onClick) {
    const card = el('button', `display:flex;flex-direction:column;align-items:center;gap:2px;min-height:110px;border-radius:12px;background:${css(lerp(color, C.bg, 0.62))};border:2px solid ${css(color)};
      box-sizing:border-box;cursor:pointer;padding:3px 5px 5px;overflow:hidden`);
    card.appendChild(el('div', short() ? 'height:24px;font-size:20px;line-height:24px' : 'height:30px;font-size:26px;line-height:30px', icon));
    card.appendChild(el('div', `font-size:15px;line-height:16px;text-align:center;${capStyle};-webkit-text-stroke:0`, name));
    if (sub) card.appendChild(el('div', `font:700 12.5px/14px ${GOTHAM};color:#fff;text-align:center`, sub));
    card.appendChild(el('div', `margin-top:auto;width:calc(100% - 4px);height:24px;flex:none;border-radius:12px;border:2px solid ${INK};box-sizing:border-box;
      background:${buyable ? 'rgb(88,200,80)' : 'rgb(120,135,150)'};font-size:clamp(12px,1.7vw,14px);line-height:20px;text-align:center;white-space:nowrap;overflow:hidden;${capStyle};-webkit-text-stroke:0`, price));
    card.onclick = onClick;
    grid.appendChild(card);
    return card;
  }

  // ---------- Trails ----------
  renderTrails() {
    const cat = this.catalog;
    if (!short()) this.label('🌈 Bold trails that follow you everywhere you walk.', 15);
    let total = 0, rare = 0, top = 0;
    for (const e of Object.values(cat)) if (e.kind === 'cosmetic' && e.crateWeight) top = Math.max(top, e.price);
    for (const e of Object.values(cat)) if (e.kind === 'cosmetic' && e.crateWeight) { total += e.crateWeight; if (e.price >= top) rare += e.crateWeight; }
    const crate = this.row(`🌈  MYSTERY TRAIL CRATE — ${cat.trailCrate.price} Leaves\nWin a random trail! ${top}-Leaf trails: ${rare} in ${total} • Repeat? Get ${Math.floor(cat.trailCrate.price / 4)} Leaves back`,
      () => this.crate('trailCrate'), [150, 200, 255], 52);
    const owned = Wallet.trails(), eq = this.trails.equipped;
    const on = eq && cat[eq] && owned.has(eq);
    const u = this.row(on ? `🚫  Unequip trail (wearing ${cat[eq].name})` : 'No trail on right now. Pick one below!', on ? () => this.equip('') : null, on ? C.gold : [150, 165, 175], 36);
    u.style.minHeight = '36px';
    this.pair(crate, u);
    const grid = this.cardGrid(TRAIL_ORDER.length);
    for (const id of TRAIL_ORDER) {
      const item = cat[id], has = owned.has(id), [icon, color, sub] = TRAIL_CARD[id];
      this.shopCard(grid, icon, item.name, sub, color, has ? (short() ? 'Equip' : 'Owned • Equip') : '🍃 ' + item.price, !has, () => (has ? this.equip(id) : this.buy(id)));
    }
  }
  equip(id) {
    this.trails.equip(this.settings().effects ? id : '');
    this.trails.wanted = id;
    Save.set('trailEquipped', id);
    this.say(id === '' ? 'Trail taken off.' : 'Equipped.');
  }
  // GameMenu server "buy" (Daily.change "buy")
  buy(id) {
    const item = this.catalog[id];
    if (item.kind === 'cosmetic' && Wallet.trails().has(id)) { this.say(MESSAGES.owned); return false; }
    if (!this.wallet.spend(item.price)) { this.tooFew(item.price); return false; }
    if (item.kind === 'cosmetic') Wallet.ownTrail(id);
    else if (item.kind === 'pass') Wallet.passes = Wallet.passes + 1;
    this.say(`Purchased ${item.name} with Leaves.`);
    return true;
  }
  // Daily.change "crate": weighted by crateWeight, anything can come out; a repeat gives back a quarter of the price
  crate(crateId) {
    if (crateId === 'crate') { this.avatarShop.openCrate(); return; }
    if (this.revealing) return;
    const cat = this.catalog, item = cat[crateId];
    if (this.wallet.get() < item.price) { this.tooFew(item.price); return; }
    const pool = Object.entries(cat).filter(([, e]) => e.kind === 'cosmetic' && e.crateWeight).map(([id, e]) => ({ id, w: e.crateWeight })).sort((a, b) => (a.id < b.id ? -1 : 1));
    const total = pool.reduce((s, p) => s + p.w, 0);
    let roll = Math.random() * total, pick = pool[pool.length - 1].id;
    for (const p of pool) { roll -= p.w; if (roll <= 0) { pick = p.id; break; } }
    this.wallet.spend(item.price);
    let refund = 0;
    if (Wallet.trails().has(pick)) { refund = Math.floor(item.price / 4); this.wallet.add(refund); }
    Wallet.ownTrail(pick);
    this.trails.equip(this.settings().effects ? pick : ''); this.trails.wanted = pick; Save.set('trailEquipped', pick);
    const prize = cat[pick], what = `🌈 ${prize.name} (${prize.rarity})`;
    this.say(refund > 0 ? `🎁 You unboxed ${what} again! You already had it, so ${refund} Leaves came back to you.` : `🎁 You unboxed ${what}! It is now equipped.`);
    this.reveal(TRAIL_CARD[pick][0], prize, refund, TRAIL_SPIN, true);
  }
  async reveal(icon, prize, refund, spin, isTrail) {
    this.revealing = true;
    const box = el('div', `position:fixed;left:50%;top:50%;width:300px;height:260px;transform:translate(-50%,-50%);background:rgb(40,30,70);
      border:4px solid ${css(C.gold)};border-radius:12px;box-sizing:border-box;z-index:60;text-align:center`,
    `<div class="big" style="height:150px;margin-top:10px;font-size:110px;line-height:150px">🎁</div>
     <div class="nm" style="height:34px;font-size:28px;line-height:34px;${capStyle}">Opening...</div>
     <div class="rr" style="height:24px;font:18px ${FONT};line-height:24px"></div>`);
    document.body.appendChild(box);
    const big = box.querySelector('.big'), nm = box.querySelector('.nm'), rr = box.querySelector('.rr');
    const wait = s => new Promise(r => setTimeout(r, s * 1000));
    for (let i = 1; i <= 18; i++) { big.textContent = spin[i % spin.length]; await wait(0.05 + i * 0.008); }
    big.textContent = icon; nm.textContent = prize.name;
    rr.textContent = refund > 0 ? `Already yours • +${refund} 🍃 back` : `⭐ ${prize.rarity}${isTrail ? ' trail!' : ' avatar!'}`;
    rr.style.color = css({ Mythical: [255, 80, 170], Legendary: [255, 200, 60], Epic: [200, 130, 255], Rare: [110, 180, 255] }[prize.rarity] || [150, 220, 130]);
    await wait(3);
    box.remove();
    this.revealing = false;
  }

  // ---------- Power Ups ----------
  renderPowerUps() {
    const cat = this.catalog;
    if (!short()) this.label('⚡ Power-ups help you on the courses. Spend your Leaves!', 15);
    const grid = this.cardGrid(4);
    const tint = { speed: [255, 200, 90], jump: [130, 200, 255], life: [255, 150, 160] };
    for (const id of ['speed', 'jump', 'life']) {
      const it = cat[id];
      this.shopCard(grid, it.icon, it.name, it.desc, tint[id], '🍃 ' + it.price, true, () => this.boost(id));
    }
    this.shopCard(grid, '⏭', 'Stage Pass', `Jump to the next checkpoint (use it from SKIP). Owned: ${Wallet.passes}`, C.gold, '🍃 ' + cat.skipPass.price, true, () => this.buy('skipPass'));
    this.label(this.earnLine, short() ? 13 : 15).style.textAlign = 'left';
  }
  // GameMenu server "boost"
  boost(id) {
    const item = this.catalog[id], pu = this.powerUps;
    if (!this.run.alive) { this.say('Wait until you respawn, then try again.'); return; }
    if (id === 'life' && pu.lives >= 5) { this.say('You already hold 5 Extra Lives. Use one first!'); return; }
    if (id !== 'life' && (id === 'speed' ? pu.speedUntil : pu.jumpUntil) > pu.now() + 5) { this.say(`${item.name} is still running. Wait until it ends.`); return; }
    if (!this.wallet.spend(item.price)) { this.tooFew(item.price); return; }
    pu.start(id, item);
    this.say(id === 'life' ? `❤️ Extra Life ready! You now hold ${pu.lives}. Your next fall puts you back where you slipped.` : `${item.icon} ${item.name} is ON for ${item.seconds} seconds!`);
  }

  // ---------- Daily ----------
  daily() { return { lastClaimAt: -1, cycle: 0, claims: 0, guardian: false, ...Save.get('daily', {}) }; }
  renderDaily() {
    const d = this.daily(), now = Date.now() / 1000;
    const nextAt = d.lastClaimAt >= 0 ? d.lastClaimAt + DAILY.cooldown : now, claimed = now < nextAt, nextDay = d.cycle % 7 + 1;
    const low = short(), top = this.label(`Leaves: ${this.wallet.get()}   |   Rewards claimed: ${d.claims}`, 17); top.style.textAlign = 'left'; top.style.alignSelf = 'center';
    const grid = el('div', `display:grid;grid-template-columns:repeat(${low ? 7 : 4},minmax(0,1fr));gap:${low ? 5 : 8}px;flex:none`);
    this.content.appendChild(grid);
    for (let day = 1; day <= 7; day++) {
      const done = day <= d.cycle, next = day === nextDay;
      const status = done ? 'Claimed' : next ? 'Next' : day === 7 ? '+ permanent title' : 'Upcoming';
      grid.appendChild(el('div', `min-height:${low ? 84 : 92}px;border-radius:12px;background:${css(lerp(DAILY.palette[day - 1], C.bg, 0.22))};${next ? `outline:3px solid ${css(C.gold)};outline-offset:-3px;` : ''}
        padding:4px ${low ? 2 : 6}px;box-sizing:border-box;font:700 ${low ? '12px/15px' : '15px/20px'} ${GOTHAM};color:${css(C.text)};text-align:center`,
      `<div>${low ? 'DAY' : 'REWARD'} ${day}</div><div style="font-size:${low ? 11.5 : 14}px">${DAILY.names[day - 1]}</div><div style="font-size:${low ? 13 : 16}px">🍃 ${DAILY.rewards[day - 1]}${low ? '' : ' Leaves'}</div><div style="font-size:${low ? 11.5 : 13}px">${low && day === 7 && !done && !next ? '+ title' : status}</div>`));
    }
    const claim = this.row('', null, C.gold, 40);
    if (low) { this.pair(top, claim); grid.before(claim.parentElement); }
    const tick = () => {
      const left = Math.max(0, Math.ceil(nextAt - Date.now() / 1000));
      if (claimed && left > 0) { claim.textContent = `Next reward in ${String(Math.floor(left / 3600)).padStart(2, '0')}:${String(Math.floor(left % 3600 / 60)).padStart(2, '0')}:${String(left % 60).padStart(2, '0')}`; claim.style.cursor = 'default'; return true; }
      claim.textContent = `Claim ${DAILY.rewards[nextDay - 1]} Leaves`; claim.style.cursor = 'pointer';
      return false;
    };
    const waiting = tick();
    clearInterval(this.dailyTimer);
    if (waiting) this.dailyTimer = setInterval(() => { if (!this.isOpen || this.page !== 'Daily' || !tick()) { clearInterval(this.dailyTimer); if (this.isOpen && this.page === 'Daily') this.render(); } }, 1000);
    claim.onclick = () => this.claimDaily();
    let note = claimed ? `${this.lastAward ? `+${this.lastAward} Leaves! ` : ''}Your next reward unlocks three hours after this claim.`
      : 'Claim a new reward every three hours. Seeds, progress and titles stay between visits.';
    if (d.guardian) note += ' Habitat Guardian title unlocked!';
    this.label(note, low ? 13 : 15);
    this.message = 'Leaves are earned from courses and rewards, and spent in the BioForce shop.';
    this.notice.textContent = this.message;
  }
  // Daily.transform
  claimDaily() {
    const d = this.daily(), now = Math.floor(Date.now() / 1000);
    if (d.lastClaimAt >= 0 && now < d.lastClaimAt + DAILY.cooldown) return;
    const next = d.cycle % 7 + 1;
    this.wallet.add(DAILY.rewards[next - 1]);
    Save.set('daily', { lastClaimAt: now, cycle: next, claims: d.claims + 1, guardian: d.guardian || next === 7 });
    this.lastAward = DAILY.rewards[next - 1];
    this.render();
  }

  // ---------- Avatars (the Phase 4 avatar shop, inside the full shop) ----------
  renderAvatars() {
    const a = this.avatarShop, designs = a.designs;
    const odds = { Legendary: 0, Mythical: 0 }; let total = 0;
    for (const d of Object.values(designs)) { total += d.weight ?? 10; if (d.rarity in odds) odds[d.rarity] += d.weight ?? 10; }
    const price = this.catalog.crate.price;
    const crate = this.row(`🎁  MYSTERY AVATAR CRATE — ${price} Leaves\nWin a random avatar! Legendary: ${odds.Legendary} in ${total} • Mythical: ${odds.Mythical} in ${total} • Repeat? Get ${Math.floor(price / 4)} back`,
      () => a.openCrate(), [255, 170, 220], 52);
    this.pair(crate, this.row('🙂  Wear my own look — Free', () => a.wear(''), C.gold, 36));
    const holder = document.createElement('div');
    this.content.appendChild(holder);
    a.renderCards(holder);
  }

  // ---------- Settings ----------
  settings() { return Wallet.settings(); }
  renderSettings() {
    const s = this.settings(), low = short();
    if (low) Object.assign(this.content.style, { display: 'grid', gridTemplateColumns: '1fr 1fr', alignContent: 'start' });   // the switches two by two
    const wide = e => { if (low) { e.style.gridColumn = '1 / -1'; e.style.order = '1'; } return e; };
    this.row(`Biome ambience: ${this.audio.ambience ? 'ON' : 'OFF'}`, () => { this.audio.setAmbience(!this.audio.ambience); this.say('Settings saved.'); });
    this.row(`My visual effects: ${s.effects ? 'ON' : 'OFF'}`, () => {
      Save.set('setEffects', !s.effects);
      this.trails.equip(!s.effects ? (this.trails.wanted || '') : '');
      this.say('Settings saved.');
    });
    // web only: graphics detail and music (Roblox has its own graphics slider in its menu, and the Music pill)
    const q = this.quality;
    const names = { auto: 'Auto', high: 'High', low: 'Low' };
    this.row(`Graphics: ${names[q.setting]}${q.setting === 'auto' ? ` (now ${q.level === 'high' ? 'High' : 'Low'})` : ''}`, () => {
      const order = ['auto', 'high', 'low']; q.set(order[(order.indexOf(q.setting) + 1) % 3]); this.say('Settings saved.');
    });
    // Resolution, like a video player's quality menu
    const res = el('div', `display:flex;align-items:center;gap:${low ? 4 : 6}px;flex:none;flex-wrap:wrap;justify-content:center`);
    wide(res);
    res.appendChild(el('div', `font:700 17px/1 ${GOTHAM};color:rgb(${C.text});margin-right:4px`, 'Resolution:'));
    for (const v of RESOLUTIONS) {
      const on = q.resolution === v;
      const name = v === 'auto' ? 'Auto' : v + 'p';
      const b = el('button', `min-height:${low ? 36 : 38}px;padding:0 ${low ? 8 : 12}px;border-radius:10px;border:3px solid ${on ? 'rgb(255,213,108)' : 'rgba(255,255,255,.25)'};
        background:${on ? 'rgb(20,130,56)' : 'rgb(45,60,66)'};color:#fff;font:700 16px/1 ${GOTHAM};cursor:pointer`, name);
      b.onclick = () => { q.setResolution(v); this.say(v === 'auto' ? 'Resolution: Auto (360p, lower if your computer needs it).' : `Resolution: ${v}p.`); };
      res.appendChild(b);
    }
    this.content.appendChild(res);
    // live speed readout, so a player can see (and tell us) how this computer is doing
    const gpu = q.gpuInfo;
    const speed = el('div', `flex:none;text-align:center;font:700 15px/1.35 ${GOTHAM};color:rgb(${C.gold})`);
    const showSpeed = () => { speed.textContent = `Now: ${q.fps || '…'} fps at ${q.drawnName} · Graphics chip: ${gpu.name}`; };
    showSpeed();
    const timer = setInterval(() => { if (!speed.isConnected) clearInterval(timer); else showSpeed(); }, 1000);
    this.content.appendChild(wide(speed));
    if (gpu.software) this.label('⚠️ Your browser is not using your graphics chip, so the game will be very slow. Turn on "Use graphics acceleration when available" in your browser settings, then restart the browser.', 15, [255, 150, 120]);
    this.row(`Music: ${this.audio.music ? 'ON' : 'OFF'}`, () => { this.audio.setMusic(!this.audio.music); this.refreshMusic(); this.say('Settings saved.'); });
    wide(this.label('My visual effects turns your trail on or off. Graphics: Low is smoother on phones and older computers. Lower resolution (250p, 100p) runs faster but looks softer.', low ? 13 : 16));
  }

  // ---------- Rate ----------
  starRow(size, current, onPick) {
    const row = el('div', `display:flex;gap:8px;justify-content:center;flex:none`);
    const stars = [];
    const paint = n => stars.forEach((s, i) => { s.style.color = i < n ? 'rgb(255,205,60)' : 'rgb(95,110,120)'; });
    for (let i = 1; i <= 5; i++) {
      const s = el('button', `width:${size}px;height:${size}px;border:0;background:none;padding:0;font:700 ${size}px/1 ${GOTHAM};cursor:pointer`, '★'); s.dataset.keepColor = '';
      s.onpointerenter = () => paint(i); s.onpointerleave = () => paint(row.picked || 0);
      s.onclick = () => { row.picked = i; paint(i); onPick(i); };
      stars.push(s); row.appendChild(s);
    }
    row.picked = current || 0; paint(row.picked);
    return row;
  }
  renderRate() {
    this.message = 'How much do you like BioForce? Tap a star. You can change your rating any time.';
    this.notice.textContent = this.message;
    const mine = Save.get('gameRating', null);
    let msg;
    this.content.appendChild(this.starRow(52, mine, n => { Save.set('gameRating', n); msg.textContent = 'Thanks, explorer! 💚'; }));
    msg = this.label(mine ? `Your rating: ${mine} ⭐` : "You haven't rated BioForce yet.", 18);
  }

  // RatingService "level": after the quiz and tasks, rate the level (LevelsFinished changed → 1.5 s)
  rateLevel(levelName) {
    setTimeout(() => {
      const pop = el('div', `position:fixed;left:50%;top:50%;width:380px;height:220px;transform:translate(-50%,-50%) scale(${Math.min(1, (innerWidth - 20) / 380, (innerHeight - 20) / 220)});
        background:${css(C.bg)};border:4px solid ${css(C.gold)};border-radius:12px;box-sizing:border-box;z-index:55;text-align:center;color:${css(C.text)}`);
      stopKeys(pop);
      pop.appendChild(el('div', `margin-top:10px;height:36px;font:700 24px/36px ${GOTHAM};color:${css(C.gold)}`, '🎉 Level complete!'));
      const body = el('div', `margin:2px 16px 0;height:44px;display:flex;align-items:center;justify-content:center;font:700 16px/1.25 ${GOTHAM}`, `How fun was ${levelName.replace(/_/g, ' ')}? Tap a star.`);
      pop.appendChild(body);
      let done = false;
      const close = () => { if (done) return; done = true; pop.remove(); };
      this.ratePop?.remove(); this.ratePop = pop;              // a new one replaces an old one, as in Roblox
      const row = this.starRow(44, 0, n => {
        if (pop.sent) return; pop.sent = true;
        const r = Save.get('levelRatings', {}); r[levelName] = n; Save.set('levelRatings', r);
        body.textContent = 'Thanks for rating!';
        setTimeout(close, 2000);
      });
      row.style.marginTop = '2px';
      pop.appendChild(row);
      const skip = el('button', `position:absolute;left:50%;bottom:16px;transform:translateX(-50%);width:140px;height:42px;border:0;border-radius:12px;
        background:rgb(150,165,175);color:${css(C.bg)};font:700 16px ${GOTHAM};cursor:pointer`, 'Skip');
      skip.onclick = close;
      pop.appendChild(skip);
      document.body.appendChild(pop);
    }, 1500);
  }

  // ---------- Leaderboards (this device only) ----------
  renderLeaderboard() {
    this.message = 'Your own records on this device. (In Roblox these boards show the top 5 players online.)';
    this.notice.textContent = this.message;
    const secs = Save.get('playSeconds', 0);
    const mine = { Leaves: this.wallet.get() + ' 🍃', Playtime: `${Math.floor(secs / 3600)}h ${String(Math.floor(secs % 3600 / 60)).padStart(2, '0')}m`,
      Tasks: String(Save.get('ecoTasks', 0)), Quiz: String(Save.get('quizRight', 0)) };
    const grid = el('div', `display:grid;grid-template-columns:repeat(${short() ? 4 : 2},minmax(0,1fr));gap:${short() ? 6 : 10}px;flex:none`);
    this.content.appendChild(grid);
    const h = short() ? Math.max(this.content.clientHeight - 2, 140) : Math.round(Math.min(Math.max((this.content.clientHeight - 14) / 2, 150), 340));
    for (const b of LB_BOARDS) {
      const card = el('div', `position:relative;height:${h}px;border-radius:12px;background:rgb(22,52,44);border:3px solid rgb(255,214,80);box-sizing:border-box`);
      card.appendChild(el('div', `position:absolute;left:8px;right:8px;top:3%;height:12%;display:flex;align-items:center;justify-content:center;font-size:clamp(12px,${short() ? Math.min(h / 13, innerWidth / 74) : h / 13}px,26px);
        color:rgb(190,255,170);font-family:${FONT};-webkit-text-stroke:1px ${INK};paint-order:stroke fill;white-space:nowrap`, b.title));
      const medals = ['🥇', '🥈', '🥉', '4', '5'];
      for (let r = 0; r < 5; r++) {
        const you = r === 0;
        card.appendChild(el('div', `position:absolute;left:4%;width:92%;top:${18 + r * 15.5}%;height:13%;border-radius:10px;background:rgb(14,36,30);border:1px solid rgb(255,214,80);
          box-sizing:border-box;display:flex;align-items:center;gap:6px;padding:0 8px;font-family:${FONT};font-size:clamp(11.5px,${short() ? Math.min(h / 16, innerWidth / 52) : h / 16}px,20px);white-space:nowrap;overflow:hidden`,
        `<span style="width:12%">${medals[r]}</span><span style="flex:1;color:rgb(255,214,80)">${you ? 'You' : '—'}</span><span style="color:rgb(170,255,150)">${you ? mine[b.kind] : ''}</span>`));
      }
      grid.appendChild(card);
    }
  }

  // ---------- Skip Stage ----------
  renderSkip() {
    this.label('Next checkpoint only • lessons and quizzes remain', 18);
    this.label('Stage Passes owned: ' + Wallet.passes, 18);
    this.row(Wallet.passes > 0 ? 'Use one Stage Pass' : `Buy and use a Stage Pass — ${this.catalog.skipPass.price} Leaves`, () => this.skip(), C.gold);
  }
  // GameMenu server skip() + GameManager skipTicket / applySkip
  skip() {
    const run = this.run;
    const target = run.course && run.course.boxes.checkpoints.find(c => c.stage === run.stage + 1);
    if (run.phase !== 'playing' || !run.alive || run.stage >= 5 || !target) {
      this.say('Stage skip is available only before the last checkpoint in a living manual course. Lessons and quizzes cannot be skipped.');
      return;
    }
    if (Wallet.passes < 1 && !this.buy('skipPass')) return;
    Wallet.passes = Wallet.passes - 1;
    run.reach(run.stage + 1, target);
    run.spawnAt(run.respawnDestination());
    this.say('Next checkpoint reached. Read its lesson!');
    this.close();
  }

  // ---------------- top pills: Music, Hide GUI ----------------
  buildPills() {
    const row = this.pills = el('div', 'position:fixed;right:12px;top:12px;display:flex;gap:6px;z-index:25'); row.className = 'bf-pills';
    stopKeys(row);
    const pill = () => { const b = el('button', `height:32px;padding:0 12px;border:1.5px solid rgba(112,211,145,.65);box-sizing:border-box;border-radius:16px;background:rgba(18,32,40,.88);color:#fff;font:700 14px ${GOTHAM};cursor:pointer;white-space:nowrap`); row.appendChild(b); return b; };
    this.musicBtn = pill(); this.hideBtn = pill();
    this.musicBtn.onclick = e => { e.currentTarget.blur(); this.audio.setMusic(!this.audio.music); this.refreshMusic(); };
    this.hideBtn.onclick = e => { e.currentTarget.blur(); this.close(); this.hiddenGui = !this.hiddenGui; this.onHideGui?.(this.hiddenGui); this.setHidden(this.busy); this.refreshMusic(); };
    document.body.appendChild(row);
    addEventListener('resize', () => this.refreshMusic());
    this.refreshMusic();
  }
  refreshMusic() {
    const narrow = innerWidth < 600;
    this.musicBtn.textContent = narrow ? (this.audio.music ? '🎵' : '🔇') : (this.audio.music ? '🎵 Music ON' : '🔇 Music OFF');
    this.hideBtn.textContent = narrow ? (this.hiddenGui ? '👁️' : '🙈') : (this.hiddenGui ? '👁️ Show GUI' : '🙈 Hide GUI');
  }
}
