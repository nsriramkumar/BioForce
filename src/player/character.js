// Blocky Roblox-style R15 character, built to the sizes of Roblox's default R15 rig (read from Studio:
// Players:CreateHumanoidModelFromDescription, R15). 15 body parts with the same names, so BioForce's
// avatar costumes (LeafAvatars) attach to the same parts at the same offsets.
// The root is at the feet; the model faces -Z like a Roblox character's LookVector.
import * as THREE from 'three';

export const DEFAULT_COLORS = { head: 0xf5cd30, torso: 0x0d69ac, arms: 0xf5cd30, legs: 0x27a844 };

// HumanoidRootPart centre sits 3.006 studs above the soles (foot bottom = -2.85 - 0.156)
const ROOT = 3.006;
// name: [size, centre relative to HumanoidRootPart, colour group]
export const R15 = {
  Head: [[1.159, 1.182, 1.161], [0, 1.586, 0], 'head'],
  UpperTorso: [[1.943, 1.698, 1.004], [0, 0.2, 0], 'torso'],
  LowerTorso: [[1.991, 0.401, 1.004], [0, -0.8, 0], 'torso'],
  LeftUpperArm: [[1.001, 1.242, 1.002], [-1.5, 0.369, 0], 'arms'],
  LeftLowerArm: [[1.001, 1.118, 1.002], [-1.5, -0.224, 0], 'arms'],
  LeftHand: [[0.984, 0.316, 1.028], [-1.5, -0.85, 0], 'arms'],
  RightUpperArm: [[1.001, 1.242, 1.002], [1.5, 0.369, 0], 'arms'],
  RightLowerArm: [[1.001, 1.118, 1.002], [1.5, -0.224, 0], 'arms'],
  RightHand: [[0.984, 0.316, 1.028], [1.5, -0.85, 0], 'arms'],
  LeftUpperLeg: [[0.993, 1.363, 0.973], [-0.5, -1.421, 0], 'legs'],
  LeftLowerLeg: [[0.993, 1.301, 0.973], [-0.5, -2.201, 0], 'legs'],
  LeftFoot: [[1.009, 0.312, 1.001], [-0.5, -2.85, 0], 'legs'],
  RightUpperLeg: [[0.993, 1.363, 0.973], [0.5, -1.421, 0], 'legs'],
  RightLowerLeg: [[0.993, 1.301, 0.973], [0.5, -2.201, 0], 'legs'],
  RightFoot: [[1.009, 0.312, 1.001], [0.5, -2.85, 0], 'legs'],
};
const LIMBS = {
  leftArm: ['LeftUpperArm', 'LeftLowerArm', 'LeftHand'], rightArm: ['RightUpperArm', 'RightLowerArm', 'RightHand'],
  leftLeg: ['LeftUpperLeg', 'LeftLowerLeg', 'LeftFoot'], rightLeg: ['RightUpperLeg', 'RightLowerLeg', 'RightFoot'],
};
const SHOULDER_Y = ROOT + 0.87, HIP_Y = ROOT - 0.8;

function faceTexture(color) {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#' + new THREE.Color(color).getHexString(); g.fillRect(0, 0, 128, 128);
  g.fillStyle = '#111';
  g.beginPath(); g.ellipse(44, 52, 7, 11, 0, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.ellipse(84, 52, 7, 11, 0, 0, Math.PI * 2); g.fill();
  g.lineWidth = 6; g.lineCap = 'round'; g.strokeStyle = '#111';
  g.beginPath(); g.arc(64, 72, 24, 0.2 * Math.PI, 0.8 * Math.PI); g.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const unitBox = new THREE.BoxGeometry(1, 1, 1);

export class Character {
  constructor(colors = DEFAULT_COLORS) {
    this.root = new THREE.Group();
    this.body = new THREE.Group(); // turns to face the walk direction
    this.root.add(this.body);
    this.colors = colors;
    this.parts = {};   // name -> {frame: Object3D at the part's CFrame, mesh, size: Vector3, group}
    const pivot = (x, y) => { const p = new THREE.Group(); p.position.set(x, y, 0); this.body.add(p); return p; };
    this.leftArm = pivot(-1.5, SHOULDER_Y); this.rightArm = pivot(1.5, SHOULDER_Y);
    this.leftLeg = pivot(-0.5, HIP_Y); this.rightLeg = pivot(0.5, HIP_Y);
    const holder = {};
    for (const [limb, names] of Object.entries(LIMBS)) for (const n of names) holder[n] = this[limb];
    for (const [name, [size, pos, group]] of Object.entries(R15)) {
      const parent = holder[name] || this.body;
      const frame = new THREE.Group();
      frame.position.set(pos[0], pos[1] + ROOT, pos[2]).sub(parent === this.body ? new THREE.Vector3() : parent.position);
      let material;
      if (name === 'Head') {
        material = Array.from({ length: 6 }, () => new THREE.MeshStandardMaterial({ color: colors.head, roughness: 0.55 }));
        material[5] = new THREE.MeshStandardMaterial({ map: faceTexture(colors.head), roughness: 0.55 }); // -Z face
      } else material = new THREE.MeshStandardMaterial({ color: colors[group], roughness: 0.55 });
      const mesh = new THREE.Mesh(unitBox, material);
      mesh.scale.set(...size);
      mesh.castShadow = mesh.receiveShadow = true;
      frame.add(mesh);
      parent.add(frame);
      this.parts[name] = { frame, mesh, size: new THREE.Vector3(...size), group };
    }
    this.phase = 0;
    this.facing = 0;
  }

  // Colour one body part (Color3 as [r, g, b] 0-255), or put back its default colour (null)
  setPartColor(name, rgb) {
    const p = this.parts[name];
    if (!p) return;
    const c = rgb ? new THREE.Color().setRGB(rgb[0] / 255, rgb[1] / 255, rgb[2] / 255, THREE.SRGBColorSpace) : new THREE.Color(this.colors[p.group]);
    if (name === 'Head') {
      for (const m of p.mesh.material.slice(0, 5)) m.color.copy(c);
      p.mesh.material[5].map = faceTexture(c.getHex());
      p.mesh.material[5].needsUpdate = true;
    } else p.mesh.material.color.copy(c);
  }

  // speed: horizontal speed in studs/s; grounded: on the floor; moveDir: horizontal THREE.Vector3 or null
  update(dt, speed, grounded, moveDir, vy) {
    if (moveDir && moveDir.lengthSq() > 1e-4) {
      const target = Math.atan2(-moveDir.x, -moveDir.z);
      let d = target - this.facing;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      this.facing += d * Math.min(1, dt * 14);
      this.body.rotation.y = this.facing;
    }
    let swing = 0, arms = 0;
    if (!grounded) {
      arms = vy > 0 ? Math.PI * 0.95 : Math.PI * 0.75; // arms up like the Roblox jump/fall pose
      swing = 0;
      this.phase = 0;
    } else if (speed > 0.5) {
      this.phase += dt * speed * 0.55;
      swing = Math.sin(this.phase) * 0.9;
      arms = 0;
    }
    const ease = Math.min(1, dt * 15);
    const lerp = (o, v) => { o.rotation.x += (v - o.rotation.x) * ease; };
    lerp(this.leftLeg, swing); lerp(this.rightLeg, -swing);
    if (!grounded) { lerp(this.leftArm, arms); lerp(this.rightArm, arms); }
    else { lerp(this.leftArm, -swing); lerp(this.rightArm, swing); }
  }
}
