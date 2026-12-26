// Loads the exported Modern City (simple parts + union meshes) into a scene.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { buildParts, materialFor, cellKey, shapeGeometry } from './parts.js';
import { crownMaterial, leafColor } from './foliage.js';

const converted = new WeakSet();

export async function loadCity(scene, base = './') {
  const meta = await (await fetch(base + 'data/city_parts.json')).json();
  const data = new Float32Array(await (await fetch(base + 'data/city_parts.bin')).arrayBuffer());
  const solid = await (await fetch(base + 'data/city_solid.json')).json();
  const groups = new Map();
  for (const g of meta.groups) { const o = new THREE.Group(); o.name = g; scene.add(o); groups.set(g, o); }
  const hidden = [];
  // the drawn city goes in one group: parts from every folder share meshes, so far fewer draw calls
  const drawn = new THREE.Group(); drawn.name = 'CityDrawn'; scene.add(drawn);
  groups.set('CityDrawn', drawn);   // course.js and yard.js find parts by index through city.groups
  const built = buildParts(meta, data, { oneGroup: true });
  for (const w of built.water) scene.add(w);   // not in the group: its picture changes, the cached shadows do not need it
  for (const m of built.meshes) {
    m.matrixAutoUpdate = false;   // the city sits still: skip its per-frame matrix update
    drawn.add(m);
    if (m.userData.invisible) { m.visible = false; hidden.push(m); }
  }
  const gltf = await new GLTFLoader().loadAsync(base + 'assets/city_meshes.glb');
  gltf.scene.traverse(o => {
    if (!o.isMesh) return;
    const e = o.userData;
    const vc = o.geometry.attributes.color;
    if (vc && !converted.has(vc)) { // Studio writes sRGB bytes into COLOR_0; three.js expects linear
      const c = new THREE.Color();
      for (let i = 0; i < vc.count; i++) { c.setRGB(vc.getX(i), vc.getY(i), vc.getZ(i), THREE.SRGBColorSpace); vc.setXYZ(i, c.r, c.g, c.b); }
      converted.add(vc);
    }
    o.material = materialFor(e.material, vc ? [1, 1, 1] : e.color, e.transparency, !!vc);
    o.castShadow = o.receiveShadow = e.transparency < 0.5;
    if (e.transparency >= 1) { o.visible = false; hidden.push(o); }
  });
  const unionNodes = [...gltf.scene.children];
  // Drawing: the 1,009 union nodes are merged into one mesh per (group, material, transparency), so they
  // cost a few hundred draw calls instead of about 1,240, split by city block so off-screen blocks are skipped. The original nodes stay out of the scene for
  // collision (collision.js reads them); invisible ones stay as they are for the viewer's switch.
  const buckets = new Map(), v = new THREE.Color(), v3 = new THREE.Vector3();
  const crowns = new Map(), box = new THREE.Box3();   // tree tops: leafy crowns instead of smooth balls (foliage.js), one mesh per block
  const keep = meta.keepNodes && new Set(meta.keepNodes);   // the other union meshes belong to vehicles (vehicles.js) or are gone in Roblox
  for (const [ni, node] of unionNodes.entries()) {
    if (keep && !keep.has(ni)) continue;
    node.updateWorldMatrix(true, true);
    const e = node.userData, gi = e.group;
    if (e.transparency >= 1) { groups.get(meta.groups[gi]).add(node); continue; }
    if (/^Leaves/.test(node.name) && e.material === 'grass') {
      box.setFromObject(node);
      const c = box.getCenter(new THREE.Vector3()), key = cellKey(c.x, c.y, c.z);
      if (!crowns.has(key)) crowns.set(key, []);
      crowns.get(key).push({ c, s: box.getSize(new THREE.Vector3()).multiplyScalar(1.08), color: e.color || [0.3, 0.5, 0.3] });
      continue;
    }
    node.traverse(o => {
      if (!o.isMesh) return;
      let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
      if (!g.attributes.normal) g.computeVertexNormals();
      const n = g.attributes.position.count;
      if (!g.attributes.color) {
        const c = e.color || [1, 1, 1], col = new Float32Array(n * 3);
        v.setRGB(c[0], c[1], c[2], THREE.SRGBColorSpace);
        for (let i = 0; i < n; i++) { col[i * 3] = v.r; col[i * 3 + 1] = v.g; col[i * 3 + 2] = v.b; }
        g.setAttribute('color', new THREE.BufferAttribute(col, 3));
      } else if (g.attributes.color.itemSize === 4) {
        const src = g.attributes.color, col = new Float32Array(n * 3);
        for (let i = 0; i < n; i++) { col[i * 3] = src.getX(i); col[i * 3 + 1] = src.getY(i); col[i * 3 + 2] = src.getZ(i); }
        g.setAttribute('color', new THREE.BufferAttribute(col, 3));
      }
      for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'color'].includes(k)) g.deleteAttribute(k);
      g.applyMatrix4(o.matrixWorld);
      const band = e.transparency > 0.02 ? Math.round(e.transparency * 10) / 10 : 0;
      // one mesh per city block too (see parts.js), so off-screen blocks are skipped
      g.computeBoundingBox(); g.boundingBox.getCenter(v3);
      const key = `${e.material}|${band}|${cellKey(v3.x, v3.y, v3.z)}`;
      if (!buckets.has(key)) buckets.set(key, { gi, material: e.material, band, list: [] });
      buckets.get(key).list.push(g);
    });
  }
  let tree = 0;
  for (const list of crowns.values()) {
    const mesh = new THREE.InstancedMesh(shapeGeometry[4], crownMaterial(), list.length), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
    list.forEach((t, i) => {
      // turned in quarter steps, so a wide crown stays inside its own space
      mesh.setMatrixAt(i, m4.compose(t.c, q.setFromAxisAngle(up, (tree % 2) * Math.PI), t.s));
      mesh.setColorAt(i, leafColor(v.setRGB(t.color[0], t.color[1], t.color[2], THREE.SRGBColorSpace), tree++));
    });
    mesh.castShadow = mesh.receiveShadow = true; mesh.name = 'TreeCrowns'; mesh.matrixAutoUpdate = false; mesh.computeBoundingSphere();
    drawn.add(mesh);
  }
  for (const b of buckets.values()) {
    let material = materialFor(b.material, [1, 1, 1], b.band, true);
    if (b.material === 'neon') {
      material = material.clone();
      material.emissive.set(0x000000);
      material.onBeforeCompile = sh => {
        sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>',
          '#include <emissivemap_fragment>\n totalEmissiveRadiance = vColor.rgb * 1.6;');
      };
    }
    const mesh = new THREE.Mesh(mergeGeometries(b.list), material);
    mesh.castShadow = mesh.receiveShadow = b.band < 0.5;
    mesh.name = 'Unions';
    mesh.matrixAutoUpdate = false;
    drawn.add(mesh);
  }
  return { meta, data, solid, groups, hidden, unionNodes };
}

// Find exported parts by name inside one group, e.g. findParts(city, 'ModernCity_Easy', 'CourseSpawn')
export function findParts(city, groupName, name) {
  const { meta, data } = city, gi = meta.groups.indexOf(groupName), out = [];
  for (let i = 0; i < meta.count; i++) {
    const o = i * meta.stride;
    if (data[o + 16] === gi && meta.names[i] === name) {
      out.push({ index: i, position: new THREE.Vector3(data[o + 1], data[o + 2], data[o + 3]),
        quaternion: new THREE.Quaternion(data[o + 4], data[o + 5], data[o + 6], data[o + 7]),
        size: new THREE.Vector3(data[o + 8], data[o + 9], data[o + 10]) });
    }
  }
  return out;
}
