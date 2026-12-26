// The Species Book page of BioForce's menu (StarterPlayerScripts.GameMenu renderSpecies): every species from
// the course hunt, found ones in colour, the rest as ❓, a page per biome with its count, and a tap on a card
// to read it. In Roblox it opens from the 📖 SPECIES tile; the tile dock comes with the menus in Phase 7.
import { rgb, css, lerp } from '../world/kit.js';
import { Save } from '../game/save.js';

const FONT = "'Fredoka One','Fredoka',system-ui,sans-serif";
const C = { bg: [16, 41, 44], gold: 'rgb(255,213,108)', text: 'rgb(243,249,238)' };
const INK = 'rgb(18,32,40)';
const capStyle = `font-family:${FONT};color:#fff;text-shadow:-1.5px 0 ${INK},1.5px 0 ${INK},0 -1.5px ${INK},0 1.5px ${INK};white-space:nowrap;overflow:hidden;text-overflow:ellipsis`;

function div(c, html = '') { const d = document.createElement('div'); d.style.cssText = c; d.innerHTML = html; return d; }
// TextScaled: shrink a one-line label until it fits its box
function shrink(el, min = 8) {
  let size = parseFloat(getComputedStyle(el).fontSize);
  const range = document.createRange();
  const wide = () => { range.selectNodeContents(el); return range.getBoundingClientRect().width > el.clientWidth - 1; };
  while (size > min && wide()) { size -= 0.5; el.style.fontSize = size + 'px'; }
}

export class SpeciesBookPage {
  constructor(Book, hunt, missions) {
    this.missions = missions;
    this.Book = Book; this.hunt = hunt;
    this.shade = div('position:fixed;inset:0;background:rgba(0,0,0,.35);display:none;z-index:55;align-items:center;justify-content:center');
    this.panel = div(`position:relative;width:100px;height:100px;background:${css(C.bg)};
      border-radius:12px;color:${C.text};font:700 17px Gotham,Montserrat,system-ui,sans-serif;box-sizing:border-box`);
    this.title = div('position:absolute;left:60px;right:60px;top:0;height:48px;line-height:48px;text-align:center;white-space:nowrap;overflow:hidden;font:700 26px Gotham,Montserrat,system-ui,sans-serif');
    this.close = document.createElement('button');
    this.close.textContent = 'X';
    this.close.style.cssText = `position:absolute;right:12px;top:8px;width:40px;height:36px;border:0;border-radius:12px;background:${C.gold};color:${css(C.bg)};font:700 16px Gotham,Montserrat,system-ui,sans-serif;cursor:pointer`;
    this.close.onclick = () => this.hide();
    this.notice = div('position:absolute;left:16px;right:16px;top:48px;height:42px;display:flex;align-items:center;justify-content:center;text-align:center;font:700 15px/1.2 Gotham,Montserrat,system-ui,sans-serif');
    this.content = div('position:absolute;left:20px;right:20px;top:98px;bottom:22px;overflow-y:auto;overflow-x:hidden;display:flex;flex-direction:column;gap:8px;padding-right:6px;scrollbar-color:rgb(120,150,150) transparent;scrollbar-width:thin');
    this.panel.append(this.title, this.close, this.notice, this.content);
    this.shade.appendChild(this.panel);
    document.body.appendChild(this.shade);
    this.shade.addEventListener('pointerdown', e => e.stopPropagation());
    hunt.onChange(() => { if (this.open) this.render(); });
  }

  get open() { return this.shade.style.display !== 'none'; }
  show() { this.shade.style.display = 'flex'; this.render(); }
  hide() { this.shade.style.display = 'none'; }

  render() {
    const B = this.Book, set = this.hunt.found, n = set.size, low = innerHeight < 560;
    // wide window, up to 5 cards in a row like the game; phones use the whole screen
    Object.assign(this.panel.style, low ? { width: 'min(1100px,calc(100vw - 16px))', height: 'calc(100vh - 12px)' } : { width: 'min(1000px,calc(100vw - 64px))', height: 'min(860px,calc(100vh - 64px))' });
    this.title.style.height = this.title.style.lineHeight = (low ? 40 : 48) + 'px';
    Object.assign(this.notice.style, { top: (low ? 38 : 48) + 'px', height: (low ? 24 : 42) + 'px', fontSize: (low ? 13 : 15) + 'px' });
    Object.assign(this.content.style, { top: (low ? 64 : 92) + 'px', bottom: (low ? 8 : 16) + 'px' });
    this.title.textContent = `📖 SPECIES BOOK • ${n}/${B.Total}`;
    this.title.style.fontSize = '26px';
    this.notice.textContent = 'Touch the glowing ❓ bubbles on the courses to discover real species. Tap a card to read it.';
    this.content.innerHTML = '';
    const detail = div(`color:${C.gold};font:700 16px/1.3 Gotham,Montserrat,system-ui,sans-serif;white-space:pre-line;flex:none`,
      n === 0 ? 'No species yet. Look for ❓ bubbles above checkpoints 2, 3 and 4 of every course!' : 'Tap a species card to read its fact and how you can help.');
    this.content.appendChild(detail);
    // the real-life mission picked after a quiz
    const M = this.missions, mine = M && Save.get('realMission', null), mission = mine && M.Missions[mine.id];
    if (mission) this.content.appendChild(div(`flex:none;padding:8px 10px;border-radius:10px;background:rgba(110,230,150,.16);color:#fff;font:600 16px/1.35 Gotham,Montserrat,system-ui,sans-serif;white-space:pre-line`, `${M.Header}: ${mission.text}\n${mission.how}`));
    for (const b of B.Biomes) {
      const got = B.List.filter(sp => sp.biome === b.key && set.has(sp.id)).length;
      const total = B.BiomeTotal[b.key] || 9;
      this.content.appendChild(div(`flex:none;height:28px;line-height:28px;overflow:hidden;font:700 18px Gotham,Montserrat,system-ui,sans-serif;white-space:pre;color:${css(lerp(rgb(b.color), [255, 255, 255], 0.35))}`,
        `${b.title}   ${got}/${total}${got >= total ? '   ✅ Page complete' : ''}`));
      this.content.lastChild.dataset.fit = '';
      const grid = div(`flex:none;display:grid;grid-template-columns:repeat(auto-fill,minmax(${low ? 116 : 150}px,1fr));gap:8px`);
      for (const sp of B.List) {
        if (sp.biome !== b.key) continue;
        const r = B.Rarity[sp.level], col = rgb(r.color), have = set.has(sp.id);
        const card = div(`position:relative;height:86px;border-radius:12px;box-sizing:border-box;cursor:pointer;
          background:${have ? css(lerp(col, C.bg, 0.62)) : 'rgb(30,48,56)'};border:2px solid ${have ? css(col) : 'rgb(70,90,100)'}`,
          `<div style="position:absolute;left:0;right:0;top:4px;height:38px;font-size:30px;display:flex;align-items:center;justify-content:center">${have ? sp.icon : '❓'}</div>
           <div style="position:absolute;left:4px;right:4px;top:44px;height:18px;font-size:16px;text-align:center;${capStyle}" data-fit>${have ? sp.name : '???'}</div>
           <div style="position:absolute;left:4px;right:4px;top:64px;height:14px;font-size:12px;text-align:center;${capStyle};text-overflow:clip;color:${css(col)}" data-fit>${r.name} • ${sp.level}${low ? '' : ' course'}</div>`);
        card.onclick = () => {
          detail.textContent = have ? `${sp.icon}  ${sp.name}: ${sp.fact}\n💚 How you can help: ${sp.help}`
            : `❓ Still hidden! Look above checkpoint ${sp.stage} of the ${b.title.replace(/^\S+\s/, '')} ${sp.level} course.`;
          this.content.scrollTop = 0;
        };
        grid.appendChild(card);
      }
      this.content.appendChild(grid);
    }
    shrink(this.title, 12);
    for (const el of this.content.querySelectorAll('[data-fit]')) shrink(el);
  }
}
