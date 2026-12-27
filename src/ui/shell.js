// The game shell around the courses:
//  - Splash: StarterPlayerScripts.SplashScreen (title over a camera fly-over, drifting leaves, the BIOFORCE logo,
//    "A NEW HOPE", the four biome cards, Species Book progress, PLAY, and the "Did you know?" fact bar)
//  - Hub: in Roblox a 3D hub with four biome portals. Here a screen with the four portals as pictures (taken from the
//    Roblox hub); only Modern City opens. Then BiomeLearningScript's intro (once per visit) and ClientController's
//    "🎯 Pick Your Challenge" card (Easy / Medium / Hard, locks and best stars).
//  - Tutorial: StarterPlayerScripts.TutorialUI ("❓ HOW TO PLAY" card carousel), by itself the first time only.
import { turnSideways } from './landscape.js';

const FONT = "'Fredoka One','Fredoka',system-ui,sans-serif";
const GOTHAM = "'Gotham','Montserrat',system-ui,sans-serif";
const INK = 'rgb(20,32,40)';
const INK2 = 'rgb(28,24,48)';
const rgb = (r, g, b) => `rgb(${r},${g},${b})`;
function el(tag, style, html = '') { const e = document.createElement(tag); e.style.cssText = style; e.innerHTML = html; return e; }
const stroke = (px, c = INK) => `-webkit-text-stroke:${px}px ${c};paint-order:stroke fill`;
const stopKeys = node => { for (const ev of ['pointerdown', 'pointermove', 'pointerup', 'wheel', 'touchstart', 'touchmove', 'keydown']) node.addEventListener(ev, e => e.stopPropagation()); };

const BIOMES = [
  { key: 'Forest', icon: '🌲', name: 'FOREST', color: [36, 132, 68], motto: 'Save trees & wild animals' },
  { key: 'ModernCity', icon: '🏙️', name: 'CITY', color: [44, 104, 200], motto: 'Wildlife-friendly city' },
  { key: 'Water', icon: '💧', name: 'WATER', color: [12, 118, 150], motto: 'Clean rivers & ponds' },
  { key: 'Grasslands', icon: '🌾', name: 'GRASSLANDS', color: [164, 100, 10], motto: 'Meadows & wildfires' },
];

// "COMING SOON" construction tape for the biomes that are not on the web yet: two yellow-and-black
// striped tapes crossing the card, the front one with the words on a yellow strip.
function comingSoon(fontPx, back = '30%', front = '55%') {
  const wrap = el('div', 'position:absolute;inset:0;overflow:hidden;pointer-events:none;border-radius:inherit;background:rgba(30,30,30,.35)');
  const tape = (angle, top, words) => {
    const t = el('div', `position:absolute;left:-30%;width:160%;top:${top};height:1.9em;font-size:${fontPx}px;transform:translateY(-50%) rotate(${angle}deg);
      background:repeating-linear-gradient(45deg,rgb(255,204,0) 0 14px,rgb(25,25,25) 14px 28px);
      border-top:2px solid rgb(25,25,25);border-bottom:2px solid rgb(25,25,25);box-shadow:0 3px 8px rgba(0,0,0,.45);
      display:flex;align-items:center;justify-content:center`);
    if (words) t.appendChild(el('div', `background:rgb(255,204,0);color:rgb(25,25,25);padding:0 10px;font-size:1em;
      line-height:1.35;letter-spacing:1px;white-space:nowrap;border:2px solid rgb(25,25,25);border-radius:4px`, '🚧 COMING SOON 🚧'));
    t.className = 'tape';
    wrap.appendChild(t);
  };
  tape(14, back, false);
  tape(-10, front, true);
  return wrap;
}

// ---------------------------------------------------------------- Splash
export class Splash {
  constructor({ speciesTotal, speciesFound, facts }) {
    const gui = this.gui = el('div', `position:fixed;inset:0;z-index:200;overflow:hidden;font-family:${FONT};color:#fff;user-select:none`);
    stopKeys(gui);
    // vignette: dark top and bottom so the text pops over any scene
    gui.appendChild(el('div', `position:absolute;inset:0;background:linear-gradient(rgba(6,22,18,.85),rgba(6,22,18,.25) 35%,rgba(6,22,18,.25) 60%,rgba(6,22,18,.95))`));
    this.flash = el('div', 'position:absolute;inset:0;background:#000;opacity:1;transition:opacity .6s;pointer-events:none;z-index:1');
    gui.appendChild(this.flash);
    // drifting leaves
    this.leaves = [];
    for (let n = 0; n < 22; n++) {
      const l = el('div', `position:absolute;font-size:${22 + Math.random() * 22}px;opacity:.85;pointer-events:none`, ['🍃', '🌿', '🍂', '🌱', '🦋'][Math.floor(Math.random() * 5)]);
      gui.appendChild(l);
      this.leaves.push({ l, x: Math.random(), y: Math.random() * 1.2 - 0.2, v: 0.03 + Math.random() * 0.05, sw: 0.01 + Math.random() * 0.03, ph: Math.random() * 6, rot: Math.random() * 120 - 60 });
    }
    // centre column (800 x 620), scaled to fit
    const col = this.col = el('div', 'position:absolute;left:50%;width:800px;height:620px;transform-origin:center center;z-index:5');
    gui.appendChild(col);
    col.appendChild(el('div', `position:absolute;left:0;right:0;top:8px;height:30px;text-align:center;font-size:22px;color:rgb(205,240,190);${stroke(1.5, 'rgba(0,0,0,.6)')}`,
      '🌿  FLL TEAM 26096 • DARTH RAPPERS PRESENT  🌿'));
    this.logoHolder = el('div', 'position:absolute;left:0;right:0;top:40px;height:150px;transform:scale(0);transition:transform .9s cubic-bezier(.34,1.56,.64,1)');
    col.appendChild(this.logoHolder);
    const logoText = 'BIOFORCE';
    this.logoHolder.appendChild(el('div', `position:absolute;left:6px;right:-6px;top:8px;text-align:center;font-size:128px;line-height:150px;color:${INK};opacity:.65`, logoText));
    this.logo = el('div', `position:absolute;inset:0;text-align:center;font-size:128px;line-height:150px;
      background:linear-gradient(rgb(255,236,120),rgb(140,235,120) 45%,rgb(40,170,110));-webkit-background-clip:text;background-clip:text;color:transparent;
      -webkit-text-stroke:7px ${INK};paint-order:stroke fill`, logoText);
    this.logoHolder.appendChild(this.logo);
    // the logo is drawn twice so the gradient fill sits over its own thick outline
    this.logoFill = el('div', `position:absolute;inset:0;text-align:center;font-size:128px;line-height:150px;
      background:linear-gradient(rgb(255,236,120),rgb(140,235,120) 45%,rgb(40,170,110));-webkit-background-clip:text;background-clip:text;color:transparent`, logoText);
    this.logoHolder.appendChild(this.logoFill);
    this.glint = el('div', `position:absolute;inset:0;text-align:center;font-size:128px;line-height:150px;color:transparent;
      background:linear-gradient(110deg,transparent 45%,rgba(255,255,255,.8) 50%,transparent 55%);background-size:300% 100%;-webkit-background-clip:text;background-clip:text`, logoText);
    this.logoHolder.appendChild(this.glint);
    this.ribbon = el('div', `position:absolute;left:250px;top:192px;width:300px;height:46px;border-radius:23px;border:4px solid ${INK};box-sizing:border-box;
      background:linear-gradient(rgb(255,226,120),rgb(245,160,40));display:flex;align-items:center;justify-content:center;font-size:30px;color:${INK};
      transform:scale(0);transition:transform .6s cubic-bezier(.34,1.56,.64,1)`, 'A NEW HOPE');
    col.appendChild(this.ribbon);
    this.tag = el('div', `position:absolute;left:0;right:0;top:250px;height:32px;text-align:center;font-size:24px;${stroke(3)};opacity:0;transition:opacity .6s`,
      `Explore 4 biomes  •  Discover ${speciesTotal} species  •  Protect real nature 🌍`);
    col.appendChild(this.tag);
    // biome cards (only the City card says PLAY: the other biomes are pictures only on the web)
    this.cards = el('div', 'position:absolute;left:20px;top:296px;width:760px;height:150px;display:flex;justify-content:center;gap:14px');
    col.appendChild(this.cards);
    this.cardList = BIOMES.map(b => {
      const c = el('div', `position:relative;flex:none;width:176px;height:140px;border-radius:20px;border:4px solid ${INK};box-sizing:border-box;
        background:linear-gradient(${rgb(...b.color)},${rgb(...b.color.map(v => Math.round(v * 150 / 255)))});transform:scale(0);transition:transform .5s cubic-bezier(.34,1.56,.64,1)`);
      const ic = el('div', 'position:absolute;left:0;right:0;top:2px;height:56px;text-align:center;font-size:48px;line-height:56px', b.icon);
      c.appendChild(ic);
      c.appendChild(el('div', `position:absolute;left:0;right:0;top:56px;height:30px;text-align:center;font-size:22px;line-height:30px`, b.name));
      c.appendChild(el('div', `position:absolute;left:6px;right:6px;top:86px;height:40px;text-align:center;font:700 16px/19px ${GOTHAM}`, b.motto));
      if (b.key === 'ModernCity') c.appendChild(el('div', `position:absolute;right:-12px;top:-14px;padding:0 7px;white-space:nowrap;height:24px;border-radius:12px;background:rgb(18,122,58);
        border:2.5px solid ${INK};box-sizing:border-box;font-size:14px;line-height:19px;text-align:center`, '✅ PLAY')).className = 'play';
      else { c.style.overflow = 'hidden'; c.appendChild(comingSoon(11, '10%', '23%')); }
      this.cards.appendChild(c);
      return { c, ic };
    });
    // Species Book progress
    this.book = el('div', `position:absolute;left:120px;top:456px;width:560px;height:42px;border-radius:21px;background:rgba(16,40,44,.85);border:3px solid rgb(255,213,108);
      box-sizing:border-box;transform:scale(0);transition:transform .5s cubic-bezier(.34,1.56,.64,1)`);
    const pct = Math.min(Math.max(speciesFound / Math.max(speciesTotal, 1), 0.02), 1);
    this.book.innerHTML = `<div style="position:absolute;left:14px;top:0;width:230px;height:100%;font-size:18px;line-height:36px">📖 Species Book  ${speciesFound} / ${speciesTotal}</div>
      <div style="position:absolute;left:250px;right:16px;top:9px;height:18px;border-radius:9px;background:rgb(50,70,72)">
        <div style="width:${pct * 100}%;height:100%;border-radius:9px;background:linear-gradient(90deg,rgb(255,226,90),rgb(90,220,120))"></div></div>`;
    col.appendChild(this.book);
    // PLAY
    this.play = el('button', `position:absolute;left:240px;top:516px;width:320px;height:88px;border-radius:26px;border:5px solid ${INK};box-sizing:border-box;cursor:pointer;
      background:linear-gradient(rgb(150,245,130),rgb(70,205,95));padding:0;transform:scale(0);font-family:${FONT}`);
    this.play.innerHTML = `<div style="position:absolute;left:12px;right:12px;top:6px;height:36%;border-radius:16px;background:rgba(255,255,255,.35)"></div>
      <div style="position:relative;font-size:46px;color:${INK}">▶  PLAY</div>`;
    this.play.onpointerenter = () => { this.hover = 1; }; this.play.onpointerleave = () => { this.hover = 0; };
    col.appendChild(this.play);
    // "🎒 Ages 8–18" pill (the live "explorers online" pill needs Roblox's servers, so it is left out)
    this.ages = el('div', `position:absolute;right:16px;top:14px;height:40px;padding:0 16px;border-radius:20px;background:rgb(176,84,12);border:3px solid ${INK};
      box-sizing:border-box;font-size:22px;line-height:34px;white-space:nowrap;z-index:6`, '🎒 Ages 8–18  •  Learn • Play • Protect');
    gui.appendChild(this.ages);
    // fact ticker
    this.facts = facts.filter(s => s.fact);
    this.factIndex = Math.floor(Math.random() * Math.max(this.facts.length, 1));
    this.ticker = el('div', `position:absolute;left:50%;bottom:12px;transform:translateX(-50%);width:min(92vw,980px);min-height:56px;border-radius:18px;background:rgba(255,249,234,.95);
      border:3px solid ${INK};box-sizing:border-box;z-index:6;display:flex;align-items:center;padding:4px 12px`);
    this.hint = el('div', `width:100%;font:700 16px/1.2 ${GOTHAM};color:${INK};text-align:center;transition:opacity .3s;opacity:0;overflow:hidden;max-height:76px`);
    this.ticker.appendChild(this.hint);
    gui.appendChild(this.ticker);
    this.showFact();
    document.body.appendChild(gui);
    this.layout();
    addEventListener('resize', this.onResize = () => { this.layout(); this.fitHint(); });
  }

  // the box grows with a long fact (up to 76 px of text, less when PLAY is close above it); only then the letters shrink
  fitHint() {
    const h = this.hint, room = this.play ? innerHeight - 12 - 18 - this.play.getBoundingClientRect().bottom : 76;
    h.style.fontSize = '16px'; h.style.maxHeight = Math.max(44, Math.min(76, room > 0 && this.play.isConnected ? room : 76)) + 'px';
    for (let px = 15; px >= 12 && h.scrollHeight > h.clientHeight + 1; px--) h.style.fontSize = px + 'px';
  }

  showFact() {
    const s = this.facts[this.factIndex];
    if (!s) { this.hint.textContent = 'Modern City is open now • Forest, Water and Grasslands are coming soon!'; this.fitHint(); return; }
    this.hint.textContent = `💡 Did you know? ${s.icon || ''} ${s.name || ''}: ${s.fact}${s.help ? '  🌱 You can help: ' + s.help : ''}`;
    this.fitHint();
    this.factIndex = (this.factIndex + 1) % this.facts.length;
  }

  // refit / compactLayout: phones (under 520 px tall) keep the logo, ribbon, cards and PLAY only, drawn bigger
  layout() {
    const w = innerWidth, h = innerHeight, compact = h < 690 && w > h, portrait = !compact && h > w * 1.25;
    for (const n of [this.tag, this.book, this.ticker, this.col.children[0]]) n.style.display = compact ? 'none' : '';
    this.ages.style.display = w > (compact ? 1000 : 752) ? '' : 'none';
    this.logoTop = compact ? 0 : 40;
    this.ribbon.style.top = (compact ? 142 : 192) + 'px';
    this.cards.style.top = (compact ? 218 : portrait ? 330 : 296) + 'px';
    // phones held upright: the four cards in two rows, wide enough to read
    this.cards.style.flexWrap = portrait ? 'wrap' : 'nowrap';
    this.cards.style.height = (portrait ? 324 : 150) + 'px';
    this.cards.style.width = (compact ? 1010 : 760) + 'px';
    this.cards.style.left = (compact ? -105 : 20) + 'px';
    const cw = compact ? 240 : portrait ? 370 : 176, ch = compact ? 172 : portrait ? 150 : 140;
    this.cardList.forEach(({ c }) => {
      c.style.width = cw + 'px'; c.style.height = ch + 'px';
      // [top, height, font size] of the icon, the name and the motto: bigger on phones, where the whole screen is drawn smaller
      const rows = compact ? [[0, 52, 44], [52, 40, 32], [94, 62, 26]] : portrait ? [[2, 56, 48], [58, 34, 30], [96, 48, 21]] : [[2, 52, 44], [54, 30, 22], [86, 40, 16]];
      rows.forEach(([top, height, size], i) => Object.assign(c.children[i].style, { top: top + 'px', height: height + 'px', fontSize: size + 'px', lineHeight: (i < 2 ? height + 'px' : '1.12') }));
      c.querySelectorAll('.tape').forEach((t, i) => { t.style.fontSize = compact ? '20px' : portrait ? '17px' : '13px'; t.style.transform = `translateY(-50%) rotate(${compact ? (i ? -5 : 6) : (i ? -10 : 14)}deg)`; if (i) t.style.top = compact ? '9%' : '17%'; });
      const play = c.querySelector('.play'); if (play) { play.style.transformOrigin = '100% 0'; play.style.transform = `scale(${compact ? 1.7 : portrait ? 1.5 : 1})`; }
    });
    this.tag.style.fontSize = portrait ? '30px' : '24px';
    this.tag.style.whiteSpace = portrait ? 'normal' : 'nowrap';
    this.tag.style.top = (portrait ? 246 : 250) + 'px';
    this.tag.style.height = (portrait ? 76 : 32) + 'px';
    const extra = portrait ? 208 : 0;
    this.book.style.top = (456 + extra) + 'px';
    this.play.style.top = (compact ? 406 : 516 + extra) + 'px';
    // a bigger PLAY button for thumbs on upright phones
    Object.assign(this.play.style, portrait ? { left: '150px', width: '500px', height: '130px' } : { left: '240px', width: '320px', height: '88px' });
    this.play.lastElementChild.style.fontSize = portrait ? '68px' : '46px';
    const colH = compact ? 504 : 630 + extra + (portrait ? 42 : 0);
    this.col.style.height = colH + 'px';
    let s;
    if (compact) { s = Math.min(Math.max(Math.min(w / 1040, (h - 50) / 504), 0.36), 1.3); this.col.style.top = (40 + (h - 50) / 2 - 252) + 'px'; }
    else { const t = 40, b = h - (portrait ? 110 : 96); s = Math.min(Math.max(Math.min(w / 840, (b - t) / (colH + 10)), 0.36), 1.3); this.col.style.top = ((t + b) / 2 - colH / 2) + 'px'; }
    if (portrait) this.ticker.style.height = '84px';
    this.scale = s;
    this.col.style.marginLeft = '-400px';
    this.col.style.transform = `scale(${s})`;
  }

  // entrance animation, then wait for PLAY
  run() {
    return new Promise(resolve => {
      const wait = ms => new Promise(r => setTimeout(r, ms));
      (async () => {
        await wait(400);
        this.flash.style.opacity = '0';
        this.logoHolder.style.transform = 'scale(1)';
        await wait(450); this.ribbon.style.transform = 'scale(1)';
        await wait(250); this.tag.style.opacity = '1';
        for (const { c } of this.cardList) { c.style.transform = 'scale(1)'; await wait(120); }
        this.book.style.transform = 'scale(1)';
        this.playIn = performance.now();
        this.hint.style.opacity = '1';
        this.factTimer = setInterval(async () => { this.hint.style.opacity = '0'; await wait(300); this.showFact(); this.hint.style.opacity = '1'; }, 7000);
      })();
      const t0 = performance.now();
      const frame = () => {
        if (this.done) return;
        const t = (performance.now() - t0) / 1000;
        for (const lf of this.leaves) {
          lf.y += lf.v / 60; if (lf.y > 1.1) { lf.y = -0.1; lf.x = Math.random(); }
          lf.l.style.left = ((lf.x + Math.sin(t * 1.3 + lf.ph) * lf.sw) * 100) + '%';
          lf.l.style.top = (lf.y * 100) + '%';
          lf.l.style.transform = `rotate(${lf.rot + Math.sin(t * 1.7 + lf.ph) * 35}deg)`;
        }
        this.logoHolder.style.top = (this.logoTop + Math.sin(t * 1.6) * 6) + 'px';
        for (const n of [this.logo, this.logoFill, this.glint]) n.style.rotate = (Math.sin(t * 0.9) * 1.5) + 'deg';
        const g = (t * 0.45) % 1.6;
        this.glint.style.backgroundPosition = `${g < 1 ? 100 - g * 100 : -20}% 0`;
        this.ribbon.style.rotate = (Math.sin(t * 1.3) * 2.5) + 'deg';
        this.cardList.forEach(({ c, ic }, i) => { ic.style.transform = `rotate(${Math.sin(t * 2 + i) * 10}deg)`; c.style.translate = `0 ${Math.sin(t * 2.2 + i * 0.8) * 4}px`; });
        if (this.playIn) {
          const k = Math.min((performance.now() - this.playIn) / 600, 1);
          const sc = k < 1 ? 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2 : 1 + Math.sin(t * 4) * 0.04 + (this.hover || 0) * 0.08;
          this.play.style.transform = `scale(${sc})`;
          const m = (Math.sin(t * 4) + 1) * 0.25;
          this.play.style.borderColor = `rgb(${20 + (255 - 20) * m},${32 + (240 - 32) * m},${40 + (150 - 40) * m})`;
        }
        requestAnimationFrame(frame);
      };
      requestAnimationFrame(frame);
      this.play.onclick = async () => {
        if (this.started) return;
        this.started = true;
        turnSideways();   // phones: full screen, picture on its side (where the browser allows it)
        clearInterval(this.factTimer);
        this.play.style.transform = 'scale(.9)';
        await new Promise(r => setTimeout(r, 120));
        if (this.cover) {   // the loading screen takes over (courseLoader.js); the title goes once it is covered
          await this.cover();
          this.done = true; removeEventListener('resize', this.onResize); this.gui.remove();
          resolve(); return;
        }
        this.col.style.transition = 'transform .7s ease-in, opacity .7s ease-in';
        this.col.style.transform = `scale(${this.scale * 1.6})`;
        for (const n of [this.col, this.ticker, this.ages]) { n.style.transition = 'opacity .7s ease-in, transform .7s ease-in'; n.style.opacity = '0'; }
        this.flash.style.transition = 'opacity .35s'; this.flash.style.opacity = '1';
        await new Promise(r => setTimeout(r, 400));
        resolve();
        this.flash.style.transition = 'opacity .6s'; this.flash.style.opacity = '0';
        this.gui.style.pointerEvents = 'none';
        await new Promise(r => setTimeout(r, 650));
        this.done = true;
        removeEventListener('resize', this.onResize);
        this.gui.remove();
      };
    });
  }
}

// Camera tour behind the splash (SplashScreen shots): 7 s glides, Modern City only on the web
export const TOUR = [
  { from: [520, 34, -70], to: [600, 40, -60], look: [700, 14, 0] },        // SplashScreen's City shot
  { from: [424, 54, -15], to: [437, 59, 20], look: [500, 7, 0] },          // Easy's start (paths checked clear of buildings)
  { from: [470, 60, 60], to: [560, 70, 40], look: [640, 20, -20] },
  { from: [609, 281, 22], to: [572, 286, 61], look: [500, 207, 0] },       // Medium, up in the towers
  { from: [393, 458, 13], to: [414, 463, -34], look: [500, 427, 0] },      // Hard, on the skyscraper tops
]

// ---------------------------------------------------------------- Hub (biome portals)
export class Hub {
  constructor({ content, progress, onStart, onOpen, onHicop }) {
    Object.assign(this, { content, progress, onStart, onOpen, onHicop });
    this.introDone = false;
    const gui = this.gui = el('div', `position:fixed;inset:0;z-index:15;display:none;pointer-events:none;font-family:${FONT}`);
    // level pill, as ClientController shows it in the hub
    this.pill = el('div', `position:absolute;left:50%;top:64px;transform:translateX(-50%);width:310px;max-width:calc(100vw - 24px);height:40px;
      display:flex;align-items:center;justify-content:center;border-radius:20px;background:rgba(20,30,40,.75);border:2.5px solid rgb(110,230,150);
      box-sizing:border-box;color:#fff;font-size:20px;white-space:nowrap`, '🏠 HUB · Pick a portal!');
    gui.appendChild(this.pill);
    // the four portals
    this.portals = el('div', `position:absolute;left:50%;top:52%;transform:translate(-50%,-50%);display:grid;grid-template-columns:repeat(4,1fr);gap:18px;pointer-events:auto`);
    stopKeys(this.portals);
    gui.appendChild(this.portals);
    this.portalEls = BIOMES.map(b => {
      const city = b.key === 'ModernCity';
      const p = el(city ? 'button' : 'div', `position:relative;width:220px;height:200px;padding:0;border-radius:22px;border:5px solid ${city ? 'rgb(255,226,90)' : INK};box-sizing:border-box;overflow:hidden;
        background:${rgb(...b.color)} url(assets/biomes/${b.key}.jpg) center/cover;${city ? 'cursor:pointer;box-shadow:0 0 0 4px rgba(255,226,90,.35),0 0 30px rgba(255,226,90,.6)' : 'cursor:default'}`);
      p.appendChild(el('div', `position:absolute;left:0;right:0;bottom:0;height:56px;background:linear-gradient(transparent,rgba(0,0,0,.65));`));
      p.appendChild(el('div', `position:absolute;left:0;right:0;bottom:8px;text-align:center;font-size:26px;color:#fff;${stroke(3)}`, `${b.icon} ${b.name}`));
      if (city) p.onclick = e => { e.currentTarget.blur(); this.enterCity(); };
      else {   // not built on the web yet: greyed picture with a COMING SOON ribbon
        p.appendChild(comingSoon(19, '20%', '40%'));
        p.title = 'Coming soon';
      }
      this.portals.appendChild(p);
      return p;
    });
    // the Majestic Staircase with the HICOP obby at its top, under the portals
    const h = this.hicopEl = el('button', `position:relative;grid-column:1/-1;height:104px;padding:0;border-radius:22px;border:5px solid rgb(255,212,36);box-sizing:border-box;overflow:hidden;cursor:pointer;
      background:linear-gradient(90deg,rgba(6,38,104,.94),rgba(10,84,196,.72) 46%,rgba(10,84,196,.08)),rgb(10,84,196) url(assets/biomes/HICOP.jpg) center 42%/cover;text-align:left;color:#fff;font-family:${FONT}`);
    h.append(el('div', `position:absolute;left:22px;top:12px;font-size:38px;line-height:1.1;color:rgb(255,220,70);${stroke(3)}`, '🛡️ HICOP OBBY'),
      el('div', `position:absolute;left:24px;bottom:14px;font-size:21px;line-height:1.1;white-space:nowrap;${stroke(2)}`));
    h.firstChild.dataset.keepColor = '';
    h.onclick = e => { e.currentTarget.blur(); this.onHicop?.(); };
    this.portals.appendChild(h);
    document.body.appendChild(gui);
    this.buildIntro();
    this.buildChallenge();
    addEventListener('resize', () => { this.fit(); this.fitIntro(); setTimeout(() => this.fit(), 60); });   // after the dock re-lays itself out
  }

  // Place the portal grid in the free space beside the left dock or below it, whichever lets it be bigger.
  // this.avoid() gives the dock's screen box (set by main.js).
  fit() {
    const w = innerWidth, h = innerHeight, top = 112, pad = 12;
    const d = this.avoid?.();
    const regions = [[d ? d.right + pad : pad, top], [pad, d ? Math.max(top, d.bottom + pad) : top]];
    let best = null;
    for (const cols of [4, 2]) {
      const gw = cols === 4 ? 4 * 220 + 3 * 18 : 2 * 220 + 18, gh = (cols === 4 ? 200 : 2 * 200 + 18) + 18 + 104;
      for (const [x0, y0] of regions) {
        const s = Math.min(1.1, (w - pad - x0) / gw, (h - pad - y0) / gh);
        if (!best || s > best.s + 0.02) best = { s, cols, cx: (x0 + w - pad) / 2, cy: (y0 + h - pad) / 2 };
      }
    }
    this.portals.style.gridTemplateColumns = `repeat(${best.cols},1fr)`;
    this.hicopEl.lastChild.textContent = best.cols === 4 ? 'Majestic Staircase · Learn the 5 threats to nature' : 'Learn the 5 threats to nature';
    this.portals.style.left = best.cx + 'px';
    this.portals.style.top = best.cy + 'px';
    this.portals.style.transform = `translate(-50%,-50%) scale(${Math.max(best.s, 0.3)})`;
    // small phones: the pill moves beside the menu tiles instead of sliding under them
    const wide = Math.min(310, w - 24), under = d && d.top < 104 && d.bottom > 64 && w / 2 - wide / 2 < d.right + 8;
    const room = under ? w - d.right - 20 : wide;
    this.pill.style.width = Math.min(wide, room) + 'px';
    this.pill.style.left = under ? d.right + 10 + room / 2 + 'px' : '50%';
  }

  show() { this.gui.style.display = 'block'; this.fit(); setTimeout(() => this.fit(), 60); this.closeCards(); }
  hide() { this.gui.style.display = 'none'; this.closeCards(); }
  closeCards() { this.intro.style.display = 'none'; this.challenge.style.display = 'none'; this.portals.style.visibility = this.pill.style.visibility = 'visible'; this.onOpen?.(false); }

  enterCity() {
    this.onOpen?.(true);
    this.portals.style.visibility = this.pill.style.visibility = 'hidden';
    if (!this.introDone) this.showIntro(); else this.showChallenge();
  }

  // BiomeLearningScript: "🏙️  The Modern City Biome  🏙️", the short intro and three fact cards, "I'm Ready! ▶"
  buildIntro() {
    const box = this.intro = el('div', `position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);width:min(840px,calc(100vw - 24px));max-height:calc(100vh - 16px);--k:1;
      overflow-y:auto;scrollbar-width:none;display:none;z-index:46;border:5px solid ${INK};border-radius:24px;box-sizing:border-box;padding:calc(16px*var(--k));
      background:linear-gradient(rgb(44,96,196),rgb(26,40,100));text-align:center;font-family:${FONT}`);
    stopKeys(box);
    document.body.appendChild(box);
  }
  showIntro() {
    const c = this.content.BiomeLearningContent.Biomes.ModernCity;
    const icons = [['abitat', '🏗️'], ['nvasive', '🌿'], ['ollution', '🏭']];
    const colors = [[235, 90, 80], [140, 90, 235], [245, 140, 40]];
    const facts = c.facts.map((f, i) => {
      const icon = (icons.find(p => f.heading.includes(p[0])) || [0, '🌍'])[1], a = colors[i % 3];
      return `<div style="flex:1;min-width:min(220px,30%);background:rgb(255,252,238);border:3px solid ${INK};border-radius:16px;padding:calc(10px*var(--k)) calc(12px*var(--k));text-align:left;box-sizing:border-box">
        <div style="display:flex;align-items:center;gap:8px"><div style="flex:none;width:calc(38px*var(--k));height:calc(38px*var(--k));border-radius:50%;background:${rgb(...a)};border:3px solid ${INK};box-sizing:border-box;
          display:flex;align-items:center;justify-content:center;font-size:calc(20px*var(--k))">${icon}</div>
          <div style="font-size:calc(22px*var(--k));line-height:1.1;color:${rgb(...a.map(v => Math.round(v * 0.62)))}">${f.heading}</div></div>
        <div style="margin-top:4px;font:500 calc(20px*var(--k))/1.2 ${GOTHAM};color:rgb(50,62,72)">${f.short || f.text}</div></div>`;
    }).join('');
    this.intro.innerHTML = `<div style="font-size:calc(34px*var(--k));line-height:1.15;color:#fff">🏙️  ${c.title}  🏙️</div>
      <div style="margin-top:calc(8px*var(--k));font-size:max(12px,calc(19px*var(--k)));line-height:1.15;color:rgb(255,222,100)">⭐ Learn about this biome before you enter! ⭐</div>
      <div style="margin-top:calc(8px*var(--k));background:rgb(255,252,238);border:3px solid ${INK};border-radius:16px;padding:calc(10px*var(--k)) 14px;font:500 calc(21px*var(--k))/1.25 ${GOTHAM};color:${INK}">${c.shortIntro || c.intro}</div>
      <div style="margin-top:calc(8px*var(--k));display:flex;flex-wrap:wrap;gap:8px">${facts}</div>
      <button class="ready" style="margin-top:calc(12px*var(--k));width:calc(100% - 8px);min-height:max(40px,calc(58px*var(--k)));border:4px solid ${INK};border-radius:18px;background:rgb(20,130,56);color:#fff;
        font:calc(28px*var(--k)) ${FONT};cursor:pointer">I'm Ready! ▶</button>`;
    this.intro.style.display = 'block';
    this.fitIntro();
    const ready = this.intro.querySelector('.ready');
    const t0 = performance.now();
    const pulse = () => { if (this.intro.style.display === 'none') return; ready.style.transform = `scale(${1 + Math.sin((performance.now() - t0) / 250) * 0.025})`; requestAnimationFrame(pulse); };
    pulse();
    ready.onclick = () => { this.introDone = true; this.intro.style.display = 'none'; this.showChallenge(); };
  }

  // the whole card fits on the screen, phones too: a short screen gets a wider card with smaller letters, never a scroll bar
  fitIntro() {
    const c = this.intro; if (c.style.display === 'none') return;
    c.style.width = `min(${innerHeight < 520 ? 1100 : 840}px,calc(100vw - ${innerHeight < 520 ? 16 : 24}px))`;
    for (let k = 1; k >= 0.54; k -= 0.03) { c.style.setProperty('--k', k.toFixed(2)); if (c.scrollHeight <= c.clientHeight + 1) break; }
  }

  // ClientController showDifficultySelection (cream card, chunky buttons)
  buildChallenge() {
    const card = this.challenge = el('div', `position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);width:min(480px,calc(100vw - 24px));display:none;z-index:46;
      background:linear-gradient(#fff,rgb(255,236,200));border:4px solid ${INK2};border-radius:22px;box-sizing:border-box;padding:16px;text-align:center;font-family:${FONT}`);
    stopKeys(card);
    document.body.appendChild(card);
  }
  showChallenge() {
    const g = this.content.GameConfig, biome = g.Biomes.ModernCity, topic = g.Topics[biome.topics[0]];
    const card = this.challenge;
    card.innerHTML = `<div style="font-size:30px;color:${INK2}">🎯 Pick Your Challenge</div>
      <div style="margin-top:4px;font-size:18px;color:rgb(120,90,150)">${biome.displayName} - ${topic.displayName}</div>
      <div class="grid" style="margin-top:12px;display:grid;grid-template-columns:1fr 1fr;gap:12px"></div>`;
    const grid = card.querySelector('.grid');
    const diffs = [['Easy', '🌱 Easy', [28, 124, 62]], ['Medium', '🔥 Medium', [176, 78, 8]], ['Hard', '⚡ Hard', [178, 28, 52]]];
    const unlocked = 1 + (this.progress.hasPassed('Easy') ? 1 : 0) + (this.progress.hasPassed('Easy') && this.progress.hasPassed('Medium') ? 1 : 0);
    const stars = this.progress.stars();
    // the level to play next: the first open one without a star; gold edge and "Start here!"
    const next = diffs.findIndex(([d], i) => i + 1 <= unlocked && !stars['ModernCity_' + d]);
    const chunky = (text, color, locked, onClick) => {
      const b = el('button', `min-height:64px;border:3px solid ${INK2};border-radius:14px;background:${locked ? rgb(90, 92, 100) : rgb(...color)};color:#fff;
        font:20px/1.15 ${FONT};${stroke(2, INK2)};cursor:${locked ? 'default' : 'pointer'};white-space:pre-line;transition:transform .12s`, text);
      if (!locked) {
        b.onpointerenter = () => { b.style.transform = 'scale(1.05)'; }; b.onpointerleave = () => { b.style.transform = ''; };
        b.onpointerdown = () => { b.style.transform = 'scale(.94)'; };
        b.onclick = onClick;
      }
      grid.appendChild(b);
      return b;
    };
    // stars you have are gold, stars still to get keep the colour of the words
    const starLine = n => (n ? `<span data-keep-color style="color:rgb(255,214,60)">${'★'.repeat(n)}</span>` : '') + '☆'.repeat(3 - n);
    diffs.forEach(([d, label, color], i) => {
      const locked = i + 1 > unlocked;
      const best = stars['ModernCity_' + d] || 0, saved = this.progress.resume?.('ModernCity_' + d);
      const b = chunky(locked ? `🔒 ${d}\nPass the ${i === 1 ? 'Easy' : 'Medium'} quiz first` : `${label}  ${starLine(best)}\n${saved ? '💾 Go on from stage ' + saved : (i === next ? '👉 Start here! ' : '') + LEVEL_FEEL[i]}`, color, locked, () => { this.hide(); this.onStart('ModernCity_' + d); });
      b.style.fontSize = '17px'; b.style.padding = '6px 4px';
      if (i === next) b.style.border = '5px solid rgb(255,200,40)';
    });
    chunky('✖ Cancel', [84, 94, 124], false, () => this.closeCards());
    card.style.display = 'block';
    card.animate([{ transform: 'translate(-50%,-50%) scale(.8)' }, { transform: 'translate(-50%,-50%) scale(1)' }], { duration: 300, easing: 'cubic-bezier(.34,1.56,.64,1)' });
  }
}

// ---------------------------------------------------------------- Tutorial
// TutorialUI's 8 cards, minus the two about Roblox-only features (party pads and the survey); card 3 says "tap a
// biome" because the web hub has pictures instead of walk-in portals.
const STEPS = [
  { title: 'Welcome to BioForce!', art: ['🌍', '🦋', '🌳'], color: [46, 160, 90], body: "Biodiversity is all the life on Earth, and it's in danger. Help protect it!" },
  { title: 'Enter a Biome Portal', art: ['🌲', '🏙️', '🚪'], color: [140, 90, 230], body: 'Tap the Modern City portal, then pick Easy, Medium or Hard.' },
  { title: 'Beat the Stages', art: ['🏃', '⚡', '🏁'], color: [245, 130, 40], body: 'Jump through 5 stages. Fall, and you go back to your last checkpoint.' },
  { title: 'Eco Task + Quiz', art: ['♻️', '🧠', '✅'], color: [230, 80, 150], body: 'At the finish, do the eco task and quiz. Get 4 of 5 right to unlock the next level!' },
  { title: 'Earn Leaves', art: ['🍃', '🛒', '✨'], color: [235, 175, 40], body: 'Earn Leaves by playing. Spend them on trails, avatars and power-ups.' },
  { title: 'Need Help with HICOP?', art: ['🛡️', '🏰', '💡'], color: [10, 84, 196], body: 'Tap the Majestic Staircase in the hub and play the HICOP Obby. It teaches you all 5 letters!' },
  { title: "You're Ready!", art: ['🚀', '🌱', '🏆'], color: [40, 175, 120], body: 'Press Shift (or tap Sprint) to run. Tap HELP to see this again.' },
];

const LEVEL_FEEL = ['Big platforms', 'Smaller platforms', 'Tiny platforms'];

export class Tutorial {
  constructor() {
    this.isOpen = false;
    const wrap = this.wrap = el('div', 'position:fixed;inset:0;z-index:50;display:none;align-items:center;justify-content:center;pointer-events:none');
    const card = this.card = el('div', `position:relative;flex:none;width:600px;height:470px;background:rgb(255,252,240);border:5px solid ${INK};border-radius:26px;box-sizing:border-box;
      pointer-events:auto;transition:transform .45s cubic-bezier(.34,1.56,.64,1);font-family:${FONT}`);
    stopKeys(card);
    card.innerHTML = `
      <div style="position:absolute;left:50%;top:0;transform:translate(-50%,-50%);width:300px;height:54px;border-radius:27px;border:4px solid ${INK};box-sizing:border-box;
        background:rgb(255,190,50);display:flex;align-items:center;justify-content:center;font-size:30px;color:${INK};z-index:2">❓ HOW TO PLAY</div>
      <div class="art" style="position:absolute;left:20px;right:20px;top:36px;height:180px;border-radius:20px;border:3.5px solid ${INK};box-sizing:border-box;overflow:hidden"></div>
      <div class="badge" style="position:absolute;left:11px;top:191px;width:46px;height:46px;border-radius:50%;border:3.5px solid ${INK};box-sizing:border-box;
        display:flex;align-items:center;justify-content:center;font-size:26px;color:#fff;${stroke(2.5)};z-index:4"></div>
      <div class="title" style="position:absolute;left:0;right:0;top:226px;height:44px;text-align:center;font-size:34px;line-height:44px;color:${INK}"></div>
      <div class="body" style="position:absolute;left:34px;right:34px;top:272px;height:92px;display:flex;align-items:center;justify-content:center;text-align:center;
        font:500 25px/1.25 ${GOTHAM};color:rgb(50,62,72)"></div>
      <div class="dots" style="position:absolute;left:0;right:0;top:370px;height:14px;display:flex;justify-content:center;gap:8px"></div>
      <div class="row" style="position:absolute;left:24px;right:24px;top:398px;height:56px;display:flex;gap:12px;justify-content:center"></div>`;
    wrap.appendChild(card);
    document.body.appendChild(wrap);
    this.art = card.querySelector('.art');
    for (let i = 1; i <= 3; i++) this.art.appendChild(el('div', `position:absolute;left:${i * 25 + (i === 2 ? 0 : 5) - 25}%;top:72%;width:300px;height:200px;border-radius:150px;background:rgba(255,255,255,${0.25 - i * 0.05})`));
    this.sparkles = [];
    for (let i = 0; i < 10; i++) { const s = el('div', `position:absolute;left:${Math.random() * 100}%;top:${Math.random() * 70}%;font-size:${12 + Math.random() * 10}px;color:#fff`, '✦'); this.art.appendChild(s); this.sparkles.push({ s, ph: Math.random() * 6 }); }
    this.artLabels = [1, 2, 3].map(i => { const l = el('div', `position:absolute;width:130px;height:130px;margin:-65px 0 0 -65px;display:flex;align-items:center;justify-content:center;font-size:${i === 2 ? 104 : 80}px;z-index:3;transition:transform .45s cubic-bezier(.34,1.56,.64,1)`); this.art.appendChild(l); return l; });
    this.dots = STEPS.map((_, i) => { const d = el('button', `width:14px;height:14px;padding:0;border-radius:7px;border:2px solid ${INK};box-sizing:border-box;cursor:pointer;transition:width .25s`); d.onclick = () => { this.page = i; this.update(true); }; card.querySelector('.dots').appendChild(d); return d; });
    const btn = (text, color) => { const b = el('button', `height:100%;border:3.5px solid ${INK};border-radius:16px;background:${rgb(...color)};color:#fff;font:24px ${FONT};${stroke(1.5)};cursor:pointer`, text); card.querySelector('.row').appendChild(b); return b; };
    this.prev = btn('◀ Back', [24, 108, 214]); this.skip = btn('Skip', [90, 98, 110]); this.next = btn('Next ▶', [60, 190, 90]);
    this.prev.style.width = '30%'; this.skip.style.width = '25%'; this.next.style.width = '45%';
    this.prev.onclick = () => { if (this.page > 0) { this.page--; this.update(true); } };
    this.next.onclick = () => { if (this.page >= STEPS.length - 1) this.close(); else { this.page++; this.update(true); } };
    this.skip.onclick = () => this.close();
    addEventListener('resize', () => this.fit());
  }

  fit() { const s = Math.min(Math.max(Math.min(innerWidth / 660, (innerHeight - 20) / 502), 0.42), 1.2); this.scale = s; if (this.isOpen) this.card.style.transform = `scale(${s})`; }

  update(animate) {
    const step = STEPS[this.page], c = rgb(...step.color);
    this.art.style.background = `linear-gradient(${c},${rgb(...step.color.map(v => Math.round(v * 150 / 255)))})`;
    const badge = this.card.querySelector('.badge'); badge.style.background = c; badge.textContent = this.page + 1;
    const title = this.card.querySelector('.title'), body = this.card.querySelector('.body');
    title.textContent = step.title; body.textContent = step.body;
    this.artLabels.forEach((l, i) => { l.textContent = step.art[i]; if (animate) { l.style.transform = 'scale(0)'; setTimeout(() => { l.style.transform = 'scale(1)'; }, 70 * (i + 1)); } });
    this.dots.forEach((d, i) => { d.style.width = i === this.page ? '34px' : '14px'; d.style.background = i === this.page ? c : 'rgb(205,210,215)'; });
    const first = this.page === 0, last = this.page === STEPS.length - 1;
    this.prev.style.background = first ? 'rgb(84,94,124)' : 'rgb(24,108,214)'; this.prev.style.opacity = first ? '.55' : '1';
    this.next.textContent = last ? "Let's Go! 🚀" : 'Next ▶';
    this.next.style.background = last ? 'rgb(255,170,40)' : 'rgb(60,190,90)';
    if (animate) { for (const n of [title, body]) n.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 380 }); }
  }

  open() {
    if (this.isOpen) return;
    this.isOpen = true; this.page = 0;
    this.wrap.style.display = 'flex';
    this.fit();
    this.card.style.transition = 'none'; this.card.style.transform = `scale(${this.scale * 0.4})`;
    requestAnimationFrame(() => requestAnimationFrame(() => { this.card.style.transition = 'transform .45s cubic-bezier(.34,1.56,.64,1)'; this.card.style.transform = `scale(${this.scale})`; }));
    this.update(true);
    this.onChange?.(true);
    const t0 = performance.now();
    const anim = () => {
      if (!this.isOpen) return;
      const t = (performance.now() - t0) / 1000;
      this.artLabels.forEach((l, i) => { l.style.left = `${(i + 1) * 25 + (i - 1) * 3}%`; l.style.top = `calc(50% + ${Math.sin(t * 2.2 + (i + 1) * 1.3) * 7}px)`; l.style.rotate = `${Math.sin(t * 1.8 + i + 1) * 7}deg`; });
      for (const s of this.sparkles) s.s.style.opacity = String(1 - (0.3 + 0.6 * (0.5 + 0.5 * Math.sin(t * 3 + s.ph))));
      this.next.style.rotate = `${Math.sin(t * 5) * 1.5}deg`;
      requestAnimationFrame(anim);
    };
    anim();
  }

  close() {
    this.isOpen = false;
    this.card.style.transition = 'transform .2s'; this.card.style.transform = 'scale(0.01)';
    setTimeout(() => { if (!this.isOpen) this.wrap.style.display = 'none'; }, 200);
    localStorage.setItem('bioforce.tutorialSeen', '1');
    this.onChange?.(false);
  }

  static seen() { return localStorage.getItem('bioforce.tutorialSeen') === '1'; }
}
