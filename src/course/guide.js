// CourseGuideClient + CoursePath: new players see a glowing arc from their feet to the next platform of the main path
// (StartPlatform, Platform1..N, EndPlatform, FinishPad), a bouncing NEXT marker above it and a soft ring on it.
// On until 3 courses are finished; "Show me the way" on the many-falls card turns it on for good (Save courseGuide).
// On a side obby the arc hides (they are exploring, not lost) and only the marker stays.
import * as THREE from 'three';
import { Save } from '../game/save.js';

const COURSES_TO_LEARN = 3, SIDE_DISTANCE = 10, SEGMENTS = 24;
const FONT = "'Fredoka One','Fredoka',system-ui,sans-serif";
const FROM = new THREE.Color(1, 230 / 255, 90 / 255), TO = new THREE.Color(110 / 255, 1, 140 / 255);
const goal = new THREE.Vector3(), feet = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), side = new THREE.Vector3(), eye = new THREE.Vector3(), col = new THREE.Color();

export function guideOn(finished) { const forced = Save.get('courseGuide'); return forced == null ? finished < COURSES_TO_LEARN : forced === true; }

export class CourseGuide {
  constructor(scene, billboards, camera) {
    this.camera = camera;
    const geo = new THREE.BufferGeometry(), n = (SEGMENTS + 1) * 2, index = [];
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    for (let i = 0; i < SEGMENTS; i++) { const k = i * 2; index.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
    geo.setIndex(index);
    for (let i = 0; i <= SEGMENTS; i++) {
      const t = i / SEGMENTS, clear = t < 0.2 ? 0.85 - (0.65 * t) / 0.2 : 0.2 - (0.15 * (t - 0.2)) / 0.8;   // the beam's Transparency
      col.copy(FROM).lerp(TO, t).convertSRGBToLinear().multiplyScalar((1 - clear) * 0.75);
      for (const k of [i * 2, i * 2 + 1]) geo.attributes.color.setXYZ(k, col.r, col.g, col.b);
    }
    this.beam = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
    this.beam.frustumCulled = false; this.beam.renderOrder = 5;
    this.ring = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.2, 40), new THREE.MeshBasicMaterial({ color: 'rgb(255,230,90)', transparent: true, depthWrite: false, fog: false }));
    scene.add(this.beam, this.ring);
    this.label = document.createElement('div');
    this.label.style.cssText = `display:flex;align-items:center;justify-content:center;box-sizing:border-box;background:rgba(20,32,40,.85);border:3px solid rgb(255,235,90);
      border-radius:13px;color:rgb(255,235,90);font:24px/1 ${FONT};white-space:nowrap`;
    this.marker = billboards.add({ pos: [0, 0, 0], px: [120, 44], el: this.label, maxDistance: 400 });
    this.hide();
  }

  hide() { this.beam.visible = this.ring.visible = this.marker.visible = false; }

  // where a path platform is now (moving platforms move)
  place(course, p, out) {
    const m = p.m >= 0 && course.movers[p.m];
    out.set(p.cf[0], p.cf[1], p.cf[2]);
    if (m) out.sub(m.originV).add(m.object.position);
    return out;
  }

  // CoursePath.next: the next platform ahead, and how far the player is from the main path
  next(course, root) {
    const path = course.data.path, first = path[0], last = path[path.length - 1];
    const ax = last.cf[0] - first.cf[0], az = last.cf[2] - first.cf[2];
    let here = -1, nearest = Infinity;
    path.forEach((p, i) => {
      this.place(course, p, a);
      const c = p.cf, dx = root.x - a.x, dz = root.z - a.z;                    // part space: the rows of the rotation, turned round
      const lx = Math.max(Math.abs(dx * c[3] + dz * c[9]) - p.size[0] / 2, 0), lz = Math.max(Math.abs(dx * c[5] + dz * c[11]) - p.size[2] / 2, 0);
      const d = Math.hypot(lx, lz);
      if (d <= nearest) { nearest = d; here = i; }
    });
    this.place(course, path[here], a);
    if (nearest < 0.5 || (root.x - a.x) * ax + (root.z - a.z) * az > 0) here++;
    return [path[here], nearest];
  }

  // on = in a course, playing, nothing to read on screen and the guide is on
  update(on, course, position, now) {
    if (!on || !course?.data.path) { this.hide(); return; }
    feet.copy(position); feet.y += 0.4;
    const [target, nearest] = this.next(course, position);
    if (!target) { this.hide(); return; }
    const plant = target.bridge && course.habitat && !course.habitat.grown && course.habitat.boxPos;
    if (plant) goal.copy(course.habitat.boxPos); else { this.place(course, target, goal); goal.y += target.size[1] / 2 + 0.3; }
    const words = plant ? '🌱 PLANT HERE' : '▼ NEXT';
    if (this.label.textContent !== words) { this.label.textContent = words; this.marker.px = [plant ? 190 : 120, 44]; this.label.style.width = this.marker.px[0] + 'px'; }
    this.marker.pos.copy(goal); this.marker.pos.y += 6 + Math.sin(now * 3) * 0.6;
    this.marker.visible = this.ring.visible = true;
    const round = plant ? 3 : Math.max(3, Math.min(target.size[0], target.size[2]) * 0.8);
    this.ring.position.copy(goal); this.ring.scale.set(round, 1, round);
    this.ring.material.opacity = 0.45 - 0.25 * Math.sin(now * 4);
    this.beam.visible = nearest <= SIDE_DISTANCE;
    if (!this.beam.visible) return;
    // a Roblox Beam: both ends leave straight up, the ribbon faces the camera
    const arc = Math.min(10, Math.max(2, goal.distanceTo(feet) * 0.35)), pos = this.beam.geometry.attributes.position;
    const at = (t, out) => {
      const u = 1 - t;
      out.set(feet.x * (u * u * (u + 3 * t)) + goal.x * (t * t * (t + 3 * u)), 0, feet.z * (u * u * (u + 3 * t)) + goal.z * (t * t * (t + 3 * u)));
      out.y = feet.y * u * u * u + 3 * u * u * t * (feet.y + arc) + 3 * u * t * t * (goal.y + arc) + goal.y * t * t * t;
      return out;
    };
    for (let i = 0; i <= SEGMENTS; i++) {
      const t = i / SEGMENTS;
      at(Math.min(1, t + 0.01), b); at(Math.max(0, t - 0.01), side); side.subVectors(b, side);
      at(t, a); eye.subVectors(this.camera.position, a);
      side.cross(eye).normalize().multiplyScalar((1 + 0.6 * t) / 2);
      pos.setXYZ(i * 2, a.x - side.x, a.y - side.y, a.z - side.z); pos.setXYZ(i * 2 + 1, a.x + side.x, a.y + side.y, a.z + side.z);
    }
    pos.needsUpdate = true;
  }
}
