// Keeps every word on the screen easy to read, the same rules as ReplicatedStorage.ReadableText in the Roblox game:
//  - letters that stand out too little from the colour behind them become dark or white, whichever is clearer there
//  - letters that are clear lose their dark outline (it only makes them look heavy)
//  - an outline never has nearly the same colour as its letters (dark on dark turns into blobs)
// Text straight over the 3D world keeps its outline. Opt out with data-keep-color on the text.
const INK = [20, 32, 40], WHITE = [255, 255, 255];
const GOOD = 4.5;                                           // the contrast that web and school guidelines ask for
const parse = s => { const m = /rgba?\(([^)]+)\)/.exec(s || ''); if (!m) return null; const p = m[1].split(/[\s,/]+/).filter(Boolean).map(Number); return { c: p.slice(0, 3), a: p.length > 3 ? p[3] : 1 }; };
const lin = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
const lum = c => 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]);
export const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };

// the colours behind a text (two or more for a gradient), or null over a picture or the 3D world
export function behind(el) {
  for (let o = el; o && o !== document.body && o !== document.documentElement; o = o.parentElement) {
    const cs = getComputedStyle(o);
    if (cs.backgroundImage.includes('gradient(')) {
      const all = (cs.backgroundImage.match(/rgba?\([^)]+\)/g) || []).map(parse);
      if (all.length && all.every(x => x.a > 0.55)) return all.map(x => x.c);
    } else if (cs.backgroundImage !== 'none') return null;
    const b = parse(cs.backgroundColor);
    if (b && b.a > 0.55) return [b.c];
  }
  return null;
}
export const hasWords = el => { for (const n of el.childNodes) if (n.nodeType === 3 && /[A-Za-z0-9]/.test(n.nodeValue)) return true; return false; };
const weakest = (c, list) => Math.min(...list.map(b => contrast(c, b)));

export function outlineOf(cs) {
  if (parseFloat(cs.webkitTextStrokeWidth) > 0) { const s = parse(cs.webkitTextStrokeColor); if (s && s.a > 0.05) return s.c; }
  if (cs.textShadow !== 'none') { const s = parse(cs.textShadow); if (s && s.a > 0.05) return s.c; }
  return null;
}

export function fixText(el) {
  if (el.closest('[data-keep-color],svg')) return;
  const cs = getComputedStyle(el);
  if (cs.webkitTextFillColor === 'rgba(0, 0, 0, 0)' || cs.backgroundClip === 'text' || cs.webkitBackgroundClip === 'text') return;   // the logo: its letters have their own colours
  let color = parse(cs.color)?.c; if (!color) return;
  const back = behind(el), outline = outlineOf(cs);
  const noOutline = () => { el.style.webkitTextStroke = '0'; el.style.textShadow = 'none'; };
  if (!back) {
    if (outline && contrast(outline, color) < 3) el.style.webkitTextStrokeColor = lum(color) > 0.25 ? `rgb(${INK})` : '#fff';
    return;
  }
  let is = weakest(color, back);
  if (is < GOOD) {
    const w = weakest(WHITE, back), k = weakest(INK, back);
    const [best, c] = k > w * 1.2 ? [k, INK] : [w, WHITE];
    if (best > is * 1.15) { is = best; color = c; el.style.color = `rgb(${c})`; }
  }
  if (outline && (is >= 4 || contrast(outline, color) < 3)) noOutline();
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
  new MutationObserver(list => {
    for (const m of list) {
      if (m.target !== root && m.target instanceof HTMLElement) { if (set.has(m.target)) again.add(m.target); else check(m.target); }
      for (const n of m.addedNodes) if (n.nodeType === 1) all(n);
    }
    // words that change on the spot (counters, the next tutorial page) are looked at again a few times a second at most
    if (again.size && !timer) timer = setTimeout(() => { timer = 0; const l = [...again]; again.clear(); for (const el of l) if (el.isConnected) check(el); }, 120);
  }).observe(root, { childList: true, subtree: true });
}
