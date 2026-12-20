// Roblox "Classic" third-person camera: orbits the head, right-drag (or touch drag) turns it,
// wheel/pinch zooms, and it pops in front of walls between it and the player.
import * as THREE from 'three';

export class RobloxCamera {
  constructor(camera, collider, opts = {}) {
    this.camera = camera;
    this.collider = collider;
    this.yaw = 0;          // radians; 0 looks toward -Z
    this.pitch = -0.35;    // radians; negative looks down
    this.distance = opts.distance ?? 12.5;
    this.minDist = opts.minDist ?? 0.5;
    this.maxDist = opts.maxDist ?? 128;
    this.target = new THREE.Vector3();
    this.smoothDist = this.distance;
    this.ray = new THREE.Raycaster(); this.ray.firstHitOnly = true;
  }

  rotate(dx, dy) { // in radians
    this.yaw -= dx;
    this.pitch = THREE.MathUtils.clamp(this.pitch - dy, -1.4, 1.4);
  }

  zoom(factor) {
    this.distance = THREE.MathUtils.clamp(this.distance * factor, this.minDist, this.maxDist);
  }

  // Unit vectors on the ground plane for camera-relative movement
  basis(forward, right) {
    forward.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    right.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
  }

  update(dt, headPos) {
    this.target.lerp(headPos, Math.min(1, dt * 25));
    if (this.target.distanceToSquared(headPos) > 100) this.target.copy(headPos);
    const dir = new THREE.Vector3(
      Math.sin(this.yaw) * Math.cos(this.pitch),
      -Math.sin(this.pitch),
      Math.cos(this.yaw) * Math.cos(this.pitch));
    // pop in front of anything between the head and the camera
    let want = this.distance;
    this.ray.set(this.target, dir); this.ray.far = want;
    const hit = this.ray.intersectObject(this.collider)[0];
    if (hit) want = Math.max(this.minDist, hit.distance - 0.6);
    this.smoothDist = want < this.smoothDist ? want : this.smoothDist + (want - this.smoothDist) * Math.min(1, dt * 6);
    this.camera.position.copy(this.target).addScaledVector(dir, this.smoothDist);
    this.camera.lookAt(this.target);
  }
}
