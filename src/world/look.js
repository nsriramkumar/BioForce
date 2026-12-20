// The Modern City "look" from BiomeAmbience (2026-12-20 read): a client ColorCorrection
// (Brightness 0.02, Contrast 0.14, Saturation 0.22, Tint 238,246,255) and Bloom on top of the
// place's own Lighting (Bloom Intensity 0.6 / Threshold 2, plus the City's 0.15 at Threshold 0.9).
// A tiny post-processing chain, written here so no extra library is needed:
//   scene -> HDR target (4x MSAA, the only anti-aliasing: the page canvas has none) -> bright pass + blur at 1/2 and 1/4 size -> combine,
//   ACES tone mapping, sRGB, then the colour correction (in sRGB, like Roblox).
import * as THREE from 'three';

const FULLSCREEN = new THREE.BufferGeometry();
FULLSCREEN.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
const VERT = 'varying vec2 vUv; void main(){ vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0., 1.); }';

function pass(fragmentShader, uniforms, extra = {}) {
  const mesh = new THREE.Mesh(FULLSCREEN, new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader, uniforms, depthTest: false, depthWrite: false, ...extra }));
  mesh.frustumCulled = false;
  const scene = new THREE.Scene(); scene.add(mesh);
  return { scene, material: mesh.material };
}

export class Look {
  constructor(renderer, { brightness = 0.02, contrast = 0.14, saturation = 0.22, tint = [238, 246, 255], bloom = 0.25, threshold = 0.9 } = {}) {
    this.renderer = renderer;
    this.enabled = true;
    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const hdr = { type: THREE.HalfFloatType, depthBuffer: true };
    this.sceneTarget = new THREE.WebGLRenderTarget(4, 4, { ...hdr, samples: 4 });
    this.sceneTarget.resolveDepthBuffer = false;     // only the colour is read afterwards
    this.sceneTarget.resolveStencilBuffer = false;
    this.half = [new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType }), new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType })];
    this.quarter = [new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType }), new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType })];
    this.bright = pass(`uniform sampler2D tex; uniform float threshold; varying vec2 vUv;
      void main(){ vec3 c = texture2D(tex, vUv).rgb; float l = max(c.r, max(c.g, c.b));
        gl_FragColor = vec4(c * smoothstep(threshold, threshold + 0.6, l), 1.); }`,
      { tex: { value: null }, threshold: { value: threshold } });
    this.blur = pass(`uniform sampler2D tex; uniform vec2 dir; varying vec2 vUv;
      void main(){ vec3 s = texture2D(tex, vUv).rgb * 0.227;
        s += (texture2D(tex, vUv + dir * 1.385).rgb + texture2D(tex, vUv - dir * 1.385).rgb) * 0.316;
        s += (texture2D(tex, vUv + dir * 3.231).rgb + texture2D(tex, vUv - dir * 3.231).rgb) * 0.070;
        gl_FragColor = vec4(s, 1.); }`, { tex: { value: null }, dir: { value: new THREE.Vector2() } });
    this.final = pass(`uniform sampler2D tex; uniform sampler2D bloomA; uniform sampler2D bloomB; uniform float bloom;
      uniform float brightness; uniform float contrast; uniform float saturation; uniform vec3 tint; varying vec2 vUv;
      void main(){
        vec3 c = texture2D(tex, vUv).rgb + (texture2D(bloomA, vUv).rgb + texture2D(bloomB, vUv).rgb) * bloom;
        gl_FragColor = vec4(c, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        vec3 g = gl_FragColor.rgb + brightness;
        g = (g - 0.5) * (1. + contrast) + 0.5;
        float l = dot(g, vec3(0.299, 0.587, 0.114));
        g = mix(vec3(l), g, 1. + saturation) * tint;
        gl_FragColor = vec4(clamp(g, 0., 1.), 1.);
      }`, {
      tex: { value: null }, bloomA: { value: null }, bloomB: { value: null }, bloom: { value: bloom },
      brightness: { value: brightness }, contrast: { value: contrast }, saturation: { value: saturation },
      tint: { value: new THREE.Vector3(tint[0] / 255, tint[1] / 255, tint[2] / 255) },
    }, { toneMapped: true });
    // look off (low detail): just tone mapping and sRGB, the same as drawing the scene straight to the screen
    this.plain = pass(`uniform sampler2D tex; varying vec2 vUv;
      void main(){ gl_FragColor = vec4(texture2D(tex, vUv).rgb, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`, { tex: { value: null } }, { toneMapped: true });
    this.setSize();
  }

  setSize() {
    const s = this.renderer.getDrawingBufferSize(new THREE.Vector2());
    this.sceneTarget.setSize(s.x, s.y);
    for (const t of this.half) t.setSize(Math.max(1, s.x >> 1), Math.max(1, s.y >> 1));
    for (const t of this.quarter) t.setSize(Math.max(1, s.x >> 2), Math.max(1, s.y >> 2));
  }

  #blur(targets) {
    const r = this.renderer, [a, b] = targets;
    this.blur.material.uniforms.tex.value = a.texture;
    this.blur.material.uniforms.dir.value.set(1 / a.width, 0);
    r.setRenderTarget(b); r.render(this.blur.scene, this.camera);
    this.blur.material.uniforms.tex.value = b.texture;
    this.blur.material.uniforms.dir.value.set(0, 1 / a.height);
    r.setRenderTarget(a); r.render(this.blur.scene, this.camera);
  }

  render(scene, camera) {
    const r = this.renderer;
    r.setRenderTarget(this.sceneTarget);
    r.render(scene, camera);
    if (!this.enabled) {
      this.plain.material.uniforms.tex.value = this.sceneTarget.texture;
      r.setRenderTarget(null); r.render(this.plain.scene, this.camera); return;
    }
    // bright parts -> half size, blur; again at quarter size for a wider soft glow
    this.bright.material.uniforms.tex.value = this.sceneTarget.texture;
    r.setRenderTarget(this.half[0]); r.render(this.bright.scene, this.camera);
    this.#blur(this.half);
    this.bright.material.uniforms.tex.value = this.half[0].texture;
    this.bright.material.uniforms.threshold.value = 0;
    r.setRenderTarget(this.quarter[0]); r.render(this.bright.scene, this.camera);
    this.bright.material.uniforms.threshold.value = 0.9;
    this.#blur(this.quarter);
    const u = this.final.material.uniforms;
    u.tex.value = this.sceneTarget.texture; u.bloomA.value = this.half[0].texture; u.bloomB.value = this.quarter[0].texture;
    r.setRenderTarget(null);
    r.render(this.final.scene, this.camera);
  }
}
