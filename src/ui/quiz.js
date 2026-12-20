// End-of-course quiz, the same as BioForce's BiomeQuizScript (client) and QuizAttempt (grading):
//  - City theme: blue gradient card (60,110,210 → 28,40,100), ink outline 4
//  - header "Q1 of 5 · 🏙 Modern City Easy" with five progress dots (gold = current, green ✓, red X)
//  - question card with 🔊 Read Aloud (reads the question and the four choices)
//  - four coloured answers A–D (purple, blue, orange, pink); a 2 × 2 grid when the card is at least 460 wide
//  - after an answer: the right one turns green, a wrong pick red, the rest hide; "🎉 Correct!" / "🤔 Not quite." + why
//  - results: score, Leaves line (25 per right answer; a Restart Quiz only pays the extra right answers),
//    then one review page per missed question; a failed first quiz offers Restart Quiz or Restart Level,
//    a failed second quiz goes back to the level start
//  - the card fits the screen: 560 wide (860 on landscape), text shrinks to half before it would scroll
const FONT = "'Fredoka One','Fredoka',system-ui,sans-serif";
const INK = 'rgb(20,32,40)';
const GREEN = 'rgb(40,200,70)', RED = 'rgb(235,60,60)';
const OPTION_COLORS = [[140, 90, 235], [45, 140, 240], [255, 145, 40], [235, 80, 160]];
const BADGES = ['A', 'B', 'C', 'D'];
const PASS_SCORE = 4;                                       // GameConfig.QuizPassScore
const rgb = c => `rgb(${c[0]},${c[1]},${c[2]})`;
const lighter = c => rgb(c.map(v => Math.round(v + (255 - v) * 0.22)));
const STROKE = (w, a = 1) => `-webkit-text-stroke:${w}px rgba(20,32,40,${a});paint-order:stroke fill`;

function el(tag, css, text) { const d = document.createElement(tag); d.style.cssText = css; if (text != null) d.textContent = text; return d; }

const speech = {
  speaking: false,
  speak(text, done) {
    if (!('speechSynthesis' in window)) return false;
    this.stop();
    const u = new SpeechSynthesisUtterance(String(text).replace(/[\u{1F000}-\u{1FFFF}\u{2600}-\u{27BF}\u{FE0F}]/gu, ' ').replace(/\s+/g, ' ').slice(0, 600));
    u.rate = 0.95;
    u.onend = u.onerror = () => { if (this.u === u) { this.speaking = false; this.u = null; done?.(); } };
    this.u = u; this.speaking = true; speechSynthesis.speak(u);
    return true;
  },
  stop() { this.speaking = false; this.u = null; if ('speechSynthesis' in window) speechSynthesis.cancel(); },
};

export class Quiz {
  constructor() {
    this.open = false;
    this.shade = el('div', 'position:fixed;inset:0;z-index:50;display:none;pointer-events:none');
    const m = this.main = el('div', `position:fixed;left:50%;top:50%;z-index:50;transform:translate(-50%,-50%);box-sizing:border-box;
      padding:10px 14px 12px;border:4px solid ${INK};border-radius:12px;background:linear-gradient(rgb(60,110,210),rgb(28,40,100));
      display:flex;flex-direction:column;align-items:center;gap:6px;overflow:hidden auto;scrollbar-width:none;pointer-events:auto;--k:1;
      transition:border-color .15s`);
    // header with the progress dots on the right
    this.progressRow = el('div', 'position:relative;width:calc(100% - 8px);min-height:28px;display:flex;align-items:center');
    this.progress = el('div', `flex:1;min-width:0;padding-right:128px;color:#fff;font:max(15px,calc(22px * var(--k)))/1.15 ${FONT};${STROKE(1, .8)};
      white-space:nowrap;overflow:hidden;text-overflow:ellipsis`);
    this.dotsEl = el('div', 'position:absolute;right:0;top:50%;transform:translateY(-50%);display:flex;gap:7px');
    this.dots = [1, 2, 3, 4, 5].map(() => {
      const d = el('div', `width:18px;height:18px;box-sizing:border-box;border:2.5px solid ${INK};border-radius:50%;background:rgba(255,255,255,.45);
        color:#fff;font:12px/13px ${FONT};text-align:center;transition:transform .35s cubic-bezier(.34,1.56,.64,1)`);
      this.dotsEl.appendChild(d); return d;
    });
    this.progressRow.append(this.progress, this.dotsEl);
    // question card
    this.qCard = el('div', `position:relative;width:calc(100% - 8px);box-sizing:border-box;padding:8px 50px 8px 12px;background:rgb(255,252,235);
      border:3px solid ${INK};border-radius:14px;color:${INK};font:max(15px,calc(23px * var(--k)))/1.15 ${FONT}`);
    this.qText = el('div', '');
    this.speak = el('button', `position:absolute;right:6px;top:50%;transform:translateY(-50%);width:36px;height:36px;border-radius:50%;
      border:2.5px solid ${INK};background:rgb(255,214,90);font-size:17px;line-height:1;padding:0;cursor:pointer`, '🔊');
    this.speak.setAttribute('aria-label', 'Read aloud');
    this.qCard.append(this.qText, this.speak);
    // answers
    this.answersEl = el('div', 'width:100%;display:grid;gap:6px 8px');
    this.answers = OPTION_COLORS.map((c, i) => {
      const b = el('button', `position:relative;min-height:calc(36px * var(--k));box-sizing:border-box;margin:0 4px;padding:5px 12px 5px 46px;
        border:3px solid ${INK};border-radius:14px;background:${rgb(c)};color:#fff;text-align:left;cursor:pointer;
        font:max(15px,calc(19px * var(--k)))/1.15 ${FONT};${STROKE(1, .65)};transition:transform .08s`);
      const badge = el('span', `position:absolute;left:8px;top:50%;transform:translateY(-50%);width:28px;height:28px;box-sizing:border-box;
        border:2.5px solid ${INK};border-radius:50%;background:#fff;color:${rgb(c)};font:17px/23px ${FONT};text-align:center;-webkit-text-stroke:0`, BADGES[i]);
      const text = el('span', '');
      b.append(badge, text);
      b.onmouseenter = () => { if (b.dataset.active === '1') b.style.background = lighter(c); };
      b.onmouseleave = () => { if (b.dataset.active === '1') b.style.background = rgb(c); };
      b.onpointerdown = () => { if (b.dataset.active === '1') b.style.transform = 'scale(.96)'; };
      b.onpointerup = b.onpointerleave = () => { b.style.transform = ''; };
      b.onclick = e => { e.currentTarget.blur(); this.choose(this.displayOptions[i]); };
      this.answersEl.appendChild(b);
      return { b, badge, text, color: c };
    });
    this.feedback = el('div', `display:none;width:calc(100% - 8px);box-sizing:border-box;padding:8px 10px;border-radius:12px;white-space:pre-wrap;
      font:max(15px,calc(17px * var(--k)))/1.15 ${FONT}`);
    this.next = el('button', `display:none;width:60%;min-height:40px;padding:6px 12px;border:3px solid ${INK};border-radius:16px;background:rgb(255,190,50);
      color:#fff;font:max(15px,calc(22px * var(--k)))/1.15 ${FONT};${STROKE(1.2)};cursor:pointer`);
    this.failRow = el('div', 'display:none;width:92%;gap:12px;justify-content:center');
    const failBtn = (text, bg) => { const b = this.next.cloneNode(); b.textContent = text; b.style.cssText += `;display:block;flex:1;width:auto;min-height:48px;background:${bg}`; this.failRow.appendChild(b); return b; };
    this.restartQuiz = failBtn('Restart Quiz', 'rgb(255,190,50)');
    this.restartLevel = failBtn('Restart Level', 'rgb(90,160,255)');
    m.append(this.progressRow, this.qCard, this.answersEl, this.feedback, this.next, this.failRow);
    document.body.append(this.shade, m);
    m.style.display = 'none';
    for (const t of ['pointerdown', 'touchstart', 'mousedown', 'wheel']) m.addEventListener(t, e => e.stopPropagation(), { passive: true });

    this.next.onclick = e => { e.currentTarget.blur(); this.nextQuestion(); };
    this.restartQuiz.onclick = e => { e.currentTarget.blur(); this.finishWith('quiz'); };
    this.restartLevel.onclick = e => { e.currentTarget.blur(); this.finishWith('level'); };
    this.speak.onclick = e => {
      e.currentTarget.blur();
      if (speech.speaking) { speech.stop(); this.speak.textContent = '🔊'; return; }
      const parts = [this.qText.textContent];
      this.answers.forEach((a, i) => { if (a.b.style.display !== 'none' && a.text.textContent) parts.push(`${BADGES[i]}. ${a.text.textContent}`); });
      const ok = speech.speak(parts.join('. '), () => { this.speak.textContent = '🔊'; });
      this.speak.textContent = ok ? '⏹' : '🔇';
    };
    addEventListener('resize', () => { if (this.open) this.fit(); });
  }

  // StartBiomeQuiz: attempt = { difficulty, questions, canRetry, retry, paidScore, leavesPerQuestion }
  start(attempt, onFinished) {
    this.attempt = attempt; this.onFinished = onFinished;
    this.current = 1; this.score = 0; this.missed = []; this.pages = []; this.reviewIndex = 0; this.results = false;
    this.heading = `Modern City ${attempt.difficulty} Quiz`;
    this.open = true;
    this.main.style.display = 'flex';
    this.showQuestion();
    this.main.animate([{ transform: 'translate(-50%,-50%) scale(.6)' }, { transform: 'translate(-50%,-50%) scale(1)' }], { duration: 450, easing: 'cubic-bezier(.34,1.56,.64,1)' });
  }

  close() { speech.stop(); this.speak.textContent = '🔊'; this.open = false; this.attempt = null; this.main.style.display = 'none'; this.failRow.style.display = 'none'; }

  setDot(i, state) {
    const d = this.dots[i - 1];
    const set = (bg, text, from, to) => { d.style.background = bg; d.textContent = text; d.style.transition = 'none'; d.style.transform = `scale(${from})`; d.offsetWidth; d.style.transition = ''; d.style.transform = `scale(${to})`; };
    if (state === 'current') set('rgb(255,220,70)', String(i), 0.6, 1.25);
    else if (state === 'right') set(GREEN, '✓', 1.6, 1);
    else if (state === 'wrong') set(RED, 'X', 1.6, 1);
    else { d.style.background = 'rgba(255,255,255,.45)'; d.textContent = ''; d.style.transform = 'scale(1)'; }
  }

  setFeedback(text, color, bg) {
    this.feedback.textContent = text;
    this.feedback.style.display = text ? 'block' : 'none';
    if (color) this.feedback.style.color = color;
    this.feedback.style.background = bg || 'transparent';
  }

  showQuestion() {
    speech.stop(); this.speak.textContent = '🔊';
    this.answered = false; this.results = false;
    const q = this.attempt.questions[this.current - 1];
    this.progress.textContent = `Q${this.current} of 5 · 🏙 ${this.heading.replace(/ Quiz$/, '')}`;
    for (let d = 1; d <= 5; d++) if (d === this.current) this.setDot(d, 'current'); else if (d > this.current) this.setDot(d, 'none');
    this.qText.textContent = q.question;
    // the client shows the choices in its own random order (displayOptions)
    this.displayOptions = [1, 2, 3, 4];
    for (let i = 4; i >= 2; i--) { const j = 1 + Math.floor(Math.random() * i); [this.displayOptions[i - 1], this.displayOptions[j - 1]] = [this.displayOptions[j - 1], this.displayOptions[i - 1]]; }
    this.answers.forEach((a, i) => {
      a.text.textContent = q.options[this.displayOptions[i] - 1];
      a.b.style.background = rgb(a.color); a.b.style.display = 'block'; a.badge.style.display = ''; a.b.dataset.active = '1'; a.b.style.paddingLeft = '46px';
    });
    this.setFeedback('');
    this.failRow.style.display = 'none';
    this.next.style.display = 'none';
    this.main.scrollTop = 0;
    this.fit();
  }

  // SubmitQuizAnswer → QuizAttempt.answer → QuizAnswerResult
  choose(option) {
    if (!this.attempt || this.answered || this.results || !this.displayOptions.includes(option)) return;
    this.answered = true;
    const q = this.attempt.questions[this.current - 1];
    const correct = option === q.correctIndex;
    if (correct) this.score++;
    let selectedText, correctText;
    this.answers.forEach((a, i) => {
      const from = this.displayOptions[i], text = q.options[from - 1];
      const sel = from === option, right = from === q.correctIndex;
      if (sel) selectedText = text;
      if (right) correctText = text;
      a.b.dataset.active = '0'; a.b.style.transform = '';
      a.text.textContent = (sel && right ? 'Your choice · Correct answer: ' : sel ? 'Your choice: ' : right ? 'Correct answer: ' : '') + text;
      if (right) a.b.style.background = GREEN; else if (sel) a.b.style.background = RED; else a.b.style.display = 'none';
      a.badge.style.display = 'none'; a.b.style.paddingLeft = '12px';
    });
    if (!correct) this.missed.push({ n: this.current, question: q.question, selectedText: selectedText || 'No answer', correctText: correctText || 'Unavailable', explanation: q.explanation || 'Review this idea before continuing.' });
    this.setDot(this.current, correct ? 'right' : 'wrong');
    this.burst(correct);
    this.setFeedback((correct ? '🎉 Correct! ' : '🤔 Not quite. ') + (q.explanation || ''), correct ? 'rgb(20,120,40)' : 'rgb(180,30,30)', correct ? 'rgb(225,255,225)' : 'rgb(255,228,228)');
    this.next.textContent = this.current < 5 ? 'Next Question' : 'See Results';
    this.next.style.display = 'block';
    this.fit();
  }

  showResults() {
    this.results = true;
    const a = this.attempt, score = this.score;
    this.failed = score < PASS_SCORE;
    this.progress.textContent = this.heading + (this.failed ? ' · Not passed yet' : ' · Passed!');
    this.qText.textContent = this.failed ? `You scored ${score} out of 5. You need ${PASS_SCORE} to pass.` : `You scored ${score} out of 5!`;
    for (const x of this.answers) x.b.style.display = 'none';
    this.pages = []; this.reviewIndex = 0;
    if (this.failed) this.pages.push(a.canRetry
      ? `You need at least ${PASS_SCORE} out of 5 to pass. Look over what you missed. Then restart the quiz with new questions, or restart the level.`
      : `You need at least ${PASS_SCORE} out of 5 to pass. That was your second try, so look over what you missed, then you will replay this level from the start.`);
    const quizLeaves = Math.max(0, score - (a.paidScore || 0)) * a.leavesPerQuestion, taskLeaves = a.taskLeaves || 0;
    let leavesLine = a.paidScore != null
      ? `🍃 +${quizLeaves + taskLeaves} Leaves  ·  ${Math.max(0, score - a.paidScore)} more right than your first try`
      : `🍃 +${quizLeaves + taskLeaves} Leaves  ·  Quiz ${score} × ${a.leavesPerQuestion} = ${quizLeaves}`;
    leavesLine += (taskLeaves > 0 ? `  ·  Eco tasks +${taskLeaves}` : '') + '\n\n';
    if (this.missed.length === 0) this.pages.push(leavesLine + 'Great work! You can continue when you are ready.');
    else this.missed.forEach((m, i) => this.pages.push(`Missed idea ${i + 1}/${this.missed.length}\n\nQuestion ${m.n}: ${m.question}\n\nYour answer: ${m.selectedText}\nCorrect answer: ${m.correctText}\n\n${m.explanation}`));
    if (this.missed.length > 0) this.pages[0] = leavesLine + this.pages[0];
    this.setFeedback(this.pages[0], INK, 'rgb(255,252,235)');
    if (!this.failed) this.burst(true);
    this.next.textContent = this.pages.length > 1 ? 'Next Review' : this.finishText();
    this.next.style.display = 'block';
    if (this.failed && a.canRetry && this.pages.length <= 1) this.showFailChoice();
    this.main.scrollTop = 0;
    this.fit();
  }

  finishText() { return this.failed ? 'Restart Level' : 'Finish'; }
  showFailChoice() { this.failRow.style.display = 'flex'; this.next.style.display = 'none'; this.fit(); }

  nextQuestion() {
    if (!this.attempt || !this.answered) return;
    if (this.results) {
      if (this.reviewIndex < this.pages.length - 1) {
        this.reviewIndex++;
        this.main.scrollTop = 0;
        this.setFeedback(this.pages[this.reviewIndex], INK, 'rgb(255,252,235)');
        this.next.textContent = this.reviewIndex < this.pages.length - 1 ? 'Next Review' : this.finishText();
        if (this.failed && this.attempt.canRetry && this.reviewIndex >= this.pages.length - 1) this.showFailChoice();
        this.fit();
        return;
      }
      this.finishWith(undefined);
    } else if (this.current < 5) { this.current++; this.showQuestion(); }
    else this.showResults();
  }

  // BiomeQuizFinished(id, choice)
  finishWith(choice) {
    if (!this.attempt || !this.results) return;
    const score = this.score, done = this.onFinished;
    this.close();
    done?.(score, choice);
  }

  burst(good) {
    if (good) {
      const icons = ['🎉', '⭐', '🍃', '✨', '🌟'], n = 16;
      for (let k = 1; k <= n; k++) {
        const l = el('div', `position:fixed;left:50%;top:50%;z-index:55;pointer-events:none;font-size:${24 + Math.floor(Math.random() * 17)}px;transform:translate(-50%,-50%)`, icons[Math.floor(Math.random() * icons.length)]);
        document.body.appendChild(l);
        const ang = (k * (360 / n) + (Math.random() * 20 - 10)) * Math.PI / 180, r = 160 + Math.random() * 140;
        l.animate([{ transform: 'translate(-50%,-50%)', opacity: 1 },
          { transform: `translate(calc(-50% + ${Math.cos(ang) * r}px),calc(-50% + ${Math.sin(ang) * r}px)) rotate(${Math.random() * 360 - 180}deg)`, opacity: 0 }],
          { duration: 900, easing: 'cubic-bezier(.17,.84,.44,1)' });
        setTimeout(() => l.remove(), 1000);
      }
    }
    this.main.animate([{ transform: `translate(-50%,-50%) scale(${good ? 1.04 : 0.97})` }, { transform: 'translate(-50%,-50%) scale(1)' }], { duration: 350, easing: 'cubic-bezier(.34,1.56,.64,1)' });
    this.main.style.borderColor = good ? GREEN : RED;
    clearTimeout(this.flashT);
    this.flashT = setTimeout(() => { this.main.style.borderColor = INK; }, 600);
  }

  // PopupLayout with WideMaxWidth 860 and FitMinScale 0.5, and the answers' 2 × 2 grid from 460 px wide
  fit() {
    const vw = innerWidth, vh = innerHeight, m = this.main;
    const maxW = vw > vh * 1.25 ? 860 : 560;
    const top = vh < 500 ? 16 : 64, bottom = vh < 500 ? 20 : 96;
    const width = Math.min(maxW, Math.max(1, vw - 24));
    let height = Math.min(640, Math.max(1, vh - top - bottom));
    m.style.width = width + 'px';
    m.style.maxHeight = 'none';
    const grid = width - 28 >= 460;
    this.answersEl.style.gridTemplateColumns = grid ? '1fr 1fr' : '1fr';
    this.answersEl.style.gridAutoRows = grid ? '1fr' : 'auto';    // every tile the same height
    let k = 1;
    m.style.setProperty('--k', k);
    while (m.scrollHeight > height + 1 && k > 0.5 + 1e-3) { k = Math.max(0.5, k - 0.08); m.style.setProperty('--k', k); }
    if (m.scrollHeight > height + 1) height = Math.max(height, Math.min(vh - 12, m.scrollHeight));
    m.style.maxHeight = height + 'px';
  }
}
