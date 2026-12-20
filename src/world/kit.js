// Building Roblox parts in the browser the way BioForce's scripts do: CFrames as THREE.Matrix4
// (CFrame a * b is a.multiply(b)), CFrame.Angles as Euler XYZ, and parts written in the same 17-number
// layout as data/city_parts.bin: shape, position, quaternion, size, colour 0..1, material, transparency, group.
import * as THREE from 'three';
import { buildParts } from './parts.js';
import { partMesh } from '../course/course.js';

export const SHAPE = { Block: 0, Wedge: 1, Cylinder: 2, Ball: 3 };
export const CF = (x = 0, y = 0, z = 0) => new THREE.Matrix4().makeTranslation(x, y, z);
export const ANG = (rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz, 'XYZ'));
export const mul = (...ms) => ms.reduce((a, b) => a.clone().multiply(b));
export function cfToMatrix(cf) {
  return new THREE.Matrix4().set(cf[3], cf[4], cf[5], cf[0], cf[6], cf[7], cf[8], cf[1], cf[9], cf[10], cf[11], cf[2], 0, 0, 0, 1);
}
// CFrame.lookAt(at, target): -Z points at the target
export function lookAt(at, target) {
  const m = new THREE.Matrix4().lookAt(at, target, new THREE.Vector3(0, 1, 0));   // three's lookAt points +Z away from target
  m.setPosition(at);
  return m;
}
export const posOf = m => new THREE.Vector3().setFromMatrixPosition(m);

const p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();

// A list of parts in the 17-number layout, with CanCollide flags
export class PartList {
  constructor() { this.materials = []; this.data = []; this.solid = []; this.count = 0; }

  mat(name) {
    name = name.toLowerCase();
    let i = this.materials.indexOf(name);
    if (i < 0) { this.materials.push(name); i = this.materials.length - 1; }
    return i;
  }

  // color: [r, g, b] 0..255
  add({ shape = SHAPE.Block, size, cf, color, mat = 'SmoothPlastic', tr = 0, collide = false }) {
    cf.decompose(p, q, s);
    const rec = [shape, p.x, p.y, p.z, q.x, q.y, q.z, q.w, size[0], size[1], size[2], color[0] / 255, color[1] / 255, color[2] / 255, this.mat(mat), tr, 0];
    this.data.push(...rec); this.solid.push(collide ? 1 : 0);
    return this.count++;
  }

  record(i) { return this.data.slice(i * 17, i * 17 + 17); }

  // instanced meshes for all of them (no shadows: BioForce's script parts set CastShadow off)
  meshes() {
    const { meshes } = buildParts({ stride: 17, count: this.count, materials: this.materials }, Float32Array.from(this.data));
    for (const m of meshes) m.castShadow = false;
    return meshes;
  }

  // one ordinary mesh per part, for things that change one by one
  mesh(i) { const m = partMesh(this.record(i), this.materials); m.castShadow = false; return m; }

  // for the collider: { data, count, solid }
  forCollider() { return { data: Float32Array.from(this.data), count: this.count, solid: Uint8Array.from(this.solid) }; }
}

export const rgb = c => c && c._t === 'Color3' ? [c.r * 255, c.g * 255, c.b * 255] : c;
export const css = c => `rgb(${rgb(c).map(Math.round).join(',')})`;
export const lerp = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
