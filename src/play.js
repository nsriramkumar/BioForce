// Phase 6 test page: the Modern City courses with BioForce's course rules (Phases 3-5) and the City visuals
// (vehicles, signs, Roblox look, materials, smoke, sound, detail modes).
import * as THREE from 'three';
import { loadCity } from './world/city.js';
import { buildCollider } from './world/collision.js';
import { createRenderer, createEnvironment } from './world/environment.js';
import { loadCourses } from './course/course.js';
import { Run } from './course/run.js';
import { loadYards } from './course/yard.js';
import { Billboards } from './ui/billboards.js';
import { Character } from './player/character.js';
import { Controller } from './player/controller.js';
import { RobloxCamera } from './player/camera.js';
import { Input } from './input/input.js';
import { loadAvatars, AvatarWearer } from './avatars/avatars.js';
import { AvatarShop } from './avatars/shop.js';
import { buildCityEco, CityEco } from './course/cityEco.js';
import { SpeciesHunt } from './course/species.js';
import { SpeciesBookPage } from './ui/speciesBook.js';
import { Gear } from './ui/gear.js';
import { Trails } from './player/trails.js';
import { loadVehicles } from './world/vehicles.js';
import { loadSigns } from './world/signs.js';
import { Look } from './world/look.js';
import { Quality } from './world/quality.js';
import { Smoke } from './world/effects.js';
import { CityAudio } from './audio/ambience.js';

const renderer = createRenderer();
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.3, 6000); // Roblox default FOV 70
const env = createEnvironment(scene);
const billboards = new Billboards(camera);
const look = new Look(renderer);                // BiomeAmbience's City colour grade + bloom
const cityAudio = new CityAudio();             // starts on the first tap or key press

const city = await loadCity(scene, './');
const vehicles = await loadVehicles(scene, './', { nodes: city.unionNodes });   // the City's moving traffic
const signs = await loadSigns(scene, billboards, './', { lowDetail: Quality.guess() === 'low' });
for (const [i, mesh] of signs.moving) vehicles.attach(i, mesh);
const smoke = new Smoke(scene);
const courses = await loadCourses(scene, city, billboards, './'); // must come before the colliders
const yards = await loadYards(scene, city, billboards, './');          // the Eco Yards after the quiz
const content = await (await fetch('./data/content.json')).json();
const ecoData = await (await fetch('./data/eco_runtime.json')).json();
const ecoWorld = buildCityEco(scene, billboards, content, ecoData);      // litter and sorting stations (CityEco)
city.extraParts = [ecoWorld.solid];                                     // the station decks, bins and taps are solid
const collider = buildCollider(city);
const cameraCollider = buildCollider(city, { mode: 'camera' });
scene.add(collider, cameraCollider);

const character = new Character();
scene.add(character.root);
const controller = new Controller(collider);
const rcam = new RobloxCamera(camera, cameraCollider);
const input = new Input(renderer.domElement, rcam);
if (input.touch) document.getElementById('help').textContent = 'Left thumb: move · tap bottom-right to jump · Sprint button · drag top-right to turn · pinch to zoom';
const run = new Run({ courses, city, controller, character, rcam, collider, billboards, content, yards });
const designs = await loadAvatars('./');
const wearer = new AvatarWearer(scene, character, designs);
const shop = new AvatarShop({ designs, wearer, wallet: { get: () => run.leaves, spend: n => run.spend(n), add: n => run.setLeaves(run.leaves + n) } });
// Phase 5b: litter clean-up, species hunt + Species Book, Explorer Gear, trails
const cityEco = new CityEco(ecoWorld, content, n => run.payQuiet(n));
const species = new SpeciesHunt(scene, billboards, content, ecoData, n => run.payQuiet(n));
const book = new SpeciesBookPage(content.SpeciesBook, species);
const gear = new Gear(content.GearUnlocks, species, scene, camera, controller);
const trails = new Trails(scene, camera, collider);
run.cityEco = cityEco; run.species = species;
const cardOpen = () => run.lesson.open || run.quiz.open || run.starsCard.card.style.display !== 'none';
cityEco.cardOpen = () => run.lesson.open || run.quiz.open;
species.busy = cardOpen;
document.getElementById('book').onclick = e => { book.show(); e.target.blur(); };
document.getElementById('gear').onclick = e => { gear.show(); e.target.blur(); };
const trailPick = document.getElementById('trail');
trailPick.value = trails.equipped;
trailPick.onchange = e => { trails.equip(e.target.value); e.target.blur(); };
document.getElementById('resetSpecies').onclick = e => { species.reset(); gear.last = 0; gear.applyBike(); e.target.blur(); };
document.getElementById('avatars').onclick = e => { shop.open(); e.target.blur(); };
document.getElementById('testLeaves').onclick = e => { run.pay(1000, 'test Leaves'); e.target.blur(); };

for (const b of document.querySelectorAll('[data-course]')) b.onclick = e => { run.start(b.dataset.course); e.target.blur(); };
document.getElementById('toFinish').onclick = e => {
  e.target.blur();
  if (run.phase !== 'playing') return;
  const f = run.course.boxes.finish.pos;
  controller.teleport(f.clone().setY(f.y + 1));
};
// "Return to Hub": the hub and course select come in Phase 7; until then it goes back to Easy
run.onHub = () => { run.hud.toast('🏠 The hub comes in Phase 7', 'Starting Modern City Easy'); run.start('ModernCity_Easy'); };
document.getElementById('reset').onclick = e => { run.die(true); e.target.blur(); };
addEventListener('keydown', e => { if (e.code === 'KeyR') run.die(true); }); // Roblox's Reset Character
run.start('ModernCity_Easy');
document.getElementById('loading').remove();

// Graphics detail (auto / high / low) and sound switches. In Phase 7 they move to the Settings page.
const quality = new Quality({ renderer, look, env, camera, scene, onChange: (level, setting) => {
  smoke.setLowDetail(level === 'low');
  document.getElementById('gfx').value = setting;
  document.getElementById('gfxNow').textContent = level === 'high' ? 'High' : 'Low';
} });
quality.onAutoDrop = () => run.hud.toast('⚙️ Low detail on', 'For smoother play on this device');
const gfx = document.getElementById('gfx');
gfx.value = quality.setting;
gfx.onchange = e => { quality.set(e.target.value); e.target.blur(); };
const musicBtn = document.getElementById('music'), ambBtn = document.getElementById('ambience');
const soundLabels = () => { musicBtn.textContent = cityAudio.music ? '🎵 Music on' : '🎵 Music off'; ambBtn.textContent = cityAudio.ambience ? '🔊 City sounds on' : '🔈 City sounds off'; };
soundLabels();
musicBtn.onclick = e => { cityAudio.setMusic(!cityAudio.music); soundLabels(); e.target.blur(); };
ambBtn.onclick = e => { cityAudio.setAmbience(!cityAudio.ambience); soundLabels(); e.target.blur(); };

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  look.setRatio(look.ratio);
});

const fwd = new THREE.Vector3(), right = new THREE.Vector3(), move = new THREE.Vector3(), head = new THREE.Vector3();
const stats = document.getElementById('stats');
renderer.info.autoReset = false;  // count draw calls over the whole frame (the look runs several passes)
const clock0 = performance.now();
let lastT = performance.now(), frames = 0, fpsT = lastT, fps = 0;
renderer.setAnimationLoop(t => {
  const dt = Math.min(0.05, (t - lastT) / 1000); lastT = t;
  const now = (t - clock0) / 1000;
  vehicles.update(camera);
  input.poll(dt);
  for (const c of Object.values(courses)) c.update(now, now, controller.position);
  for (const d of controller.dynamic) d.object.updateMatrixWorld(true);
  controller.carry();
  rcam.basis(fwd, right);
  move.set(0, 0, 0);
  const locked = run.movementLocked;  // the level briefing sinks movement and jumping
  if (run.alive && !locked) move.addScaledVector(fwd, input.move.y).addScaledVector(right, input.move.x);
  const autoJump = input.touch && run.alive && controller.wantsAutoJump(move); // StarterPlayer.AutoJumpEnabled
  if (run.alive) controller.update(dt, move, !locked && (input.jump || autoJump), input.sprint);
  run.update(dt, now);
  species.update(dt, now, controller.position, run.alive);
  cityEco.tick();
  character.root.position.copy(controller.position);
  const hv = Math.hypot(controller.velocity.x, controller.velocity.z);
  character.update(dt, hv, controller.grounded, move, controller.velocity.y);
  character.root.updateMatrixWorld(true);
  wearer.update(dt, run.alive ? head.copy(controller.position).setY(controller.position.y + 3) : null); // HumanoidRootPart
  const rootPos = head.copy(controller.position).setY(controller.position.y + 3);
  gear.update(dt, rootPos, run.alive);
  trails.update(dt, now, run.alive ? rootPos : null, controller.velocity, controller.velocity); // the root faces where you walk
  head.copy(controller.position); head.y += 4.5;
  rcam.update(dt, head);
  if (quality.level === 'high') env.follow(controller.position, 220, 2048);
  smoke.update(dt, camera.position);
  look.render(scene, camera);
  billboards.update();
  run.yardPrompts.separate();
  frames++;
  if (t - fpsT > 500) { fps = Math.round(frames * 1000 / (t - fpsT)); frames = 0; fpsT = t; }
  quality.tick(dt, fps);
  const p = controller.position;
  const calls = renderer.info.render.calls; renderer.info.reset();
  stats.textContent = `${fps} fps · ${calls} draws · x ${p.x.toFixed(1)} y ${p.y.toFixed(1)} z ${p.z.toFixed(1)}${controller.grounded ? ' · on ground' : ''}`;
});

// for automated checks
window.__bf = { look, quality, cityAudio, vehicles, signs, smoke, renderer, scene, camera, env, cityEco, species, book, gear, trails, yards, controller, rcam, input, character, city, courses, run, wearer, shop, designs };
