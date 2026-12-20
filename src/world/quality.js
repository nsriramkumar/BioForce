// Graphics detail: "high" or "low", chosen automatically, with a manual switch saved in this browser.
//  - Auto picks low on phones and small touch tablets, and on devices that report 4 GB of memory or less.
//    On high, if the game runs under 28 fps for 4 seconds during the first 40 seconds, it drops to low once.
//  - High: shadows, glow and colour grade, up to 2x screen sharpness.
//  - Low: no shadows, no glow pass (the colours stay the same), 1x screen sharpness, shorter view distance.
const KEY = 'bf.graphics';

export class Quality {
  constructor({ renderer, look, env, camera, scene, onChange }) {
    Object.assign(this, { renderer, look, env, camera, scene, onChange });
    this.setting = localStorage.getItem(KEY) || 'auto';
    this.level = this.setting === 'auto' ? Quality.guess() : this.setting;
    this.watch = { t: 0, slow: 0, done: this.setting !== 'auto' || this.level === 'low' };
    this.apply();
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
    r.setPixelRatio(Math.min(devicePixelRatio, high ? 2 : 1));
    r.setSize(innerWidth, innerHeight);
    r.shadowMap.enabled = high;
    this.env.sun.castShadow = high;
    this.scene.traverse(o => { if (o.material) for (const m of [].concat(o.material)) m.needsUpdate = true; });
    this.look.enabled = high;
    this.look.setSize();
    this.camera.far = high ? 6000 : 2200;
    this.camera.updateProjectionMatrix();
    this.env.setViewDistance(high ? 1 : 0.6);
    this.onChange?.(this.level, this.setting);
  }

  // called every frame with the current fps (auto mode only drops to low once, early on)
  tick(dt, fps) {
    const w = this.watch;
    if (w.done) return;
    w.t += dt;
    if (w.t > 40) { w.done = true; return; }
    if (w.t < 3) return;              // ignore the loading hitch
    w.slow = fps < 28 ? w.slow + dt : 0;
    if (w.slow > 4) { w.done = true; this.level = 'low'; this.apply(); this.onAutoDrop?.(); }
  }
}
