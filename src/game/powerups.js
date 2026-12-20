// Leaf Shop power-ups (GameMenu server "boost", SprintController, PowerUpClient, GameManager Extra Life):
//  - ⚡ Cheetah Speed, 40 Leaves, 90 s: walk 34 and sprint 39 (instead of 16 / 26); the Trail Bike's +25% still applies
//  - 🦘 Kangaroo Jump, 40 Leaves, 90 s: jump 40% higher
//  - ❤️ Extra Life, 30 Leaves, hold up to 5: your next fall puts you back where you last stood safely on the course
//    (a spot 1.2 to 20 s old), not at the checkpoint
// Like Roblox these are player attributes, so they last for this visit only.
// Badges sit at the top right, under the Music and Hide GUI pills (top centre holds the level pill and the litter card): "⚡ Speed 1:23", "🦘 Jump 0:45", "❤️ x2".
import { ROBLOX } from '../player/controller.js';
const FONT = "'Fredoka One','Fredoka',system-ui,sans-serif";
const INK = 'rgb(18,32,40)';

export class PowerUps {
  constructor(controller) {
    this.controller = controller;
    this.speedUntil = 0; this.jumpUntil = 0; this.lives = 0;
    this.samples = []; this.sampleT = 0; this.sampleRun = null;
    const row = this.row = document.createElement('div');
    row.style.cssText = 'position:fixed;right:12px;top:52px;display:flex;flex-direction:column;align-items:flex-end;gap:6px;z-index:11;pointer-events:none';
    document.body.appendChild(row);
    const badge = color => { const b = document.createElement('div'); b.style.cssText = `display:none;height:34px;padding:0 14px;border-radius:17px;background:${color};
      border:2.5px solid ${INK};box-sizing:border-box;color:#fff;font:18px ${FONT};line-height:29px;white-space:nowrap;text-shadow:0 0 2px rgba(0,0,0,.6)`; row.appendChild(b); return b; };
    this.speedB = badge('rgb(255,170,30)'); this.jumpB = badge('rgb(80,180,255)'); this.lifeB = badge('rgb(235,70,90)');
  }

  now() { return performance.now() / 1000; }
  speedOn() { return this.speedUntil > this.now(); }
  jumpOn() { return this.jumpUntil > this.now(); }

  apply() {
    const c = this.controller.cfg;
    c.walkSpeed = this.speedOn() ? 34 : ROBLOX.walkSpeed;
    c.sprintSpeed = this.speedOn() ? 39 : ROBLOX.sprintSpeed;
    c.jumpHeight = ROBLOX.jumpHeight * (this.jumpOn() ? 1.4 : 1);
  }

  // GameMenu server "boost": returns the shop message, or null when it went through
  start(id, item) {
    if (id === 'life') {
      if (this.lives >= 5) return 'You already hold 5 Extra Lives. Use one first!';
      this.lives++;
      return null;
    }
    const key = id === 'speed' ? 'speedUntil' : 'jumpUntil';
    if (this[key] > this.now() + 5) return `${item.name} is still running. Wait until it ends.`;
    this[key] = this.now() + item.seconds;
    this.apply();
    return null;
  }

  // GameManager lifeSafe: every 0.4 s while playing, remember where you stand on the course
  track(dt, run) {
    this.sampleT += dt;
    if (this.sampleT < 0.4) return;
    this.sampleT = 0;
    const key = run.runId + ':' + !!run.trailCheckpoint;
    if (this.sampleRun !== key) { this.sampleRun = key; this.samples = []; }
    const c = run.controller;
    if (run.phase === 'playing' && run.alive && c.grounded && c.velocity.y > -8 && run.fall.onCourse) {
      this.samples.push({ pos: c.position.clone(), t: this.now() });
      if (this.samples.length > 12) this.samples.shift();
    }
  }

  // GameManager respawn: an Extra Life takes you back to a safe spot from 1.2 to 20 s ago
  useLife(run) {
    if (this.lives <= 0 || run.phase !== 'playing') return null;
    const now = this.now();
    for (let i = this.samples.length - 1; i >= 0; i--) {
      const s = this.samples[i], age = now - s.t;
      if (age >= 1.2 && age <= 20) {
        this.lives--; this.samples = [];
        this.pop();
        return s.pos.clone();
      }
    }
    return null;
  }

  pop() {
    const t = document.createElement('div');
    t.textContent = '❤️ Extra Life used! Back where you slipped.';
    t.style.cssText = `position:fixed;left:50%;top:32%;transform:translate(-50%,-50%);z-index:30;pointer-events:none;font:34px ${FONT};color:rgb(255,235,240);
      -webkit-text-stroke:2px #000;paint-order:stroke fill;white-space:nowrap;transition:opacity 2.5s,top 2.5s`;
    document.body.appendChild(t);
    requestAnimationFrame(() => { t.style.opacity = '0'; t.style.top = '26%'; });
    setTimeout(() => t.remove(), 2600);
  }

  update(hidden) {
    const now = this.now(), fmt = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
    const s = this.speedUntil - now, j = this.jumpUntil - now;
    this.row.style.display = hidden ? 'none' : 'flex';
    this.speedB.style.display = s > 0 ? 'block' : 'none'; if (s > 0) this.speedB.textContent = '⚡ Speed ' + fmt(Math.ceil(s));
    this.jumpB.style.display = j > 0 ? 'block' : 'none'; if (j > 0) this.jumpB.textContent = '🦘 Jump ' + fmt(Math.ceil(j));
    this.lifeB.style.display = this.lives > 0 ? 'block' : 'none'; if (this.lives > 0) this.lifeB.textContent = '❤️ x' + this.lives;
    if ((s <= 0 && s > -0.5) || (j <= 0 && j > -0.5)) this.apply();
  }
}
