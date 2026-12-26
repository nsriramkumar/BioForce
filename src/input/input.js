// Keyboard + mouse + touch input, matching BioForce on Roblox:
//  WASD / arrows move (left/right arrows turn the camera), Space jumps (hold to keep jumping),
//  Shift toggles sprint (SprintController), right-drag turns the camera, wheel or I/O zoom.
//  Touch (MobileJumpZone): a thumbstick appears where you touch on the left half; the whole
//  bottom-right quarter is a jump zone (hold to keep jumping); the top-right turns the camera;
//  two fingers pinch to zoom; the Sprint button sits just left of the Jump button.
export class Input {
  constructor(dom, cam) {
    this.dom = dom; this.cam = cam;
    this.keys = new Set();
    this.move = { x: 0, y: 0 };      // x right, y forward, -1..1
    this.jump = false; this.sprint = false;
    this.touch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
    this.stick = null; this.looks = new Map(); this.pinch = null;
    this.zoneJumps = new Set(); this.tapFrames = 0;
    this.sprintOn = false;
    addEventListener('keydown', e => {
      if (e.target.tagName === 'INPUT') return;
      this.keys.add(e.code);
      if (e.code === 'Space') e.preventDefault();
      if ((e.code === 'ShiftLeft' || e.code === 'ShiftRight') && !e.repeat) this.setSprint(!this.sprintOn);
    });
    addEventListener('keyup', e => this.keys.delete(e.code));
    addEventListener('blur', () => this.keys.clear());
    dom.addEventListener('contextmenu', e => e.preventDefault());
    dom.addEventListener('wheel', e => { e.preventDefault(); cam.zoom(e.deltaY > 0 ? 1.12 : 1 / 1.12); }, { passive: false });
    let rmb = false, lx = 0, ly = 0;
    dom.addEventListener('mousedown', e => { if (e.button === 2) { rmb = true; lx = e.clientX; ly = e.clientY; dom.requestPointerLock?.(); } });
    addEventListener('mouseup', e => { if (e.button === 2) { rmb = false; document.exitPointerLock?.(); } });
    addEventListener('mousemove', e => {
      if (!rmb) return;
      const dx = document.pointerLockElement ? e.movementX : e.clientX - lx, dy = document.pointerLockElement ? e.movementY : e.clientY - ly;
      lx = e.clientX; ly = e.clientY;
      cam.rotate(dx * 0.008, dy * 0.008);
    });
    if (this.touch) this.buildTouchUI();
  }

  buildTouchUI() {
    const ui = document.createElement('div');
    ui.innerHTML = `
      <div id="tstick" style="position:fixed;width:120px;height:120px;border-radius:50%;background:rgba(255,255,255,.18);border:2px solid rgba(255,255,255,.5);display:none;pointer-events:none;z-index:20">
        <div style="position:absolute;left:35px;top:35px;width:50px;height:50px;border-radius:50%;background:rgba(255,255,255,.7)"></div></div>
      <button id="tjump" aria-label="Jump" style="position:fixed;right:28px;bottom:36px;width:84px;height:84px;border-radius:50%;border:3px solid rgba(255,255,255,.75);background:rgba(30,30,30,.35);z-index:20;touch-action:none">
        <svg viewBox="0 0 24 24" width="44" height="44"><path d="M12 5l-7 8h4v6h6v-6h4z" fill="#fff"/></svg></button>
      <button id="tsprint" aria-label="Sprint" style="position:fixed;right:126px;bottom:46px;width:64px;height:64px;border-radius:50%;border:3px solid rgba(255,255,255,.6);background:rgba(30,30,30,.35);color:#fff;font:700 12px Gotham,Montserrat,system-ui,sans-serif;z-index:20;touch-action:none">Sprint</button>`;
    document.body.appendChild(ui);
    this.touchUI = ui;
    const stickEl = ui.querySelector('#tstick'), knob = stickEl.firstElementChild;
    const jumpBtn = ui.querySelector('#tjump'), sprintBtn = ui.querySelector('#tsprint');
    jumpBtn.addEventListener('pointerdown', e => { e.preventDefault(); this.touchJump = true; });
    jumpBtn.addEventListener('pointerup', () => { this.touchJump = false; });
    jumpBtn.addEventListener('pointercancel', () => { this.touchJump = false; });
    this.sprintBtn = sprintBtn;
    sprintBtn.addEventListener('pointerdown', e => { e.preventDefault(); this.setSprint(!this.sprintOn); });

    const dom = this.dom;
    dom.style.touchAction = 'none';
    dom.addEventListener('pointerdown', e => {
      if (e.pointerType === 'mouse') return;
      try { dom.setPointerCapture(e.pointerId); } catch {}
      if (e.clientX >= innerWidth * 0.5 && e.clientY >= innerHeight * 0.5) { // MobileJumpZone
        this.zoneJumps.add(e.pointerId); this.tapFrames = 6;
      } else if (!this.stick && e.clientX < innerWidth * 0.5) {
        this.stick = { id: e.pointerId, x: e.clientX, y: e.clientY };
        stickEl.style.display = 'block'; stickEl.style.left = (e.clientX - 60) + 'px'; stickEl.style.top = (e.clientY - 60) + 'px';
      } else {
        this.looks.set(e.pointerId, { x: e.clientX, y: e.clientY });
      }
    });
    dom.addEventListener('pointermove', e => {
      if (this.stick && e.pointerId === this.stick.id) {
        let dx = e.clientX - this.stick.x, dy = e.clientY - this.stick.y;
        const len = Math.hypot(dx, dy), max = 50;
        if (len > max) { dx *= max / len; dy *= max / len; }
        knob.style.transform = `translate(${dx}px,${dy}px)`;
        this.touchMove = { x: dx / max, y: -dy / max };
        return;
      }
      const l = this.looks.get(e.pointerId);
      if (!l) return;
      if (this.looks.size >= 2) { // pinch
        const pts = [...this.looks.values()];
        const before = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        l.x = e.clientX; l.y = e.clientY;
        const after = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        if (before > 0 && after > 0) this.cam.zoom(before / after);
        return;
      }
      this.cam.rotate((e.clientX - l.x) * 0.008, (e.clientY - l.y) * 0.008);
      l.x = e.clientX; l.y = e.clientY;
    });
    const end = e => {
      if (this.stick && e.pointerId === this.stick.id) { this.stick = null; this.touchMove = null; stickEl.style.display = 'none'; knob.style.transform = ''; }
      this.looks.delete(e.pointerId);
      this.zoneJumps.delete(e.pointerId);
    };
    dom.addEventListener('pointerup', end); dom.addEventListener('pointercancel', end);
  }

  setSprint(on) {
    this.sprintOn = on;
    if (this.sprintBtn) {
      this.sprintBtn.textContent = on ? 'Sprint ON' : 'Sprint';
      this.sprintBtn.style.background = on ? 'rgba(80,200,120,.6)' : 'rgba(30,30,30,.35)';
    }
    this.onSprint?.(on);
  }

  poll(dt) {
    const k = this.keys;
    let x = 0, y = 0;
    if (k.has('KeyW') || k.has('ArrowUp')) y += 1;
    if (k.has('KeyS') || k.has('ArrowDown')) y -= 1;
    if (k.has('KeyD')) x += 1;
    if (k.has('KeyA')) x -= 1;
    if (k.has('ArrowLeft')) this.cam.rotate(-2.5 * dt, 0);
    if (k.has('ArrowRight')) this.cam.rotate(2.5 * dt, 0);
    if (k.has('KeyI')) this.cam.zoom(1 - dt * 2);
    if (k.has('KeyO')) this.cam.zoom(1 + dt * 2);
    if (this.touchMove) { x = this.touchMove.x; y = this.touchMove.y; }
    const len = Math.hypot(x, y);
    if (len > 1) { x /= len; y /= len; }
    this.move.x = x; this.move.y = y;
    // a quick tap in the jump zone keeps the jump request alive for a few frames, like MobileJumpZone
    const zone = this.zoneJumps.size > 0 || this.tapFrames > 0;
    if (this.tapFrames > 0) this.tapFrames--;
    this.jump = k.has('Space') || !!this.touchJump || zone;
    this.sprint = this.sprintOn;
  }
}
