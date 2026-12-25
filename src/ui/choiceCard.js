// ChoiceCard, like ReplicatedStorage.ChoiceCard in BioForce: one question with big answer buttons.
// Used for the "Quick guess!" before a level that is new to the player (WarmupClient) and for
// "How did your real-life mission go?" on a later visit (RealLifeClient). City colours.
const FONT = "'Fredoka One','Fredoka',system-ui,sans-serif";
const INK = 'rgb(20,32,40)';
const COLORS = ['rgb(140,90,235)', 'rgb(28,108,205)', 'rgb(214,106,10)', 'rgb(205,45,128)', 'rgb(40,150,80)', 'rgb(95,105,125)'];
function el(tag, css, text) { const d = document.createElement(tag); d.style.cssText = css; if (text != null) d.textContent = text; return d; }

export class ChoiceCard {
  constructor() {
    this.open = false;
    this.main = el('div', `position:fixed;left:50%;top:50%;z-index:55;transform:translate(-50%,-50%);display:none;box-sizing:border-box;
      width:min(560px,calc(100vw - 24px));max-height:calc(100vh - 24px);overflow:hidden auto;scrollbar-width:none;padding:14px;border:4px solid ${INK};
      border-radius:14px;background:linear-gradient(rgb(60,110,210),rgb(28,40,100));flex-direction:column;gap:9px;pointer-events:auto;color:#fff;font:18px/1.2 ${FONT}`);
    this.main.setAttribute('role', 'dialog');
    for (const t of ['pointerdown', 'touchstart', 'mousedown', 'wheel']) this.main.addEventListener(t, e => e.stopPropagation(), { passive: true });
    document.body.appendChild(this.main);
  }

  // { header, question, note, options: [{ text, icon, color }], skip, onPick(i), onSkip() }
  ask(o) {
    this.main.replaceChildren();
    if (o.header) this.main.append(el('div', 'font-size:20px;color:rgb(255,224,126)', o.header));
    this.main.append(el('div', `background:rgb(255,252,235);color:${INK};border:3px solid ${INK};border-radius:14px;padding:10px 12px;font-size:clamp(17px,4.4vw,22px)`, o.question));
    const list = el('div', 'display:grid;gap:7px;grid-template-columns:repeat(auto-fit,minmax(min(220px,100%),1fr))');
    o.options.forEach((opt, i) => {
      const b = el('button', `min-height:44px;padding:8px 12px;border:3px solid ${INK};border-radius:14px;background:${opt.color || COLORS[i]};color:#fff;
        text-align:left;font:clamp(16px,4vw,19px)/1.15 ${FONT};cursor:pointer`, (opt.icon ? opt.icon + ' ' : '') + opt.text);
      b.onclick = () => o.onPick(i);
      list.appendChild(b);
    });
    this.main.append(list);
    if (o.note) this.main.append(el('div', 'font-size:16px', o.note));
    if (o.skip) this.button(o.skip, 'rgb(95,105,125)', o.onSkip);
    this.show();
  }

  say(text, onDone) {
    this.main.replaceChildren(el('div', `background:rgb(225,255,225);color:rgb(20,100,40);border:3px solid ${INK};border-radius:14px;padding:12px;font-size:19px`, text));
    this.button('OK', 'rgb(255,190,50)', () => { this.close(); onDone?.(); });
    this.show();
  }

  button(text, bg, onClick) {
    const b = el('button', `align-self:center;min-width:140px;min-height:44px;padding:8px 16px;border:3px solid ${INK};border-radius:14px;background:${bg};
      color:#fff;font:19px/1.15 ${FONT};-webkit-text-stroke:1.2px ${INK};paint-order:stroke fill;cursor:pointer`, text);
    b.onclick = () => onClick?.();
    this.main.append(b);
  }

  show() { this.main.style.display = 'flex'; this.main.scrollTop = 0; this.open = true; }
  close() { this.main.style.display = 'none'; this.open = false; }
}
