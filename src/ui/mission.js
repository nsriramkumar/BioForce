// The eco mission tracker, a port of BioForce's EcoActionClient (EcoActionGui, DisplayOrder 30):
//  - the mission card: cream, 440 x 132, ink outline 4, green header with the mission title and step dots,
//    the station icon, "time · Step n of 3", the step text and "👉 Walk to the <station> and press E".
//    It shows at the bottom centre, then after 2.5 s slides to the top-left corner and shrinks (max 0.72)
//  - the fact toast (420 x 84): green for a good choice, red for a decoy or the wrong station
//  - confetti when the mission is done
// In the City every mission comes after the quiz, so the "Continue to Quiz" panel is never used here.
const FONT = "'Fredoka One','Fredoka',system-ui,sans-serif";
const INK = 'rgb(28,24,48)', CREAM = 'rgb(255,249,234)', GREEN = 'rgb(20,130,56)', RED = 'rgb(212,40,44)';

function div(css, html = '') { const d = document.createElement('div'); d.style.cssText = css; d.innerHTML = html; return d; }

// device-aware action word: phones and tablets have no E key
function useWord(touch) { return touch ? 'tap the button' : 'press E'; }

export class MissionTracker {
  constructor(stations) {
    this.stations = stations;
    this.touch = matchMedia('(pointer: coarse)').matches;
    this.root = div('position:fixed;inset:0;pointer-events:none;z-index:30');
    document.body.appendChild(this.root);

    this.card = div(`position:absolute;width:440px;height:132px;background:${CREAM};border:4px solid ${INK};border-radius:18px;box-sizing:border-box;
      overflow:hidden;display:none;color:${INK};transition:none`);
    this.card.innerHTML = `
      <div style="height:34px;background:${GREEN};display:flex;align-items:center;justify-content:space-between;padding:0 10px 0 12px">
        <div class="title" style="font:19px ${FONT};color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis"></div>
        <div class="dots" style="display:flex;gap:5px;flex:none"></div></div>
      <div class="icon" style="position:absolute;left:10px;top:40px;width:56px;height:56px;display:flex;align-items:center;justify-content:center;font-size:38px"></div>
      <div class="time" style="position:absolute;left:70px;top:40px;right:10px;height:18px;font:700 15px Gotham,Montserrat,system-ui,sans-serif;color:rgb(120,100,70);white-space:nowrap"></div>
      <div class="text" style="position:absolute;left:70px;top:58px;right:10px;font:17px/1.15 ${FONT}"></div>
      <div class="hint" style="position:absolute;left:12px;top:104px;right:12px;height:24px;font:700 15px Gotham,Montserrat,system-ui,sans-serif;color:rgb(90,90,110);white-space:nowrap;overflow:hidden;text-overflow:ellipsis"></div>`;
    this.root.appendChild(this.card);

    this.toast = div(`position:absolute;width:420px;min-height:84px;border:3px solid;border-radius:16px;box-sizing:border-box;padding:6px 12px 8px;
      text-align:center;display:none;transition:none`);
    this.toast.innerHTML = `<div class="head" style="font:20px ${FONT}"></div><div class="body" style="font:500 15px/1.25 Gotham,Montserrat,system-ui,sans-serif;color:${INK};margin-top:2px"></div>`;
    this.root.appendChild(this.toast);

    this.h = 140; this.current = null; this.docked = false; this.toastToken = 0; this.dockToken = 0;
    addEventListener('resize', () => this.place());
    this.dockTimer = setInterval(() => { if (this.docked && this.card.style.display !== 'none') this.place(); }, 1000);
  }

  q(sel, root = this.card) { return root.querySelector(sel); }

  // the card's scale when not docked: the card and the message above it both fit on the screen
  freeScale(w) { return Math.min(1, Math.max(0.6, Math.min((innerWidth - 24) / w, (innerHeight - 84) / (this.h + 8 + 90)))); }
  // the card grows with its text (two to four lines), the walking hint always sits under it
  fitCard() {
    const text = this.q('.text'), hint = this.q('.hint');
    text.style.height = 'auto';
    hint.style.fontSize = ''; for (let px = 15; px >= 12 && hint.scrollWidth > hint.clientWidth + 1; px--) hint.style.fontSize = px + 'px';   // long station names
    const lines = Math.max(42, text.scrollHeight), top = 58 + lines + 5;
    hint.style.top = top + 'px'; this.h = top + 24 + 10; this.card.style.height = this.h + 'px';
  }

  // beside the left-side tiles, below anything along the top (Leaves pill, level pill, star card)
  dockSpot() {
    const dock = document.querySelector('.bf-dock')?.getBoundingClientRect();
    const x = dock && dock.width > 10 && dock.bottom > 0 ? Math.min(dock.right + 12, innerWidth * 0.45) : 12;
    let scale = Math.min(Math.max(Math.min((innerWidth * 0.4) / 440, 0.9), 0.7), 0.9);
    const w = 440 * scale;
    let y = 8;
    for (const o of document.querySelectorAll('body *')) {
      if (o === this.root || this.root.contains(o) || o.closest('.bf-billboards,.bf-dock')) continue;
      const cs = getComputedStyle(o);
      if (cs.position !== 'absolute' && cs.position !== 'fixed') continue;
      const r = o.getBoundingClientRect();
      if (!r.width || !r.height || cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity === 0) continue;
      if (r.width < innerWidth * 0.8 && r.height < innerHeight * 0.6 && r.top < 140 && r.left < x + w && r.right > x) y = Math.max(y, r.bottom + 8);
    }
    scale = Math.min(scale, Math.max(0.6, (innerHeight - y - 8) / (this.h + 8 + 90)));
    return { x, y, scale };
  }

  place(animate = false) {
    const c = this.card.style;
    if (this.docked) {
      const { x, y, scale } = this.dockSpot();
      c.transition = animate ? 'left .45s ease-out, top .45s ease-out, transform .45s ease-out' : 'none';
      c.transformOrigin = '0 0'; c.transform = `scale(${scale})`;
      c.left = x + 'px'; c.top = y + 'px';
      this.toastSpot = { x, y: y + this.h * scale + 8, scale };
    } else {
      const s = this.freeScale(440);
      c.transition = 'none'; c.transformOrigin = '50% 100%';
      c.left = (innerWidth / 2 - 220) + 'px'; c.top = (innerHeight - 72 - this.h) + 'px';
      c.transform = `scale(${s})`;
      this.toastSpot = null;
    }
    if (this.toast.style.display !== 'none') this.placeToast(false);
  }

  placeToast(animate) {
    const t = this.toast.style, spot = this.toastSpot; let free = 150;
    t.transition = 'none';
    if (spot) {
      t.transformOrigin = '0 0'; t.transform = `scale(${spot.scale})`; t.left = spot.x + 'px';
      t.top = (animate ? spot.y - 20 : spot.y) + 'px';
    } else {
      const s = this.freeScale(420), above = innerHeight - 72 - this.h * s - 8 - this.toast.offsetHeight * s;   // never over the card
      free = this.card.style.display === 'none' ? Math.min(150, innerHeight - this.toast.offsetHeight * s - 12) : Math.max(6, Math.min(150, above));
      t.transformOrigin = '50% 0'; t.transform = `scale(${s})`; t.left = (innerWidth / 2 - 210) + 'px';
      t.top = (animate ? free - 30 : free) + 'px';
    }
    if (animate) {
      void this.toast.offsetWidth;
      t.transition = 'top .3s cubic-bezier(.34,1.56,.64,1)';   // EasingStyle.Back
      t.top = (spot ? spot.y : free) + 'px';
    }
  }

  showToast(head, body, good) {
    const my = ++this.toastToken, t = this.toast;
    t.style.background = good ? 'rgb(225,255,228)' : 'rgb(255,232,226)';
    t.style.borderColor = good ? 'rgb(30,140,60)' : RED;
    this.q('.head', t).style.color = good ? 'rgb(20,110,45)' : 'rgb(170,40,40)';
    this.q('.head', t).textContent = head; this.q('.body', t).textContent = body || '';
    t.style.display = 'block';
    this.placeToast(true);
    setTimeout(() => { if (this.toastToken === my) t.style.display = 'none'; }, good ? 5000 : 3500);
  }

  showCard(visible) {
    const was = this.card.style.display !== 'none';
    this.card.style.display = visible ? 'block' : 'none';
    if (!visible) return;
    if (!was && !this.docked) {
      this.place();
      const my = ++this.dockToken;
      setTimeout(() => { if (this.dockToken === my && this.card.style.display !== 'none' && !this.docked) { this.docked = true; this.place(true); } }, 2500);
    } else this.place();
  }

  render() {
    const cur = this.current;
    if (!cur) { this.showCard(false); return; }
    const m = cur.mission;
    this.q('.title').textContent = `${m.icon || '🌍'} ${m.title}`;
    this.q('.dots').innerHTML = m.steps.map((_, i) => {
      const n = i + 1, col = n < cur.step ? '#fff' : n === cur.step ? 'rgb(255,220,60)' : 'rgb(30,120,60)';
      return `<div style="width:14px;height:14px;border-radius:7px;background:${col}"></div>`;
    }).join('');
    const step = m.steps[cur.step - 1];
    if (step) {
      const def = this.stations[step.station];
      this.q('.icon').textContent = def?.icon || '⭐';
      this.q('.time').textContent = `${step.time || ''}  ·  Step ${cur.step} of ${m.steps.length}`;
      this.q('.text').textContent = step.text;
      const hint = this.q('.hint');
      hint.textContent = `👉 Walk to the ${def?.title || 'station'} and ${useWord(this.touch)}`;
      hint.style.color = 'rgb(90,90,110)';
      this.card.style.borderColor = INK;
    }
    this.card.style.display = this.card.style.display === 'none' ? (this.card.style.visibility = 'hidden', 'block') : 'block'; this.fitCard();
    if (this.card.style.visibility === 'hidden') { this.card.style.display = 'none'; this.card.style.visibility = ''; }
    this.showCard(true);
  }

  // "actionStart" with afterQuiz = true
  start(runId, mission, difficulty) {
    this.current = { runId, mission, step: 1, difficulty };
    this.showToast(`${mission.icon || '🌍'} ${mission.title}!`, 'Quiz passed! Put what you learned into practice. Visit the highlighted stations in order.', true);
    this.render();
  }

  // "actionStep"
  step(stepIndex, stationKey, done) {
    const cur = this.current; if (!cur) return;
    const step = cur.mission.steps[stepIndex - 1], def = this.stations[stationKey];
    cur.step = stepIndex + 1;
    this.showToast(`🎉 Nice! ${def ? def.correct : 'Done'}!`, step ? step.fact : '', true);
    if (done) {
      this.showCard(false);
      this.confetti();
      // tasks after the quiz pay at once; go straight on to the Extended Trail choice popup
      this.showToast(`🌟 Mission complete! +${cur.mission.reward || 10} 🍃`, `You finished the ${cur.mission.title}. Small actions every day add up!`, true);
    } else this.render();
  }

  // "actionHint": a decoy, or a station that is not this step's
  hint(stepIndex, kind) {
    const cur = this.current; if (!cur) return;
    const step = cur.mission.steps[stepIndex - 1];
    const hint = this.q('.hint');
    if (kind === 'decoy') {
      this.showToast('🤔 Hmm, not the eco way!', step ? step.hint : 'Try the other choice.', false);
      hint.textContent = `🔁 Try again: ${useWord(this.touch)} for the eco choice`;
    } else {
      const def = step && this.stations[step.station];
      this.showToast('👀 Not this one yet!', `Your next job is at the ${def ? `${def.icon} ${def.title}` : 'glowing station'}.`, false);
    }
    hint.style.color = RED;
    this.card.style.borderColor = RED;
    const run = cur.runId;
    setTimeout(() => { if (this.current?.runId === run) this.card.style.borderColor = INK; }, 1500);
  }

  // a new run, the hub or level select: clear everything
  clear() {
    this.current = null; this.toastToken++;
    this.toast.style.display = 'none';
    this.showCard(false);
    this.docked = false; this.dockToken++;
  }

  confetti() {
    for (let i = 0; i < 40; i++) {
      const s = 8 + Math.random() * 6, f = div(`position:absolute;left:${Math.random() * 100}%;top:-20px;width:${s}px;height:${s}px;
        background:hsl(${Math.random() * 360},90%,55%);transform:rotate(${Math.random() * 90}deg)`);
      this.root.appendChild(f);
      const dur = 1500 + Math.random() * 1300;
      f.animate([{ transform: f.style.transform, top: '-20px' },
        { transform: `translateX(${(Math.random() - 0.5) * 20}vw) rotate(${180 + Math.random() * 360}deg)`, top: 'calc(100% + 30px)' }],
        { duration: dur, easing: 'cubic-bezier(.55,0,1,.45)', fill: 'forwards' }).onfinish = () => f.remove();
    }
  }
}
