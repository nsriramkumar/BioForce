// The City's trees, canal animals and plant tags (data/city_life.json, read from the Roblox place 2026-12-26).
// The Roblox trees and animals are Creator Store meshes that may not leave Roblox, so both are lookalikes made in code:
// same places, sizes, colours and swimming routes. Tags follow PlantFactsClient (one open at a time, 34 studs).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { cellKey, shapeGeometry } from './parts.js';
import { crownGeometry, crownMaterial } from './foliage.js';

const col = (g, hex) => {
  g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv');
  const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g;
};
const ball = (x, y, z, sx, sy, sz, hex) => col(new THREE.SphereGeometry(0.5, 14, 10).scale(sx, sy, sz).translate(x, y, z), hex);

// ---------- trees ----------
// puffs of leaves inside the crown's box: [x, y, z, size across, size up] as fractions of the box
const SHAPES = [
  [[0, 0.14, 0, 0.78, 0.72], [-0.2, -0.16, 0.12, 0.62, 0.6], [0.2, -0.14, -0.14, 0.62, 0.62]],                              // round
  [[0, 0.1, 0, 0.7, 0.8], [-0.24, -0.08, 0.14, 0.56, 0.62], [0.24, -0.04, -0.12, 0.56, 0.66], [0.02, -0.12, -0.26, 0.5, 0.56], [0.04, -0.1, 0.27, 0.5, 0.56]], // wide
  [[0, -0.3, 0, 1.08, 0.46], [0, -0.06, 0, 0.82, 0.44], [0, 0.16, 0, 0.56, 0.42], [0, 0.35, 0, 0.3, 0.38]],                  // fir
];
function stemGeometry() {     // 1 high, 1 thick at the foot, with three branches
  const parts = [new THREE.CylinderGeometry(0.28, 0.5, 0.72, 8).translate(0, 0.36, 0)];
  for (let i = 0; i < 3; i++) parts.push(new THREE.CylinderGeometry(0.1, 0.24, 0.5, 6).translate(0, 0.25, 0).rotateZ(0).applyMatrix4(
    new THREE.Matrix4().makeRotationY(i * 2.1).multiply(new THREE.Matrix4().makeShear(0, 0, 3.2, 0, 0, 0))).translate(0, 0.55, 0));
  return mergeGeometries(parts);
}
export function addTrees(scene, trees, lowDetail) {
  const cells = new Map(), group = new THREE.Group(); group.name = 'CityTrees';
  const c = new THREE.Color(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), hsl = {};
  for (const [i, t] of trees.entries()) { const k = cellKey(t[2], t[3], t[4]); if (!cells.has(k)) cells.set(k, []); cells.get(k).push([t, i]); }
  const bark = new THREE.MeshStandardMaterial({ color: 0x6b5240, roughness: 0.95 }), stem = stemGeometry();
  bark.onBeforeCompile = sh => {   // fades right in front of the camera, like the leaves (foliage.js)
    sh.fragmentShader = sh.fragmentShader.replace('#include <alphatest_fragment>', `#include <alphatest_fragment>
      float barkNear = smoothstep(5., 12., length(vViewPosition));
      if (barkNear < 1. && fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) >= barkNear) discard;`);
  };
  for (const list of cells.values()) {
    const leaves = [], stems = [];
    for (const [t, i] of list) {
      const [shape, hex, x, y, z, w, h, d, tx, tz, base, flower] = t;
      const puffs = lowDetail && !flower ? SHAPES[shape].slice(0, 2) : SHAPES[shape], turn = i * 2.4;
      puffs.forEach(([px, py, pz, s, sy], k) => {
        const X = px * Math.cos(turn) - pz * Math.sin(turn), Z = px * Math.sin(turn) + pz * Math.cos(turn);
        c.set('#' + hex).getHSL(hsl); const v = ((i * 13 + k * 7) % 10) / 10 - 0.5;
        leaves.push([new THREE.Vector3(x + X * w, y + py * h, z + Z * d), new THREE.Vector3(w * s * 1.12, h * sy * 1.12, d * s * 1.12), i + k * 1.7,
          c.clone().setHSL(hsl.h + v * 0.02, hsl.s, THREE.MathUtils.clamp(hsl.l + v * 0.05, 0, 1)).multiplyScalar(flower ? 1.25 : 1.1)]);
      });
      const top = shape === 2 ? y : y + h * 0.1, thick = THREE.MathUtils.clamp((top - base) * 0.09, 0.25, 1.1);
      stems.push([new THREE.Vector3((tx + x) / 2, base, (tz + z) / 2), new THREE.Vector3(thick, Math.max(1, top - base), thick), turn]);
    }
    const crowns = new THREE.InstancedMesh(shapeGeometry[4], crownMaterial(), leaves.length), trunks = new THREE.InstancedMesh(stem, bark, stems.length);
    leaves.forEach(([p, s, r, tint], k) => { crowns.setMatrixAt(k, m.compose(p, q.setFromAxisAngle(UP, r), s)); crowns.setColorAt(k, tint); });
    stems.forEach(([p, s, r], k) => trunks.setMatrixAt(k, m.compose(p, q.setFromAxisAngle(UP, r), s)));
    for (const o of [crowns, trunks]) { o.castShadow = o.receiveShadow = true; o.matrixAutoUpdate = false; o.computeBoundingSphere(); group.add(o); }
  }
  scene.add(group); return group;
}

// ---------- canal animals: 1 stud long towards -Z, scaled to their size in Roblox ----------
// a body from rings along Z: [z, half width, half height, height of the middle]
function body(rings, top, belly, sides = 14) {
  const pos = [], colr = [], a = new THREE.Color(top), b = new THREE.Color(belly), mix = new THREE.Color(), pt = (r, k) => {
    const t = k / sides * Math.PI * 2; return [Math.cos(t) * r[1], r[3] + Math.sin(t) * r[2], r[0], Math.sin(t)]; };
  for (let i = 0; i < rings.length - 1; i++) for (let k = 0; k < sides; k++) {
    const p = [pt(rings[i], k), pt(rings[i + 1], k), pt(rings[i + 1], k + 1), pt(rings[i], k), pt(rings[i + 1], k + 1), pt(rings[i], k + 1)];
    for (const v of p) { pos.push(v[0], v[1], v[2]); mix.copy(b).lerp(a, THREE.MathUtils.smoothstep(v[3], -0.5, 0.1)); colr.push(mix.r, mix.g, mix.b); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(colr, 3));
  g.computeVertexNormals();
  const nor = g.attributes.normal, sum = new Map(), key = i => `${pos[i * 3].toFixed(3)},${pos[i * 3 + 1].toFixed(3)},${pos[i * 3 + 2].toFixed(3)}`;   // round, not faceted
  for (let i = 0; i < nor.count; i++) { const s = sum.get(key(i)) || [0, 0, 0]; s[0] += nor.getX(i); s[1] += nor.getY(i); s[2] += nor.getZ(i); sum.set(key(i), s); }
  for (let i = 0; i < nor.count; i++) { const s = sum.get(key(i)), l = Math.hypot(...s) || 1; nor.setXYZ(i, s[0] / l, s[1] / l, s[2] / l); }
  return g;
}
function fin(points, hex) {   // a flat fin from a list of corners
  const pos = []; for (let i = 1; i < points.length - 1; i++) pos.push(...points[0], ...points[i], ...points[i + 1]);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return col(g, hex);
}
function fish(top, belly, fins, spots) {
  const l = [body([[-0.5, 0.01, 0.01, 0], [-0.42, 0.1, 0.17, 0], [-0.25, 0.2, 0.36, 0.02], [-0.02, 0.22, 0.42, 0.02], [0.2, 0.13, 0.27, 0], [0.36, 0.05, 0.12, 0], [0.4, 0.02, 0.1, 0]], top, belly),
    fin([[0, 0, 0.36], [0, 0.42, 0.52], [0, 0.1, 0.45], [0, -0.38, 0.52]], fins), fin([[0, 0.36, -0.12], [0, 0.58, 0.02], [0, 0.42, 0.18], [0, 0.26, 0.2]], fins),
    fin([[0.18, -0.12, -0.18], [0.42, -0.3, -0.02], [0.2, -0.22, -0.02]], fins), fin([[-0.18, -0.12, -0.18], [-0.42, -0.3, -0.02], [-0.2, -0.22, -0.02]], fins),
    ball(0.13, 0.08, -0.4, 0.06, 0.09, 0.05, '#101010'), ball(-0.13, 0.08, -0.4, 0.06, 0.09, 0.05, '#101010')];
  for (const [x, y, z, s, hex] of spots) l.push(ball(x, y, z, s, s * 1.3, s * 0.9, hex));
  return mergeGeometries(l);
}
const MAKE = {
  Koi: () => fish('#f4efe6', '#ffffff', '#f7d9c4', [[0.05, 0.3, -0.2, 0.26, '#e2571c'], [-0.06, 0.34, 0.06, 0.24, '#e2571c'], [0.03, 0.15, 0.24, 0.17, '#e2571c'], [0, 0.18, -0.38, 0.14, '#e2571c']]),
  Salmon: () => fish('#7d8f9c', '#e8c9bd', '#6d7d88', [[0.14, 0.2, -0.05, 0.05, '#33404a'], [-0.14, 0.2, -0.1, 0.05, '#33404a'], [0.1, 0.25, 0.1, 0.05, '#33404a'], [-0.1, 0.25, 0.08, 0.05, '#33404a']]),
  Trout: () => fish('#7a7a3f', '#e9d9a8', '#a9743c', [[0.19, 0.08, -0.12, 0.05, '#b5372a'], [-0.19, 0.08, -0.12, 0.05, '#b5372a'], [0.2, 0.1, 0.05, 0.05, '#b5372a'], [-0.2, 0.1, 0.05, 0.05, '#b5372a'], [0.1, 0.32, 0, 0.05, '#2b2b18'], [-0.1, 0.32, -0.1, 0.05, '#2b2b18']]),
  Dolphin: () => mergeGeometries([body([[-0.5, 0.03, 0.04, -0.06], [-0.4, 0.06, 0.07, -0.05], [-0.35, 0.16, 0.19, 0.02], [-0.2, 0.24, 0.29, 0.03], [0, 0.25, 0.3, 0.02], [0.22, 0.14, 0.18, 0], [0.4, 0.05, 0.07, 0], [0.46, 0.02, 0.03, 0]], '#5f7486', '#e6ecef', 18),
    fin([[0, 0.28, -0.04], [0, 0.6, 0.14], [0, 0.26, 0.14]], '#52667a'), fin([[0, 0, 0.4], [0.42, 0, 0.52], [0, 0, 0.46], [-0.42, 0, 0.52]], '#52667a'),
    fin([[0.2, -0.12, -0.18], [0.5, -0.3, 0], [0.2, -0.15, -0.06]], '#52667a'), fin([[-0.2, -0.12, -0.18], [-0.5, -0.3, 0], [-0.2, -0.15, -0.06]], '#52667a'),
    ball(0.17, 0.02, -0.33, 0.04, 0.05, 0.02, '#101418'), ball(-0.17, 0.02, -0.33, 0.04, 0.05, 0.02, '#101418')]),
  SeaTurtle: () => mergeGeometries([ball(0, 0.12, 0, 0.62, 0.62, 0.72, '#5b6b35'), ball(0, -0.02, 0, 0.58, 0.34, 0.68, '#d8cf9c'), ball(0, 0.08, -0.43, 0.2, 0.36, 0.22, '#7f8f58'),
    ...[-0.15, 0.13].flatMap(z => [ball(-0.12, 0.33, z, 0.2, 0.2, 0.22, '#44522a'), ball(0.12, 0.33, z, 0.2, 0.2, 0.22, '#44522a')]),
    ...[1, -1].flatMap(s => [fin([[s * 0.2, 0, -0.26], [s * 0.5, -0.05, -0.12], [s * 0.46, -0.05, 0.02], [s * 0.22, 0, -0.1]], '#7f8f58'), fin([[s * 0.16, 0, 0.26], [s * 0.3, -0.04, 0.46], [s * 0.12, 0, 0.36]], '#7f8f58'), ball(s * 0.07, 0.14, -0.5, 0.04, 0.08, 0.04, '#101010')])]),
  Duck: () => mergeGeometries([ball(0, -0.12, 0.06, 0.92, 0.46, 0.84, '#8d8a80'), ball(0, -0.1, -0.22, 0.72, 0.4, 0.4, '#6b3f26'), ball(0, 0.12, -0.3, 0.34, 0.44, 0.2, '#f3f1ea'), ball(0, 0.32, -0.32, 0.42, 0.24, 0.24, '#1f6b3d'),
    ball(0, 0.28, -0.46, 0.22, 0.06, 0.16, '#e0a92e'), ball(0.18, 0.36, -0.38, 0.06, 0.05, 0.04, '#101010'), ball(-0.18, 0.36, -0.38, 0.06, 0.05, 0.04, '#101010'), ball(0, -0.04, 0.46, 0.4, 0.14, 0.2, '#2b2a28'),
    ball(0.42, -0.08, 0.08, 0.14, 0.32, 0.56, '#6f6c64'), ball(-0.42, -0.08, 0.08, 0.14, 0.32, 0.56, '#6f6c64')]),
  // the animals of the HICOP obby (course/hicop.js): each in a box of 1 x 1 x 1, the head towards -Z
  Angelfish: () => { const l = [body([[-0.5, 0.03, 0.03, -0.02], [-0.42, 0.18, 0.12, 0], [-0.25, 0.42, 0.32, 0.02], [0, 0.5, 0.4, 0.02], [0.2, 0.32, 0.3, 0], [0.34, 0.12, 0.1, 0], [0.38, 0.08, 0.08, 0]], '#2f3b46', '#3d4a52'),
    fin([[0, 0.38, -0.12], [0, 0.5, 0.2], [0, 0.42, 0.44], [0, 0.2, 0.28]], '#e8c22c'), fin([[0, -0.36, -0.12], [0, -0.5, 0.2], [0, -0.42, 0.44], [0, -0.2, 0.28]], '#e8c22c'), fin([[0, 0, 0.32], [0, 0.22, 0.5], [0, -0.22, 0.5]], '#e8c22c')];
    for (const s of [1, -1]) { l.push(ball(s * 0.2, 0.06, -0.4, 0.12, 0.1, 0.06, '#f4d640'), ball(s * 0.24, 0.06, -0.41, 0.08, 0.06, 0.035, '#101010')); for (const [z, h, w] of [[-0.24, 0.5, 0.34], [-0.08, 0.66, 0.46], [0.1, 0.56, 0.42]]) l.push(ball(s * w * 0.72, 0.02, z, 0.3, h, 0.045, '#e8c22c')); }
    return mergeGeometries(l); },
  BlueTang: () => { const l = [body([[-0.5, 0.05, 0.03, 0], [-0.42, 0.2, 0.2, 0], [-0.22, 0.44, 0.4, 0.01], [0, 0.48, 0.44, 0.01], [0.2, 0.3, 0.3, 0], [0.33, 0.1, 0.1, 0], [0.38, 0.07, 0.08, 0]], '#1f5fe0', '#2a78f2'),
    fin([[0, 0.34, -0.2], [0, 0.5, 0], [0, 0.42, 0.26], [0, 0.2, 0.26]], '#1238a0'), fin([[0, -0.34, -0.1], [0, -0.48, 0.06], [0, -0.4, 0.26], [0, -0.18, 0.26]], '#1238a0'), fin([[0, 0, 0.32], [0, 0.34, 0.5], [0, 0, 0.44], [0, -0.34, 0.5]], '#ffd21c')];
    for (const s of [1, -1]) l.push(ball(s * 0.4, 0.14, 0.02, 0.2, 0.2, 0.46, '#0c1a4a'), ball(s * 0.26, 0.08, -0.38, 0.12, 0.1, 0.05, '#f6f6f6'), ball(s * 0.3, 0.08, -0.385, 0.08, 0.07, 0.03, '#101010'), fin([[s * 0.4, -0.02, -0.2], [s * 0.62, -0.12, -0.02], [s * 0.42, -0.14, -0.08]], '#ffd21c'));
    return mergeGeometries(l); },
  Seal: () => mergeGeometries([body([[-0.2, 0.2, 0.3, 0.02], [-0.08, 0.3, 0.38, -0.08], [0.12, 0.32, 0.34, -0.16], [0.3, 0.2, 0.2, -0.27], [0.42, 0.08, 0.09, -0.38], [0.45, 0.02, 0.03, -0.4]], '#7d848c', '#c9c6bd'),
    ball(0, 0.14, -0.25, 0.36, 0.56, 0.24, '#858c94'), ball(0, 0.35, -0.32, 0.34, 0.3, 0.24, '#8a9199'), ball(0, 0.28, -0.43, 0.22, 0.17, 0.13, '#b4b3ad'), ball(0, 0.32, -0.49, 0.08, 0.06, 0.03, '#1c1c20'),
    ...[1, -1].flatMap(s => [ball(s * 0.11, 0.4, -0.41, 0.06, 0.07, 0.035, '#0e0e12'), fin([[s * 0.24, -0.26, -0.16], [s * 0.5, -0.44, -0.02], [s * 0.4, -0.47, 0.12], [s * 0.24, -0.36, 0.02]], '#5f666e'), fin([[0, -0.4, 0.4], [s * 0.26, -0.44, 0.5], [s * 0.05, -0.44, 0.5]], '#5f666e')])]),
  TreeFrog: () => mergeGeometries([ball(0, -0.06, 0.06, 0.56, 0.6, 0.78, '#4fa63a'), ball(0, -0.2, 0.02, 0.5, 0.42, 0.7, '#e9eac0'), ball(0, 0.1, -0.3, 0.5, 0.46, 0.38, '#58b341'), ball(0, -0.02, -0.36, 0.44, 0.2, 0.28, '#e9eac0'),
    ...[1, -1].flatMap(s => [ball(s * 0.2, 0.32, -0.32, 0.2, 0.3, 0.18, '#58b341'), ball(s * 0.25, 0.33, -0.35, 0.13, 0.2, 0.13, '#e2402c'), ball(s * 0.29, 0.33, -0.38, 0.05, 0.16, 0.06, '#101010'), ball(s * 0.36, -0.22, 0.24, 0.26, 0.4, 0.42, '#4a9c36'), ball(s * 0.3, -0.24, 0.04, 0.12, 0.16, 0.5, '#3f7fd0'),
      ball(s * 0.38, -0.43, 0.02, 0.24, 0.12, 0.28, '#f08a24'), ball(s * 0.32, -0.28, -0.3, 0.12, 0.4, 0.14, '#4fa63a'), ball(s * 0.36, -0.44, -0.4, 0.22, 0.1, 0.2, '#f08a24')])]),
  Deer: () => mergeGeometries([ball(0, 0.02, 0.1, 0.62, 0.32, 0.62, '#b0703a'), ball(0, -0.05, 0.1, 0.5, 0.24, 0.56, '#e8d8bc'), ball(0, 0.06, -0.16, 0.56, 0.34, 0.24, '#b0703a'), ball(0, 0.02, 0.36, 0.6, 0.34, 0.24, '#a86a36'), ball(0, 0.1, 0.48, 0.16, 0.14, 0.06, '#fbf6ec'),
    col(new THREE.CylinderGeometry(0.5, 0.5, 1, 10).scale(0.3, 0.32, 0.13).rotateX(-0.55).translate(0, 0.2, -0.27), '#b0703a'), ball(0, 0.36, -0.37, 0.32, 0.13, 0.17, '#b0703a'), ball(0, 0.335, -0.45, 0.2, 0.08, 0.12, '#c99a6a'), ball(0, 0.345, -0.505, 0.1, 0.035, 0.025, '#1c1512'),
    ...[1, -1].flatMap(s => [ball(s * 0.15, 0.375, -0.4, 0.06, 0.03, 0.025, '#120d0a'), ball(s * 0.24, 0.42, -0.33, 0.2, 0.05, 0.04, '#a86a36'), col(new THREE.CylinderGeometry(0.4, 0.5, 1, 6).scale(0.045, 0.14, 0.014).rotateZ(-s * 0.35).translate(s * 0.12, 0.46, -0.34), '#d9c7a4'), col(new THREE.CylinderGeometry(0.4, 0.5, 1, 6).scale(0.035, 0.08, 0.012).rotateX(-0.9).translate(s * 0.15, 0.46, -0.37), '#d9c7a4'),
      ...[-0.17, 0.35].flatMap(z => [col(new THREE.CylinderGeometry(0.5, 0.34, 1, 8).scale(0.17, 0.26, 0.065).translate(s * 0.17, -0.17, z), '#a86a36'), col(new THREE.CylinderGeometry(0.4, 0.36, 1, 8).scale(0.11, 0.22, 0.038).translate(s * 0.17, -0.37, z), '#96602f'), ball(s * 0.17, -0.485, z - 0.008, 0.13, 0.035, 0.05, '#241a14')]),
      ...[[-0.1, 0.12], [0.02, 0.15], [0.14, 0.13], [0.26, 0.15], [0.36, 0.11], [0.08, 0.07], [0.2, 0.06]].map(([z, y]) => ball(s * 0.255 * (y > 0.1 ? 0.92 : 1.13), y, z, 0.045, 0.03, 0.03, '#f7eedd'))])]),
};

// The new kinds (wisteria, willow, magnolia, dragon's blood tree, African tulip tree): each bunch of leaves and each hanging
// strand at its Roblox place, size and colour. Their trunks and flowers are in data/vehicles.json (mode "still").
function addCrowns(group, all, geometry, shadow) {
  const byTree = new Map();             // one mesh for each tree, so trees out of view are not drawn
  for (const e of all ?? []) { const k = Math.round(e[0] / 14) + (e[2] > 0 ? 'n' : 's'); if (!byTree.has(k)) byTree.set(k, []); byTree.get(k).push(e); }
  for (const list of byTree.values()) addCrown(group, list, geometry, shadow);
}
function addCrown(group, list, geometry, shadow) {
  const mesh = new THREE.InstancedMesh(geometry, crownMaterial(), list.length), m = new THREE.Matrix4(), q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), c = new THREE.Color();
  list.forEach(([x, y, z, sx, sy, sz, turn, hex], i) => {
    mesh.setMatrixAt(i, m.compose(new THREE.Vector3(x, y, z), q.setFromAxisAngle(UP, turn), new THREE.Vector3(sx, sy, sz))); mesh.setColorAt(i, c.set('#' + hex).multiplyScalar(1.2));
  });
  mesh.castShadow = shadow; mesh.receiveShadow = true; mesh.matrixAutoUpdate = false; mesh.computeBoundingSphere(); group.add(mesh);
}

const made = {};
let animalMat = null;
export const animalMaterial = () => animalMat ||= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, side: THREE.DoubleSide });
export const animalGeometry = kind => made[kind] ||= MAKE[kind]();
function addAnimals(scene, list) {
  const mat = animalMaterial();
  return list.map((a, i) => {
    const mesh = new THREE.Mesh(animalGeometry(a.n), mat); mesh.name = a.n; mesh.scale.set(...a.size); scene.add(mesh);
    const path = a.path.map(p => new THREE.Vector3(...p)), curve = new THREE.CatmullRomCurve3(path.slice(0, -1), true);
    // the canal's surface is at y -9.5 here: ducks sit on it, the swimmers' backs come close to it so they can be seen
    const lift = a.n === 'Duck' ? -9.5 + a.size[1] * 0.22 : -9.5 - a.size[1] * (a.n === 'Dolphin' ? 0.28 : 0.2);
    return { mesh, curve, long: curve.getLength(), speed: a.speed, phase: i * 3.7, wag: a.n === 'Duck' ? 0.04 : 0.16, lift, leap: a.n === 'Dolphin' };
  });
}

export async function loadLife(scene, billboards, base = './', { lowDetail = false } = {}) {
  const data = await (await fetch(base + 'data/city_life.json')).json();
  const trees = addTrees(scene, data.trees, lowDetail), animals = addAnimals(scene, data.animals);
  addCrowns(trees, data.crowns, lowDetail ? crownGeometry(60) : shapeGeometry[4], true); addCrowns(trees, data.strands, crownGeometry(lowDetail ? 12 : 22), false);
  const tag = document.createElement('div'); tag.id = 'planttag';
  tag.style.cssText = 'text-align:center;color:#fff';
  const name = document.createElement('div'), fact = document.createElement('div');
  name.style.cssText = 'background:rgba(30,60,34,.9);border-radius:10px;padding:4px 8px;font:700 18px/1.2 Gotham,system-ui,sans-serif;margin-bottom:2px';
  fact.style.cssText = 'background:rgba(18,34,24,.93);border-radius:10px;padding:5px 8px;font:500 14px/1.25 Gotham,system-ui,sans-serif';
  tag.append(name, fact);
  const item = billboards.add({ pos: [0, 0, 0], el: tag, px: [270, 80] });   // ui/billboards.js keeps it clear of the other signs
  item.visible = false; item.low = 1;
  const p = new THREE.Vector3(), t0 = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), m = new THREE.Matrix4();
  let open = null, next = 0;
  return {
    trees, animals, plants: data.plants, tag,
    // player: where the player stands, or null when no tag may show (hub, open cards)
    update(camera, player, clock = Date.now() / 1000) {
      for (const a of animals) {
        a.mesh.visible = a.mesh.position.distanceToSquared(camera.position) < 90000 || !a.placed;
        if (!a.mesh.visible && Math.random() > 0.05) continue;
        a.placed = true;
        const u = ((clock * a.speed + a.phase * 10) / a.long) % 1;
        a.curve.getPointAt(u, p); a.curve.getTangentAt(u, t0); t0.y = 0;
        a.mesh.position.set(p.x, a.lift + Math.sin(clock * 1.3 + a.phase) * (a.leap ? 0.5 : 0.06), p.z);
        a.mesh.quaternion.setFromRotationMatrix(m.lookAt(t0.set(0, 0, 0), a.curve.getTangentAt(u, p).setY(0), up));
        a.mesh.rotateY(Math.sin(clock * (3 + a.speed) + a.phase) * a.wag);
      }
      const now = performance.now();
      if (now > next) {
        next = now + 400; let best = null, bestD = 34;
        if (player) for (const s of data.plants) {
          if (player.y < s.p[1] - s.h / 2 - 14 || player.y > s.p[1] + s.h / 2 + 22) continue;
          const d = Math.hypot(s.p[0] - player.x, s.p[2] - player.z) - (s === open ? 4 : 0);
          if (d < bestD) { best = s; bestD = d; }
        }
        if (best !== open) { open = best; if (best) { name.textContent = best.name; fact.textContent = best.fact; item.px[1] = 58 + Math.ceil(best.fact.length / 33) * 18 - 18; tag.style.height = item.px[1] + 'px'; } }
      }
      item.visible = !!(open && player);
      if (item.visible) item.pos.set(open.p[0], THREE.MathUtils.clamp(player.y + 3, open.p[1] - open.h / 2 + 3, open.p[1] + open.h / 2 + 2), open.p[2]);
    },
  };
}
