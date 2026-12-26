// What follows a passed quiz in BioForce:
//  - StarsClient: the star card (⭐ pass the quiz, ⭐ no falls, ⭐ perfect 5/5), best kept per course; it slides into
//    the top-right corner after 2.8 s and hides after 7 s (or on a tap)
//  - TrailChoiceClient: "🎉 Tasks complete!" / "🥾 Extended Trail complete!" with Extended Trail, Next Level and Return to Hub
//  - ClientController's Biome Complete card (🏆, "🏙️ Modern City Hero", confetti) after Hard: 5 s before the trail choice,
//    8 s and then back to the hub when there is no trail choice
const FONT = "'Fredoka One','Fredoka',system-ui,sans-serif";
const GOTHAM = "'Gotham','Montserrat',system-ui,sans-serif";
const INK = 'rgb(18,32,40)', INK2 = 'rgb(28,24,48)';

function el(tag, css, text) { const d = document.createElement(tag); d.style.cssText = css; if (text != null) d.textContent = text; return d; }
const STARS_KEY = 'bioforce.stars', PASSED_KEY = 'bioforce.passed';
const load = k => { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch { return {}; } };

// LevelProgress.passed / recordStars, saved in this browser
export const Progress = {
  passed(difficulty) { const p = load(PASSED_KEY); p['ModernCity_' + difficulty] = true; localStorage.setItem(PASSED_KEY, JSON.stringify(p)); },
  hasPassed(difficulty) { return !!load(PASSED_KEY)['ModernCity_' + difficulty]; },
  stars() { return load(STARS_KEY); },
  recordStars(course, earned) {
    const s = load(STARS_KEY), best = Math.max(s[course] || 0, earned), newBest = earned > (s[course] || 0);
    s[course] = best; localStorage.setItem(STARS_KEY, JSON.stringify(s));
    return { best, newBest };
  },
};

export class StarsCard {
  constructor() {
    this.card = el('div', `position:fixed;left:50%;top:12px;transform-origin:top center;z-index:45;display:none;width:380px;box-sizing:border-box;
      padding:10px 14px 12px;background:rgb(255,249,234);border:4px solid ${INK};border-radius:20px;text-align:center;cursor:pointer;
      flex-direction:column;align-items:center;gap:4px;transition:left .45s ease-out,top .45s ease-out,transform .45s ease-out`);
    this.title = el('div', `font:22px/28px ${FONT};color:${INK}`);
    this.row = el('div', 'display:flex;gap:10px;justify-content:center;height:58px;align-items:center');
    this.stars = [0, 1, 2].map(() => { const s = el('div', `width:56px;font:48px/56px ${FONT};opacity:0;transform:scale(.3);transition:transform .35s cubic-bezier(.34,1.56,.64,1)`); this.row.appendChild(s); return s; });
    this.lines = [0, 1, 2].map(() => el('div', `font:700 16px/20px ${GOTHAM};color:rgb(55,50,75)`));
    this.foot = el('div', `font:14px/20px ${FONT};color:rgb(120,90,200)`);
    this.card.append(this.title, this.row, ...this.lines, this.foot);
    document.body.appendChild(this.card);
    this.card.onclick = () => this.hide();
    this.token = 0;
  }
  hide() { this.card.style.display = 'none'; }
  scale() { return Math.min(1, Math.max(0.55, Math.min((innerWidth - 20) / 380, (innerHeight - 20) / 260))); }

  show({ stars, best, newBest, falls, score, checks }) {
    const token = ++this.token, n = Math.max(0, Math.min(3, stars));
    this.title.textContent = newBest ? '🎉 New best!' : 'Course complete!';
    this.lines[0].textContent = '✅ Passed the quiz';
    this.lines[1].textContent = (checks.noFalls ? '✅' : '⬜') + ' No falls' + (checks.noFalls ? '' : ` (${falls} this run)`);
    this.lines[2].textContent = (checks.perfect ? '✅' : '⬜') + ' Perfect quiz 5/5' + (checks.perfect ? '' : ` (you got ${score})`);
    this.foot.textContent = n < 3 ? `Best: ${'⭐'.repeat(best)}  ·  Replay to collect all 3!` : 'All 3 stars! 3 stars on all 3 courses of a biome = +500 🍃';
    this.stars.forEach((s, i) => {
      s.style.transition = 'none'; s.style.opacity = '0'; s.style.transform = 'scale(.3)';
      s.textContent = i < n ? '⭐' : '☆'; s.dataset.keepColor = ''; s.style.color = i < n ? 'rgb(255,200,40)' : 'rgb(170,170,180)';
    });
    const k = this.scale();
    Object.assign(this.card.style, { transition: 'none', left: '50%', top: '12px', transform: `translateX(-50%) scale(${k})`, transformOrigin: 'top center', display: 'flex' });
    this.card.offsetWidth;
    this.card.style.transition = '';
    this.stars.forEach((s, i) => setTimeout(() => { if (token !== this.token) return; s.style.transition = ''; s.style.opacity = '1'; s.style.transform = 'scale(1)'; }, 250 * (i + 1)));
    // tuck into the top-right corner, smaller
    setTimeout(() => {
      if (token !== this.token || this.card.style.display === 'none') return;
      Object.assign(this.card.style, { left: `calc(100% - 12px)`, transformOrigin: 'top right', transform: `translateX(-100%) scale(${k * 0.6})` });
    }, 2800);
    setTimeout(() => { if (token === this.token) this.hide(); }, 7000);
  }
}

export class TrailChoice {
  constructor() {
    this.gui = el('div', 'position:fixed;inset:0;z-index:35;display:none;align-items:center;justify-content:center;background:rgba(8,18,28,.5);pointer-events:auto');
    this.panel = el('div', `width:440px;box-sizing:border-box;padding:18px;background:rgb(255,249,234);border:5px solid ${INK2};border-radius:22px;
      display:flex;flex-direction:column;align-items:center;gap:10px;text-align:center`);
    this.title = el('div', `font:28px/1.15 ${FONT};color:rgb(20,120,50)`);
    this.body = el('div', `font:500 17px/1.2 ${GOTHAM};color:${INK2}`);
    const btn = bg => { const b = el('button', `width:calc(100% - 20px);height:54px;border:3px solid ${INK2};border-radius:16px;background:${bg};color:${INK2};font:22px ${FONT};cursor:pointer`); this.panel.appendChild(b); return b; };
    this.panel.append(this.title, this.body);
    this.trail = btn('rgb(46,190,90)'); this.nextB = btn('rgb(255,176,40)'); this.hub = btn('rgb(120,190,255)');
    this.hub.textContent = '🏠 Return to Hub';
    this.gui.appendChild(this.panel);
    document.body.appendChild(this.gui);
    for (const t of ['pointerdown', 'touchstart', 'mousedown', 'wheel']) this.gui.addEventListener(t, e => e.stopPropagation(), { passive: true });
    const choose = c => e => { e.currentTarget.blur(); const cb = this.cb; this.hide(); cb?.(c); };
    this.trail.onclick = choose('trail'); this.nextB.onclick = choose('next'); this.hub.onclick = choose('hub');
    addEventListener('resize', () => this.fit());
  }
  fit() { this.panel.style.flex = 'none'; this.panel.style.transform = `scale(${Math.min(1, Math.max(0.55, Math.min((innerWidth - 24) / 440, (innerHeight - 20) / (this.panel.offsetHeight || 380))))})`; }
  hide() { this.gui.style.display = 'none'; this.cb = null; clearTimeout(this.timer); }

  // data = { trailDone, trailLeaves, nextDifficulty, celebrate }, delay before it shows (celebration and rating pop-ups first)
  show(data, delayMs, cb) {
    this.hide();
    const leaves = data.trailLeaves;
    this.title.textContent = data.trailDone ? '🥾 Extended Trail complete!' : '🎉 Tasks complete!';
    this.body.textContent = data.trailDone ? `+${leaves} 🍃 Leaves for finishing the trail. Where to next?`
      : `Want an extra challenge? The Extended Trail is optional. Finish it to earn +${leaves} 🍃 Leaves.`;
    this.trail.style.display = data.trailDone ? 'none' : '';
    this.trail.textContent = `🥾 Extended Trail  (+${leaves} 🍃)`;
    this.nextB.style.display = data.nextDifficulty ? '' : 'none';
    this.nextB.textContent = `▶ Next Level: ${data.nextDifficulty}`;
    this.timer = setTimeout(() => {
      this.cb = cb;
      this.gui.style.display = 'flex';
      this.fit();
      this.panel.animate([{ translate: '0 6vh' }, { translate: '0 0' }], { duration: 300, easing: 'cubic-bezier(.34,1.56,.64,1)' });
    }, delayMs);
  }
}

export class Celebration {
  constructor() {
    this.panel = el('div', 'position:fixed;inset:0;z-index:48;display:none;align-items:center;justify-content:center;background:rgba(8,18,28,.55);overflow:hidden;pointer-events:none');
    this.card = el('div', `width:90%;height:85%;max-width:470px;max-height:280px;box-sizing:border-box;padding:14px;background:rgb(255,248,232);
      border:4px solid ${INK2};border-radius:24px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2%;text-align:center;container-type:size`);
    const line = (h, text, color, font) => { const l = el('div', `height:${h}%;width:100%;display:flex;align-items:center;justify-content:center;color:${color};font:${font};line-height:1.1`, text); this.card.appendChild(l); return l; };
    line(28, '🏆', '#fff', `min(60px,22cqh) ${FONT}`);
    line(20, 'Biome Complete!', 'rgb(34,139,74)', `min(40px,15cqh) ${FONT}`);
    this.biome = line(15, '🏙️ Modern City Hero', INK2, `min(28px,11cqh) ${FONT}`);
    this.note = line(22, '', 'rgb(70,64,90)', `500 min(18px,7.5cqh) ${GOTHAM}`);
    this.confetti = el('div', 'position:absolute;inset:0;pointer-events:none');
    this.panel.append(this.card, this.confetti);
    document.body.appendChild(this.panel);
  }
  hide() { this.panel.style.display = 'none'; clearTimeout(this.timer); }

  show(mode, done) {
    this.hide();
    this.note.textContent = mode === 'choice'
      ? 'You cleared Easy, Medium and Hard! Up next: take the Extended Trail or head back to the hub.'
      : 'You cleared Easy, Medium and Hard. Heading back to the hub to pick your next adventure...';
    this.panel.style.display = 'flex';
    const colors = ['rgb(255,200,40)', 'rgb(80,200,120)', 'rgb(70,160,255)', 'rgb(255,90,140)', 'rgb(180,110,255)'];
    for (let i = 1; i <= 45; i++) {
      const p = el('div', `position:absolute;top:-5%;left:${Math.random() * 100}%;width:${6 + Math.floor(Math.random() * 6)}px;height:${10 + Math.floor(Math.random() * 7)}px;background:${colors[i % 5]}`);
      this.confetti.appendChild(p);
      const t = 1800 + Math.random() * 1600, r0 = Math.random() * 360, dx = (Math.random() - 0.5) * 20;
      p.animate([{ transform: `rotate(${r0}deg)` }, { transform: `translate(${dx}vw, 110vh) rotate(${r0 + 180 + Math.random() * 360}deg)` }],
        { duration: t, delay: Math.random() * 800, easing: 'cubic-bezier(.55,.085,.68,.53)', fill: 'both' });
      setTimeout(() => p.remove(), t + 1000);
    }
    this.timer = setTimeout(() => { this.hide(); done?.(); }, mode === 'choice' ? 5000 : 8000);
  }
}
