// Frame pacer: even motion on computers that can't hold 60 fps.
// When frames take longer than one screen refresh, the browser shows some frames for 1 refresh and
// some for 2 or 3 (16 ms, 33 ms, 50 ms ...). Turning and walking then move a different amount each
// frame, which looks like "go, stop, jerk". On such a computer the pacer draws at a steady 30 fps
// instead, so every frame moves the same amount. When the graphics chip has room again (it measures
// its own time per frame with a GPU timer where the browser offers one), it goes back to 60.
// The picture itself is unchanged: same resolution, same effects.
export class FramePacer {
  constructor(renderer, look) {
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
    if (t - this.switchedAt < 3000) return;                       // give each mode a few seconds
    if (!this.capped) {
      // most frames miss the 60 Hz refresh: lock to an even 30
      if (this.intervals.length >= 60 && this.median(this.intervals) > 19) this.set(true, t);
    } else if (this.hasGpuTimer) {
      // the graphics chip now finishes well inside one refresh: back to 60
      if (this.gpu.length >= 60 && this.median(this.gpu) < 11) this.set(false, t);
    } else if (t - this.switchedAt > 20000) this.set(false, t);   // no timer: try 60 again now and then
  }

  set(capped, t) {
    this.capped = capped; this.switchedAt = t;
    this.intervals.length = 0; this.gpu.length = 0;
  }
}
