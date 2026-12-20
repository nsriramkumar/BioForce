// Roblox material surfaces (Concrete, Brick, Grass, WoodPlanks, Asphalt, Pavement, Slate, DiamondPlate ...).
// Roblox's own material textures can't be copied, so each gets a lookalike pattern drawn here in code
// (greyscale, 256 x 256, tiling). The shader lays it on in world space from three sides ("triplanar"),
// so it keeps the same size on every part whatever the part's size, like Roblox's studs-based tiling,
// and only shades the part's own colour (the colours stay exactly Roblox's).
import * as THREE from 'three';

// a small seeded random, so the patterns are the same on every visit
function rng(seed) { return () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }; }

function canvas(draw, seed) {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d'); const r = rng(seed);
  g.fillStyle = 'rgb(128,128,128)'; g.fillRect(0, 0, 256, 256);
  draw(g, r);
  return c;
}
function speckle(g, r, n, size, lo, hi) {
  for (let i = 0; i < n; i++) {
    const v = Math.round(lo + r() * (hi - lo));
    g.fillStyle = `rgb(${v},${v},${v})`;
    const s = size * (0.5 + r());
    const x = r() * 256, y = r() * 256;
    for (const dx of [0, -256, 256]) for (const dy of [0, -256, 256]) g.fillRect(x + dx, y + dy, s, s);
  }
}
function blotches(g, r, n, rad, lo, hi, alpha) {
  for (let i = 0; i < n; i++) {
    const v = Math.round(lo + r() * (hi - lo)), x = r() * 256, y = r() * 256, rr = rad * (0.4 + r());
    for (const dx of [0, -256, 256]) for (const dy of [0, -256, 256]) {
      const grd = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, rr);
      grd.addColorStop(0, `rgba(${v},${v},${v},${alpha})`); grd.addColorStop(1, `rgba(${v},${v},${v},0)`);
      g.fillStyle = grd; g.fillRect(x + dx - rr, y + dy - rr, rr * 2, rr * 2);
    }
  }
}

const PATTERNS = {
  concrete: [r => canvas((g, r) => { blotches(g, r, 40, 40, 110, 150, 0.25); speckle(g, r, 3000, 1.2, 95, 165); }, 11), 1 / 8, 0.32],
  pavement: [r => canvas((g, r) => { blotches(g, r, 30, 30, 112, 145, 0.3); speckle(g, r, 2500, 1.3, 100, 160);
    g.strokeStyle = 'rgb(88,88,88)'; g.lineWidth = 3; for (let i = 0; i <= 256; i += 128) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 256); g.moveTo(0, i); g.lineTo(256, i); g.stroke(); } }, 12), 1 / 8, 0.38],
  asphalt: [r => canvas((g, r) => { speckle(g, r, 6000, 1.1, 85, 175); blotches(g, r, 20, 40, 110, 140, 0.25); }, 13), 1 / 6, 0.35],
  slate: [r => canvas((g, r) => { for (let y = 0; y < 256; y += 6 + r() * 10) { const v = 105 + r() * 45; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(0, y, 256, 4 + r() * 10); } speckle(g, r, 1500, 1.5, 100, 160); }, 14), 1 / 10, 0.4],
  brick: [r => canvas((g, r) => {
    g.fillStyle = 'rgb(170,170,170)'; g.fillRect(0, 0, 256, 256);          // mortar
    const bw = 64, bh = 32;
    for (let row = 0; row < 8; row++) for (let col = -1; col < 5; col++) {
      const x = col * bw + (row % 2 ? bw / 2 : 0), v = 105 + r() * 40;
      g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x + 3, row * bh + 3, bw - 6, bh - 6);
    }
    speckle(g, r, 1500, 1.2, 90, 150);
  }, 15), 1 / 8, 0.5],
  cobblestone: [r => canvas((g, r) => { g.fillStyle = 'rgb(90,90,90)'; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 70; i++) { const v = 115 + r() * 50, x = r() * 256, y = r() * 256, s = 14 + r() * 16; g.fillStyle = `rgb(${v},${v},${v})`; g.beginPath(); g.ellipse(x, y, s, s * 0.8, r() * 3, 0, 7); g.fill(); } }, 16), 1 / 8, 0.45],
  grass: [r => canvas((g, r) => { blotches(g, r, 60, 30, 100, 160, 0.35); speckle(g, r, 5000, 1.6, 90, 175); }, 17), 1 / 5, 0.62],
  leafygrass: [r => canvas((g, r) => { blotches(g, r, 60, 26, 95, 165, 0.4); speckle(g, r, 6000, 2, 85, 180); }, 18), 1 / 5, 0.62],
  ground: [r => canvas((g, r) => { blotches(g, r, 50, 35, 100, 155, 0.35); speckle(g, r, 3000, 1.4, 95, 165); }, 19), 1 / 8, 0.38],
  mud: [r => canvas((g, r) => { blotches(g, r, 60, 40, 95, 150, 0.4); }, 20), 1 / 8, 0.35],
  sand: [r => canvas((g, r) => { speckle(g, r, 9000, 1, 105, 160); blotches(g, r, 20, 50, 115, 140, 0.2); }, 21), 1 / 6, 0.3],
  wood: [r => canvas((g, r) => { for (let x = 0; x < 256; x += 2) { const v = 115 + Math.sin(x * 0.21 + Math.sin(x * 0.05) * 3) * 18 + r() * 10; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x, 0, 2, 256); } }, 22), 1 / 6, 0.4],
  woodplanks: [r => canvas((g, r) => { for (let y = 0; y < 256; y += 32) { const base = 110 + r() * 35;
    for (let x = 0; x < 256; x += 2) { const v = base + Math.sin(x * 0.3 + y) * 9 + r() * 8; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x, y, 2, 32); }
    g.fillStyle = 'rgb(70,70,70)'; g.fillRect(0, y, 256, 2); const cut = r() * 256; g.fillRect(cut, y, 2, 32); } }, 23), 1 / 8, 0.5],
  diamondplate: [r => canvas((g, r) => { g.fillStyle = 'rgb(120,120,120)'; g.fillRect(0, 0, 256, 256); g.fillStyle = 'rgb(175,175,175)';
    for (let y = 0; y < 256; y += 32) for (let x = 0; x < 256; x += 32) { const o = (y / 32) % 2 ? 16 : 0; g.save(); g.translate(x + o + 8, y + 16); g.rotate(((y / 32) % 2 ? 1 : -1) * 0.7); g.fillRect(-9, -2.5, 18, 5); g.restore(); } }, 24), 1 / 4, 0.4],
  metal: [r => canvas((g, r) => { for (let y = 0; y < 256; y++) { const v = 120 + r() * 18; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(0, y, 256, 1); } }, 25), 1 / 6, 0.2],
  fabric: [r => canvas((g, r) => { for (let y = 0; y < 256; y += 4) for (let x = 0; x < 256; x += 4) { const v = ((x + y) / 4) % 2 ? 140 : 116; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x, y, 4, 4); } }, 26), 1 / 2, 0.25],
  granite: [r => canvas((g, r) => { speckle(g, r, 7000, 1.6, 80, 190); }, 27), 1 / 6, 0.35],
  // Roblox Glass has a faint wavy ripple
  glass: [r => canvas((g, r) => { for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x += 4) {
    const v = 128 + Math.sin((y + Math.sin(x * Math.PI / 64) * 10) * Math.PI / 16) * 22; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x, y, 4, 1); } }, 29), 1 / 6, 0.22],
  marble: [r => canvas((g, r) => { blotches(g, r, 30, 60, 120, 150, 0.3); g.strokeStyle = 'rgba(90,90,90,.4)'; for (let i = 0; i < 12; i++) { g.beginPath(); let x = r() * 256, y = 0; g.moveTo(x, y); while (y < 256) { x += (r() - 0.5) * 20; y += 10; g.lineTo(x, y); } g.stroke(); } }, 28), 1 / 10, 0.3],
};

const textures = new Map();
function textureFor(name) {
  if (!textures.has(name)) {
    const t = new THREE.CanvasTexture(PATTERNS[name][0]());
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.colorSpace = THREE.NoColorSpace;
    t.anisotropy = 8;
    t.generateMipmaps = true;
    textures.set(name, t);
  }
  return textures.get(name);
}

export const hasSurface = name => name in PATTERNS;

// Adds the world-space pattern to a MeshStandardMaterial (works with instanced and merged meshes)
// Roblox materials also have normal maps: light catches the bumps. The same pattern is used as a height
// map here (how strongly per material); it costs no extra texture lookups.
const BUMP = { grass: 1.4, leafygrass: 1.6, ground: 0.8, mud: 0.6, cobblestone: 1, brick: 0.8, slate: 0.7,
  concrete: 0.45, pavement: 0.45, asphalt: 0.5, granite: 0.5, woodplanks: 0.5, wood: 0.4, sand: 0.5, diamondplate: 0.8 };

export function addSurface(material, name) {
  if (!PATTERNS[name]) return material;
  const [, scale, strength] = PATTERNS[name];
  const bump = BUMP[name] || 0;
  const uniforms = { detailMap: { value: textureFor(name) }, detailScale: { value: scale }, detailStrength: { value: strength } };
  material.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vDetailPos; varying vec3 vDetailNormal;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec4 dWorld = vec4(transformed, 1.0); vec3 dNormal = objectNormal;
        #ifdef USE_INSTANCING
          dWorld = instanceMatrix * dWorld; dNormal = mat3(instanceMatrix) * dNormal;
        #endif
        dWorld = modelMatrix * dWorld; vDetailPos = dWorld.xyz; vDetailNormal = normalize(mat3(modelMatrix) * dNormal);`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vDetailPos; varying vec3 vDetailNormal; uniform sampler2D detailMap; uniform float detailScale; uniform float detailStrength;')
      .replace('#include <map_fragment>', `#include <map_fragment>
        vec3 bw = pow(abs(normalize(vDetailNormal)), vec3(4.0)); bw /= (bw.x + bw.y + bw.z + 1e-5);
        vec3 dp = vDetailPos * detailScale;
        // flat faces (most of the city) give two of the three sides no weight: skip those lookups.
        // The gradients are taken first so the texture detail level is exactly what a plain lookup picks.
        vec3 dpx = dFdx(dp), dpy = dFdy(dp);
        float dd = 0.0;
        if (bw.x > 0.001) dd += textureGrad(detailMap, dp.zy, dpx.zy, dpy.zy).r * bw.x;
        if (bw.y > 0.001) dd += textureGrad(detailMap, dp.xz, dpx.xz, dpy.xz).r * bw.y;
        if (bw.z > 0.001) dd += textureGrad(detailMap, dp.xy, dpx.xy, dpy.xy).r * bw.z;
        diffuseColor.rgb *= mix(1.0, dd * 2.0, detailStrength);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        #if ${bump > 0 ? 1 : 0}
        {
          // bump from the pattern: tilt the normal along how the height changes across the pixel
          vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition);
          vec3 r1 = cross(sy, normal), r2 = cross(normal, sx);
          float det = dot(sx, r1) * faceDirection;
          float k = ${(bump * 0.04).toFixed(3)};   // bump depth in studs
          vec3 grad = sign(det) * (dFdx(dd) * k * r1 + dFdy(dd) * k * r2);
          normal = normalize(abs(det) * normal - grad);
        }
        #endif`);
  };
  material.customProgramCacheKey = () => 'surface-' + name;
  return material;
}
