// Leafy tree crowns. In the Roblox game the ball-shaped tree tops became real leafy crowns (2026-12-25); here every
// green ball is drawn as a dark core with many small leaf cards around it. The leaf picture is drawn in code.
// The colour still comes from the part. Same number of draw calls as the balls had.
import * as THREE from 'three';

function random(seed) { return () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }; }

function leafTexture() {
  const size = 256, c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d'), r = random(77);
  for (let i = 0; i < 95; i++) {
    const a = r() * Math.PI * 2, far = Math.sqrt(r()) * 98, x = size / 2 + Math.cos(a) * far, y = size / 2 + Math.sin(a) * far;
    const v = Math.round(150 + r() * 105), long = 13 + r() * 9, wide = long * (0.42 + r() * 0.16);
    g.save(); g.translate(x, y); g.rotate(a + (r() - 0.5) * 1.6);
    g.fillStyle = `rgb(${v},${v},${v})`;
    g.beginPath(); g.moveTo(-long, 0); g.quadraticCurveTo(0, -wide * 1.5, long, 0); g.quadraticCurveTo(0, wide * 1.5, -long, 0); g.fill();
    g.strokeStyle = `rgba(90,90,90,.55)`; g.lineWidth = 1.2; g.beginPath(); g.moveTo(-long * 0.8, 0); g.lineTo(long * 0.85, 0); g.stroke();
    g.restore();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

// one crown in a 1 x 1 x 1 box (like the ball it replaces)
export function crownGeometry(cards = 120) {
  const pos = [], nor = [], uv = [], col = [], r = random(26096);
  const core = new THREE.IcosahedronGeometry(0.37, 2).toNonIndexed(), cp = core.attributes.position;
  for (let i = 0; i < cp.count; i++) {
    const x = cp.getX(i), y = cp.getY(i), z = cp.getZ(i), l = Math.hypot(x, y, z), k = 0.42 + 0.16 * (y / l);
    pos.push(x, y, z); nor.push(x / l, y / l, z / l); uv.push(0.5, 0.5); col.push(k, k, k);
  }
  const out = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), p = new THREE.Vector3(), n = new THREE.Vector3(), tilt = new THREE.Vector3();
  for (let i = 0; i < cards; i++) {
    const y = 1 - 2 * (i + 0.5) / cards, ring = Math.sqrt(1 - y * y), turn = i * 2.39996;
    out.set(Math.cos(turn) * ring, y, Math.sin(turn) * ring);
    tilt.set(r() - 0.5, r() - 0.5, r() - 0.5).multiplyScalar(1.5).add(out).normalize();
    a.set(r() - 0.5, r() - 0.5, r() - 0.5).cross(tilt).normalize(); b.crossVectors(tilt, a);
    const half = 0.13 + r() * 0.06, far = 0.36 + r() * 0.08, shade = (0.78 + r() * 0.3) * (0.8 + 0.24 * y);
    const corner = [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]];
    for (const [u, v] of corner) {
      p.copy(out).multiplyScalar(far).addScaledVector(a, u * half).addScaledVector(b, v * half);
      n.copy(p).normalize().lerp(tilt, 0.25).normalize();
      pos.push(p.x, p.y, p.z); nor.push(n.x, n.y, n.z); uv.push((u + 1) / 2, (v + 1) / 2); col.push(shade, shade, shade);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
}

let material = null;
export function crownMaterial() {
  if (material) return material;
  material = new THREE.MeshStandardMaterial({ map: leafTexture(), alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.9, vertexColors: true });
  material.onBeforeCompile = sh => {
    // both sides of a leaf card are lit like the round crown, so no card turns black
    sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal = normalize(vNormal);')
      // leaves right in front of the camera fade away, so a tree never hides the player
      .replace('#include <alphatest_fragment>', `#include <alphatest_fragment>
        float leafNear = smoothstep(7., 15., length(vViewPosition));
        if (leafNear < 1. && fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) >= leafNear) discard;`);
  };
  material.customProgramCacheKey = () => 'leaf-crown-fade';
  return material;
}

// a natural green from the part's own colour (same idea as in the Roblox game)
const hsl = {};
export function leafColor(color, i) {
  color.getHSL(hsl, THREE.SRGBColorSpace);
  const vary = ((i * 7919) % 100) / 100 - 0.5;
  if (hsl.h < 0.16) return color.setHSL(THREE.MathUtils.clamp(hsl.h + vary * 0.02, 0.05, 0.15), Math.min(0.75, hsl.s + 0.1), THREE.MathUtils.clamp(hsl.l, 0.38, 0.52), THREE.SRGBColorSpace);   // autumn trees stay golden
  return color.setHSL(THREE.MathUtils.clamp(hsl.h * 0.6 + 0.265 * 0.4 + vary * 0.03, 0.2, 0.37), Math.min(0.62, hsl.s * 0.7 + 0.2), THREE.MathUtils.clamp(hsl.l * 1.1 + vary * 0.06, 0.3, 0.5), THREE.SRGBColorSpace);
}
