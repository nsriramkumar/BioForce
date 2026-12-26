// Roblox BillboardGui on the web: a DOM element that follows a point in the world.
// size: {px: [w, h]} for a fixed pixel size (Offset), or {studs: [w, h]} to scale with distance (Scale).
// maxDistance hides it when the camera is farther away, like BillboardGui.MaxDistance.
import * as THREE from 'three';

const v = new THREE.Vector3();

export class Billboards {
  constructor(camera) {
    this.camera = camera;
    this.items = [];
    this.layer = document.createElement('div');
    this.layer.className = 'bf-billboards';
    this.layer.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:5;overflow:hidden';
    document.body.appendChild(this.layer);
  }

  add({ pos, el, px, studs, maxDistance = Infinity, offset = [0, 0, 0], fontScale = 0.3 }) {
    el.style.position = 'absolute';
    el.style.left = el.style.top = '0';
    el.style.transformOrigin = '50% 50%';
    const display = el.style.display || 'block';
    el.style.display = 'none';
    this.layer.appendChild(el);
    const item = { pos: new THREE.Vector3(...pos).add(new THREE.Vector3(...offset)), el, px, studs, maxDistance, fontScale, display, visible: true };
    if (px) { el.style.width = px[0] + 'px'; el.style.height = px[1] + 'px'; }
    this.items.push(item);
    return item;
  }

  remove(item) { item.el.remove(); this.items = this.items.filter(i => i !== item); }

  update() {
    const cam = this.camera, w = innerWidth, h = innerHeight;
    const focal = (h / 2) / Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2);
    const labels = [];   // fixed-size labels on screen this frame
    for (const it of this.items) {
      const dist = cam.position.distanceTo(it.pos);
      v.copy(it.pos).project(cam);
      const show = !this.hidden && it.visible && dist <= it.maxDistance && v.z < 1 && Math.abs(v.x) < 1.3 && Math.abs(v.y) < 1.3;
      if (!show) { if (it.el.style.display !== 'none') it.el.style.display = 'none'; continue; }
      if (it.el.style.display === 'none') it.el.style.display = it.display;
      const x = (v.x + 1) / 2 * w, y = (1 - v.y) / 2 * h;
      let bw, bh;
      if (it.studs) { bw = it.studs[0] * focal / dist; bh = it.studs[1] * focal / dist; it.el.style.width = bw + 'px'; it.el.style.height = bh + 'px'; it.el.style.fontSize = (bh * it.fontScale) + 'px'; }
      else { bw = it.px[0]; bh = it.px[1]; }
      it.el.style.zIndex = String(100000 - Math.round(dist));
      if (it.studs || !it.el.textContent) it.el.style.transform = `translate(${(x - bw / 2).toFixed(1)}px,${(y - bh / 2).toFixed(1)}px)`;
      else labels.push({ it, dist, x: x - bw / 2, y: y - bh / 2, w: bw, h: bh });
    }
    // Labels never cover each other: the nearest keeps its place, a farther one moves up until it is clear,
    // and steps aside when there is no room (it comes back as the player gets closer).
    // (labels marked low, like the plant tags, always give way to the signs of the course)
    labels.sort((a, b) => (a.it.low || 0) - (b.it.low || 0) || a.dist - b.dist);
    const placed = [], now = performance.now();
    // the panels along the top of the screen (main.js lists them): labels step down below them instead of hiding behind
    if (this.avoid && now - (this.avoidAt || 0) > 400) {
      this.avoidAt = now;
      this.walls = labels.length ? this.avoid().filter(e => e?.offsetParent !== undefined && e.offsetWidth).map(e => { const r = e.getBoundingClientRect(); return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, tiles: e.classList.contains('bf-dock') }; }).filter(r => r.width > 4) : [];
    }
    for (const l of labels) {
      const from = l.y, fromX = l.x;
      let clear = false, down = false;
      for (let i = 0; i < 8 && !clear; i++) {
        const wall = (this.walls || []).find(p => l.x < p.right && p.left < l.x + l.w && l.y < p.bottom + 3 && p.top < l.y + l.h + 3);
        if (wall?.tiles) { l.x = wall.right + 12; continue; }   // the menu tiles: step out to their right
        if (wall) { l.y = wall.bottom + 4; down = true; continue; }
        const hit = placed.find(p => l.x < p.x + p.w && p.x < l.x + l.w && l.y < p.y + p.h + 3 && p.y < l.y + l.h + 3);
        if (hit) l.y = down ? hit.y + hit.h + 4 : hit.y - l.h - 4; else clear = true;
      }
      const ok = clear && Math.abs(from - l.y) <= 130 && l.x - fromX <= 120;
      if (ok) placed.push(l);
      l.it.el.style.opacity = ok ? '' : '0';
      l.it.el.style.transform = `translate(${l.x.toFixed(1)}px,${l.y.toFixed(1)}px)`;
    }
  }
}
