// The City's traffic, trains, aircraft, drones and lifts (data/vehicles.json, read from the Roblox place 2026-12-26 with
// bioforce-web/tools/sync_city.py). They follow the same routes, speeds and clock as CityLifeClient in the Roblox game.
// Shapes: plain parts as they are; the buses' and subway cars' joined parts from city_meshes.glb; Creator Store meshes may
// not leave Roblox, so cars are built here in the same size and colour (car()) and each other piece is a simple shape with its
// exact place, size, colour and see-through value
// (wheels and tyres: cylinders, glass: glass, lights: glowing, the airliner: a small built airliner, the rest: rounded boxes).
// Every kind of vehicle is built once; copies share its shape.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { shapeGeometry } from './parts.js';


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

const box1 = new THREE.BoxGeometry(1, 1, 1);

// ---------- cars ----------
// The Roblox cars are Creator Store meshes, so these are built here: a body drawn from the side with round wheel arches,
// a glass cabin that gets narrower towards the roof, wheels, lights, seams. Front = -Z. w, h, l: the size of the Roblox car.
const CARS = {   // [along the car 0 front..1 back, up 0..1]
  sport: { body: [[.004, .3], [.02, .42], [.1, .5], [.3, .58], [.68, .64], [.9, .66], [.985, .6], [.996, .34]], cabin: [[.27, .56], [.43, .95], [.56, 1], [.68, .96], [.88, .62]], top: .74, wheels: [.19, .78], r: .275, low: .13, lamps: [.022, .44, .984, .52] },
  taxi: { body: [[.004, .28], [.015, .46], [.07, .54], [.26, .62], [.8, .64], [.97, .62], [.99, .5], [.996, .28]], cabin: [[.24, .6], [.37, .95], [.46, 1], [.7, 1], [.8, .95], [.92, .62]], top: .84, wheels: [.19, .8], r: .24, low: .13, lamps: [.008, .4, .996, .5] },
};
function car(kind, w, h, l, rgb) {
  const c = CARS[kind], solid = [], glow = [], wr = c.r * h, W = w * 0.94;
  const along = z => (z - 0.5) * l;
  const plate = (pts, width, holes) => {          // a side view, pulled out to the width of the car
    const s = new THREE.Shape(); pts.forEach(([z, y], i) => s[i ? 'lineTo' : 'moveTo'](along(z), y * h));
    if (holes) {
      const y0 = c.low * h, R = wr * 1.16, a = Math.asin((y0 - wr) / R);
      s.lineTo(along(.985), y0);
      for (const z of [...c.wheels].reverse()) s.absarc(along(z), wr, R, a, Math.PI - a, false);
      s.lineTo(along(.015), y0);
    }
    const b = h * 0.035;
    return new THREE.ExtrudeGeometry(s, { depth: width - b * 2, bevelEnabled: true, bevelSize: b * 0.7, bevelThickness: b, bevelSegments: 2, curveSegments: 10 })
      .translate(0, 0, b - width / 2).rotateY(-Math.PI / 2);
  };
  const box = (list, x, y, z, sx, sy, sz, color) => list.push(paint(roundedBox(sx, sy, sz, 0.2).translate(x, y, z), color));
  const narrow = g => {                            // the cabin leans in towards the roof
    const p = g.attributes.position, y0 = c.cabin[0][1] * h;
    for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) * (1 - (1 - c.top) * Math.max(0, (p.getY(i) - y0) / (h - y0))));
    g.computeVertexNormals(); return g;
  };
  const GLASS = [22, 30, 40], BLACK = [22, 22, 25];
  solid.push(paint(plate(c.body, W, true), rgb));
  solid.push(paint(narrow(plate(c.cabin, W * 0.86)), GLASS));
  const [r0, r1] = [c.cabin[1], c.cabin[c.cabin.length - 2]];           // the painted roof and the pillars
  solid.push(paint(roundedBox(W * 0.86 * c.top * 0.97, h * 0.045, (r1[0] - r0[0]) * l * 1.02, 0.3).translate(0, h * 0.995, along((r0[0] + r1[0]) / 2)), rgb));
  for (const s of [-1, 1]) {
    const mid = (r0[0] + r1[0]) / 2 + 0.02, up = h - c.cabin[0][1] * h, lean = Math.atan2(W * 0.43 * (1 - c.top), up);
    solid.push(paint(new THREE.BoxGeometry(h * 0.04, up * 1.04, l * 0.018).rotateZ(s * lean).translate(s * W * 0.43 * (1 + c.top) / 2, c.cabin[0][1] * h + up / 2, along(mid)), rgb));
    box(solid, s * W * 0.485, h * 0.2, 0, w * 0.05, h * 0.09, l * 0.36, BLACK);                    // sill
    for (const z of kind === 'taxi' ? [.33, .53, .71] : [.36, .62]) solid.push(paint(new THREE.BoxGeometry(w * 0.012, h * 0.36, l * 0.004).translate(s * W * 0.5, h * 0.42, along(z)), BLACK));
    solid.push(paint(new THREE.BoxGeometry(w * 0.02, h * 0.03, l * 0.045).translate(s * W * 0.503, h * 0.54, along(kind === 'taxi' ? .49 : .57)), [205, 208, 212]));  // door handle
    box(solid, s * W * 0.53, h * 0.68, along(.33), w * 0.09, h * 0.1, l * 0.03, rgb);              // mirror
    box(glow, s * W * 0.36, h * c.lamps[1], along(c.lamps[0]), W * 0.2, h * 0.085, l * 0.03, [240, 246, 255]); // headlight
    box(glow, s * W * 0.35, h * c.lamps[3], along(c.lamps[2]), W * 0.24, h * 0.08, l * 0.022, [200, 14, 18]);  // tail light
    for (const z of c.wheels) {
      const x = s * (W / 2 - w * 0.055);
      solid.push(paint(new THREE.CylinderGeometry(wr, wr, w * 0.12, 20).rotateZ(Math.PI / 2).translate(x, wr, along(z)), [26, 26, 28]));
      solid.push(paint(new THREE.CylinderGeometry(wr * 0.66, wr * 0.6, w * 0.126, 16).rotateZ(Math.PI / 2).translate(x, wr, along(z)), [176, 180, 186]));
      for (let k = 0; k < 5; k++) solid.push(paint(new THREE.BoxGeometry(w * 0.13, wr * 0.5, wr * 0.14).translate(0, wr * 0.34, 0).rotateX(k * Math.PI * 0.4).translate(x, wr, along(z)), [70, 73, 80]));
    }
  }
  box(solid, 0, h * 0.27, along(.008), W * 0.62, h * 0.13, l * 0.02, BLACK);      // grille and bumpers
  box(solid, 0, h * 0.24, along(.992), W * 0.7, h * 0.12, l * 0.016, BLACK);
  box(solid, 0, h * 0.4, along(.997), W * 0.26, h * 0.1, l * 0.006, [236, 236, 230]);
  return { solid, glow };
}

// The City's vehicles were made to fit their lanes in Roblox (2026-12-26): smaller by k, with the body's middle (c0) on the route
const laneMatrix = ([k, c0]) => new THREE.Matrix4().makeScale(k, k, k).multiply(new THREE.Matrix4().makeTranslation(-c0, 0, 0));

// One kind of vehicle -> its merged meshes: solid, detail (small pieces and what is inside a bus, only drawn close by), glass, glow, and two sets
// of blinking lights. A small piece with a heavy union mesh (seat frames, screws ...) becomes a plain box.
function buildKind(kind, materials, nodes) {
  const tris = n => { let t = 0; n.traverse(o => { if (o.isMesh) t += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; }); return t; };
  const lists = { solid: [], detail: [], glass: [], glow: [], blink0: [], blink1: [] };
  const donor = kind.pivot && cfMatrix(kind.pivot).invert();
  const style = /SportsCar|PoliceCar/.test(kind.name) ? 'sport' : kind.name === 'RoboTaxi' ? 'taxi' : null;
  let roof = Infinity;
  if (style) {          // everything that is a store mesh becomes one car of the same size; lights and signs on the roof stay
    const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
    for (const p of kind.parts) if (p[0] >= 4) for (let j = 0; j < 3; j++) {
      const e = (Math.abs(p[4 + j * 3]) * p[13] + Math.abs(p[5 + j * 3]) * p[14] + Math.abs(p[6 + j * 3]) * p[15]) / 2;
      lo[j] = Math.min(lo[j], p[1 + j] - e); hi[j] = Math.max(hi[j], p[1 + j] + e);
    }
    const big = kind.parts.filter(p => p[0] >= 4).sort((a, b) => b[13] * b[14] * b[15] - a[13] * a[14] * a[15])[0][16];
    const rgb = style === 'taxi' ? [245, 196, 40] : [big >> 16, (big >> 8) & 255, big & 255];
    const made = car(style, hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2], rgb);
    for (const k of ['solid', 'glow']) for (const g of made[k]) lists[k].push((g.index ? g.toNonIndexed() : g).translate((lo[0] + hi[0]) / 2, lo[1], (lo[2] + hi[2]) / 2));
    roof = hi[1] - 0.1;
  }
  for (const p of kind.parts) {
    if (style && !p[19] && (p[0] >= 4 || p[2] < roof)) continue;
    const [cls, x, y, z] = p, sx = p[13], sy = p[14], sz = p[15], mat = materials[p[17]], tr = p[18], blink = p[19], node = p[20], own = p[21];
    const rgb = [p[16] >> 16, (p[16] >> 8) & 255, p[16] & 255];
    const m = cfMatrix([x, y, z, ...p.slice(4, 13)]);
    let g;
    const long = Math.max(sx, sy, sz);
    if (node >= 0 && nodes[node] && !(tris(nodes[node]) > (long < 2 ? 60 : long < 5 ? 260 : 6000))) {
      const src = nodes[node]; src.updateWorldMatrix(true, true);
      const list = [];
      src.traverse(o => {
        if (!o.isMesh) return;
        let q = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
        if (!q.attributes.normal) q.computeVertexNormals();
        const vc = !own && q.attributes.color;
        q.applyMatrix4(o.matrixWorld.clone().premultiply(donor));
        if (vc) {
          const c = new Float32Array(vc.count * 3);
          for (let i = 0; i < vc.count; i++) { c[i * 3] = vc.getX(i); c[i * 3 + 1] = vc.getY(i); c[i * 3 + 2] = vc.getZ(i); }
          q.setAttribute('color', new THREE.BufferAttribute(c, 3));
          for (const k of Object.keys(q.attributes)) if (!['position', 'normal', 'color'].includes(k)) q.deleteAttribute(k);
        } else q = paint(q, rgb);
        list.push(q);
      });
      g = list.length > 1 ? mergeGeometries(list) : list[0];
    } else {
      if (cls === 6) g = airliner(sx, sy, sz);
      else if (cls === 5) g = cylinderAlongSmallest(sx, sy, sz);
      else if (cls === 4) g = long < 0.7 || node >= 0 ? box1.clone().scale(sx, sy, sz) : roundedBox(sx, sy, sz, mat === 'neon' ? 0.15 : 0.28);
      else if (cls === 3) g = (kind.still || long < 0.5 ? new THREE.SphereGeometry(0.5, long < 0.3 ? 5 : 7, long < 0.3 ? 3 : 5) : new THREE.SphereGeometry(0.5, 12, 8)).scale(sx, sy, sz);
      else if (cls === 2) g = new THREE.CylinderGeometry(0.5, 0.5, 1, kind.still ? 7 : 16).rotateZ(Math.PI / 2).scale(sx, sy, sz);
      else g = shapeGeometry[cls].clone().scale(sx, sy, sz);
      g = paint(g, rgb).applyMatrix4(m);
    }
    if (!g) continue;
    lists[blink ? `blink${(blink - 1) % 2}` : mat === 'neon' ? 'glow' : tr >= 0.3 ? 'glass' : !kind.whole && long < (node >= 0 ? 9 : 2.4) && kind.parts.length > 12 ? 'detail' : 'solid'].push(g);
  }
  const out = {};
  for (const [k, l] of Object.entries(lists)) if (l.length) {
    out[k] = mergeGeometries(l);
    if (kind.lane) out[k].applyMatrix4(laneMatrix(kind.lane));
    out[k].computeBoundingSphere();
  }
  return out;
}

// ---------- the same movement as CityLifeClient ----------
const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), at = new THREE.Vector3(), look = new THREE.Vector3();
const X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), tilt = new THREE.Matrix4();
function lookAlong(out, p, dir) {                   // CFrame.lookAt: -Z looks along dir
  Z.copy(dir).negate().normalize(); X.crossVectors(UP, Z).normalize(); Y.crossVectors(Z, X);
  return out.makeBasis(X, Y, Z).setPosition(p);
}

class Mover {
  constructor(d, geometries, materials, shadows) {
    Object.assign(this, { d, mode: d.mode, speed: d.Speed ?? 10, pause: d.Pause ?? 0, offset: d.Offset ?? 0, due: 0 });
    this.group = new THREE.Group(); this.group.name = d.n; this.group.matrixAutoUpdate = false;
    this.reach = 0; this.blink = []; this.solid = null;
    for (const [k, g] of Object.entries(geometries)) {
      const m = new THREE.Mesh(g, materials[k]); m.matrixAutoUpdate = false; this.group.add(m);
      if (k === 'solid') { this.solid = m; m.receiveShadow = shadows; }
      if (k === 'detail') { this.detail = m; m.receiveShadow = shadows; }
      if (k.startsWith('blink')) this.blink.push([m, +k[5]]);
      this.reach = Math.max(this.reach, g.boundingSphere.center.length() + g.boundingSphere.radius);
    }
    this.base = cfMatrix(d.pivot); this.group.matrix.copy(this.base);
    this.pos = new THREE.Vector3().setFromMatrixPosition(this.base);
    if (d.Path?.length > 1) {
      const path = d.Path.map(p => new THREE.Vector3(...p));
      if (this.mode === 'loop') path.push(path[0]);
      this.path = path; this.lens = [0]; this.total = 0;
      for (let i = 1; i < path.length; i++) { const l = path[i].distanceTo(path[i - 1]); this.lens.push(l); this.total += l; }
      this.fixed = path[1].clone().sub(path[0]).setY(0).normalize();
    }
    if (this.mode === 'elevator') this.phase = (((this.pos.x * 7.3 + this.pos.z * 3.1) % 60) + 60) % 60;
  }

  solve(t) {
    const { d, mode, speed } = this, out = this.group.matrix;
    if (mode === 'still') {                           // the City's own plants and flowers: built like vehicles, but they stay
      this.pos.setFromMatrixPosition(this.base); this.still = true; this.group.matrixWorldNeedsUpdate = true; return;
    } else if (mode === 'orbit') {
      const w = speed / (d.Radius ?? 100), a = (d.Phase ?? 0) + t * w, s = w >= 0 ? 1 : -1, c = d.Center;
      at.set(c[0] + Math.cos(a) * d.Radius, c[1] + Math.sin(t * 0.7 + (d.Phase ?? 0)) * 3, c[2] + Math.sin(a) * d.Radius);
      lookAlong(out, at, look.set(-Math.sin(a) * s, 0, Math.cos(a) * s)).multiply(tilt.makeRotationZ(-s * Math.PI / 18));
    } else if (mode === 'elevator') {
      const span = d.Top - d.Bottom, legs = Math.max(2, d.Stops ?? 3) - 1, leg = span / legs / speed, one = leg + this.pause;
      const tc = (t + this.phase) % (one * legs * 2), n = Math.floor(tc / one);
      let f = Math.min((tc - n * one) / leg, 1); f = f * f * (3 - 2 * f);
      const level = n < legs ? n + f : legs - (n - legs + f);
      out.copy(this.base); out.elements[13] += span * level / legs;
      at.setFromMatrixPosition(out);
    } else if (this.path) {
      let s, dir = 1; const T = this.total;
      if (mode === 'pingpong') {
        const go = T / speed, cycle = (go + this.pause) * 2, tc = (t + this.offset * cycle) % cycle;
        if (tc < go) s = tc / go * T; else if (tc < go + this.pause) s = T;
        else { dir = -1; s = tc < go * 2 + this.pause ? T - (tc - go - this.pause) / go * T : 0; }
      } else s = (t * speed + this.offset * T + (d.OffsetStuds ?? 0)) % T;
      if (s < 0) s += T;
      let i = 1; while (i < this.path.length - 1 && s > this.lens[i]) { s -= this.lens[i]; i++; }
      const a = this.path[i - 1], b = this.path[i];
      at.lerpVectors(a, b, this.lens[i] > 0 ? Math.min(1, s / this.lens[i]) : 0);
      if (d.KeepYaw) look.copy(this.fixed);
      else { look.subVectors(b, a); if (!d.Pitch) look.y = 0; look.multiplyScalar(dir); if (look.lengthSq() < 1e-6) look.set(0, 0, -1); }
      lookAlong(out, at, look);
    }
    this.pos.copy(at); this.group.matrixWorldNeedsUpdate = true;
  }
}

export async function loadVehicles(scene, base = './', { nodes = [], lowDetail = false } = {}) {
  const data = await (await fetch(base + 'data/vehicles.json')).json();
  const solid = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35, metalness: 0.15 });
  const glass = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.45, depthWrite: false });
  const glow = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 });
  glow.onBeforeCompile = sh => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>',
      '#include <emissivemap_fragment>\n totalEmissiveRadiance = vColor.rgb * 1.15;');
  };
  const materials = { solid, detail: solid, glass, glow, blink0: glow, blink1: glow };
  for (const d of data.movers) if (d.mode === 'still') data.kinds[d.k].still = true;
  const kinds = data.kinds.map(k => buildKind(k, data.materials, nodes));
  const group = new THREE.Group(); group.name = 'Vehicles';
  const movers = data.movers.map(d => { const m = new Mover(d, kinds[d.k], materials, true); group.add(m.group); return m; });
  scene.add(group);
  return {
    group, movers, count: movers.length, far: lowDetail ? 480 : 900,
    // signs that ride along ("SCHOOL BUS", "ROBOTAXI", ...): placed in the vehicle's own space
    attach(i, mesh) { const m = movers[i]; if (!m) return; mesh.matrix.premultiply(m.base.clone().invert()); const lane = data.kinds[m.d.k].lane; if (lane) mesh.matrix.premultiply(laneMatrix(lane)); m.group.add(mesh); },
    // the shared clock is the real time of day, as in Roblox: everybody sees the same traffic
    update(camera, clock = Date.now() / 1000) {
      camera.getWorldDirection(v2);
      const now = performance.now() / 1000, on = Math.floor(clock * 4) % 2;
      for (const m of movers) {
        if (!m.still) { if (now < m.due) continue; m.solve(clock); }
        v1.subVectors(m.pos, camera.position);
        const all = v1.length(), dist = Math.max(0, all - m.reach), seen = dist < 40 || v1.dot(v2) + m.reach > all * 0.3;
        m.group.visible = dist < (!m.still ? this.far : m.solid ? 260 : 110) && (seen || !m.still);   // plants: only where they can be seen
        if (m.solid) m.solid.castShadow = dist < (m.still ? 60 : 110);
        if (m.detail) m.detail.visible = dist < (this.far < 600 ? 60 : 130);
        for (const [mesh, k] of m.blink) mesh.visible = k === on;
        if (!m.still) m.due = now + (dist > this.far ? 0.7 : !seen ? 0.1 : dist > 450 ? 1 / 16 : dist > 250 ? 1 / 32 : 0);
      }
    },
  };
}
