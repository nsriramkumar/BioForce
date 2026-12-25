// Builds Roblox-style parts from data/city_parts.bin (17 floats a part).
// Shapes follow Roblox: Block = box, Wedge = ramp rising toward +Z... (see wedgeGeometry),
// Cylinder = axis along X, Ball = sphere. Sizes are in studs.
import * as THREE from 'three';
import { addSurface } from './surfaces.js';
import { crownGeometry, crownMaterial, leafColor } from './foliage.js';
import { addFacade } from './facade.js';
import { waterSheet, setWaterReflection } from './water.js';

const F = { shape: 0, px: 1, qx: 4, sx: 8, r: 11, mat: 14, tr: 15, group: 16 };

// Roblox WedgePart: flat bottom, tall face at +Z (back), slope running down to the front edge at -Z.
function wedgeGeometry() {
  const v = [
    -0.5, -0.5, -0.5, 0.5, -0.5, -0.5, 0.5, -0.5, 0.5, -0.5, -0.5, 0.5, // bottom
    -0.5, 0.5, 0.5, 0.5, 0.5, 0.5, // top edge at back
  ];
  // counter-clockwise seen from outside, so every face points outward (three.js front faces)
  const faces = [
    [0, 1, 2], [0, 2, 3],           // bottom (faces down)
    [3, 5, 4], [3, 2, 5],           // back (+Z)
    [0, 5, 1], [0, 4, 5],           // slope (faces up and toward -Z)
    [0, 3, 4],                      // left side (-X)
    [1, 5, 2],                      // right side (+X)
  ];
  const pos = [];
  for (const f of faces) for (const i of f) pos.push(v[i * 3], v[i * 3 + 1], v[i * 3 + 2]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

export const shapeGeometry = [
  new THREE.BoxGeometry(1, 1, 1),
  wedgeGeometry(),
  new THREE.CylinderGeometry(0.5, 0.5, 1, 24).rotateZ(Math.PI / 2),
  new THREE.SphereGeometry(0.5, 24, 16),
  crownGeometry(),   // 4: a leafy tree crown (drawn for green Ball parts, see dressUp)
];

// Level of detail for Ball parts (mostly tree tops): blocks of balls further than LOD_NEAR studs
// from the camera draw a lighter sphere. At that distance a ball is a few pixels wide, so it looks
// the same, and the city draws far fewer triangles.
const ballFar = new THREE.SphereGeometry(0.5, 16, 10);
const LOD_NEAR = 120;
const lodMeshes = [];
const lodCentre = new THREE.Vector3();
export function updateLod(camPos) {
  for (const m of lodMeshes) {
    lodCentre.copy(m.boundingSphere.center).applyMatrix4(m.matrixWorld);
    const far = camPos.distanceTo(lodCentre) - m.boundingSphere.radius > LOD_NEAR;
    const g = far ? ballFar : shapeGeometry[3];
    if (m.geometry !== g) m.geometry = g;
  }
}

// Roblox material looks (colour comes from the part). Texture sets arrive in Phase 6.
const LOOK = {
  smoothplastic: { roughness: 0.45 }, plastic: { roughness: 0.6 }, neon: { neon: true },
  glass: { roughness: 0.05, metalness: 0.1, glass: true }, glazing: { roughness: 0.08, metalness: 0.55 }, metal: { roughness: 0.35, metalness: 0.7 },
  diamondplate: { roughness: 0.35, metalness: 0.75 }, foil: { roughness: 0.2, metalness: 0.9 },
  concrete: { roughness: 0.95 }, pavement: { roughness: 0.95 }, asphalt: { roughness: 1 }, slate: { roughness: 0.9 },
  brick: { roughness: 0.95 }, wood: { roughness: 0.8 }, woodplanks: { roughness: 0.8 }, grass: { roughness: 1 },
  leafygrass: { roughness: 1 }, ground: { roughness: 1 }, mud: { roughness: 1 }, sand: { roughness: 1 },
  snow: { roughness: 0.9 }, glacier: { roughness: 0.2, metalness: 0.05 }, ice: { roughness: 0.1 },
  fabric: { roughness: 1 }, marble: { roughness: 0.3 }, granite: { roughness: 0.6 }, cobblestone: { roughness: 1 },
};

// Roblox lights shiny materials with reflections of its sky (EnvironmentSpecularScale 1). Here the sky is
// turned into a reflection map once (main.js) and given to these materials only, how strongly each reflects.
const SHINY = { glass: 0.8, glazing: 1.15, foil: 1, metal: 0.8, diamondplate: 0.7, ice: 0.8, glacier: 0.6, marble: 0.5 };
let reflectionMap = null;
const shinyMaterials = [];
export function setReflectionMap(texture) {
  reflectionMap = texture;
  setWaterReflection(texture);
  for (const m of shinyMaterials) { m.envMap = texture; m.needsUpdate = true; }
}

const cache = new Map();
export function materialFor(name, color, transparency = 0, vertexColors = false) {
  const look = LOOK[name] || { roughness: 0.6 };
  const key = `${name}|${color ? color.join(',') : 'inst'}|${transparency.toFixed(2)}|${vertexColors}`;
  if (cache.has(key)) return cache.get(key);
  // Roblox Glass reads as a light, fairly solid pane (it reflects the sky), not a clear hole
  const opacity = look.glass ? Math.max(0.45, 1 - transparency * 0.6) : 1 - transparency;
  const m = new THREE.MeshStandardMaterial({
    color: color ? new THREE.Color().setRGB(color[0], color[1], color[2], THREE.SRGBColorSpace) : 0xffffff,
    roughness: look.roughness ?? 0.6, metalness: look.metalness ?? 0,
    transparent: opacity < 1, opacity, depthWrite: opacity >= 0.99, vertexColors,
  });
  if (look.neon) { m.emissive = m.color.clone(); m.emissiveIntensity = 1.15; m.roughness = 1; }
  if (SHINY[name]) { m.envMapIntensity = SHINY[name]; if (reflectionMap) m.envMap = reflectionMap; shinyMaterials.push(m); }
  if (name === 'glazing') addFacade(m);
  else addSurface(m, name);   // Roblox material pattern (concrete, brick, grass ...), see surfaces.js
  cache.set(key, m);
  return m;
}

// Heavy buckets (lots of triangles spread over the whole city) are split into city blocks, so the
// renderer can skip blocks that are off screen or outside the shadow area. Same shapes, same detail.
export const CELL = 128, CELL_Y = 150;
export const cellKey = (x, y, z) => `${Math.floor(x / CELL)},${Math.floor(y / CELL_Y)},${Math.floor(z / CELL)}`;
const triCount = g => (g.index ? g.index.count : g.attributes.position.count) / 3;
function splitByCell(buckets, data, stride) {
  for (const [key, b] of [...buckets]) {
    // boxes and wedges are only 8-12 triangles: splitting them would just add draw calls
    if (b.shape < 2 || b.items.length < 40 || b.items.length * triCount(shapeGeometry[b.shape]) < 20000) continue;
    buckets.delete(key);
    for (const i of b.items) {
      const o = i * stride, k = key + '|' + cellKey(data[o + 1], data[o + 2], data[o + 3]);
      let c = buckets.get(k);
      if (!c) buckets.set(k, c = { ...b, items: [] });
      c.items.push(i);
    }
  }
}

// How some parts are drawn since the 2026-12-25 graphics round (the data and the collisions stay the same):
//  green Ball parts -> leafy crowns; the big window fields of the towers -> mirror-like glass; the canal -> moving water
const GLAZING = new Set(['78,110,140', '59,95,122', '128,142,203', '107,166,196', '71,174,185', '105,182,224', '69,102,123',
  '74,79,137', '98,128,154', '39,111,123', '49,100,145']);
export function dressUp(meta, data, o) {
  const sx = data[o + 8], sy = data[o + 9], sz = data[o + 10], r = data[o + 11], g = data[o + 12], b = data[o + 13];
  const mat = meta.materials[data[o + F.mat]];
  if (data[o] === 3 && (mat === 'grass' || mat === 'leafygrass') && Math.max(sx, sy, sz) > 1.6 && g > r * 1.08 && g > b * 1.08) return 'crown';
  if (data[o] !== 0) return null;
  if (mat === 'glass' && sy > 14 && Math.max(sx, sz) > 14) return 'glazing';   // whole tower bodies
  if (mat === 'smoothplastic' && sy > 12 && GLAZING.has(`${Math.round(r * 255)},${Math.round(g * 255)},${Math.round(b * 255)}`)) return 'glazing';
  if (mat === 'glass' && sy < 3 && Math.min(sx, sz) > 40 && b > 0.58 && r < 0.32) return 'canal';
  return null;
}

// One InstancedMesh per (group, shape, material, transparency band). Colour goes in instanceColor.
// opts.oneGroup: bucket parts from every folder together (fewer draw calls); mesh.userData.group is then -1
export function buildParts(meta, data, opts = {}) {
  const stride = meta.stride, n = meta.count;
  const buckets = new Map(), water = [];
  for (let i = 0; i < n; i++) {
    const o = i * stride;
    if (/^(Start)?EduSign$/.test(meta.names?.[i])) continue;   // hidden while playing, as in Roblox: the lesson cards say it
    const dress = dressUp(meta, data, o);
    if (dress === 'canal') { water.push(waterSheet(data[o + 1], data[o + 2] + data[o + 9] / 2, data[o + 3], data[o + 8], data[o + 10])); continue; }
    const shape = dress === 'crown' ? 4 : data[o + F.shape], mat = dress === 'glazing' ? 'glazing' : data[o + F.mat];
    const tr = dress === 'glazing' && data[o + F.tr] < 0.9 ? 0 : data[o + F.tr];   // tower glass is solid: you see the sky in it, not through it
    const band = tr >= 1 ? 1 : tr > 0.02 ? Math.round(tr * 10) / 10 : 0;
    const gr = opts.oneGroup ? -1 : data[o + F.group];
    const key = `${gr}|${shape}|${mat}|${band}`;
    let b = buckets.get(key);
    if (!b) buckets.set(key, b = { group: gr, shape, mat, band, items: [] });
    b.items.push(i);
  }
  splitByCell(buckets, data, stride);
  const m4 = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
  const c = new THREE.Color(), turnY = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0);
  const meshes = [];
  for (const b of buckets.values()) {
    const crown = b.shape === 4, matName = b.mat === 'glazing' ? 'glazing' : meta.materials[b.mat];
    const material = crown ? crownMaterial() : materialFor(matName, null, b.band >= 1 ? 0.5 : b.band);
    const mesh = new THREE.InstancedMesh(shapeGeometry[b.shape], material, b.items.length);
    b.items.forEach((i, k) => {
      const o = i * stride;
      p.set(data[o + 1], data[o + 2], data[o + 3]);
      q.set(data[o + 4], data[o + 5], data[o + 6], data[o + 7]);
      s.set(data[o + 8], data[o + 9], data[o + 10]);
      if (crown) { s.multiplyScalar(1.16); q.multiply(turnY.setFromAxisAngle(UP, i * 1.7)); }   // each tree turned its own way
      mesh.setMatrixAt(k, m4.compose(p, q, s));
      c.setRGB(data[o + 11], data[o + 12], data[o + 13], THREE.SRGBColorSpace);
      if (crown) leafColor(c, i);
      mesh.setColorAt(k, c);
    });
    if (!crown && material.emissive && mesh.instanceColor) material.emissive.set(0x000000); // neon colour comes from instanceColor below
    if (matName === 'neon') {
      mesh.material = material.clone();
      mesh.material.onBeforeCompile = sh => {
        sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>',
          '#include <emissivemap_fragment>\n totalEmissiveRadiance = vColor.rgb * 1.15;');
      };
    }
    mesh.castShadow = mesh.receiveShadow = b.band < 0.5;
    mesh.computeBoundingSphere();
    if (b.shape === 3) lodMeshes.push(mesh);
    mesh.userData = { group: b.group, invisible: b.band >= 1, indices: b.items };
    meshes.push(mesh);
  }
  return { meshes, water };
}
