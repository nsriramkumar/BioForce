// The loading screen after PLAY and on the way from the hub into a course (Roblox: StarterPlayerScripts.CourseLoader).
// A night stage with turning light, sparks and a loading bar; "FLL TEAM 26096 / DARTH RAPPERS / PRESENT..." flips in and stays
// while the course is built. Then a line of light cuts it in two, both halves turn off the screen like a windmill, the logo spins in
// five times in rainbow light, arrives with a click, and the game opens.
// Everything moves with the Web Animations API (transform and opacity only), so it stays smooth while shaders are being built.
const FONT = "'Fredoka One','Fredoka',system-ui,sans-serif";
const SPINS = 5, LONGEST = 14000;
const GOLD = 'rgb(255,204,92)', BLUE = 'rgb(96,156,255)', GREEN = 'rgb(120,232,130)';
const el = (style, html = '') => { const e = document.createElement('div'); e.style.cssText = style; e.innerHTML = html; return e; };
const wait = ms => new Promise(r => setTimeout(r, ms));
const frame = () => new Promise(r => { const t = setTimeout(r, 120); requestAnimationFrame(() => { clearTimeout(t); r(); }); });
const FILL = 'position:absolute;inset:0;';

// a word as thick letters: the same word a few times behind itself, the front one with a run of colours
function word(text, em, look, thick = 5) {
  const w = el(`position:relative;font-size:${em}em;line-height:1.02;transform-style:preserve-3d;white-space:nowrap`);
  for (let i = thick; i >= 0; i--) {
    const front = i === 0;
    w.appendChild(el(`${front ? 'position:relative' : FILL};transform:translateZ(${-i * 0.045}em);text-align:center;` + (front
      ? `background:linear-gradient(${look.face});-webkit-background-clip:text;background-clip:text;color:transparent`
      : `color:${look.edge};-webkit-text-stroke:.085em ${look.edge};paint-order:stroke fill`), text));
  }
  return w;
}
const TEAM = [
  ['FLL TEAM 26096', 0.86, { face: 'rgb(255,244,160) 12%,rgb(255,206,60) 48%,rgb(255,150,30) 88%', edge: 'rgb(112,52,8)' }],
  ['DARTH RAPPERS', 1.04, { face: 'rgb(255,255,255) 12%,rgb(196,220,255) 50%,rgb(92,150,255) 90%', edge: 'rgb(20,38,110)' }],
  ['PRESENT...', 0.68, { face: 'rgb(178,250,178),rgb(120,226,130)', edge: 'rgb(12,74,54)' }],
];
const LOGO = [
  ['BIOFORCE', 1.42, { face: 'rgb(255,236,110) 12%,rgb(140,235,120) 50%,rgb(40,176,112) 90%', edge: 'rgb(12,74,54)' }],
  ['A NEW HOPE FOR BIODIVERSITY', 0.4, { face: '#fff,#fff', edge: 'rgb(150,74,10)' }],
];
// lines of words in the middle of a box as large as the screen
function block(lines, size) {
  const box = el(`position:absolute;left:0;width:100vw;height:100%;display:flex;align-items:center;justify-content:center;perspective:137vh;font-size:${size}`);
  const turn = el('transform-style:preserve-3d;display:flex;flex-direction:column;align-items:center;gap:.06em;will-change:transform');
  for (const l of lines) turn.appendChild(word(...l));
  box.appendChild(turn); box.turn = turn;
  return box;
}
// soft beams of light around the middle, drawn once into a small picture (a phone turns that easily)
function beams(colors) {
  const c = document.createElement('canvas'), R = 256, x = c.getContext('2d'); c.width = c.height = 2 * R;
  x.translate(R, R);
  [9, 5, 13, 7, 10, 4, 12, 6, 8].forEach((w, i) => {
    const light = x.createRadialGradient(0, 0, 0, 0, 0, R), rgb = colors[i % 2].slice(4, -1);
    for (const [at, o] of [[0, 1], [.35, .7], [.7, .25], [1, 0]]) light.addColorStop(at, `rgba(${rgb},${o * .3})`);
    x.fillStyle = light;
    for (const part of [1, .75, .5, .25]) { const m = (i * 40 + w) * Math.PI / 180, h = w * part * Math.PI / 180; x.beginPath(); x.moveTo(0, 0); x.arc(0, 0, R, m - h, m + h); x.fill(); }
  });
  return c;
}
const curve = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n));

export class CourseLoader {
  constructor({ click = () => {}, ready = () => Promise.resolve() } = {}) {
    this.click = click;       // the sound when the logo arrives
    this.ready = ready;       // a promise: the 3D scene is ready to be drawn
    this.busy = false;
    this.resting = false;     // true while the letters move fast: the 3D world is not drawn then
    const stop = e => { if (this.busy) { e.stopImmediatePropagation(); if (e.cancelable && e.type === 'keydown' && e.key !== 'F5' && e.key !== 'F12' && !e.ctrlKey && !e.metaKey) e.preventDefault(); } };
    for (const t of ['keydown', 'keyup']) addEventListener(t, stop, true);
  }

  #stage() {
    const g = el(`position:fixed;inset:0;z-index:900;overflow:hidden;background:linear-gradient(rgb(6,9,26),rgb(10,34,50) 50%,rgb(3,7,14));font-family:${FONT};color:#fff;user-select:none;touch-action:none;contain:strict`);
    g.className = 'bf-loading'; g.dataset.keepColor = ''; g.setAttribute('role', 'status'); g.setAttribute('aria-label', 'Loading');
    for (const t of ['pointerdown', 'pointermove', 'pointerup', 'click', 'wheel', 'touchstart', 'touchmove']) g.addEventListener(t, e => { e.stopPropagation(); if (e.cancelable) e.preventDefault(); }, { passive: false });
    const round = 'position:absolute;left:50%;top:50%;border-radius:50%;pointer-events:none;';
    this.lights = el(FILL + 'will-change:filter');
    const rays = [[130, .5, [GOLD, 'rgb(255,230,170)']], [104, .45, [BLUE, 'rgb(150,190,255)']]].map(([size, o, colors]) => {
      const c = beams(colors); c.style.cssText = `${round}width:${size}vmax;height:${size}vmax;margin:${-size / 2}vmax;opacity:${o};will-change:transform`; return c;
    });
    this.lights.append(...rays, el(`${round}width:150vh;height:90vh;margin:-45vh -75vh;background:radial-gradient(closest-side,rgba(255,214,130,.34),transparent)`));
    g.appendChild(this.lights);
    this.turning = [rays[0].animate([{ transform: 'rotate(0)' }, { transform: 'rotate(360deg)' }], { duration: 26000, iterations: Infinity }),
      rays[1].animate([{ transform: 'rotate(0)' }, { transform: 'rotate(-360deg)' }], { duration: 19000, iterations: Infinity })];
    for (let i = 0; i < 26; i++) {
      const s = 3 + Math.random() * 5, d = el(`position:absolute;left:${Math.random() * 100}%;top:100%;width:${s}px;height:${s}px;border-radius:50%;background:${[GOLD, BLUE, GREEN, '#fff'][i % 4]}`);
      const time = 5000 + Math.random() * 7000;
      d.animate([{ transform: 'translateY(0)', opacity: 0 }, { opacity: .8, offset: .3 }, { opacity: .25, offset: .55 }, { opacity: .8, offset: .75 }, { transform: 'translate(3vw,-104vh)', opacity: 0 }], { duration: time, delay: -Math.random() * time, iterations: Infinity });
      g.appendChild(d);
    }
    this.lines = [17.5, 82.5].map(y => { const l = el(`position:absolute;left:17%;width:66%;top:${y}%;height:3px;margin-top:-1.5px;background:linear-gradient(90deg,transparent,${BLUE} 25%,${GOLD} 50%,${BLUE} 75%,transparent)`, `<i style="position:absolute;left:50%;top:50%;width:11px;height:11px;margin:-5.5px;background:${GOLD};transform:rotate(45deg)"></i>`); g.appendChild(l); return l; });
    // sizes: the widest line fills about 72% of the screen, and never more than half of its height
    this.team = block(TEAM, 'min(9.2vw,18.5vh)'); this.team.style.top = '0'; g.appendChild(this.team);
    this.halves = [0, 1].map(i => {
      const half = el(`position:absolute;left:0;width:100%;height:50%;top:${i * 50}%;overflow:hidden;transform-origin:50% ${i ? 0 : 100}%;visibility:hidden;will-change:transform`);
      const all = block(TEAM, 'min(9.2vw,18.5vh)'); all.style.cssText += `;height:100vh;height:100dvh;top:${i ? '-50vh' : '0'}`; if (i) all.style.top = '-50dvh';
      half.append(all, el(`position:absolute;left:7%;width:86%;height:3px;${i ? 'top:0' : 'bottom:0'};background:linear-gradient(90deg,transparent,${BLUE} 20%,#fff 50%,${GOLD} 80%,transparent)`));
      g.appendChild(half); return half;
    });
    this.logo = block(LOGO, 'min(9.6vw,17vh)'); this.logo.style.top = '0'; this.logo.style.visibility = 'hidden'; g.appendChild(this.logo);
    this.cut = el(`position:absolute;left:-5%;width:110%;top:50%;height:6px;margin-top:-3px;background:linear-gradient(90deg,transparent,${BLUE} 12%,#fff 50%,${GOLD} 88%,transparent);opacity:0`); g.appendChild(this.cut);
    this.ring = el(`${round}width:60vh;height:60vh;margin:-30vh;border:8px solid #fff;box-sizing:border-box;opacity:0`); g.appendChild(this.ring);
    this.flash = el(FILL + 'background:#fff;opacity:0;pointer-events:none'); g.appendChild(this.flash);
    this.panel = el('position:absolute;right:calc(env(safe-area-inset-right) + clamp(18px,3.4vw,44px));bottom:calc(env(safe-area-inset-bottom) + clamp(14px,4vh,34px));width:clamp(190px,26vw,330px);font-size:clamp(17px,2.2vw,27px)',
      `<div style="display:flex;justify-content:space-between;line-height:1.35"><span>LOADING...</span><span>0%</span></div>
       <div style="height:12px;border-radius:6px;background:rgb(16,28,48);box-shadow:0 0 0 1.5px rgba(130,170,230,.65);overflow:hidden;position:relative">
         <div style="position:absolute;inset:0;border-radius:6px;background:linear-gradient(90deg,rgb(64,214,120),${GOLD});transform-origin:0 50%;transform:scaleX(.04)"></div>
         <div style="position:absolute;inset:0;width:30%;background:linear-gradient(90deg,transparent,rgba(255,255,230,.8),transparent)"></div></div>`);
    this.number = this.panel.querySelectorAll('span')[1];
    [this.bar, this.shine] = this.panel.lastElementChild.children;
    this.shine.animate([{ transform: 'translateX(-120%)' }, { transform: 'translateX(420%)' }], { duration: 1500, iterations: Infinity });
    g.appendChild(this.panel);
    return g;
  }

  #part(p) { this.part = Math.max(this.part, p); this.number.textContent = Math.round(this.part * 100) + '%'; this.bar.style.transition = 'transform .25s'; this.bar.style.transform = `scaleX(${Math.max(.04, this.part)})`; }

  #confetti() {
    for (let i = 0; i < 34; i++) {
      const c = el(`position:absolute;left:50%;top:50%;width:${9 + Math.random() * 8}px;height:${6 + Math.random() * 5}px;background:hsl(${i / 34 * 360} 85% 64%)`);
      const a = i / 34 * 6.283, s = .55 + Math.random() * .6, x = Math.cos(a) * s * 52, y = Math.sin(a) * s * 60, turn = Math.random() * 1800 - 900;
      c.animate(curve(10, t => { const out = 1 - (1 - t) ** 3; return { transform: `translate(${x * out}vw,${y * out + t * t * 35}vh) rotate(${turn * t}deg)`, opacity: Math.min(1, (1 - t) / .4) }; }), { duration: 1150, fill: 'both' });
      this.gui.appendChild(c);
    }
  }

  // work(): builds what comes next; it runs once the screen is covered. Resolves when the game can be seen again.
  async show(work = () => {}) {
    if (this.busy) { work(); return; }
    this.busy = true; this.part = 0;
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches; // the player asked the device for less movement
    const g = this.gui = this.#stage(); document.body.appendChild(g);
    let worked = false; const doWork = () => { if (!worked) { worked = true; work(); } };
    const close = () => { this.resting = false; this.busy = false; g.remove(); };
    const safety = setTimeout(() => { doWork(); close(); }, LONGEST + 12000); // the loading screen can never stay
    try {
      for (const l of this.lines) l.animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], { duration: 900, easing: 'ease-out' });
      const flips = calm ? 0 : 2;
      const flip = this.team.turn.animate(curve(40, t => ({ transform: `rotateX(${-flips * 360 * (1 - t) ** 1.45}deg) scale(${.1 + .9 * (.55 * t * t * (3 - 2 * t) + .45 * t)})` })), { duration: 950, fill: 'both' });
      await frame(); await frame();
      doWork();
      const t0 = performance.now();
      let done = false;
      const loading = (async () => { await frame(); await frame(); await Promise.race([Promise.resolve(this.ready()).catch(() => {}), wait(LONGEST)]); // then until a few pictures of the world came quickly one after the other
        for (let calmFrames = 0; calmFrames < 4 && performance.now() - t0 < LONGEST;) { const a = performance.now(); await frame(); calmFrames = performance.now() - a < 90 ? calmFrames + 1 : 0; } done = true; })();
      await flip.finished.catch(() => {});
      this.team.turn.animate([{ transform: 'rotateX(0) scale(1)' }, { transform: 'rotateX(6deg) scale(1.02)' }, { transform: 'rotateX(0) scale(1)' }, { transform: 'rotateX(-6deg) scale(.985)' }, { transform: 'rotateX(0) scale(1)' }], { duration: 3700, iterations: Infinity, easing: 'ease-in-out' });
      const t1 = performance.now();
      while (!done || performance.now() - t1 < 1500) { this.#part(Math.min(.97, .97 * (1 - Math.exp(-(performance.now() - t0) / 1300)))); await wait(100); if (!g.isConnected) return; }
      await loading;
      this.#part(1); await wait(280);
      this.resting = true;
      this.panel.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, fill: 'both' });
      for (const l of this.lines) l.animate([{ transform: 'scaleX(1)' }, { transform: 'scaleX(0)' }], { duration: 220, fill: 'both' });
      // cut in two, and off the screen like the blades of a windmill
      this.team.style.visibility = 'hidden';
      this.cut.animate([{ transform: 'scaleX(0)', opacity: 1 }, { transform: 'scaleX(1)', opacity: 1, offset: .25 }, { transform: 'scaleX(1) scaleY(.2)', opacity: 0 }], { duration: 380 });
      this.halves.forEach((h, i) => {
        h.style.visibility = 'visible';
        h.animate(curve(50, t => { const open = Math.min(t / .16, 1), go = Math.max(0, (t - .12) / .88), side = i ? 1 : -1;
          return { transform: `rotate(${calm ? 0 : 540 * go ** 1.6}deg) translateY(calc(${side * 3.5 * open * (2 - open)}vh + ${side * 120 * go ** 2.5}vw))` }; }), { duration: calm ? 600 : 1250, fill: 'both' });
      });
      if (!calm) {
        this.lights.animate([{ filter: 'hue-rotate(0) brightness(1)' }, { filter: 'hue-rotate(540deg) brightness(1.9)', offset: .85 }, { filter: 'hue-rotate(720deg) brightness(1.2)' }], { duration: 2400 });
        for (const a of this.turning) a.playbackRate = 9;
      }
      await wait(300);
      // the logo: five full turns, small at first, then it slams into place
      this.logo.style.visibility = 'visible';
      const spin = this.logo.turn.animate(curve(90, t => { const left = (1 - t) ** 1.6, size = t < .82 ? .05 + .5 * (t / .82) ** 1.15 : .55 + .45 * ((t - .82) / .18) ** 1.7;
        return { transform: `rotateX(${31 * (1 - t)}deg) rotateZ(${(calm ? 0 : -SPINS * 360) * left}deg) scale(${size})` }; }), { duration: calm ? 800 : 2100, fill: 'both' });
      await spin.finished.catch(() => {});
      if (!g.isConnected) return;
      this.click(); this.resting = false;
      for (const a of this.turning) a.playbackRate = 1;
      this.logo.turn.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.09)' }, { transform: 'scale(1)' }], { duration: 200 });
      this.flash.animate([{ opacity: .55 }, { opacity: 0 }], { duration: 260 });
      this.ring.animate([{ transform: 'scale(.5)', opacity: .9 }, { transform: 'scale(4.6)', opacity: 0 }], { duration: 620, easing: 'ease-out' });
      if (!calm) this.#confetti();
      await wait(1150);        // time to read the line under the logo
      this.logo.turn.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.35)' }], { duration: 400, fill: 'both', easing: 'ease-in' });
      g.style.pointerEvents = 'none';
      const out = g.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 400, fill: 'both' });
      await out.finished.catch(() => {});
    } finally { clearTimeout(safety); doWork(); close(); }
  }
}
