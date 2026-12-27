// Shape helpers for the people and dogs of the City: simple shapes, each tied to one joint, merged into one skinned mesh.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const RAD = Math.PI / 180, { max } = Math;
export const mix = (a, b, t) => new THREE.Color(a).lerp(new THREE.Color(b), t).getHex();

export function sculptor(joints, size = 1) {
  const list = []; let J = 0;
  const add = (g, c) => {
    g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); if (size !== 1) g.scale(size, size, size);
    const n = g.attributes.position.count, k = new THREE.Color(c), a = new Float32Array(n * 3), si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) { a[i * 3] = k.r; a[i * 3 + 1] = k.g; a[i * 3 + 2] = k.b; si[i * 4] = J; sw[i * 4] = 1; }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); list.push(g);
  };
  const place = (g, px, py, pz, r = [0, 0, 0]) => g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(r[0] * RAD, r[1] * RAD, r[2] * RAD, 'YXZ')).setPosition(px, py, pz));
  return {
    add, at(name) { J = joints.indexOf(name); },
    E(px, py, pz, a, b, c, h, r) { const big = max(a, b, c); add(place(new THREE.SphereGeometry(0.5, big > 0.6 ? 12 : big > 0.25 ? 8 : 6, big > 0.6 ? 9 : big > 0.25 ? 6 : 4).scale(a, b, c), px, py, pz, r), h); },
    B(px, py, pz, a, b, c, h, r) { add(place(new THREE.BoxGeometry(a, b, c), px, py, pz, r), h); },
    CY(px, py, pz, len, d, h) { add(place(new THREE.CylinderGeometry(d / 2, d / 2, len, 12), px, py, pz), h); },
    CZ(px, py, pz, len, d, h) { add(place(new THREE.CylinderGeometry(d / 2, d / 2, len, 12).rotateX(Math.PI / 2), px, py, pz), h); },
    bar(a, b, d, h) { const p = new THREE.Vector3(...a), v = new THREE.Vector3(...b).sub(p), l = v.length(); add(new THREE.CylinderGeometry(d / 2, d / 2, l, 9).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.clone().normalize())).translate(p.x + v.x / 2, p.y + v.y / 2, p.z + v.z / 2), h); },
    both(f) { f(-1); f(1); },
    geometry() { const g = mergeGeometries(list); list.forEach(q => q.dispose()); return g; },
  };
}

// one skinned mesh whose joints are set by hand: j[name] is the joint's matrix in the world
export function skinned(joints, geometry, material, name) {
  const bones = joints.map(() => { const b = new THREE.Bone(); b.matrixAutoUpdate = b.matrixWorldAutoUpdate = false; return b; });
  const mesh = new THREE.SkinnedMesh(geometry, material); mesh.name = name;
  mesh.bind(new THREE.Skeleton(bones, joints.map(() => new THREE.Matrix4())), new THREE.Matrix4());
  mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; mesh.castShadow = mesh.receiveShadow = true; mesh.visible = false;
  return { mesh, j: Object.fromEntries(joints.map((n, i) => [n, bones[i].matrixWorld])) };
}

const M1 = new THREE.Matrix4(), M2 = new THREE.Matrix4(), E1 = new THREE.Euler();
// out = parent, turned around the point x, y, z (own space of the body, size k)
export const turn = (out, parent, x, y, k, rx, ry, rz, z = 0) => out.copy(parent).multiply(M1.makeTranslation(x * k, y * k, z * k)).multiply(M2.makeRotationFromEuler(E1.set(rx, ry, rz))).multiply(M1.makeTranslation(-x * k, -y * k, -z * k));
