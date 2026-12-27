// Level briefing, the same as BioForce's LevelBriefingClient: shown at the start of every course run.
// Movement and jumping are blocked until "Got it" (ContextActionService sinks them); then the course begins
// (LevelBriefingReady → beginCourse), and Stage 1's lesson follows a second later.
//  - dark backdrop (11,16,33 at 72%), cream sheet (255,248,231) with an ink outline 3 and corners 20
//  - header 91 px: City gradient (28,44,105 → 56,94,177, 15°), "EASY  ·  LEVEL INSTRUCTIONS" (16, gold) over "Modern City" (31)
//  - three numbered steps; the City mission comes after the quiz, so: cross the course, pass the quiz, the mission
//  - "Got it" (dark green 23,112,61, 44 px); short screens (< 420 px) use the compact header and a wider sheet
//  - text shrinks (down to half, never under 15 px) before a scrollbar shows
const FONT = "'Fredoka One','Fredoka',system-ui,sans-serif";
const GOTHAM = "'Gotham','Montserrat',system-ui,sans-serif";
const INK = 'rgb(28,24,48)';
const ROW_COLORS = ['rgb(255,255,248)', 'rgb(245,237,255)', 'rgb(231,246,233)'];
const ACCENT = ['rgb(28,44,105)', 'rgb(56,94,177)'];       // accentColors.ModernCity
const MISSIONS = { Easy: 'Help City Wildlife', Medium: 'Wildlife-Friendly Neighborhood', Hard: 'Reconnect the City' }; // EcoActions.mission(...).title
const PASS_SCORE = 4;                                       // GameConfig.QuizPassScore

function el(tag, css, text) { const d = document.createElement(tag); d.style.cssText = css; if (text != null) d.textContent = text; return d; }

export class Briefing {
  constructor(copy) {
    this.copy = copy;                                       // LevelBriefings.ModernCity
    this.open = false;
    this.overlay = el('div', `position:fixed;inset:0;z-index:60;display:none;align-items:center;justify-content:center;
      background:rgba(11,16,33,.72);pointer-events:auto`);
    const p = this.panel = el('div', `position:relative;width:calc(100% - 24px);max-width:565px;box-sizing:border-box;background:rgb(255,248,231);
      border:3px solid ${INK};border-radius:20px;overflow:hidden;--k:1`);
    this.header = el('div', `position:relative;height:91px;border-radius:17px 17px 19px 19px;background:linear-gradient(105deg,${ACCENT[0]},${ACCENT[1]})`);
    this.kicker = el('div', `position:absolute;left:18px;right:18px;top:12px;color:rgb(255,224,126);font:700 16px/1.15 ${GOTHAM};white-space:pre;overflow:hidden`);
    this.title = el('div', `position:absolute;left:18px;right:18px;top:37px;color:#fff;font:31px/1.15 ${FONT};white-space:nowrap`);
    this.header.append(this.kicker, this.title);
    this.body = el('div', 'margin:8px 10px 0 12px;display:flex;flex-direction:column;gap:7px;overflow:hidden auto;scrollbar-width:thin');
    // who lives here and what is wrong (LevelBriefings.story), above the three steps
    this.story = el('div', `background:rgb(255,232,176);border-radius:12px;margin-right:7px;padding:8px 10px;color:${INK};font:700 max(var(--m,15px),calc(19px * var(--k)))/1.2 ${GOTHAM}`);
    this.body.appendChild(this.story);
    this.rows = ROW_COLORS.map((bg, i) => {
      const row = el('div', `position:relative;background:${bg};border-radius:12px;margin-right:7px;padding:7px 10px 9px 42px`);
      const marker = el('div', `position:absolute;left:9px;top:9px;width:24px;height:24px;border-radius:8px;background:${ACCENT[0]};color:#fff;
        font:16px/24px ${FONT};text-align:center`, String(i + 1));
      const heading = el('div', `color:${INK};font:700 max(var(--m,15px),calc(20px * var(--k)))/1.15 ${GOTHAM}`);
      const detail = el('div', `margin-top:2px;color:rgb(44,41,58);font:500 max(var(--m,15px),calc(18px * var(--k)))/1.15 ${GOTHAM}`);
      row.append(marker, heading, detail);
      this.body.appendChild(row);
      return { row, heading, detail };
    });
    this.start = el('button', `display:block;margin:12px;width:calc(100% - 24px);height:44px;border:0;border-radius:12px;background:rgb(23,112,61);
      color:#fff;font:700 20px ${GOTHAM};cursor:pointer`, 'Got it');
    p.append(this.header, this.body, this.start);
    this.overlay.appendChild(p);
    document.body.appendChild(this.overlay);
    for (const t of ['pointerdown', 'touchstart', 'mousedown', 'wheel']) this.overlay.addEventListener(t, e => e.stopPropagation(), { passive: true });
    this.start.onclick = e => { e.currentTarget.blur(); const done = this.onReady; this.close(); done?.(); };
    addEventListener('keydown', e => { if (this.open && (e.code === 'Enter' || e.code === 'NumpadEnter')) this.start.click(); });
    addEventListener('resize', () => { if (this.open) this.fit(); });
  }

  show(difficulty, onReady) {
    const copy = this.copy[difficulty];
    this.onReady = onReady;
    this.kicker.textContent = `${difficulty.toUpperCase()}  ·  LEVEL INSTRUCTIONS`;
    this.title.textContent = 'Modern City';
    this.story.textContent = copy.story || ''; this.story.style.display = copy.story ? '' : 'none';
    const steps = [
      ['Cross the course', copy.route],
      ['Pass the quiz', `Answer 5 quiz questions at the finish. Get ${PASS_SCORE} right to pass. Need help with HICOP? Learn it at the Majestic Staircase in the hub.`],
      [MISSIONS[difficulty], copy.mission],                // missionAfterQuiz: the mission is step 3
    ];
    steps.forEach(([h, d], i) => { this.rows[i].heading.textContent = h; this.rows[i].detail.textContent = d; });
    this.overlay.style.display = 'flex';
    this.open = true;
    this.body.scrollTop = 0;
    this.fit();
  }

  close() { this.overlay.style.display = 'none'; this.open = false; this.onReady = null; }

  fit() {
    const vh = innerHeight, compact = vh < 420;
    const headerH = compact ? 44 : 91, footerH = compact ? 54 : 66;
    this.header.style.height = headerH + 'px';
    Object.assign(this.kicker.style, { top: (compact ? 14 : 12) + 'px', textAlign: compact ? 'right' : 'left' });
    Object.assign(this.title.style, { top: (compact ? 8 : 37) + 'px', fontSize: (compact ? 24 : 31) + 'px' });
    // phones: the three steps side by side, so the whole card fits without scrolling
    Object.assign(this.body.style, { gap: (compact ? 5 : 7) + 'px', display: compact ? 'grid' : 'flex', gridTemplateColumns: 'repeat(3,1fr)' });
    this.story.style.gridColumn = '1 / -1'; this.story.style.padding = compact ? '5px 10px' : '8px 10px';
    this.panel.style.setProperty('--m', vh < 300 ? '12.5px' : '15px');
    for (const r of this.rows) {
      Object.assign(r.row.style, { padding: compact ? '6px 8px 6px 10px' : '7px 10px 9px 42px', marginRight: compact ? '0' : '7px' });
      Object.assign(r.heading.style, { paddingLeft: compact ? '30px' : '0', minHeight: compact ? '26px' : '0' });
    }
    this.story.style.marginRight = compact ? '0' : '7px';
    Object.assign(this.start.style, { height: (compact ? 42 : 44) + 'px', marginTop: compact ? '6px' : '12px' });
    this.panel.style.maxWidth = (compact ? 900 : 565) + 'px';
    const room = Math.min(480, Math.max(1, vh - (compact ? 12 : 24)));
    const bodyRoom = room - headerH - footerH - 8;
    let k = 1;
    this.panel.style.setProperty('--k', k);
    this.body.style.maxHeight = 'none';
    while (this.body.scrollHeight + 4 > bodyRoom + 1 && k > 0.5 + 1e-3) { k = Math.max(0.5, k - 0.08); this.panel.style.setProperty('--k', k); }
    this.body.style.maxHeight = Math.max(40, bodyRoom) + 'px';
  }
}
