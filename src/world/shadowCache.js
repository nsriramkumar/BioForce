// Cached sun shadows: the same shadow map, much less work per frame.
// The city, unions and parked vehicles never move, so their shadow depth is drawn once into a cache and
// only drawn again when the shadow box moves to a new spot (env.follow moves it in steps) or a city part
// is hidden or shown. Every frame the cache is copied into the shadow map (one GPU copy) and only the
// things that move (the player, moving platforms, blades, species, eco props ...) are drawn on top.
// It hooks three.js's own shadow step, so it runs inside renderer.render like the normal shadows.
import * as THREE from 'three';

export class ShadowCache {
  // statics: top-level scene groups that never move
  constructor(renderer, scene, light, statics) {
    Object.assign(this, { renderer, scene, light, statics });
    this.cache = null; this.key = ''; this.map = null; this.dirty = true; this.enabled = true;
    const sm = renderer.shadowMap, orig = sm.render.bind(sm);
    sm.render = (lights, sc, camera) => {
      if (!this.enabled || sc !== this.scene || !sm.enabled || lights.length !== 1 || lights[0] !== light) return orig(lights, sc, camera);
      this.draw(orig, lights, camera);
    };
  }

  invalidate() { this.dirty = true; }

  draw(orig, lights, camera) {
    const r = this.renderer, shadow = this.light.shadow;
    const key = `${this.light.position.x},${this.light.position.y},${this.light.position.z}|${shadow.mapSize.x}`;
    if (!shadow.map || shadow.map !== this.map || key !== this.key || this.dirty || !this.cache) {
      // full pass: statics only, then keep a copy of the depth
      const hide = this.scene.children.filter(o => o.visible && !o.isLight && !this.statics.includes(o));
      hide.forEach(o => { o.visible = false; });
      try { orig(lights, this.scene, camera); } finally { hide.forEach(o => { o.visible = true; }); }
      this.map = shadow.map; this.key = key; this.dirty = false;
      if (!this.cache || this.cache.width !== shadow.map.width) {
        this.cache?.dispose();
        this.cache = new THREE.WebGLRenderTarget(shadow.map.width, shadow.map.height);
        this.cache.depthTexture = new THREE.DepthTexture(shadow.map.width, shadow.map.height, THREE.UnsignedIntType);
        this.cache.depthTexture.format = THREE.DepthFormat;
        const prev = r.getRenderTarget(); r.setRenderTarget(this.cache); r.setRenderTarget(prev);   // allocate it
      }
      if (!this.blit(shadow.map, this.cache)) { this.dirty = true; return orig(lights, this.scene, camera); }
    } else if (!this.blit(this.cache, shadow.map)) { this.dirty = true; return orig(lights, this.scene, camera); }

    // per-frame pass: only what moves, drawn on top of the cached depth (no clear)
    const shown = this.statics.filter(o => o.visible);
    shown.forEach(o => { o.visible = false; });
    const clear = r.clear; r.clear = () => {};
    try { orig(lights, this.scene, camera); } finally { r.clear = clear; shown.forEach(o => { o.visible = true; }); }
  }

  blit(from, to) {
    const r = this.renderer, gl = r.getContext(), state = r.state, props = r.properties;
    const src = props.get(from).__webglFramebuffer, dst = props.get(to).__webglFramebuffer;
    if (!src || !dst) return false;
    const prev = r.getRenderTarget();
    state.bindFramebuffer(gl.READ_FRAMEBUFFER, src);
    state.bindFramebuffer(gl.DRAW_FRAMEBUFFER, dst);
    gl.blitFramebuffer(0, 0, from.width, from.height, 0, 0, to.width, to.height, gl.DEPTH_BUFFER_BIT, gl.NEAREST);
    state.bindFramebuffer(gl.READ_FRAMEBUFFER, null);
    state.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
    r.setRenderTarget(prev);
    return true;
  }
}
