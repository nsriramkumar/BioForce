// Keeps every word on the screen easy to read, the same rules as ReplicatedStorage.ReadableText in the Roblox game:
//  - all words on cards, buttons and pop-ups are white (2026-12-26: never black and white mixed)
//  - a light colour behind words becomes a deep shade of the same colour, so the white is always clear
//  - letters that are clear lose their dark outline (it only makes them look heavy)
// Text straight over the 3D world is white with a dark outline. Opt out with data-keep-color on the text (stars, logo).
const INK = [20, 32, 40], WHITE = [255, 255, 255];
const GOOD = 4.5;                                           // the contrast that web and school guidelines ask for
const parse = s => { const m = /rgba?\(([^)]+)\)/.exec(s || ''); if (!m) return null; const p = m[1].split(/[\s,/]+/).filter(Boolean).map(Number); return { c: p.slice(0, 3), a: p.length > 3 ? p[3] : 1 }; };
const lin = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
const lum = c => 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]);
export const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };

// the element whose colour lies behind a text and those colours (two or more for a gradient); null over the 3D world
function ground(el) {
  for (let o = el; o && o !== document.body && o !== document.documentElement; o = o.parentElement) {
    const cs = getComputedStyle(o);
    if (cs.backgroundImage.includes('gradient(')) {
      const all = (cs.backgroundImage.match(/rgba?\([^)]+\)/g) || []).map(parse);
      if (all.length && all.every(x => x.a > 0.55)) return { el: o, list: all.map(x => x.c), image: cs.backgroundImage };
    } else if (cs.backgroundImage !== 'none') return null;
    const b = parse(cs.backgroundColor);
    if (b && b.a > 0.55) return { el: o, list: [b.c], a: b.a };
  }
  return null;
}
export const behind = el => ground(el)?.list || null;
export const hasWords = el => { for (const n of el.childNodes) if (n.nodeType === 3 && /[A-Za-z0-9]/.test(n.nodeValue)) return true; return false; };

export function outlineOf(cs) {
  if (parseFloat(cs.webkitTextStrokeWidth) > 0) { const s = parse(cs.webkitTextStrokeColor); if (s && s.a > 0.05) return s.c; }
  if (cs.textShadow !== 'none') { const s = parse(cs.textShadow); if (s && s.a > 0.05) return s.c; }
  return null;
}

// a deep shade of a colour, dark enough for white words: pale paper colours turn slate blue, yellows turn amber
export function deepen(c) {
  if (contrast(WHITE, c) >= GOOD) return c;
  const max = Math.max(...c), min = Math.min(...c);
  if (max - min < 45 || (min > 150 && max - min < 110)) return [24, 46, 62].map((v, i) => Math.round(v + (c[i] - (max + min) / 2) * 0.1));
  let base = c;
  if (c[0] > 180 && c[1] > 140 && c[2] < 150) base = [214, 116, 10];
  let d = base;
  for (let k = 0.96; k > 0.2 && contrast(WHITE, d) < GOOD + 0.1; k -= 0.04) d = base.map(v => Math.round(v * k));
  return d;
}
// a card's own pale colour (not a picture, not see-through), or null
function plain(o) {
  const cs = getComputedStyle(o);
  if (cs.backgroundImage.includes('gradient(') && !cs.backgroundImage.includes('url(')) {
    const all = (cs.backgroundImage.match(/rgba?\([^)]+\)/g) || []).map(parse);
    return all.length && all.every(x => x.a > 0.55) ? { el: o, list: all.map(x => x.c), image: cs.backgroundImage } : null;
  }
  const b = parse(cs.backgroundColor);
  return cs.backgroundImage === 'none' && b && b.a > 0.55 ? { el: o, list: [b.c], a: b.a } : null;
}
function deepenGround(g) {
  if (g.list.every(c => contrast(WHITE, c) >= GOOD)) return;
  if (g.image) g.el.style.backgroundImage = g.image.replace(/rgba?\([^)]+\)/g, m => `rgb(${deepen(parse(m).c)})`);
  else g.el.style.backgroundColor = `rgba(${deepen(g.list[0])},${g.a})`;
}

export function fixText(el) {
  if (el.closest('[data-keep-color],svg')) return;
  const cs = getComputedStyle(el);
  if (cs.webkitTextFillColor === 'rgba(0, 0, 0, 0)' || cs.backgroundClip === 'text' || cs.webkitBackgroundClip === 'text') return;   // the logo: its letters have their own colours
  const color = parse(cs.color)?.c; if (!color) return;
  const g = ground(el), outline = outlineOf(cs);
  if (color.some(v => v < 250)) el.style.color = '#fff';
  if (!g) {
    if (!outline) el.style.textShadow = '0 0 3px rgba(12,22,30,.95),0 1px 2px rgba(12,22,30,.95)';
    else if (contrast(outline, WHITE) < 3) el.style.webkitTextStrokeColor = `rgb(${INK})`;
    return;
  }
  deepenGround(g);
  // the card around a box gets its deep shade too, so no pale frame is left round dark boxes
  for (let o = g.el.parentElement, n = 0; o && o !== document.body && n < 8; o = o.parentElement, n++) { const p = plain(o); if (p) deepenGround(p); }
  if (outline) { el.style.webkitTextStroke = '0'; el.style.textShadow = 'none'; }
}

const set = new WeakMap();                                  // what fixText changed: element -> [the code's own values, ours]
const PROPS = ['color', 'webkitTextStroke', 'textShadow'];
const now = el => PROPS.map(p => el.style[p]);
function check(el) {
  if (!hasWords(el)) return;
  const was = set.get(el);
  // new words may come with a new background: judge again from the colours the code asked for
  if (was) PROPS.forEach((p, i) => { if (el.style[p] === was[1][i]) el.style[p] = was[0][i]; });
  const before = now(el);
  fixText(el);
  set.set(el, [before, now(el)]);
}

export function keepReadable(root = document.body) {
  const all = el => { if (el instanceof HTMLElement) { check(el); for (const d of el.querySelectorAll('*')) if (d instanceof HTMLElement) check(d); } };
  all(root);
  const again = new Set(); let timer = 0;
  const looks = new WeakMap(), look = el => el.style.backgroundColor + '|' + el.style.backgroundImage + '|' + el.style.color;
  const repaint = el => { const l = look(el); if (looks.get(el) === l) return; looks.set(el, l); all(el); looks.set(el, look(el)); };
  new MutationObserver(list => {
    for (const m of list) {
      if (m.type === 'attributes') { if (m.target !== root && m.target instanceof HTMLElement) repaint(m.target); continue; }
      if (m.target !== root && m.target instanceof HTMLElement) { if (set.has(m.target)) again.add(m.target); else check(m.target); }
      for (const n of m.addedNodes) if (n.nodeType === 1) all(n);
    }
    // words that change on the spot (counters, the next tutorial page) are looked at again a few times a second at most
    if (again.size && !timer) timer = setTimeout(() => { timer = 0; const l = [...again]; again.clear(); for (const el of l) if (el.isConnected) check(el); }, 120);
  }).observe(root, { childList: true, subtree: true, attributes: true, attributeFilter: ['style'] });
}
