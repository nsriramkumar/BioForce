// End-of-course quiz, the same as BioForce's BiomeQuizScript (client) and QuizAttempt (grading):
//  - City theme: blue gradient card (60,110,210 → 28,40,100), ink outline 4
//  - header "Q1 of 5 · 🏙️ Modern City Easy" with five progress dots (gold = current, green ✓, red X)
//  - question card with 🔊 Read Aloud (reads the question and the four choices)
//  - four coloured answers A–D (purple, blue, orange, pink); a 2 × 2 grid when the card is at least 460 wide
//  - after an answer: the right one turns green, a wrong pick red, the rest hide; "🎉 Correct!" / "🤔 Not quite." + why
//  - then a reflection (10 seconds to stop and think, then 4 choices without a wrong answer) and, once per visit,
//    a real-life mission to pick ("Not now" skips it)
//  - results: score, Leaves line (25 per right answer; a Restart Quiz only pays the extra right answers),
//    then one review page per missed question; a failed first quiz offers Restart Quiz or Restart Level,
//    a failed second quiz goes back to the level start
//  - the card fits the screen: 560 wide (860 on landscape), text shrinks to half before it would scroll
import { Save } from '../game/save.js';
const FONT = "'Fredoka One','Fredoka',system-ui,sans-serif";
const INK = 'rgb(20,32,40)';
const GREEN = 'rgb(20,130,56)', RED = 'rgb(212,40,44)';   // deep enough for white letters without an outline
const OPTION_COLORS = [[124, 70, 222], [24, 108, 214], [196, 84, 0], [206, 44, 126]];
const BADGES = ['A', 'B', 'C', 'D'];
const GOLD = 'rgb(255,190,50)', GREY = 'rgb(95,105,125)';
const MISSION_ICONS = { share: '💬', habitat: '🌱', watch: '🔍', cleanup: '🧹', save: '💡', volunteer: '🤝', speak: '✉️' };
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
  constructor(reflections, missions) {
    this.reflections = reflections; this.missions = missions;
    this.open = false;
    this.shade = el('div', 'position:fixed;inset:0;z-index:50;display:none;pointer-events:none');
    const m = this.main = el('div', `position:fixed;left:50%;top:50%;z-index:50;transform:translate(-50%,-50%);box-sizing:border-box;
      padding:10px 14px 12px;border:4px solid ${INK};border-radius:12px;background:linear-gradient(rgb(60,110,210),rgb(28,40,100));
      display:flex;flex-direction:column;align-items:center;gap:6px;overflow:hidden auto;scrollbar-width:none;pointer-events:auto;--k:1;
      transition:border-color .15s`);
    // header with the progress dots on the right
    this.progressRow = el('div', 'position:relative;width:calc(100% - 8px);min-height:28px;display:flex;align-items:center');
    this.progress = el('div', `flex:1;min-width:0;padding-right:128px;color:#fff;font:calc(max(var(--m,15px),22px * var(--k)) * var(--tk,1))/1.15 ${FONT};${STROKE(1, .8)};
      white-space:nowrap;overflow:hidden;text-overflow:ellipsis`);
    this.dotsEl = el('div', 'position:absolute;right:0;top:50%;transform:translateY(-50%);display:flex;gap:7px');
    this.dots = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(() => {
      const d = el('div', `width:18px;height:18px;box-sizing:border-box;border:2.5px solid ${INK};border-radius:50%;background:rgba(255,255,255,.45);
        color:#fff;font:12px/13px ${FONT};text-align:center;transition:transform .35s cubic-bezier(.34,1.56,.64,1)`);
      this.dotsEl.appendChild(d); return d;
    });
    this.progressRow.append(this.progress, this.dotsEl);
    // question card
    this.qCard = el('div', `position:relative;width:calc(100% - 8px);box-sizing:border-box;padding:8px 50px 8px 12px;background:rgb(255,252,235);
      border:3px solid ${INK};border-radius:14px;color:${INK};font:max(var(--m,15px),calc(23px * var(--k)))/1.15 ${FONT}`);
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
        font:max(var(--m,15px),calc(19px * var(--k)))/1.15 ${FONT};${STROKE(1, .65)};transition:transform .08s`);
      const badge = el('span', `position:absolute;left:8px;top:50%;transform:translateY(-50%);width:28px;height:28px;box-sizing:border-box;
        border:2.5px solid ${INK};border-radius:50%;background:#fff;color:${INK};font:17px/23px ${FONT};text-align:center;-webkit-text-stroke:0`, BADGES[i]);
      const text = el('span', '');
      b.append(badge, text);
      b.onmouseenter = () => { if (b.dataset.active === '1') b.style.background = lighter(c); };
      b.onmouseleave = () => { if (b.dataset.active === '1') b.style.background = rgb(c); };
      b.onpointerdown = () => { if (b.dataset.active === '1') b.style.transform = 'scale(.96)'; };
      b.onpointerup = b.onpointerleave = () => { b.style.transform = ''; };
      b.onclick = e => { e.currentTarget.blur(); this.tap(i); };
      this.answersEl.appendChild(b);
      return { b, badge, text, color: c };
    });
    this.feedback = el('div', `display:none;width:calc(100% - 8px);box-sizing:border-box;padding:8px 10px;border-radius:12px;white-space:pre-wrap;
      font:max(var(--m,15px),calc(17px * var(--k)))/1.15 ${FONT}`);
    this.next = el('button', `display:none;width:60%;min-height:40px;padding:6px 12px;border:3px solid ${INK};border-radius:16px;background:rgb(255,190,50);
      color:#fff;font:max(var(--m,15px),calc(22px * var(--k)))/1.15 ${FONT};${STROKE(1.2)};cursor:pointer`);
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
      if (this.thinking) parts.push(this.reflection.think);
      this.answers.forEach((a, i) => { if (a.b.style.display !== 'none' && a.text.textContent) parts.push(`${BADGES[i]}. ${a.text.textContent}`); });
      const ok = speech.speak(parts.join('. '), () => { this.speak.textContent = '🔊'; });
      this.speak.textContent = ok ? '⏹' : '🔇';
    };
    addEventListener('resize', () => { if (this.open) this.fit(); });
  }

  // StartBiomeQuiz: attempt = { difficulty, questions, canRetry, retry, paidScore, leavesPerQuestion, completionLeaves, onAnswer }
  start(attempt, onFinished) {
    this.attempt = attempt; this.onFinished = onFinished;
    this.current = 1; this.score = 0; this.rights = {}; this.reflection = this.missionList = null; this.stopThinking(); this.missed = []; this.pages = []; this.reviewIndex = 0; this.results = false;
    this.heading = attempt.title || `Modern City ${attempt.difficulty} Quiz`; this.icon = attempt.icon || '🏙️';
    this.total = attempt.questions.length; this.pass = attempt.passScore || PASS_SCORE;          // the HICOP obby asks 10 and passes with 8
    this.main.style.background = attempt.hicop ? 'linear-gradient(rgb(12,124,104),rgb(14,58,74))' : 'linear-gradient(rgb(60,110,210),rgb(28,40,100))';
    this.dots.forEach((d, i) => { d.hidden = i >= this.total; d.style.display = i < this.total ? '' : 'none'; });
    this.open = true;
    this.main.style.display = 'flex';
    this.showQuestion();
    this.main.animate([{ transform: 'translate(-50%,-50%) scale(.6)' }, { transform: 'translate(-50%,-50%) scale(1)' }], { duration: 450, easing: 'cubic-bezier(.34,1.56,.64,1)' });
  }

  close() { this.stopThinking(); this.reflection = this.missionList = null; speech.stop(); this.speak.textContent = '🔊'; this.open = false; this.attempt = null; this.main.style.display = 'none'; this.failRow.style.display = 'none'; }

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
    this.progress.textContent = `Q${this.current} of ${this.total} · ${this.icon} ${this.heading.replace(/ Quiz$/, '')}`;
    for (let d = 1; d <= this.total; d++) if (d === this.current) this.setDot(d, 'current'); else if (d > this.current) this.setDot(d, 'none');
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
    this.rights[q.stage] = correct;
    this.attempt.onAnswer?.(this.score, this.current === this.total);  // right answers are paid at once, the level with a pass
    let selectedText, correctText;
    this.answers.forEach((a, i) => {
      const from = this.displayOptions[i], text = q.options[from - 1];
      const sel = from === option, right = from === q.correctIndex;
      if (sel) selectedText = text;
      if (right) correctText = text;
      a.b.dataset.active = '0'; a.b.style.transform = '';
      a.text.textContent = (sel && right ? '✅ ' : sel ? '👉 Your answer: ' : right ? '✅ Right answer: ' : '') + text;
      if (right) a.b.style.background = GREEN; else if (sel) a.b.style.background = RED; else a.b.style.display = 'none';
      a.badge.style.display = 'none'; a.b.style.paddingLeft = '12px';
    });
    if (!correct) this.missed.push({ n: this.current, question: q.question, selectedText: selectedText || 'No answer', correctText: correctText || 'Unavailable', explanation: q.explanation || 'Review this idea before continuing.' });
    this.setDot(this.current, correct ? 'right' : 'wrong');
    this.burst(correct);
    this.setFeedback((correct ? '🎉 Correct!' : '🤔 Not quite.') + (q.explanation ? '\n💡 ' + q.explanation : ''), correct ? 'rgb(20,120,40)' : 'rgb(180,30,30)', correct ? 'rgb(225,255,225)' : 'rgb(255,228,228)');
    this.next.textContent = this.current < this.total ? 'Next Question' : 'See Results';
    this.next.style.display = 'block';
    this.fit();
  }

  showResults() {
    this.results = true;
    const a = this.attempt, score = this.score;
    this.failed = score < this.pass;
    this.progress.textContent = this.heading + (this.failed ? ' · Not passed yet' : ' · Passed!');
    this.qText.textContent = this.failed ? `You scored ${score} out of ${this.total}. You need ${this.pass} to pass.` : `You scored ${score} out of ${this.total}!`;
    for (const x of this.answers) x.b.style.display = 'none';
    this.pages = []; this.reviewIndex = 0;
    if (this.failed) this.pages.push(a.hicop ? "Let's look at what you missed. You can play the obby again any time! 💪" : a.canRetry
      ? "Let's look at what you missed. Then you can try again! 💪"
      : "Let's look at what you missed. Then you'll play this level again. 💪");
    // the Leaves for finishing the level and for the eco tasks come only with a passed quiz
    const quizLeaves = Math.max(0, score - (a.paidScore || 0)) * a.leavesPerQuestion;
    const levelLeaves = a.completionLeaves || 0, taskLeaves = this.failed ? 0 : a.taskLeaves || 0;
    let leavesLine = `🍃 +${quizLeaves + taskLeaves + (this.failed ? 0 : levelLeaves)} Leaves`;
    if (!this.failed && levelLeaves > 0) leavesLine += a.hicop ? `  ·  Obby +${levelLeaves}` : `  ·  Level +${levelLeaves}`;
    leavesLine += a.paidScore != null ? `  ·  ${Math.max(0, score - a.paidScore)} more right than before` : `  ·  Quiz +${quizLeaves}`;
    if (taskLeaves > 0) leavesLine += `  ·  Eco tasks +${taskLeaves}`;
    if (this.failed) {   // say what was paid, so it is not taken for the Leaves for finishing the level
      if (a.paidScore == null) leavesLine = `🍃 +${quizLeaves} Leaves for ${score} right ${score === 1 ? 'answer' : 'answers'}`;
      if (levelLeaves > 0) leavesLine += `\n🔒 No Leaves for finishing the ${a.hicop ? 'obby' : 'level'}. Get ${this.pass} right to earn +${levelLeaves}!`;
    }
    leavesLine += '\n\n';
    if (this.missed.length === 0) this.pages.push(leavesLine + 'Great work! You can continue when you are ready.');
    else {
      if (!this.failed) this.pages.push(this.missed.length === 1 ? "Great work! Let's look at the one you missed." : "Great work! Let's look at what you missed.");
      // one short card per missed question: the question, the right answer and why
      this.missed.forEach((m, i) => this.pages.push({ progress: `💡 Remember this · ${i + 1} of ${this.missed.length}`, title: m.question, text: `✅ ${m.correctText}\n\n💡 ${m.explanation}` }));
    }
    if (this.missed.length > 0) this.pages[0] = leavesLine + this.pages[0];
    this.showPage(this.pages[0]);
    if (!this.failed) this.burst(true);
    this.next.textContent = this.pages.length > 1 ? 'Next Review' : this.finishText();
    this.next.style.display = 'block';
    if (this.failed && a.canRetry && this.pages.length <= 1) this.showFailChoice();
    this.main.scrollTop = 0;
    this.fit();
  }

  finishText() { return this.attempt?.hicop ? 'Back to Hub' : this.failed ? 'Restart Level' : this.reflectionFor() || this.missionsFor() ? 'Next' : 'Finish'; }
  showPage(page) {
    if (page.title) { this.progress.textContent = page.progress; this.qText.textContent = page.title; }
    this.setFeedback(page.text || page, INK, 'rgb(255,252,235)');
    this.fit();
  }

  // ---------- after a passed quiz: the reflection, then a real-life mission ----------
  reflectionFor() { return this.failed || !this.attempt || this.attempt.hicop ? null : this.reflections?.Questions?.ModernCity?.[this.attempt.difficulty]; }
  missionsFor() {
    const m = this.missions;
    if (!m || this.failed || !this.attempt || this.attempt.hicop || this.missionOffered || Save.get('realMission', null)) return null;
    return m.Sets.ModernCity[this.attempt.difficulty].map(id => ({ id, ...m.Missions[id] }));
  }
  shuffled(list) { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  setChoices(texts, icons) {
    this.answers.forEach((a, i) => {
      a.text.textContent = texts[i]; a.badge.textContent = icons ? icons[i] : BADGES[i]; a.badge.style.display = '';
      Object.assign(a.b.style, { background: rgb(a.color), display: 'block', paddingLeft: '46px', transform: '' }); a.b.dataset.active = '1';
    });
  }
  keepChoice(i) { this.answers.forEach((a, k) => { a.b.dataset.active = '0'; if (k !== i) a.b.style.display = 'none'; }); }
  stopThinking() { clearInterval(this.thinkTimer); this.thinking = false; this.next.disabled = false; this.next.style.background = GOLD; this.answers.forEach((a, i) => { a.badge.textContent = BADGES[i]; }); }

  showReflection(entry) {
    speech.stop(); this.speak.textContent = '🔊';
    this.reflection = entry; this.picked = false;
    this.order = this.shuffled(entry.choices);
    this.progress.textContent = `💭 Reflection · 🏙️ ${this.heading.replace(/ Quiz$/, '')}`;
    this.qText.textContent = entry.question;
    for (const a of this.answers) a.b.style.display = 'none';
    let left = this.reflections.ThinkSeconds;
    this.thinking = true;                                   // players must stop and think before the choices appear
    this.setFeedback(`🤔 ${this.reflections.ThinkTitle}\n${entry.think}`, '#fff');
    this.next.style.background = GREY; this.next.disabled = true; this.next.textContent = `⏳ ${left}`; this.next.style.display = 'block';
    this.thinkTimer = setInterval(() => {
      if (--left > 0) { this.next.textContent = `⏳ ${left}`; return; }
      this.stopThinking();
      this.setChoices(this.order.map(c => c[0]));
      this.setFeedback(this.reflections.Hint, '#fff');
      this.next.style.display = 'none';
      this.main.scrollTop = 0; this.fit();
    }, 1000);
    this.main.scrollTop = 0; this.fit();
  }

  showMissions(list) {
    speech.stop(); this.speak.textContent = '🔊';
    this.missionOffered = true; this.picked = false; this.reflection = null;
    this.missionList = this.shuffled(list);
    this.progress.textContent = this.missions.Header;
    this.qText.textContent = this.missions.Question;
    this.setChoices(this.missionList.map(m => m.text), this.missionList.map(m => MISSION_ICONS[m.kind] || '🌿'));
    this.setFeedback(this.missions.Hint, '#fff');
    this.next.textContent = this.missions.Skip; this.next.style.background = GREY; this.next.style.display = 'block';
    this.main.scrollTop = 0; this.fit();
  }

  tap(i) {
    if (!this.reflection && !this.missionList) { this.choose(this.displayOptions[i]); return; }
    if (this.thinking || this.picked) return;
    this.picked = true;
    speech.stop(); this.speak.textContent = '🔊';
    this.keepChoice(i);
    this.burst(true);
    if (this.missionList) {
      const m = this.missionList[i];
      Save.set('realMission', { id: m.id, at: Date.now() });
      this.setFeedback(`🌍 ${m.how}\n${this.missions.Saved}`, 'rgb(20,120,40)', 'rgb(225,255,225)');
      this.next.textContent = 'Finish'; this.next.style.background = GOLD;
    } else {
      const course = 'ModernCity_' + this.attempt.difficulty, all = Save.get('reflections', {}), mine = all[course] = all[course] || {};
      mine[this.order[i][0]] = (mine[this.order[i][0]] || 0) + 1;
      Save.set('reflections', all);
      this.setFeedback(`🌿 ${this.order[i][1]}`, 'rgb(20,120,40)', 'rgb(225,255,225)');
      this.next.textContent = this.missionsFor() ? 'Next' : 'Finish'; this.next.style.display = 'block';
    }
    this.fit();
  }

  afterResults() {
    const entry = !this.reflection && !this.missionList && this.reflectionFor();
    if (entry) { this.showReflection(entry); return; }
    const list = !this.missionList && this.missionsFor();
    if (list) { this.showMissions(list); return; }
    this.finishWith(undefined);
  }
  showFailChoice() { this.failRow.style.display = 'flex'; this.next.style.display = 'none'; this.fit(); }

  nextQuestion() {
    if (!this.attempt || !this.answered || this.thinking) return;
    if (this.results) {
      if (this.reviewIndex < this.pages.length - 1) {
        this.reviewIndex++;
        this.main.scrollTop = 0;
        this.showPage(this.pages[this.reviewIndex]);
        this.next.textContent = this.reviewIndex < this.pages.length - 1 ? 'Next Review' : this.finishText();
        if (this.failed && this.attempt.canRetry && this.reviewIndex >= this.pages.length - 1) this.showFailChoice();
        this.fit();
        return;
      }
      this.afterResults();
    } else if (this.current < this.total) { this.current++; this.showQuestion(); }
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
    let height = Math.min(640, Math.max(1, vh - (vh < 500 ? 12 : top + bottom)));
    m.style.width = width + 'px';
    // very low phones: less empty room around the words, so a question and its answer need no scrolling
    const low = vh < 300, edge = m.offsetHeight - m.clientHeight;          // edge: the card's own border
    m.style.setProperty('--m', '15px');
    m.style.padding = low ? '4px 12px 5px' : '10px 14px 12px'; m.style.gap = low ? '3px' : '6px';
    this.qCard.style.padding = low ? '4px 46px 4px 10px' : '8px 50px 8px 12px';
    this.feedback.style.padding = low ? '4px 10px' : '8px 10px';
    this.answersEl.style.gap = low ? '3px 6px' : '6px 8px';
    for (const a of this.answers) { a.b.style.paddingTop = a.b.style.paddingBottom = low ? '2px' : '5px'; }
    this.next.style.minHeight = low ? '32px' : '40px'; this.next.style.paddingTop = this.next.style.paddingBottom = low ? '2px' : '6px';
    m.style.maxHeight = 'none';
    const grid = width - 28 >= 460;
    this.answersEl.style.gridTemplateColumns = grid ? '1fr 1fr' : '1fr';
    this.answersEl.style.gridAutoRows = grid ? '1fr' : 'auto';    // every tile the same height
    // the progress dots belong to the questions; the other pages need the whole line for their title
    const dots = (width < 420 ? /^Q\d/ : /^(?!💡|💭|🌍)/u).test(this.progress.textContent);
    this.dotsEl.style.display = dots ? 'flex' : 'none'; const small = width < 420 || this.total > 5 && width < 640; this.dotsEl.style.gap = small ? '3px' : '7px'; for (const d of this.dots) { d.style.width = d.style.height = small ? '14px' : '18px'; d.style.fontSize = small || this.total > 5 ? '10px' : '12px'; } this.progress.style.paddingRight = dots ? this.dotsEl.offsetWidth + 8 + 'px' : '0';
    let k = 1;
    m.style.setProperty('--k', k);
    while (m.scrollHeight + edge > height && k > 0.5 + 1e-3) { k = Math.max(0.5, k - 0.08); m.style.setProperty('--k', k); }
    if (vh < 500) for (let size = 14.5; m.scrollHeight + edge > height && size >= 12; size -= 0.5) m.style.setProperty('--m', size + 'px');
    if (m.scrollHeight + edge > height) height = Math.max(height, Math.min(vh - 8, m.scrollHeight + edge));
    m.style.maxHeight = height + 'px';
    // a long title shrinks a little on phones instead of ending in '...'
    let tk = 1; this.progress.style.setProperty('--tk', tk);
    while (this.progress.scrollWidth > this.progress.clientWidth && tk > 0.55) { tk -= 0.05; this.progress.style.setProperty('--tk', tk); }
  }
}
