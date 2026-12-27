// Stage lesson card, the same as BioForce's StageLearningGui (StageLearningScript + PopupLayout + ReadAloud):
//  - pops up as the full card at every stage (Stage 1 one second after the course starts, then at each checkpoint)
//  - cream card (255,249,234 → 255,232,190), ink outline 4, corners 20, padding 10/16, 8 px between rows
//  - orange "📘 STAGE N OF 5" ribbon 230 x 36 with the 🔊 Read Aloud button beside it
//  - title (24), fact (21), "⭐ Remember this — it's on the end-of-level quiz!" (16), "✅ Got it!" (22, 48 px)
//  - pops in from 85% (0.3 s, Back out). Play keeps going while it is open, as in Roblox.
//  - 520 wide (680 on landscape screens), at most 420 tall; text shrinks (to half, never under 15 px) before it scrolls
const FONT = "'Fredoka One','Fredoka',system-ui,sans-serif";
const INK = 'rgb(28,24,48)';

function el(tag, css, text) { const d = document.createElement(tag); d.style.cssText = css; if (text != null) d.textContent = text; return d; }

// The browser's own voice stands in for Roblox's AudioTextToSpeech (Speed 0.95)
const ReadAloud = {
  speaking: false,
  clean(t) { return String(t || '').replace(/<[^>]+>/g, '').replace(/[\u{1F000}-\u{1FFFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE0F}]/gu, ' ').replace(/\s+/g, ' ').slice(0, 600); },
  speak(text, onDone) {
    if (!('speechSynthesis' in window)) return false;
    this.stop();
    const u = new SpeechSynthesisUtterance(this.clean(text));
    u.rate = 0.95;
    u.onend = u.onerror = () => { if (this.current === u) { this.speaking = false; this.current = null; onDone?.(); } };
    this.current = u; this.speaking = true;
    speechSynthesis.speak(u);
    return true;
  },
  stop() { this.speaking = false; this.current = null; if ('speechSynthesis' in window) speechSynthesis.cancel(); },
};

export class StageLesson {
  constructor(lessons) {
    this.lessons = lessons;            // StageLessons.Lessons.ModernCity
    this.open = false;
    const card = this.card = el('div', `position:fixed;left:50%;top:50%;transform:translate(-50%,-50%) scale(1);z-index:25;display:none;
      box-sizing:border-box;padding:10px 16px;border:4px solid ${INK};border-radius:20px;overflow:hidden auto;scrollbar-width:none;
      background:linear-gradient(rgb(255,255,255),rgb(255,232,190)),rgb(255,249,234);background-blend-mode:multiply;
      pointer-events:auto;flex-direction:column;align-items:center;gap:8px;--k:1`);
    const ribbonRow = el('div', 'position:relative;width:230px;height:36px;flex:none');
    this.ribbon = el('div', `width:230px;height:36px;box-sizing:border-box;border:3px solid ${INK};border-radius:18px;background:rgb(255,170,40);
      color:${INK};font:max(15px,calc(18px * var(--k))) ${FONT};display:flex;align-items:center;justify-content:center;white-space:nowrap`);
    this.speak = el('button', `position:absolute;left:240px;top:0;width:36px;height:36px;border-radius:50%;border:2.5px solid rgb(18,32,40);
      background:rgb(255,214,90);font-size:17px;line-height:1;padding:0;cursor:pointer`, '🔊');
    this.speak.setAttribute('aria-label', 'Read aloud');
    ribbonRow.append(this.ribbon, this.speak);
    this.title = el('div', `width:100%;text-align:center;color:${INK};font:max(15px,calc(24px * var(--k)))/1.15 ${FONT}`);
    this.fact = el('div', `width:100%;text-align:left;color:rgb(55,50,75);font:500 max(15px,calc(21px * var(--k)))/1.15 'Gotham',system-ui,sans-serif`);
    this.hint = el('div', `width:100%;text-align:center;color:rgb(130,80,200);font:max(15px,calc(16px * var(--k)))/1.15 ${FONT}`,
      '⭐ Remember this — it\'s on the end-of-level quiz!');
    this.ok = el('button', `width:calc(100% - 8px);min-height:48px;flex:none;border:3px solid ${INK};border-radius:14px;background:rgb(20,130,56);
      color:#fff;font:max(15px,calc(22px * var(--k))) ${FONT};cursor:pointer`, '✅ Got it!');
    card.append(ribbonRow, this.title, this.fact, this.hint, this.ok);
    document.body.appendChild(card);

    this.ok.onclick = e => { e.currentTarget.blur(); const read = this.open && performance.now() - this.shownAt >= 5000; const next = this.afterLetter; this.hide(); this.afterLetter = null; if (next) next(); else if (read) this.onRead?.(this.stage); };
    this.speak.onclick = e => {
      e.currentTarget.blur();
      if (ReadAloud.speaking) { ReadAloud.stop(); this.speak.textContent = '🔊'; return; }
      const started = ReadAloud.speak(`${this.title.textContent}. ${this.fact.textContent}`, () => { this.speak.textContent = '🔊'; });
      this.speak.textContent = started ? '⏹' : '🔇';
    };
    // keep taps on the card from turning the camera or moving the thumbstick
    for (const t of ['pointerdown', 'touchstart', 'mousedown', 'wheel']) card.addEventListener(t, e => e.stopPropagation(), { passive: true });
    addEventListener('resize', () => { if (this.open) this.fit(); });
  }

  // Remote ShowStageLearning(biome, difficulty, stage)
  show(difficulty, stage) {
    const lesson = this.lessons[difficulty]?.[stage - 1];
    if (!lesson) return;
    this.afterLetter = null; this.fill(`📘 STAGE ${stage} OF 5`, lesson.title, lesson.fact, stage);
  }

  // the card of a letter checkpoint in the HICOP obby; then() runs when it is closed with the button
  showLetter(threat, then) {
    this.fill(`🛡️ LETTER ${threat.letter}`, `${threat.letter} stands for ${threat.name}`, `Example: ${threat.example}`, null); this.afterLetter = then;
  }

  fill(ribbon, title, fact, stage) {
    ReadAloud.stop(); this.speak.textContent = '🔊';
    this.ribbon.textContent = ribbon;
    this.title.textContent = title;
    this.fact.textContent = fact;
    this.hint.textContent = stage ? '⭐ Remember this — it\'s on the end-of-level quiz!' : '⭐ It\'s on the quiz at the end!';
    this.card.scrollTop = 0;
    this.card.style.display = 'flex';
    this.open = true; this.stage = stage; this.shownAt = performance.now();
    this.fit();
    // UIScale pop-in: 0.85 → 1 over 0.3 s, Back out
    this.card.animate([{ transform: 'translate(-50%,-50%) scale(.85)' }, { transform: 'translate(-50%,-50%) scale(1)' }],
      { duration: 300, easing: 'cubic-bezier(.34,1.56,.64,1)' });
  }

  hide() {
    if (!this.open) return;
    if (ReadAloud.speaking) ReadAloud.stop();
    this.speak.textContent = '🔊';
    this.card.style.display = 'none';
    this.open = false;
  }

  // PopupLayout.refresh: width and height caps from the screen, then shrink the text (FitMinScale 0.5, steps of 0.08)
  fit() {
    const vw = innerWidth, vh = innerHeight, c = this.card;
    const maxW = vw > vh * 1.25 ? 680 : 520;
    const top = vh < 500 ? 16 : 64, bottom = vh < 500 ? 20 : 96;
    const width = Math.min(maxW, Math.max(1, vw - 24));
    let height = Math.min(420, Math.max(1, vh - top - bottom));
    c.style.width = width + 'px';
    c.style.height = 'auto';
    c.style.maxHeight = 'none';
    c.style.padding = vh < 300 ? '3px 14px' : '10px 16px'; c.style.gap = vh < 300 ? '3px' : '8px'; this.ok.style.minHeight = vh < 300 ? '42px' : '48px';
    let k = 1;
    c.style.setProperty('--k', k);
    const edge = c.offsetHeight - c.clientHeight;          // the card's own border
    while (c.scrollHeight + edge > height && k > 0.5 + 1e-3) {
      k = Math.max(0.5, k - 0.08);
      c.style.setProperty('--k', k);
    }
    // fully shrunk and still too tall: use the screen margins too (almost the whole height), then scroll
    if (c.scrollHeight + edge > height) height = Math.max(height, Math.min(vh - 8, c.scrollHeight + edge));
    c.style.maxHeight = height + 'px';
  }
}
