// Lookalike vehicles for the 1,744 Creator Store MeshParts in the City (cars, robo-taxis, buses, a police
// car, helicopters, subway cars, airliners). Roblox won't let those meshes leave the platform, so every
// mesh piece is rebuilt as a simple shape with the piece's exact position, rotation, size, colour,
// material and transparency, read from Studio (data/vehicles.json, read-only export, 2026-12-20).
//   - tyres, wheels, hubs and nuts: cylinders along the piece's thinnest axis
//   - glass (see-through pieces): glass
//   - Neon pieces (head and tail lights): glowing
//   - the airliner (one mesh): a small built airliner filling the mesh's box
//   - everything else: a rounded box
// Pieces are merged into three meshes (solid, glass, glowing) per city block, so off-screen blocks are skipped.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { cellKey } from './parts.js';

const ROUND = /tire|tyre|wheel|hub|nuts/i;

// A box with rounded edges (radius r, as a fraction of the smallest side), unit size, centred.
function roundedBox(sx, sy, sz, r) {
  const g = new THREE.BoxGeometry(1, 1, 1, 4, 4, 4);
  const p = g.attributes.position, v = new THREE.Vector3(), h = new THREE.Vector3(sx / 2, sy / 2, sz / 2);
  const rad = Math.min(sx, sy, sz) * r;
  for (let i = 0; i < p.count; i++) {
    v.set(p.getX(i) * sx, p.getY(i) * sy, p.getZ(i) * sz);
    // pull each corner region onto a sphere of radius rad
    const inner = new THREE.Vector3(
      THREE.MathUtils.clamp(v.x, -h.x + rad, h.x - rad),
      THREE.MathUtils.clamp(v.y, -h.y + rad, h.y - rad),
      THREE.MathUtils.clamp(v.z, -h.z + rad, h.z - rad));
    const d = v.clone().sub(inner);
    if (d.lengthSq() > 1e-12) v.copy(inner).addScaledVector(d.normalize(), rad);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

function cylinderAlongSmallest(sx, sy, sz) {
  const g = new THREE.CylinderGeometry(0.5, 0.5, 1, 20);
  if (sx <= sy && sx <= sz) g.rotateZ(Math.PI / 2).scale(sx, sy, sz);      // axis along X
  else if (sz <= sx && sz <= sy) g.rotateX(Math.PI / 2).scale(sx, sy, sz); // axis along Z
  else g.scale(sx, sy, sz);                                                 // axis along Y
  return g;
}

// A plain airliner inside the mesh's box. In the City's airliner mesh the body runs along Y and
// the wings along X; the tail fin points to -Z (up, the way the two airliners are placed).
function airliner(sx, sy, sz) {
  const parts = [];
  const body = new THREE.CapsuleGeometry(sz * 0.2, sy * 0.78, 6, 16); // along Y
  parts.push(body);
  const wing = new THREE.BoxGeometry(sx, sy * 0.16, sz * 0.05).translate(0, sy * 0.04, sz * 0.05);
  parts.push(wing);
  const tailWing = new THREE.BoxGeometry(sx * 0.34, sy * 0.08, sz * 0.04).translate(0, sy * 0.43, 0);
  parts.push(tailWing);
  const fin = new THREE.BoxGeometry(sx * 0.02, sy * 0.12, sz * 0.42).translate(0, sy * 0.42, -sz * 0.25);
  parts.push(fin);
  for (const side of [-1, 1]) {
    parts.push(new THREE.CylinderGeometry(sz * 0.07, sz * 0.07, sy * 0.12, 12).translate(side * sx * 0.2, sy * 0.02, sz * 0.14));
  }
  return mergeGeometries(parts.map(g => g.index ? g.toNonIndexed() : g));
}

const hex = (s, i) => [parseInt(s.slice(i, i + 2), 16), parseInt(s.slice(i + 2, i + 4), 16), parseInt(s.slice(i + 4, i + 6), 16)];

function paint(g, rgb) {
  g = g.index ? g.toNonIndexed() : g;
  const c = new THREE.Color().setRGB(rgb[0] / 255, rgb[1] / 255, rgb[2] / 255, THREE.SRGBColorSpace);
  const n = g.attributes.position.count, col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'color'].includes(k)) g.deleteAttribute(k);
  return g;
}

// Roblox CFrame components (x, y, z, R00..R22) -> Matrix4
function cfMatrix(c, scale = 1) {
  return new THREE.Matrix4().set(
    c[3], c[4], c[5], c[0] * scale,
    c[6], c[7], c[8], c[1] * scale,
    c[9], c[10], c[11], c[2] * scale,
    0, 0, 0, 1);
}

export async function loadVehicles(scene, base = './') {
  const data = await (await fetch(base + 'data/vehicles.json')).json();
  // pieces are merged per city block (cells, see parts.js) so blocks off screen are skipped
  const cells = new Map();
  const cellOf = c => { const k = cellKey(c[0], c[1], c[2]); if (!cells.has(k)) cells.set(k, { solid: [], glass: [], glow: [] }); return cells.get(k); };
  const shapeCache = new Map();
  for (const inst of data.instances) {
    const t = data.templates[inst.k];
    const k = t.scale * inst.sc;          // template sizes are stored divided by the template's own scale
    const world = cfMatrix(inst.cf);
    const { solid, glass, glow } = cellOf(inst.cf);
    t.parts.forEach((p, i) => {
      if (p.t >= 0.99) return;
      const sx = p.s[0] * k, sy = p.s[1] * k, sz = p.s[2] * k;
      const key = `${inst.k}|${i}|${inst.sc}`;
      let g = shapeCache.get(key);
      if (!g) {
        g = inst.k === 'Airliner' ? airliner(sx, sy, sz)
          : ROUND.test(p.n) ? cylinderAlongSmallest(sx, sy, sz)
          : roundedBox(sx, sy, sz, p.m === 'Neon' ? 0.15 : 0.28);
        shapeCache.set(key, g);
      }
      const m = world.clone().multiply(cfMatrix(p.cf, k));
      const piece = paint(g.clone(), hex(inst.col, i * 6)).applyMatrix4(m);
      (p.m === 'Neon' ? glow : p.t >= 0.3 ? glass : solid).push(piece);
    });
  }
  const group = new THREE.Group();
  group.name = 'Vehicles';
  const add = (list, material, shadows) => {
    if (!list.length) return;
    const mesh = new THREE.Mesh(mergeGeometries(list), material);
    mesh.castShadow = mesh.receiveShadow = shadows;
    group.add(mesh);
  };
  const solidMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35, metalness: 0.15 });
  const glassMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.45, depthWrite: false });
  const glowMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 });
  glowMat.onBeforeCompile = sh => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>',
      '#include <emissivemap_fragment>\n totalEmissiveRadiance = vColor.rgb * 1.15;');
  };
  for (const c of cells.values()) { add(c.solid, solidMat, true); add(c.glass, glassMat, false); add(c.glow, glowMat, false); }
  group.traverse(o => { o.matrixAutoUpdate = false; o.updateMatrix(); });   // parked: never moves
  scene.add(group);
  return { group, count: data.instances.length };
}
