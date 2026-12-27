// One static collision mesh with a BVH, built from the City parts that have CanCollide on in Studio
// (data/city_solid.json) plus the parts BioForce's scripts add while the game runs (data/course_runtime.json).
// Decoration with CanCollide off is walked through, exactly as in Roblox.
// Every triangle remembers whether it belongs to a course (geometry.userData.course), which the fall
// rules use: landing on scenery far below the route is a fall, landing on the course is not.
import * as THREE from 'three';
import { MeshBVH, acceleratedRaycast } from '../../vendor/three-mesh-bvh/index.module.js';
import { shapeGeometry } from './parts.js';

THREE.Mesh.prototype.raycast = acceleratedRaycast;

// Lower-detail versions of the round shapes are plenty for collision.
export const collisionShape = [
  shapeGeometry[0],
  shapeGeometry[1],
  new THREE.CylinderGeometry(0.5, 0.5, 1, 16).rotateZ(Math.PI / 2),
  new THREE.SphereGeometry(0.5, 12, 8),
].map(g => { const c = g.index ? g.toNonIndexed() : g.clone(); for (const k of Object.keys(c.attributes)) if (k !== 'position') c.deleteAttribute(k); return c; });

const m4 = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3(), v = new THREE.Vector3();

// Triangles of one part (17-number record at data[o]), in world space or relative to an origin.
export function partTriangles(data, o, origin = null) {
  p.set(data[o + 1], data[o + 2], data[o + 3]);
  if (origin) p.sub(origin);
  q.set(data[o + 4], data[o + 5], data[o + 6], data[o + 7]);
  s.set(data[o + 8], data[o + 9], data[o + 10]);
  m4.compose(p, q, s);
  const src = collisionShape[data[o]].attributes.position;
  const arr = new Float32Array(src.count * 3);
  for (let k = 0; k < src.count; k++) { v.fromBufferAttribute(src, k).applyMatrix4(m4); arr[k * 3] = v.x; arr[k * 3 + 1] = v.y; arr[k * 3 + 2] = v.z; }
  return arr;
}

export function meshFromTriangles(chunks, flags = null) {
  let total = 0;
  for (const a of chunks) total += a.length;
  const all = new Float32Array(total);
  let off = 0;
  for (const a of chunks) { all.set(a, off); off += a.length; }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(all, 3));
  // indirect: triangles keep their order, so faceIndex still points at the right course flag
  geometry.boundsTree = new MeshBVH(geometry, { maxLeafSize: 8, indirect: true });
  if (flags) geometry.userData.course = flags;
  const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ wireframe: true, color: 0x00ff88 }));
  mesh.visible = false;
  return mesh;
}

// mode 'solid': what the player bumps into. mode 'camera': every mostly-opaque part, which is what
// Roblox's Poppercam keeps the camera in front of (it ignores CanCollide).
export function buildCollider(city, { mode = 'solid' } = {}) {
  const { meta, data, solid } = city;
  const courseGroups = new Set(meta.groups.map((g, i) => (/^ModernCity_(Easy|Medium|Hard)$/.test(g) ? i : -1)));
  const hidden = city.hiddenParts || new Set();
  const chunks = [], flags = [];
  const push = (arr, course) => { chunks.push(arr); for (let t = 0; t < arr.length / 9; t++) flags.push(course ? 1 : 0); };

  let list;
  if (mode === 'camera') {
    list = [];
    for (let i = 0; i < meta.count; i++) if (data[i * meta.stride + 15] < 0.25 && !hidden.has(i)) list.push(i);
  } else {
    list = solid.parts.filter(i => !hidden.has(i));
  }
  for (const i of list) { const o = i * meta.stride; push(partTriangles(data, o), courseGroups.has(data[o + 16])); }

  if (mode !== 'camera') {
    for (const b of solid.boxes || []) push(partTriangles([0, ...b], 0), false); // invisible walls
  }
  // parts added by the course scripts (routes, obstacles, platforms as the running game has them)
  const extra = city.runtimeParts;
  if (extra) {
    for (let k = 0; k < extra.count; k++) {
      const o = k * 17;
      const want = mode === 'camera' ? extra.data[o + 15] < 0.25 : extra.solid[k] === 1;
      if (want) push(partTriangles(extra.data, o), true);
    }
  }
  // solid parts other scripts add beside the course (CityEco sorting stations): not course parts
  for (const extra2 of city.extraParts || []) {
    for (let k = 0; k < extra2.count; k++) {
      const o = k * 17;
      const want = mode === 'camera' ? extra2.data[o + 15] < 0.25 && extra2.solid[k] === 1 : extra2.solid[k] === 1;
      if (want) push(partTriangles(extra2.data, o), false);
    }
  }
  const keep = meta.keepNodes && new Set(meta.keepNodes);   // the others are moving vehicles or gone (city.js): nothing stands there
  const unionList = mode === 'camera'
    ? city.unionNodes.map((n, k) => (n.userData.transparency < 0.25 && (!keep || keep.has(k)) ? k : -1)).filter(k => k >= 0)
    : solid.unions;
  for (const k of unionList) {
    const node = city.unionNodes[k];
    node.updateWorldMatrix(true, true);
    node.traverse(o => {
      if (!o.isMesh) return;
      const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry;
      const src = g.attributes.position, arr = new Float32Array(src.count * 3);
      for (let t = 0; t < src.count; t++) { v.fromBufferAttribute(src, t).applyMatrix4(o.matrixWorld); arr[t * 3] = v.x; arr[t * 3 + 1] = v.y; arr[t * 3 + 2] = v.z; }
      push(arr, courseGroups.has(node.userData.group));
    });
  }
  const mesh = meshFromTriangles(chunks, Uint8Array.from(flags));
  mesh.name = mode === 'camera' ? 'CameraCollider' : 'Collider';
  return mesh;
}
