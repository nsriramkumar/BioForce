// BioForce – A New Hope, Modern City on the web: the full game.
// Splash → (first visit: How to Play) → hub with the four biome portals → biome intro → Pick Your Challenge →
// the course (briefing, 5 stages, lessons, quiz, eco mission, Extended Trail, stars) → back to the hub.
// The left dock, shop, power-ups, daily rewards, settings, ratings and leaderboard follow BioForce's Roblox scripts.
import * as THREE from 'three';
import { loadCity } from './world/city.js';
import { updateLod, setReflectionMap } from './world/parts.js';
import { ShadowCache } from './world/shadowCache.js';
import { FramePacer } from './world/pacer.js';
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
import { loadFlags } from './world/flags.js';
import { loadLife } from './world/life.js';
import { loadPeople } from './world/people.js';
import { buildPark } from './world/park.js';
import { Look } from './world/look.js';
import { Quality } from './world/quality.js';
import { Smoke } from './world/effects.js';
import { CityAudio } from './audio/ambience.js';
import { CourseLoader } from './ui/courseLoader.js';
import { Progress } from './ui/results.js';
import { Splash, Hub, Tutorial, TOUR } from './ui/shell.js';
import { GameMenu } from './ui/menu.js';
import { PowerUps } from './game/powerups.js';
import { Save, Wallet } from './game/save.js';
import { CourseGuide } from './course/guide.js';
import { ChoiceCard } from './ui/choiceCard.js';
import { keepLandscape } from './ui/landscape.js';
import { keepReadable } from './ui/readable.js';
import { HicopRun, loadHicop } from './course/hicop.js';

keepLandscape();   // phones play sideways only
keepReadable();    // letters that stand out from the colour behind them

const loading = document.getElementById('loading');
const bar = document.getElementById('loadbar');
let loaded = 0;
const step = async (p, n = 1) => { const r = await p; loaded += n; bar.style.width = Math.min(100, loaded / 12 * 100) + '%'; return r; };

const renderer = createRenderer();
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.3, 6000); // Roblox default FOV 70
const env = createEnvironment(scene);
setReflectionMap(env.reflections(renderer));   // sky reflections on Glass, Metal ... (set before the city is built)
const billboards = new Billboards(camera);
const look = new Look(renderer);
const cityAudio = new CityAudio();

const contentP = fetch('./data/content.json').then(r => r.json());
const ecoP = fetch('./data/eco_runtime.json').then(r => r.json());
const city = await step(loadCity(scene, './'), 4);
const [vehicles, signs] = await step(Promise.all([loadVehicles(scene, './', { nodes: city.unionNodes, lowDetail: Quality.guess() === 'low' }), loadSigns(scene, billboards, './', { lowDetail: Quality.guess() === 'low' })]), 2);
for (const [i, mesh] of signs.moving) vehicles.attach(i, mesh);
const flags = await loadFlags(scene), life = await loadLife(scene, billboards, './', { lowDetail: Quality.guess() === 'low' });
const people = await loadPeople(scene, './', { lowDetail: Quality.guess() === 'low' }), park = buildPark(people, { lowDetail: Quality.guess() === 'low' });
// the city and its trees never move: their sun shadows are drawn once and reused (see shadowCache.js)
const shadowStatics = [scene.getObjectByName('CityDrawn'), life.trees].filter(Boolean);
const shadowCache = new ShadowCache(renderer, scene, env.sun, shadowStatics);
window.__shadowCache = shadowCache;
const staticInstanced = []; for (const g of shadowStatics) g.traverse(o => { if (o.isInstancedMesh) staticInstanced.push(o); });
let staticVersion = -1;
// Build every shader before play: three.js otherwise builds one the first time its object comes into
// view, which froze the game for up to a second when turning. The number of lights never changes
// during play (yard bulbs dim instead of being removed), so these shaders stay the ones in use.
let shadersWarmFor = null, warming = Promise.resolve(), warmed = null;
function warmShaders() {
  if (shadersWarmFor === mode) return; shadersWarmFor = mode; warmed?.();   // again when a course starts: its pieces appear then
  const p = renderer.compileAsync ? renderer.compileAsync(scene, camera) : Promise.resolve(renderer.compile(scene, camera));
  warming = Promise.resolve(p).catch(() => {});
}
// the loading screen after PLAY and from the hub into a course: it stays until the shaders of what comes next are built
const loader = new CourseLoader({ click: () => cityAudio.click(), ready: async () => { await entering; await warming; } });
let entering = Promise.resolve();   // the HICOP obby: until it is loaded and its shaders are asked for
const smoke = new Smoke(scene);
const courses = await step(loadCourses(scene, city, billboards, './'), 2);
const yards = await step(loadYards(scene, city, billboards, './'));
const [content, ecoData] = await step(Promise.all([contentP, ecoP]));
const ecoWorld = buildCityEco(scene, billboards, content, ecoData);
city.extraParts = [ecoWorld.solid];
const collider = buildCollider(city);
const cameraCollider = buildCollider(city, { mode: 'camera' });
scene.add(collider, cameraCollider);

const character = new Character();
scene.add(character.root);
const controller = new Controller(collider);
const rcam = new RobloxCamera(camera, cameraCollider);
const input = new Input(renderer.domElement, rcam);
const run = new Run({ courses, city, controller, character, rcam, collider, billboards, content, yards });
const designs = await step(loadAvatars('./'));
const wearer = new AvatarWearer(scene, character, designs);
const wallet = { get: () => run.leaves, spend: n => run.spend(n), add: n => run.setLeaves(run.leaves + n) };
const avatarShop = new AvatarShop({ designs, wearer, wallet });
const cityEco = new CityEco(ecoWorld, content, n => run.payQuiet(n));
const guide = new CourseGuide(scene, billboards, camera);
const species = new SpeciesHunt(scene, billboards, content, ecoData, n => run.payQuiet(n));
const book = new SpeciesBookPage(content.SpeciesBook, species, content.RealLifeMissions);
const gear = new Gear(content.GearUnlocks, species, scene, camera, controller);
const trails = new Trails(scene, camera, collider);
const powerUps = new PowerUps(controller);
run.cityEco = cityEco; run.species = species;
billboards.avoid = () => [run.hud.level, cityEco.hud, menu.dock];   // floating labels stay clear of these
run.hud.balance.style.display = 'none';            // the dock carries the Leaves pill
const cardOpen = () => run.lesson.open || run.quiz.open || run.starsCard.card.style.display !== 'none';
cityEco.cardOpen = () => run.lesson.open || run.quiz.open;
species.busy = cardOpen;

// trail: bought trails stay equipped between visits; "My visual effects: OFF" hides it
trails.wanted = Wallet.trails().has(trails.equipped) ? trails.equipped : '';
trails.equip(Wallet.settings().effects ? trails.wanted : '');

const quality = new Quality({ renderer, look, env, camera, scene, onChange: level => smoke.setLowDetail(level === 'low') });
quality.onAutoDrop = () => run.hud.toast('⚙️ Low detail on', 'For smoother play on this device');

// ---------- game state: 'splash' | 'hub' | 'course' ----------
let mode = 'splash';
const tutorial = new Tutorial();
const hub = new Hub({ content, progress: { hasPassed: d => Progress.hasPassed(d), stars: () => Progress.stars(), resume: n => Save.get('resume')?.[n]?.stage }, onStart: name => loader.show(() => startCourse(name)), onHicop: () => loader.show(() => startHicop()), onOpen: on => { hubCard = on; } });
hub.avoid = () => { try { return menu.dock.style.display === 'none' ? null : menu.dock.getBoundingClientRect(); } catch { return null; } };
let hubCard = false;

// Lessons met this visit (StageLearningScript's LESSONS tile cycles through them)
const seenLessons = [];
const showLesson = run.lesson.show.bind(run.lesson);
run.lesson.show = (difficulty, stage) => {
  if (!seenLessons.some(l => l[0] === difficulty && l[1] === stage)) seenLessons.push([difficulty, stage]);
  menu?.refresh();
  return showLesson(difficulty, stage);
};
let lessonIndex = 0;

const menu = new GameMenu({
  catalog: content.LeafCatalog, wallet, avatarShop, trails, powerUps, run, book, gear, quality, audio: cityAudio,
  earnLine: 'Earn Leaves by finishing courses and passing the quiz (+50 Easy, +75 Medium, +100 Hard), +25 per quiz answer you get right, +50 for finishing a set of eco tasks, '
    + '+25 for each piece of City litter in the right bin, +25 Easy, +45 Medium or +65 Hard for an Extended Trail, +250 per finished Species Book page, +500 for all 36 species, '
    + 'and Daily rewards. Lessons and the final quiz are never skipped.',
  inCourse: () => mode === 'course' || mode === 'hicop', inObby: () => mode === 'hicop',
  onHub: () => goHub(),
  onHelp: () => tutorial.open(),
  onLessons: {
    count: () => seenLessons.length,
    next: () => { if (!seenLessons.length) return; const [d, s] = seenLessons[lessonIndex % seenLessons.length]; lessonIndex++; showLesson(d, s); },
  },
});
menu.onHideGui = hidden => {
  run.hud.root.style.visibility = hidden ? 'hidden' : 'visible';
  hub.gui.style.visibility = hidden ? 'hidden' : 'visible';
};
// keep the dock's Leaves pill in step with the wallet
const setLeaves = run.setLeaves.bind(run);
run.setLeaves = n => { setLeaves(n); menu.setLeaves(n); };
const pay = run.pay.bind(run);
run.pay = (amount, why) => {
  pay(amount, why);
  menu.setLeaves(run.leaves);
  // local leaderboard counts (Roblox: Most Quiz Answers Right, Most Eco Tasks)
  if (why === 'for the quiz') Save.add('quizRight', Math.round(amount / 25));
  if (why === 'for the eco mission') Save.add('ecoTasks', Math.round(amount / 50));
};
menu.setLeaves(run.leaves);

// GameManager: a finished level (after the quiz and the eco mission) asks for a star rating
let ratedRun = -1;
const advance = run.advanceAfterQuiz.bind(run);
run.advanceAfterQuiz = () => {
  if (ratedRun !== run.runId && run.course) { ratedRun = run.runId; menu.rateLevel(run.course.name.replace('_', ' ')); }
  return advance();
};

// Extra Life: a fall with a life in hand puts you back where you last stood safely
const respawnDest = run.respawnDestination.bind(run);
let lifeSpot = null;
run.respawnDestination = () => {
  if (lifeSpot) { const feet = lifeSpot.add(new THREE.Vector3(0, 3, 0)); lifeSpot = null; return { feet, look: [-Math.sin(character.facing), 0, -Math.cos(character.facing)] }; }
  return respawnDest();
};
const die = run.die.bind(run);
run.die = quick => {
  if (!run.alive) return;
  const spot = powerUps.useLife(run);
  if (spot) lifeSpot = spot;
  die(quick);
};

function startCourse(name) {
  mode = 'course';
  hub.hide();
  if (input.touchUI) input.touchUI.style.display = '';
  run.hud.level.style.display = '';
  character.root.visible = true;
  run.start(name);
  menu.refresh();
}

// ---------- the HICOP obby at the top of the Majestic Staircase ----------
const hicop = new HicopRun({ controller, character, rcam, run, onHub: () => goHub() });
let hicopWorld = null;
const getHicop = () => hicopWorld ||= loadHicop(scene, billboards, './', { lowDetail: Quality.guess() === 'low' }).catch(e => { hicopWorld = null; throw e; });
function startHicop() {
  entering = getHicop().then(world => {
    hub.hide(); mode = 'hicop'; cityAudio.setAway(true);
    if (input.touchUI) input.touchUI.style.display = '';
    run.hud.level.style.display = '';
    env.hemi.intensity = 2.3;             // open sky all round up there: the shaded sides of the big letters stay bright
    hicop.use(world); hicop.start(); menu.refresh();
    return Promise.race([new Promise(r => { warmed = r; }), new Promise(r => setTimeout(r, 3000))]);
  }).catch(() => run.hud.toast('The HICOP Obby did not load', 'Check the internet connection and try again'));
}

function goHub() {
  hicop.stop(); cityAudio.setAway(false); env.hemi.intensity = 1.35;
  mode = 'hub';
  run.runId++;                       // stops any timers waiting on the old run
  run.phase = 'hub';
  run.alive = false; run.respawnAt = Infinity;
  run.card.close(); run.lesson.hide(); run.quiz.close(); run.trailChoice.hide(); run.celebration.hide(); run.briefing.close();
  run.starsCard.card.style.display = 'none';
  run.hud.hidePanel(); run.prompt.show(null, run.now || 0); run.yardPrompts?.update(null, null, run.now || 0, null);
  run.tracker?.clear();
  run.hud.level.style.display = 'none';
  cityEco.setCourse(null);           // the litter counter belongs to the course
  character.root.visible = false;
  if (input.touchUI) input.touchUI.style.display = 'none';
  tourT = 0;
  hub.show();
  menu.close();
  menu.refresh();
}
run.onHub = () => goHub();

addEventListener('keydown', e => { if (e.code !== 'KeyR') return; if (mode === 'course') run.die(true); else if (mode === 'hicop') hicop.recover(); }); // Roblox's Reset Character
let fitted = '';
function fitWindow() {
  fitted = innerWidth + 'x' + innerHeight;
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  if (quality.resolution === 'auto') look.setRatio(Math.min(look.ratio, quality.fullRatio()));
  else quality.applyResolution();   // a fixed 720p etc. stays 720 rows tall in the new window size
}
addEventListener('resize', fitWindow);
fitted = innerWidth + 'x' + innerHeight;
// some phones and embedded pages change the size without a (final) resize message: the picture stayed stretched

// ---------- splash ----------
character.root.visible = false;
if (input.touchUI) input.touchUI.style.display = 'none';
run.hud.level.style.display = 'none';
menu.onFit = () => { run.hud.fitLevel(); cityEco.refresh(); if (mode === 'hub') hub.fit(); };   // tiles or screen changed: the top panels make room
menu.offscreen = true; menu.setHidden(false); menu.pills.style.display = 'none';
const splash = new Splash({ speciesTotal: content.SpeciesBook.Total || 36, speciesFound: species.count(), facts: content.SpeciesBook.List || [] });
loading.style.opacity = '0';
setTimeout(() => loading.remove(), 500);
let hubOpen = Promise.resolve();
splash.cover = () => new Promise(covered => { hubOpen = loader.show(covered); });
splash.run().then(async () => {
  menu.offscreen = false; menu.pills.style.display = 'flex';
  goHub();
  menu.setHidden(!!menu.busy);
  await hubOpen;
  (window.requestIdleCallback || setTimeout)(() => getHicop().catch(() => {}), { timeout: 6000 });   // quietly, so the staircase opens at once
  if (!Tutorial.seen()) setTimeout(() => { if (mode === 'hub') tutorial.open(); }, 300);
});

// ---------- "How did it go?" (RealLifeClient): on a later visit, once, when the hub is quiet ----------
const missionCard = new ChoiceCard();
const dueMission = Save.get('realMission', null);
function askMission() {
  const M = content.RealLifeMissions, F = M.FollowUp, mission = M.Missions[dueMission.id];
  if (!mission) { Save.set('realMission', null); return; }
  const answer = (key, reason, keep) => {
    const log = Save.get('missionAnswers', []); log.push({ id: dueMission.id, answer: key, reason, at: Date.now() }); Save.set('missionAnswers', log.slice(-50));
    if (!keep) Save.set('realMission', null);
  };
  const colors = { done: 'rgb(20,130,56)', started: 'rgb(24,108,214)', notyet: 'rgb(196,84,0)' };
  missionCard.ask({
    header: M.Header, question: F.question.replace('%s', mission.text), note: F.note, skip: 'Skip', onSkip: () => { answer('skipped', undefined, true); missionCard.close(); },
    options: F.options.map(o => ({ text: o.text, icon: o.icon, color: colors[o.key] })),
    onPick: i => {
      const key = F.options[i].key;
      if (key !== 'notyet') { answer(key, undefined, key === 'started'); missionCard.say(F[key]); return; }
      missionCard.ask({
        question: M.BarrierQuestion, options: M.Barriers.map(b => ({ text: b.text, icon: b.icon })), skip: 'Skip', onSkip: () => { answer('notyet', undefined, true); missionCard.close(); },
        onPick: k => { const b = M.Barriers[k]; answer('notyet', b.key, !b.closes); missionCard.say(b.tip + (b.addHow ? mission.how : '')); },
      });
    },
  });
}
if (dueMission) {
  let quiet = 0;
  const timer = setInterval(() => {
    quiet = mode === 'hub' && !menu.busy && !tutorial.isOpen && hub.intro.style.display === 'none' && hub.challenge.style.display === 'none' && !document.hidden ? quiet + 0.5 : 0;
    if (quiet >= 2) { clearInterval(timer); askMission(); }
  }, 500);
}

// ---------- frame loop ----------
let tourT = 0;
const tourFrom = new THREE.Vector3(), tourTo = new THREE.Vector3(), tourLook = new THREE.Vector3();
function tourCamera(dt) {
  tourT += dt;
  const shot = TOUR[Math.floor(tourT / 7) % TOUR.length], k = (tourT % 7) / 7;
  tourFrom.fromArray(shot.from); tourTo.fromArray(shot.to);
  camera.position.lerpVectors(tourFrom, tourTo, k);
  camera.lookAt(tourLook.fromArray(shot.look));
}

const fwd = new THREE.Vector3(), right = new THREE.Vector3(), move = new THREE.Vector3(), head = new THREE.Vector3();
renderer.info.autoReset = false;
const clock0 = performance.now();
let lastT = performance.now(), frames = 0, fpsT = lastT, fps = 0, busyWas = null;
// smooth play on slower computers: lower drawing resolution a little, then a steady 30 fps (pacer.js)
const pacer = new FramePacer(renderer, look, {
  base: () => quality.fullRatio(), start: () => quality.startRatio(),
  setRatio: r => look.setRatio(r),
  auto: () => quality.resolution === 'auto',
  // Graphics on Auto: switch to Low (no shadows or glow) if even the lowest resolution is too slow
  lighten: () => { if (quality.setting !== 'auto' || quality.level === 'low') return false; quality.level = 'low'; quality.watch.done = true; quality.apply(); return true; },
});
window.__pacer = pacer;
renderer.setAnimationLoop(t => {
  if (loader.resting) { pacer.lastDraw = 0; lastT = t; return; }   // the loading screen's letters are moving: nobody sees the world now
  if (!pacer.frame(t)) return;
  const dt = Math.max(0, Math.min(0.05, (t - lastT) / 1000)); lastT = t;
  const now = (t - clock0) / 1000;
  for (const c of Object.values(courses)) c.update(now, now, mode === 'course' ? controller.position : camera.position);
  const playing = mode === 'course' || mode === 'hicop', active = mode === 'hicop' ? hicop : run;
  if (playing) {
    input.poll(dt);
    for (const d of controller.dynamic) d.object.updateMatrixWorld(true);
    controller.carry();
    rcam.basis(fwd, right);
    move.set(0, 0, 0);
    const locked = active.movementLocked || menu.isOpen;
    if (active.alive && !locked) move.addScaledVector(fwd, input.move.y).addScaledVector(right, input.move.x);
    const autoJump = input.touch && active.alive && controller.wantsAutoJump(move);
    if (active.alive) controller.update(dt, move, !locked && (input.jump || autoJump), input.sprint);
    if (mode === 'course') {
      run.update(dt, now);
      powerUps.track(dt, run);
      species.update(dt, now, controller.position, run.alive);
      cityEco.tick();
    } else hicop.update(dt, now, camera);
    if (mode !== 'hub') {
    character.root.position.copy(controller.position);
    const hv = Math.hypot(controller.velocity.x, controller.velocity.z);
    character.update(dt, hv, controller.grounded, move, controller.velocity.y);
    character.root.updateMatrixWorld(true);
    const rootPos = head.copy(controller.position).setY(controller.position.y + 3);
    wearer.update(dt, active.alive ? rootPos : null);
    gear.update(dt, rootPos, active.alive);
    trails.update(dt, now, active.alive ? rootPos : null, controller.velocity, controller.velocity);
    head.copy(controller.position); head.y += 4.5;
    rcam.update(dt, head);
    if (quality.level === 'high') env.follow(controller.position, 220, 2048);
    }
  } else {
    wearer.update(dt, null);
    trails.update(dt, now, null, controller.velocity, controller.velocity);
    tourCamera(dt);
    if (quality.level === 'high') env.follow(camera.position.clone().setY(20), 220, 2048);
  }
  powerUps.update(mode !== 'course' || menu.hiddenGui);
  smoke.update(dt, camera.position);
  if (fitted !== innerWidth + 'x' + innerHeight && innerWidth && innerHeight) dispatchEvent(new Event('resize'));   // the menus listen to it too
  flags.update(camera);
  vehicles.far = quality.level === 'low' ? 480 : 900;
  vehicles.update(camera);
  people.update(camera); park.update(camera);
  life.update(camera, mode === 'course' && run.alive && !busyWas && !menu.isOpen && !menu.hiddenGui ? controller.position : null);
  if (mode === 'hicop') hicop.world.update(now, camera);
  updateLod(camera.position);
  warmShaders();
  // a city part was hidden or shown (a course start, a collected eco prop ...): redraw the cached shadows
  let ver = 0; for (const m of staticInstanced) ver += m.instanceMatrix.version + (m.visible ? 0 : 1e6);
  if (ver !== staticVersion) { staticVersion = ver; shadowCache.invalidate(); }
  look.render(scene, camera);
  guide.update(mode === 'course' && run.guiding, run.course, controller.position, now);
  billboards.hidden = mode === 'hub';   // the hub cards cover the city: no course signs peeking through
  billboards.update();
  if (mode === 'course') run.yardPrompts.separate();
  // (a card on a phone covers half of the level bar, so the bar steps aside too)
  // the dock hides while the briefing, a lesson, the quiz, the tutorial or a hub card is open
  const busy = mode === 'course' || mode === 'hicop' ? (run.lesson.open || run.briefing.open || run.quiz.open || tutorial.isOpen) : (tutorial.isOpen || hubCard);
  if (busy !== busyWas) { busyWas = busy; run.hud.level.style.visibility = busy && innerHeight < 480 ? 'hidden' : ''; menu.setHidden(busy); if (mode === 'hub') hub.fit(); }
  frames++;
  if (t - fpsT > 500) { fps = Math.round(frames * 1000 / (t - fpsT)); frames = 0; fpsT = t; }
  quality.tick(dt, fps);
  renderer.info.reset();
});

// for automated checks
window.__bf = { mode: () => mode, startCourse, startHicop, hicop, getHicop, loader, goHub, hub, menu, tutorial, splash, powerUps, look, quality, cityAudio, vehicles, signs, flags, life, people, park, smoke, renderer, scene, camera, env, cityEco, species, book, gear, trails, yards, controller, rcam, input, character, city, courses, run, wearer, avatarShop, designs, Save, Wallet };
