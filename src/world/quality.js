// Graphics detail: "high" or "low", chosen automatically, with a manual switch saved in this browser.
//  - Auto picks low on phones and small touch tablets, and on devices that report 4 GB of memory or less.
//    On high, if the game runs under 28 fps for 4 seconds during the first 40 seconds, it drops to low once.
//  - High: shadows, glow and colour grade, up to 2x screen sharpness.
//  - Low: no shadows, no glow pass (the colours stay the same), 1x screen sharpness, 2x edge smoothing,
//    shorter view distance.
const KEY = 'bf.graphics';
// Resolution, like a video player's quality menu: 'auto' (pacer.js picks it from how fast this computer
// draws) or a fixed height in pixels (2160, 480, 360, 250, 240, 100) stretched to fill the window.
const RES_KEY = 'bf.resolution';
export const RESOLUTIONS = ['auto', 2160, 480, 360, 250, 240, 100];

export class Quality {
  constructor({ renderer, look, env, camera, scene, onChange }) {
    Object.assign(this, { renderer, look, env, camera, scene, onChange });
    this.setting = localStorage.getItem(KEY) || 'auto';
    const r = localStorage.getItem(RES_KEY);
    this.resolution = RESOLUTIONS.includes(+r) ? +r : 'auto';
    this.level = this.setting === 'auto' ? Quality.guess() : this.setting;
    this.watch = { t: 0, slow: 0, done: this.setting !== 'auto' || this.level === 'low' };
    this.apply();
  }

  // full sharpness for this screen and detail level (pixels drawn per layout pixel)
  // Auto starts at 360p (fast on every computer). pacer.js lowers it if even that is slow, and raises it step by
  // step up to 1080p while the graphics chip has plenty of room, so strong computers get a sharp picture.
  startRatio() { return Math.min(devicePixelRatio, this.level === 'high' ? 2 : 1, Math.max(0.05, 360 / Math.max(1, innerHeight))); }
  fullRatio() { return Math.max(this.startRatio(), Math.min(devicePixelRatio, 2, (this.level === 'high' ? 1080 : 720) / Math.max(1, innerHeight))); }

  // the pixel ratio the chosen resolution needs in this window (auto: 360p; pacer.js lowers it if needed)
  applyResolution() {
    const ratio = this.resolution === 'auto' ? this.startRatio()
      : Math.min(4, Math.max(0.05, this.resolution / Math.max(1, innerHeight)));
    this.look.setRatio(ratio);
  }

  setResolution(res) {
    this.resolution = res;
    localStorage.setItem(RES_KEY, String(res));
    this.applyResolution();
    this.onChange?.(this.level, this.setting);
  }

  // what is being drawn now, as a video-style name: "720p"
  get drawnName() { return this.look.sceneTarget.height + 'p'; }

  // the graphics chip the browser draws with; software: the browser is not using the graphics chip at all
  get gpuInfo() {
    if (!this._gpu) {
      let name = '';
      try { const gl = this.renderer.getContext(), ext = gl.getExtension('WEBGL_debug_renderer_info');
        name = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER); } catch { /* unknown */ }
      const parts = name.replace(/^ANGLE \(/, '').replace(/\)$/, '').split(',').map(x => x.replace(/\(0x[0-9A-F]+\)|Direct3D.*|vs_\d.*|\(\)/gi, '').trim()).filter(Boolean);
      const short = (parts[1] || parts[0] || '').replace(/\s+/g, ' ');   // "Intel(R) UHD Graphics
      this._gpu = { name: short || 'unknown', software: /SwiftShader|Basic Render|llvmpipe|Software|Microsoft Basic/i.test(name) };
    }
    return this._gpu;
  }

  static guess() {
    const coarse = matchMedia('(pointer: coarse)').matches;
    const small = Math.min(screen.width, screen.height) < 820;
    const lowMem = navigator.deviceMemory && navigator.deviceMemory <= 4;
    return (coarse && small) || lowMem ? 'low' : 'high';
  }

  set(setting) {
    this.setting = setting;
    localStorage.setItem(KEY, setting);
    this.level = setting === 'auto' ? Quality.guess() : setting;
    this.watch.done = setting !== 'auto' || this.level === 'low';
    this.apply();
  }

  apply() {
    const high = this.level === 'high';
    const r = this.renderer;
    this.applyResolution();
    r.shadowMap.enabled = high;
    this.env.sun.castShadow = high;
    this.scene.traverse(o => { if (o.material) for (const m of [].concat(o.material)) m.needsUpdate = true; });
    this.look.enabled = high;
    // edge smoothing: 4x on High, 2x on Low (half the cost, still no jagged edges)
    const samples = high ? 4 : 2;
    if (this.look.sceneTarget.samples !== samples) { this.look.sceneTarget.samples = samples; this.look.sceneTarget.dispose(); }
    this.camera.far = high ? 6000 : 2200;
    this.camera.updateProjectionMatrix();
    this.env.setViewDistance(high ? 1 : 0.6);
    this.onChange?.(this.level, this.setting);
  }

  // called every frame with the current fps (auto mode only drops to low once, early on)
  tick(dt, fps) {
    this.fps = fps;   // shown in Settings
    const w = this.watch;
    if (w.done) return;
    w.t += dt;
    if (w.t > 40) { w.done = true; return; }
    if (w.t < 3) return;              // ignore the loading hitch
    w.slow = fps < 28 ? w.slow + dt : 0;
    if (w.slow > 4) { w.done = true; this.level = 'low'; this.apply(); this.onAutoDrop?.(); }
  }
}
