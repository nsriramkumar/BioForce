// The City's saved signs, read from the place (data/signs.json, read-only export 2026-12-20):
//  - SurfaceGuis (shop signs, eco billboards, stations, the arena, the start and review boards, stage
//    numbers): drawn into a canvas and put on the part's face, like Roblox.
//  - BillboardGuis (route arrows, trail pads, Checkpoint, Sprint jump, EXTENDED TRAIL, the quiz landing):
//    the game's Billboards layer, same pixel size, offset and MaxDistance.
// Each sign keeps Roblox's layout: Position/Size (scale + offset), AnchorPoint, colours, transparency,
// UICorner, UIStroke, UIPadding, text stroke, Font, TextScaled and TextWrapped.
import * as THREE from 'three';

const FONTS = {
  FredokaOne: [400, "'Fredoka One'"], GothamBlack: [900, 'Gotham'], GothamBold: [700, 'Gotham'],
  GothamMedium: [500, 'Gotham'], Gotham: [500, 'Gotham'], SourceSansBold: [700, 'system-ui'],
};
const fontOf = (name, px) => { const [w, f] = FONTS[name] || [700, 'system-ui']; return `${w} ${px}px ${f}, system-ui, sans-serif`; };
const rgb = (h, a = 1) => `rgba(${parseInt(h.slice(0, 2), 16)},${parseInt(h.slice(2, 4), 16)},${parseInt(h.slice(4, 6), 16)},${a})`;

// ---------- text layout shared by the canvas and the DOM signs ----------
const probe = document.createElement('canvas').getContext('2d');
function wrapLines(ctx, text, maxW, wrap) {
  const out = [];
  for (const para of text.split('\n')) {
    if (!wrap) { out.push(para); continue; }
    let line = '';
    for (const word of para.split(' ')) {
      const t = line ? line + ' ' + word : word;
      if (line && ctx.measureText(t).width > maxW) { out.push(line); line = word; } else line = t;
    }
    out.push(line);
  }
  return out;
}
// Biggest whole font size (up to 100, like TextScaled) that fits w x h
function fitSize(text, font, w, h, wrap, max = 100) {
  let lo = 1, hi = Math.max(1, Math.min(max, Math.floor(h)));
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    probe.font = fontOf(font, mid);
    const lines = wrapLines(probe, text, w, wrap);
    const tall = lines.length * mid * 1.0;
    const wide = Math.max(...lines.map(l => probe.measureText(l).width));
    if (tall <= h && wide <= w) lo = mid; else hi = mid - 1;
  }
  return lo;
}

// ---------- readable text: an outline only where it helps ----------
// A thick outline drawn over the letters makes them a dark blob (Roblox had this on the eco signs, fixed 2026-12-25).
// So: an outline never has the letters' own colour, stays thin next to the letters, and on a sign with its own
// background it becomes the sign's border. Letters too close to their background get a thin dark or light outline.
const lum = h => { const f = i => { const v = parseInt(h.slice(i, i + 2), 16) / 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  return 0.2126 * f(0) + 0.7152 * f(2) + 0.0722 * f(4); };
const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)]; return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const DARK = '1c1830', LIGHT = 'ffffff';
const hasBox = n => n.bt < 0.5;
const borderOf = n => n.sk && (n.sk[3] === 'Border' || (n.t !== undefined && hasBox(n))) ? n.sk : null;
// Letters with too little contrast on their own background become dark or white, like ReadableText in the Roblox game
function inkOf(n, bg) {
  if (!bg || contrast(n.tc, bg) >= 4.5) return n.tc;
  const best = contrast(DARK, bg) > contrast(LIGHT, bg) * 1.2 ? DARK : LIGHT;
  return contrast(best, bg) > contrast(n.tc, bg) * 1.15 ? best : n.tc;
}
function outlineOf(n, size, bg) {
  const thin = Math.max(1, size / 16);
  if (bg && contrast(inkOf(n, bg), bg) >= 4) return null;   // clear enough on its sign: no outline
  const own = n.sk && !borderOf(n) ? [n.sk[0], Math.min(n.sk[1], size * 0.09), 1 - n.sk[2]] : n.st && n.st[1] < 1 ? [n.st[0], thin, 1 - n.st[1]] : null;
  if (own && contrast(n.tc, own[0]) >= 2.5) return own;
  if (bg && contrast(n.tc, bg) < 3) return [contrast(n.tc, DARK) > contrast(n.tc, LIGHT) ? DARK : LIGHT, thin, 0.9];
  return null;
}

// ---------- canvas drawing of one GuiObject tree ----------
function rect(parent, n) {
  const w = parent.w * n.s[0] + n.s[1], h = parent.h * n.s[2] + n.s[3];
  const x = parent.x + parent.w * n.p[0] + n.p[1] - w * n.a[0], y = parent.y + parent.h * n.p[2] + n.p[3] - h * n.a[1];
  return { x, y, w, h };
}
function roundRect(ctx, r, rad) {
  ctx.beginPath();
  ctx.roundRect ? ctx.roundRect(r.x, r.y, r.w, r.h, rad) : ctx.rect(r.x, r.y, r.w, r.h);
}
function drawNode(ctx, n, parent, texts, bg = null) {
  if (n.hid) return;
  if (hasBox(n)) bg = n.bg;
  const r = rect(parent, n), edge = borderOf(n);
  const rad = n.cr ? Math.min(r.w, r.h) * n.cr[0] + n.cr[1] : 0;
  if (n.bt < 1) { ctx.fillStyle = rgb(n.bg, 1 - n.bt); roundRect(ctx, r, rad); ctx.fill(); }
  if (edge) { ctx.strokeStyle = rgb(edge[0], 1 - edge[2]); ctx.lineWidth = edge[1]; roundRect(ctx, r, rad); ctx.stroke(); }
  if (n.t !== undefined) {
    const text = n.t === '%T' ? texts.shift() ?? '' : n.t;
    const pd = n.pd || [0, 0, 0, 0];
    const box = { x: r.x + pd[0], y: r.y + pd[2], w: r.w - pd[0] - pd[1], h: r.h - pd[2] - pd[3] };
    const size = n.sc ? fitSize(text, n.f, box.w, box.h, n.wr, n.tmax || 100) : n.ts;
    ctx.font = fontOf(n.f, size);
    const lines = wrapLines(ctx, text, box.w, n.wr || n.sc);
    const lh = size * 1.0;
    const total = lines.length * lh;
    let y = n.ya === 'Top' ? box.y : n.ya === 'Bottom' ? box.y + box.h - total : box.y + (box.h - total) / 2;
    ctx.textBaseline = 'middle';
    ctx.textAlign = n.xa === 'Left' ? 'left' : n.xa === 'Right' ? 'right' : 'center';
    const x = n.xa === 'Left' ? box.x : n.xa === 'Right' ? box.x + box.w : box.x + box.w / 2;
    for (const line of lines) {
      const cy = y + lh / 2;
      const stroke = outlineOf(n, size, bg);
      if (stroke) { ctx.lineJoin = 'round'; ctx.strokeStyle = rgb(stroke[0], stroke[2]); ctx.lineWidth = stroke[1] * 2; ctx.strokeText(line, x, cy); }
      ctx.fillStyle = rgb(inkOf(n, bg), 1 - n.tt);
      ctx.fillText(line, x, cy);
      y += lh;
    }
  }
  for (const k of n.k || []) drawNode(ctx, k, r, texts, bg);
}

// ---------- DOM (BillboardGui) version of one GuiObject tree ----------
function domNode(n, parent, texts, bg = null) {
  if (hasBox(n)) bg = n.bg;
  const r = rect(parent, n), edge = borderOf(n);
  const d = document.createElement('div');
  const rad = n.cr ? Math.min(r.w, r.h) * n.cr[0] + n.cr[1] : 0;
  d.style.cssText = `position:absolute;left:${r.x - parent.x}px;top:${r.y - parent.y}px;width:${r.w}px;height:${r.h}px;box-sizing:border-box;border-radius:${rad}px;` +
    (n.bt < 1 ? `background:${rgb(n.bg, 1 - n.bt)};` : '') + (n.hid ? 'display:none;' : '') +
    (edge ? `border:${edge[1]}px solid ${rgb(edge[0], 1 - edge[2])};` : '');
  if (n.t !== undefined) {
    const text = n.t === '%T' ? texts.shift() ?? '' : n.t;
    const pd = n.pd || [0, 0, 0, 0];
    const rim = edge ? edge[1] * 2 : 0;   // the border takes room too: without this a long label wrapped out of its box
    const bw = r.w - pd[0] - pd[1] - rim - 4, bh = r.h - pd[2] - pd[3] - rim;
    const size = n.sc ? fitSize(text, n.f, bw, bh, n.wr, n.tmax || 100) : n.ts;
    const [weight, family] = FONTS[n.f] || [700, 'system-ui'];
    const o = outlineOf(n, size, bg);
    const stroke = o ? `-webkit-text-stroke:${o[1] * 2}px ${rgb(o[0], o[2])};paint-order:stroke fill;` : '';
    d.style.cssText += `display:flex;flex-direction:column;justify-content:${n.ya === 'Top' ? 'flex-start' : n.ya === 'Bottom' ? 'flex-end' : 'center'};` +
      `text-align:${(n.xa || 'Center').toLowerCase()};padding:${pd[2]}px ${pd[1]}px ${pd[3]}px ${pd[0]}px;color:${rgb(inkOf(n, bg), 1 - n.tt)};` +
      `font:${weight} ${size}px ${family},system-ui,sans-serif;line-height:1;white-space:${n.wr || n.sc ? 'pre-wrap' : 'pre'};overflow:visible;${stroke}`;
    d.textContent = text;
  }
  for (const k of n.k || []) d.appendChild(domNode(k, r, texts, bg));
  return d;
}

// ---------- face placement ----------
// Roblox NormalId -> outward normal and the reader's right-hand direction, in the part's own axes
const FACES = {
  Front: { n: [0, 0, -1], r: [-1, 0, 0], u: [0, 1, 0] }, Back: { n: [0, 0, 1], r: [1, 0, 0], u: [0, 1, 0] },
  Right: { n: [1, 0, 0], r: [0, 0, -1], u: [0, 1, 0] }, Left: { n: [-1, 0, 0], r: [0, 0, 1], u: [0, 1, 0] },
  Top: { n: [0, 1, 0], r: [1, 0, 0], u: [0, 0, -1] }, Bottom: { n: [0, -1, 0], r: [1, 0, 0], u: [0, 0, 1] },
};
const dims = (size, axis) => Math.abs(axis[0]) * size[0] + Math.abs(axis[1]) * size[1] + Math.abs(axis[2]) * size[2];

export async function loadSigns(scene, billboards, base = './', { lowDetail = false } = {}) {
  const data = await (await fetch(base + 'data/signs.json')).json();
  await document.fonts.load("40px 'Fredoka One'").catch(() => {});
  await Promise.all([700, 900].map(w => document.fonts.load(`${w} 40px Gotham`).catch(() => {})));
  const group = new THREE.Group();
  group.name = 'Signs';
  const plane = new THREE.PlaneGeometry(1, 1);
  const textureCache = new Map();
  let surfaces = 0, boards = 0;
  const moving = [];   // signs on buses, taxis, drones ...: [vehicle number, mesh]
  for (const s of data.signs) {
    if (s.x.some(x => x === 'Biodiversity Review' || x.includes('Biodiversity Topics:'))) continue;   // boards hidden in the Roblox game too
    const t = data.templates[s.t - 1];
    const rot = new THREE.Matrix4().set(s.cf[3], s.cf[4], s.cf[5], 0, s.cf[6], s.cf[7], s.cf[8], 0, s.cf[9], s.cf[10], s.cf[11], 0, 0, 0, 0, 1);
    const pos = new THREE.Vector3(s.cf[0], s.cf[1], s.cf[2]);
    if (t.kind === 'S') {
      const f = FACES[t.face] || FACES.Front, size = s.size || [1, 1, 1];
      const fw = dims(size, f.r), fh = dims(size, f.u);
      // FixedSize: CanvasSize stretched over the face. PixelsPerStud: the face at that many pixels a stud.
      const cw = t.sm === 'PixelsPerStud' ? fw * t.ppm : t.cs[0], ch = t.sm === 'PixelsPerStud' ? fh * t.ppm : t.cs[1];
      const key = s.t + '|' + s.x.join('\u0001') + '|' + cw.toFixed(1) + 'x' + ch.toFixed(1);
      let tex = textureCache.get(key);
      if (!tex) {
        // keep textures sharp but small: at most 512 px on the long side (256 in low detail)
        const k = Math.min(1, (lowDetail ? 256 : 512) / Math.max(cw, ch)) * 2;
        const cv = document.createElement('canvas');
        cv.width = Math.max(4, Math.round(cw * k)); cv.height = Math.max(4, Math.round(ch * k));
        const ctx = cv.getContext('2d');
        ctx.scale(cv.width / cw, cv.height / ch);
        const root = { x: 0, y: 0, w: cw, h: ch };
        const texts = [...s.x];
        for (const n of t.k) drawNode(ctx, n, root, texts);
        tex = new THREE.CanvasTexture(cv);
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = 4;
        textureCache.set(key, tex);
      }
      // LightInfluence 0 = full bright like Roblox (unlit); otherwise lit by the scene
      const mat = t.lit > 0.5 ? new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.8 })
        : new THREE.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: true });
      mat.polygonOffset = true; mat.polygonOffsetFactor = -2;
      mat.depthWrite = false;
      const m = new THREE.Mesh(plane, mat);
      const n = new THREE.Vector3(...f.n), r = new THREE.Vector3(...f.r), u = new THREE.Vector3(...f.u);
      const local = new THREE.Matrix4().makeBasis(r.clone().multiplyScalar(fw), u.clone().multiplyScalar(fh), n.clone());
      local.setPosition(n.clone().multiplyScalar(dims(size, f.n) / 2 + 0.02));
      m.matrixAutoUpdate = false;
      m.matrix.copy(new THREE.Matrix4().makeTranslation(pos.x, pos.y, pos.z).multiply(rot).multiply(local));
      m.renderOrder = 2;
      if (s.mv !== undefined) moving.push([s.mv, m]); else group.add(m);
      surfaces++;
    } else {
      // BillboardGui: Size offsets in pixels; StudsOffset is in camera space (up on screen ~ world up here),
      // StudsOffsetWorldSpace in world space.
      const w = t.bs[1], h = t.bs[3];
      const root = { x: 0, y: 0, w, h };
      const el = document.createElement('div');
      el.style.cssText = `width:${w}px;height:${h}px;pointer-events:none`;
      const texts = [...s.x];
      for (const n of t.k) el.appendChild(domNode(n, root, texts));
      const off = [t.sow[0] + t.so[0], t.sow[1] + t.so[1], t.sow[2] + t.so[2]];
      billboards.add({ pos: [pos.x, pos.y, pos.z], offset: off, px: [w, h], maxDistance: t.md || Infinity, el });
      boards++;
    }
  }
  scene.add(group);
  return { group, surfaces, boards, moving };
}
