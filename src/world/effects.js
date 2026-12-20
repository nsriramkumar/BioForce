// The City's particle effects: the Smog Factory's three smoke stacks (ModernCity_Living.Factory.StackTop).
// Same settings as the Roblox ParticleEmitters: Rate 6, Lifetime 8-12 s, Speed 8-12 up (EmissionDirection
// Top, SpreadAngle 12), Acceleration (4, 2, -1), Size 6 -> 28, Transparency 0.25 -> 1,
// Colour (90,90,95) -> (150,150,150), RotSpeed -20..20. Low detail draws half as many puffs.
import * as THREE from 'three';

const STACKS = [[538, 77.5, 219], [550, 89.5, 219], [562, 101.5, 219]];
const C0 = new THREE.Color().setRGB(90 / 255, 90 / 255, 95 / 255, THREE.SRGBColorSpace);
const C1 = new THREE.Color().setRGB(150 / 255, 150 / 255, 150 / 255, THREE.SRGBColorSpace);

function puffTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'), grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, 'rgba(255,255,255,1)'); grd.addColorStop(0.5, 'rgba(255,255,255,.55)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export class Smoke {
  constructor(scene) {
    this.tex = puffTexture();
    this.pool = [];
    this.live = [];
    this.group = new THREE.Group(); this.group.name = 'FactorySmoke';
    scene.add(this.group);
    this.acc = STACKS.map(() => Math.random());
    this.rate = 6;
  }
  setLowDetail(low) { this.rate = low ? 3 : 6; }

  #spawn(p) {
    const s = this.pool.pop() || new THREE.Sprite(new THREE.SpriteMaterial({ map: this.tex, transparent: true, depthWrite: false, fog: true }));
    const spread = THREE.MathUtils.degToRad(12) * Math.sqrt(Math.random()), a = Math.random() * Math.PI * 2;
    const speed = 8 + Math.random() * 4;
    s.userData = {
      age: 0, life: 8 + Math.random() * 4, rot: THREE.MathUtils.degToRad(-20 + Math.random() * 40),
      vel: new THREE.Vector3(Math.sin(spread) * Math.cos(a), Math.cos(spread), Math.sin(spread) * Math.sin(a)).multiplyScalar(speed),
    };
    s.position.set(...p);
    s.material.rotation = Math.random() * Math.PI * 2;
    this.group.add(s);
    this.live.push(s);
  }

  update(dt, cameraPos) {
    // only bother when the factory could be seen (within 1,500 studs)
    if (cameraPos && cameraPos.distanceTo(new THREE.Vector3(550, 90, 219)) > 1500) return;
    STACKS.forEach((p, i) => { this.acc[i] += dt * this.rate; while (this.acc[i] >= 1) { this.acc[i] -= 1; this.#spawn(p); } });
    for (let i = this.live.length - 1; i >= 0; i--) {
      const s = this.live[i], u = s.userData;
      u.age += dt;
      const k = u.age / u.life;
      if (k >= 1) { this.group.remove(s); this.pool.push(s); this.live.splice(i, 1); continue; }
      u.vel.x += 4 * dt; u.vel.y += 2 * dt; u.vel.z -= 1 * dt;
      s.position.addScaledVector(u.vel, dt);
      const size = 6 + 22 * k;
      s.scale.set(size, size, 1);
      s.material.rotation += u.rot * dt;
      s.material.color.copy(C0).lerp(C1, k);
      s.material.opacity = 1 - (0.25 + 0.75 * k);
    }
  }
}
