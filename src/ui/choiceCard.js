// ChoiceCard, like ReplicatedStorage.ChoiceCard in BioForce: one question with big answer buttons.
// Used for the "Quick guess!" before a level that is new to the player (WarmupClient) and for
// "How did your real-life mission go?" on a later visit (RealLifeClient). City colours.
const FONT = "'Fredoka One','Fredoka',system-ui,sans-serif";
const INK = 'rgb(20,32,40)';
const COLORS = ['rgb(124,70,222)', 'rgb(24,108,214)', 'rgb(196,84,0)', 'rgb(206,44,126)', 'rgb(14,122,98)', 'rgb(84,94,124)'];
function el(tag, css, text) { const d = document.createElement(tag); d.style.cssText = css; if (text != null) d.textContent = text; return d; }

export class ChoiceCard {
  constructor() {
    this.open = false;
    this.main = el('div', `position:fixed;left:50%;top:50%;z-index:55;transform:translate(-50%,-50%);display:none;box-sizing:border-box;
      width:min(560px,calc(100vw - 24px));max-height:calc(100vh - 8px);overflow:hidden auto;scrollbar-width:none;padding:calc(14px*var(--k));--k:1;border:4px solid ${INK};
      border-radius:14px;background:linear-gradient(rgb(60,110,210),rgb(28,40,100));flex-direction:column;gap:calc(9px*var(--k));pointer-events:auto;color:#fff;font:18px/1.2 ${FONT}`);
    addEventListener('resize', () => this.fit());
    this.main.setAttribute('role', 'dialog');
    for (const t of ['pointerdown', 'touchstart', 'mousedown', 'wheel']) this.main.addEventListener(t, e => e.stopPropagation(), { passive: true });
    document.body.appendChild(this.main);
  }

  // { header, question, note, options: [{ text, icon, color }], skip, onPick(i), onSkip() }
  ask(o) {
    this.main.replaceChildren();
    if (o.header) this.main.append(el('div', 'font-size:calc(20px*var(--k));color:rgb(255,224,126)', o.header));
    this.main.append(el('div', `background:rgb(255,252,235);color:${INK};border:3px solid ${INK};border-radius:14px;padding:calc(10px*var(--k)) 12px;font-size:calc(clamp(17px,4.4vw,22px)*var(--k))`, o.question));
    const list = el('div', 'display:grid;gap:7px;grid-template-columns:repeat(auto-fit,minmax(min(220px,100%),1fr))');
    o.options.forEach((opt, i) => {
      const b = el('button', `min-height:calc(44px*var(--k));padding:calc(8px*var(--k)) 12px;border:3px solid ${INK};border-radius:14px;background:${opt.color || COLORS[i]};color:#fff;
        text-align:left;font:calc(clamp(16px,4vw,19px)*var(--k))/1.15 ${FONT};cursor:pointer`, (opt.icon ? opt.icon + ' ' : '') + opt.text);
      b.onclick = () => o.onPick(i);
      list.appendChild(b);
    });
    this.main.append(list);
    if (o.note) this.main.append(el('div', 'font-size:calc(16px*var(--k))', o.note));
    if (o.skip) this.button(o.skip, 'rgb(84,94,124)', o.onSkip);
    this.show();
  }

  say(text, onDone) {
    this.main.replaceChildren(el('div', `background:rgb(225,255,225);color:rgb(20,100,40);border:3px solid ${INK};border-radius:14px;padding:12px;font-size:calc(19px*var(--k))`, text));
    this.button('OK', 'rgb(255,190,50)', () => { this.close(); onDone?.(); });
    this.show();
  }

  button(text, bg, onClick) {
    const b = el('button', `align-self:center;min-width:140px;min-height:max(36px,calc(44px*var(--k)));padding:calc(8px*var(--k)) 16px;border:3px solid ${INK};border-radius:14px;background:${bg};
      color:#fff;font:calc(19px*var(--k))/1.15 ${FONT};cursor:pointer`, text);
    b.onclick = () => onClick?.();
    this.main.append(b);
  }

  show() { this.main.style.display = 'flex'; this.main.scrollTop = 0; this.open = true; this.fit(); }
  // the whole card on the screen: wider on phones, then smaller letters (never under 12 px)
  fit() {
    const m = this.main; if (!this.open) return;
    m.style.width = `min(${innerHeight < 520 ? 820 : 560}px,calc(100vw - 24px))`;
    for (let k = 1; k >= 0.64; k -= 0.03) { m.style.setProperty('--k', k.toFixed(2)); if (m.scrollHeight <= m.clientHeight + 1) break; }
  }
  close() { this.main.style.display = 'none'; this.open = false; }
}
