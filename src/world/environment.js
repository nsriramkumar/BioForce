// Renderer, sky, haze and lights matching the place's Lighting and the City look from BiomeAmbience:
//  Lighting (2026-12-25, realistic light): ClockTime 15.2, GeographicLatitude 28, Brightness 3.2, Ambient 92,98,108,
//            OutdoorAmbient 152,158,168, GlobalShadows on, ShadowSoftness 0.25, a slightly warm sun.
//  Atmosphere (City values set by BiomeAmbience): Density 0.28, Offset 0.25, Color 205,218,236,
//            Decay 110,128,165, Glare 0.15, Haze 0.25.
//  SunRays Intensity 0.12. The colour grade and bloom are in look.js.
import * as THREE from 'three';

// The City sky is a custom Roblox skybox (not ours to copy). Its colours, sampled from an in-game screenshot
// (BioForce_Guide_Screenshots/Course_Guide_City_Easy.png): deep blue overhead, light blue at the horizon.
const srgb = (r, g, b) => new THREE.Color().setRGB(r / 255, g / 255, b / 255, THREE.SRGBColorSpace);
const SKY_TOP = srgb(38, 135, 245), SKY_MID = srgb(62, 168, 252), SKY_HORIZON = srgb(150, 205, 248);
// haze: the Atmosphere colour (205,218,236) seen against that sky
export const HAZE = srgb(165, 204, 242);

// mirror: the version seen in shiny things, with a rough skyline and street around the horizon, so glass towers
// reflect "other buildings" low down and the sky higher up
function skyDome(sunDir, mirror = false) {
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: SKY_TOP }, mid: { value: SKY_MID }, horizon: { value: SKY_HORIZON }, sun: { value: sunDir }, mirror: { value: mirror ? 1 : 0 } },
    vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_Position = p.xyww; }',
    fragmentShader: `uniform vec3 top; uniform vec3 mid; uniform vec3 horizon; uniform vec3 sun; uniform float mirror; varying vec3 vDir;
      void main(){
        float h = max(vDir.y, 0.);
        vec3 c = mix(horizon, mid, smoothstep(0., 0.25, h));
        c = mix(c, top, smoothstep(0.25, 0.9, h));
        if (vDir.y < 0.) c = horizon;
        // soft clouds low in the sky, like the Roblox skybox's (drawn here, not copied)
        if (vDir.y > 0.) {
          vec2 uv = vDir.xz / (vDir.y + 0.12) * 1.6;
          float n = 0., a = 0.5;
          for (int i = 0; i < 4; i++) { vec2 q = floor(uv), f = fract(uv); f = f * f * (3. - 2. * f);
            float h00 = fract(sin(dot(q, vec2(127.1, 311.7))) * 43758.5), h10 = fract(sin(dot(q + vec2(1, 0), vec2(127.1, 311.7))) * 43758.5);
            float h01 = fract(sin(dot(q + vec2(0, 1), vec2(127.1, 311.7))) * 43758.5), h11 = fract(sin(dot(q + vec2(1, 1), vec2(127.1, 311.7))) * 43758.5);
            n += a * mix(mix(h00, h10, f.x), mix(h01, h11, f.x), f.y); uv *= 2.03; a *= 0.5; }
          float cloud = smoothstep(0.55, 0.8, n) * (1. - smoothstep(0.22, 0.8, vDir.y));
          c = mix(c, vec3(1.), cloud * 0.85);
        }
        if (mirror > .5) {
          float turn = atan(vDir.z, vDir.x) * 9.5, id = floor(turn), tall = .06 + .34 * fract(sin(id * 91.7) * 4375.5);
          vec3 block = mix(vec3(.10, .15, .22), vec3(.30, .38, .46), fract(sin(id * 37.3) * 951.1)) * (.85 + .3 * step(.5, fract(vDir.y * 26.)));
          if (vDir.y < tall) c = mix(block, c, .18);
          if (vDir.y < -.02) c = vec3(.17, .18, .19);
        }
        float s = max(dot(normalize(vDir), sun), 0.);
        c += vec3(1., .95, .85) * (pow(s, 1200.) * 6. + pow(s, 60.) * 0.25);   // sun disc and soft glare
        gl_FragColor = vec4(c, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), material);
  mesh.frustumCulled = false;
  mesh.renderOrder = -1;
  mesh.onBeforeRender = (r, s, camera) => { mesh.position.copy(camera.position); mesh.scale.setScalar(camera.far * 0.9); mesh.updateMatrixWorld(); };
  return mesh;
}

export function createRenderer() {
  // The 3D scene is drawn into Look's own 4x-multisampled target (look.js), which smooths the edges;
  // the page canvas only receives the finished full-screen picture, so it needs no multisampling or depth.
  const renderer = new THREE.WebGLRenderer({ antialias: false, depth: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(innerWidth, innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  document.body.appendChild(renderer.domElement);
  return renderer;
}

export function createEnvironment(scene) {
  // 15.2 h at latitude 28: 3.2 h past noon (48 degrees), so about 36 degrees above the horizon in the west: long, warm shadows
  const hour = THREE.MathUtils.degToRad(3.2 * 15), lat = THREE.MathUtils.degToRad(28);
  const sunDir = new THREE.Vector3(-Math.sin(hour), Math.cos(hour) * Math.cos(lat), Math.cos(hour) * Math.sin(lat)).normalize();
  const sky = skyDome(sunDir);
  scene.add(sky);
  // Atmosphere haze: exponential, so near streets stay crisp and the far skyline fades to the haze colour
  const fog = new THREE.FogExp2(HAZE.clone(), 0.00024);
  scene.fog = fog;
  const hemi = new THREE.HemisphereLight(0xcfe0f6, 0x928e86, 1.35); // OutdoorAmbient from the sky
  scene.add(hemi);
  scene.add(new THREE.AmbientLight(0x5c626c, 0.7));                 // Ambient 92,98,108
  const sun = new THREE.DirectionalLight(0xffe8c6, 3.3);            // Brightness 3.2, warm
  sun.castShadow = true;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.04;
  sun.shadow.radius = 2;                                            // ShadowSoftness 0.2
  scene.add(sun, sun.target);
  const snap = new THREE.Vector3();
  const env = {
    sun, sunDir, sky, fog, hemi,
    // keep the shadow box centred on what the player sees
    follow(center, size = 450, res = 4096) {
      if (sun.shadow.mapSize.x !== res) { sun.shadow.mapSize.set(res, res); sun.shadow.map?.dispose(); sun.shadow.map = null; }
      const c = sun.shadow.camera;
      if (c.right !== size) { c.left = -size; c.right = size; c.top = size; c.bottom = -size; c.near = 10; c.far = 2000; c.updateProjectionMatrix(); }
      // the box moves in 24-stud steps, so the cached city shadows (shadowCache.js) stay valid
      // between steps; the player always stays well inside the box
      const step = 24;
      snap.set(Math.round(center.x / step) * step, Math.round(center.y / step) * step, Math.round(center.z / step) * step);
      if (snap.equals(sun.target.position)) return;
      sun.target.position.copy(snap);
      sun.position.copy(snap).addScaledVector(sunDir, 800);
    },
    // low detail: thicker haze so the shorter view distance fades out instead of cutting off
    setViewDistance(k) { fog.density = 0.00024 / Math.max(0.3, k) ** 1.4; },
  };
  // the sky as a reflection map for shiny materials (Glass, Metal ...): Roblox reflects its skybox
  env.reflections = renderer => {
    const pm = new THREE.PMREMGenerator(renderer), only = new THREE.Scene();
    const copy = new THREE.Mesh(sky.geometry, skyDome(sunDir, true).material); copy.scale.setScalar(500); only.add(copy);
    const tex = pm.fromScene(only, 0, 1, 1000).texture; pm.dispose();
    return tex;
  };
  return env;
}
