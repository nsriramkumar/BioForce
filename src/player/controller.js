// Capsule character controller that moves like a Roblox Humanoid.
// BioForce values: WalkSpeed 16, sprint 26 (SprintController), JumpHeight 7.2, Workspace.Gravity 196.2.
import * as THREE from 'three';

export const ROBLOX = { walkSpeed: 16, sprintSpeed: 26, jumpHeight: 7.2, gravity: 196.2, radius: 1, height: 5 };

const tmpBox = new THREE.Box3(), tmpMat = new THREE.Matrix4(), tmpInv = new THREE.Matrix4(), tmpSeg = new THREE.Line3();
const localSeg = new THREE.Line3(), localBox = new THREE.Box3(), pushDir = new THREE.Vector3(), sphere = new THREE.Sphere();
const stepRay = new THREE.Raycaster(), stepDir = new THREE.Vector3(), stepFrom = new THREE.Vector3(), down = new THREE.Vector3(0, -1, 0);
stepRay.firstHitOnly = true;
const triPoint = new THREE.Vector3(), capPoint = new THREE.Vector3(), delta = new THREE.Vector3(), before = new THREE.Vector3();

export class Controller {
  constructor(collider, opts = {}) {
    this.collider = collider;
    this.cfg = { ...ROBLOX, ...opts };
    this.position = new THREE.Vector3();   // feet
    this.velocity = new THREE.Vector3();
    this.grounded = false;
    this.groundTime = 0;
    this.jumpHeld = false;
    this.r = this.cfg.radius;
    // capsule segment relative to the feet
    this.segment = new THREE.Line3(new THREE.Vector3(0, this.r, 0), new THREE.Vector3(0, this.cfg.height - this.r, 0));
    // Moving or switchable solids (sliding pads, turntables, the habitat bridge):
    // {object: Object3D whose matrixWorld places the mesh, mesh (local BVH), enabled, carry, prev: Matrix4}
    this.dynamic = [];
    this.ground = null; // the dynamic solid we stand on, if any
  }

  addDynamic(entry) {
    entry.enabled ??= true;
    entry.prev = new THREE.Matrix4();
    entry.object.updateMatrixWorld(true);
    entry.prev.copy(entry.object.matrixWorld);
    entry.mesh.geometry.computeBoundingSphere();
    this.dynamic.push(entry);
    return entry;
  }

  // Call once a frame after the moving parts have moved. A pad that moves with a velocity
  // (CourseExpansion sets AssemblyLinearVelocity) carries whoever stands on it; ObbyMechanics'
  // CFrame-only sliders do not, the same as in Roblox.
  carry() {
    const g = this.ground;
    if (g && g.carry && this.grounded) {
      tmpInv.copy(g.prev).invert();
      tmpMat.multiplyMatrices(g.object.matrixWorld, tmpInv);
      this.position.applyMatrix4(tmpMat);
    }
    for (const d of this.dynamic) d.prev.copy(d.object.matrixWorld);
  }

  // Launch straight up (bounce pads, route springs): sets the vertical speed like AssemblyLinearVelocity.
  launch(vy) { this.velocity.y = vy; this.grounded = false; this.ground = null; }

  teleport(p) { this.position.copy(p); this.velocity.set(0, 0, 0); this.grounded = false; this.ground = null; }

  // move: horizontal THREE.Vector3 with length 0..1 in world space; jump: bool; sprint: bool
  update(dt, move, jump, sprint) {
    // speedScale: the Trail Bike gear (+25%, SprintController)
    const speed = (sprint ? this.cfg.sprintSpeed : this.cfg.walkSpeed) * (this.speedScale || 1);
    // Roblox Humanoids reach the target speed almost at once, on the ground and in the air.
    const ax = move.x * speed, az = move.z * speed;
    const k = Math.min(1, dt * (this.grounded ? 30 : 12));
    this.velocity.x += (ax - this.velocity.x) * k;
    this.velocity.z += (az - this.velocity.z) * k;
    const walking = this.grounded && !jump;
    if (jump && this.grounded) { this.velocity.y = Math.sqrt(2 * this.cfg.gravity * this.cfg.jumpHeight); this.grounded = false; }
    else if (this.grounded && ax * ax + az * az > 1) this.stepUp(ax, az);

    const steps = Math.max(1, Math.ceil(dt / (1 / 120)));
    const h = dt / steps;
    for (let i = 0; i < steps; i++) this.step(h);
    if (walking && !this.grounded && !this.ground && this.velocity.y <= 0) this.stayOnFloor();
  }

  // Walking down a slope: a Humanoid keeps its feet on the floor. Without this the player drops off the slope again and
  // again in tiny falls, and a jump pressed during one of them is lost.
  stayOnFloor() {
    stepRay.far = 1.45;
    stepRay.set(stepFrom.copy(this.position).setY(this.position.y + 1), down);
    const hit = stepRay.intersectObject(this.collider, false)[0];
    if (!hit || !hit.face || hit.face.normal.y < 0.7 || hit.point.y > this.position.y) return;
    this.position.y = hit.point.y; this.velocity.y = 0; this.grounded = true;
  }

  step(dt) {
    // half-step gravity before and after the move gives the exact jump arc
    this.velocity.y -= this.cfg.gravity * dt * 0.5;
    before.copy(this.position);
    this.position.addScaledVector(this.velocity, dt);
    this.velocity.y -= this.cfg.gravity * dt * 0.5;

    const r = this.r;
    tmpSeg.copy(this.segment); tmpSeg.start.add(this.position); tmpSeg.end.add(this.position);
    let upPush = 0, ground = null;
    // push the capsule out of one solid; `seg` is in that solid's own space
    const collide = (bvh, seg) => {
      localBox.makeEmpty(); localBox.expandByPoint(seg.start); localBox.expandByPoint(seg.end);
      localBox.min.addScalar(-r); localBox.max.addScalar(r);
      let up = 0;
      bvh.shapecast({
        intersectsBounds: box => box.intersectsBox(localBox),
        intersectsTriangle: tri => {
          const dist = tri.closestPointToSegment(seg, triPoint, capPoint);
          if (dist < r) {
            const depth = r - dist;
            const dir = capPoint.sub(triPoint).normalize();
            if (dir.lengthSq() === 0) return;
            seg.start.addScaledVector(dir, depth);
            seg.end.addScaledVector(dir, depth);
            if (dir.y > 0.6) up = Math.max(up, dir.y);
          }
        },
      });
      return up;
    };
    upPush = collide(this.collider.geometry.boundsTree, tmpSeg);
    for (const d of this.dynamic) {
      if (!d.enabled) continue;
      sphere.copy(d.mesh.geometry.boundingSphere).applyMatrix4(d.object.matrixWorld);
      if (sphere.distanceToPoint(tmpSeg.start) > this.cfg.height + r) continue;
      tmpInv.copy(d.object.matrixWorld).invert();
      localSeg.copy(tmpSeg).applyMatrix4(tmpInv);
      const up = collide(d.mesh.geometry.boundsTree, localSeg);
      // rigid transform: the pushed segment maps straight back to world space
      localSeg.applyMatrix4(d.object.matrixWorld);
      tmpSeg.copy(localSeg);
      if (up > 0 && up >= upPush) { upPush = up; ground = d; }
    }
    const newFeet = tmpSeg.start.clone().sub(this.segment.start);
    delta.subVectors(newFeet, this.position);
    this.position.copy(newFeet);

    // landed if a floor pushed us up against gravity
    this.grounded = upPush > 0 && delta.y > Math.abs(dt * this.velocity.y * 0.25) - 1e-6;
    if (this.grounded) this.ground = ground;
    else if (upPush === 0) this.ground = null;
    if (this.grounded) {
      if (this.velocity.y < 0) this.velocity.y = 0;
    } else if (delta.lengthSq() > 1e-10) {
      // slide along walls / ceilings: remove the velocity going into the surface
      const n = delta.clone().normalize();
      const into = this.velocity.dot(n);
      if (into < 0) this.velocity.addScaledVector(n, -into);
    }
  }

  // An R15 Humanoid walks straight up a ledge lower than its hips: the legs don't collide, and the
  // LowerTorso and HumanoidRootPart bottoms sit 2 studs above the feet, so the floor sensor finds
  // the higher floor and lifts the body. Probe just past the capsule's front for such a ledge top.
  stepUp(ax, az) {
    const r = this.r, max = this.cfg.stepHeight ?? 1.9;
    const d = stepDir.set(ax, 0, az).normalize();
    stepRay.far = max;
    stepRay.set(stepFrom.copy(this.position).addScaledVector(d, r + 0.15).setY(this.position.y + max + 0.02), down);
    const hit = stepRay.intersectObject(this.collider, false)[0];
    if (!hit || !hit.face) return;
    const rise = hit.point.y - this.position.y;
    if (rise < 0.05 || rise > max) return;
    if (hit.face.normal.y < 0.7) return;                     // a slope or a wall side, not a floor
    // something higher right above the ledge (a wall with a lip): not a step
    stepRay.far = r + 0.3;
    stepRay.set(stepFrom.copy(this.position).setY(hit.point.y + 0.3), d);
    if (stepRay.intersectObject(this.collider, false)[0]) return;
    this.position.y = hit.point.y + 0.01;
    if (this.velocity.y < 0) this.velocity.y = 0;
  }

  // Roblox AutoJump (touch players): jump when walking into a ledge you could clear.
  wantsAutoJump(move) {
    if (!this.grounded || move.lengthSq() < 0.04) return false;
    const dir = new THREE.Vector3(move.x, 0, move.z).normalize();
    const ray = new THREE.Raycaster(); ray.firstHitOnly = true;
    ray.set(this.position.clone().add(new THREE.Vector3(0, 1.2, 0)), dir); ray.far = this.r + 1.2;
    if (!ray.intersectObject(this.collider)[0]) return false; // nothing at knee height
    ray.set(this.position.clone().add(new THREE.Vector3(0, this.cfg.jumpHeight + 0.5, 0)), dir);
    return !ray.intersectObject(this.collider)[0];             // and room to land on top
  }

  // Probe straight down for ground (used to keep the camera and shadow steady)
  groundBelow(maxDist = 50) {
    const ray = new THREE.Raycaster(this.position.clone().add(new THREE.Vector3(0, 1, 0)), new THREE.Vector3(0, -1, 0), 0, maxDist);
    ray.firstHitOnly = true;
    const hit = ray.intersectObject(this.collider)[0];
    return hit ? hit.point : null;
  }
}
