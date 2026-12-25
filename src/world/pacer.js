// Frame pacer: even motion on computers that can't hold 60 fps.
// When frames take longer than one screen refresh, the browser shows some frames for 1 refresh and
// some for 2 or 3 (16 ms, 33 ms, 50 ms ...). Turning and walking then move a different amount each
// frame, which looks like "go, stop, jerk". On such a computer the pacer draws at a steady 30 fps
// instead, so every frame moves the same amount. When the graphics chip has room again (it measures
// its own time per frame with a GPU timer where the browser offers one), it goes back to 60.
// Only with the Resolution setting on Auto (a fixed 1080p/720p/... is left alone).
// Before locking to 30 it first tries resolution: on screens that draw more than one pixel per layout
// pixel (laptops at 125-200% scaling) it lowers the drawing resolution in small steps, never below 60% of
// the window size (down to 360p once graphics are on Low), while the GPU needs more than ~12.5 ms a frame (room for a steady 60), and raises it again when there is
// room. Effects, shadows and anti-aliasing stay on.
export class FramePacer {
  // base(): the full-sharpness pixel ratio for the current quality; setRatio(r): apply a pixel ratio
  // auto(): true while the player's Resolution setting is Auto (otherwise the resolution is theirs)
  // lighten(): last resort before 30 fps, e.g. Graphics Auto dropping to Low; true if it changed something
  constructor(renderer, look, { base, start = base, setRatio, auto = () => true, lighten = () => false } = {}) {
    this.renderer = renderer; this.look = look; this.base = base; this.start = start; this.ceiling = Infinity; this.setRatio = setRatio; this.auto = auto; this.lighten = lighten; this.changedAt = 0; this.light = false;
    this.capped = false;        // true: steady 30 fps
    this.intervals = [];        // recent time between frames (ms), while not capped
    this.gpu = [];              // recent GPU time per frame (ms), when measurable
    this.lastDraw = 0;
    this.switchedAt = 0;
    const gl = renderer.getContext();
    const ext = gl.getExtension('EXT_disjoint_timer_query_webgl2');
    if (ext) {
      const pending = [], orig = look.render.bind(look);
      look.render = (scene, camera) => {
        const q = gl.createQuery();
        gl.beginQuery(ext.TIME_ELAPSED_EXT, q); orig(scene, camera); gl.endQuery(ext.TIME_ELAPSED_EXT);
        pending.push(q);
        while (pending.length && gl.getQueryParameter(pending[0], gl.QUERY_RESULT_AVAILABLE)) {
          const p = pending.shift();
          if (!gl.getParameter(ext.GPU_DISJOINT_EXT)) this.push(this.gpu, gl.getQueryParameter(p, gl.QUERY_RESULT) / 1e6);
          gl.deleteQuery(p);
        }
        if (pending.length > 8) gl.deleteQuery(pending.shift());   // results never came back
      };
    }
    this.hasGpuTimer = !!ext;
  }

  push(list, v) { list.push(v); if (list.length > 90) list.shift(); }
  median(list) { const a = [...list].sort((x, y) => x - y); return a[a.length >> 1]; }

  // call at the top of every animation frame; false: skip this one (keeps the steady 30)
  frame(t) {
    if (this.capped && t - this.lastDraw < 1000 / 30 - 4) return false;
    if (!this.capped && this.lastDraw) this.push(this.intervals, t - this.lastDraw);
    this.lastDraw = t;
    this.decide(t);
    return true;
  }

  decide(t) {
    const gpu = this.gpu.length >= 15 ? this.median(this.gpu) : null;
    // 1. resolution: 1/8 steps (1/4 when far too slow), at most every half second
    if (this.base && this.auto() && t - this.changedAt > 500) {
      const full = this.base(), cur = this.look.ratio, start = Math.min(full, this.start());
      // with full graphics stop at 60% of the window; once graphics are light (Low), go on down to 360p
      const floor = this.light ? Math.min(full, Math.max(0.2, 360 / Math.max(1, innerHeight))) : Math.min(start, 1) * 0.6;
      const slow = gpu != null ? gpu > 12.5 : (!this.capped && this.intervals.length >= 30 && this.median(this.intervals) > 19);
      // room for a sharper picture: the chip is quick, or (no timer in this browser) a steady 60 frames a second
      const roomy = gpu != null ? gpu < 7.5 : (!this.capped && this.intervals.length >= 80 && this.median(this.intervals) < 17.6);
      let next = cur;
      if (slow && cur > floor + 1e-3) next = Math.max(floor, cur - (gpu != null && gpu > 20 ? 0.25 : 0.125));
      else if (roomy && cur < Math.min(full, this.ceiling) - 1e-3) next = Math.min(full, this.ceiling, cur + 0.125);
      if (next < cur && cur > start) this.ceiling = next;   // that was too much for this computer: don't climb there again
      if (next !== cur) {
        this.setRatio(next); this.changedAt = t; this.gpu.length = 0; this.intervals.length = 0;
        if (this.capped && next < cur) return;
        if (!this.capped || next < cur) return;
      }
      if (slow && cur > floor + 1e-3) return;      // still stepping down: don't lock to 30 yet
      // lowest resolution and still slow: lighter graphics (Auto only), then measure again
      if (slow && !this.light) {
        this.light = true;   // from now on the resolution may go lower
        if (this.lighten()) { this.changedAt = t; this.gpu.length = 0; this.intervals.length = 0; return; }
        return;
      }
    }
    // a fixed resolution the player picked (1080p ...) stays, but if it's too slow, lighter graphics (Auto only)
    if (this.base && !this.auto() && !this.light && gpu != null && gpu > 12.5 && this.gpu.length >= 30 && t - this.changedAt > 1500) {
      this.light = true;
      if (this.lighten()) { this.changedAt = t; this.gpu.length = 0; this.intervals.length = 0; return; }
    }
    // 2. steady 30 when even the lowest resolution can't hold 60
    if (t - this.switchedAt < 3000) return;
    if (!this.capped) {
      if (this.intervals.length >= 60 && this.median(this.intervals) > 19) this.set(true, t);
    } else if (gpu != null) {
      if (this.gpu.length >= 60 && gpu < 11) this.set(false, t);
    } else if (t - this.switchedAt > 20000) this.set(false, t);   // no timer: try 60 again now and then
  }

  set(capped, t) {
    this.capped = capped; this.switchedAt = t;
    this.intervals.length = 0; this.gpu.length = 0;
  }
}
