// One run of a City course, with the same rules as BioForce's GameManager and course scripts:
//  - stage checkpoints and stage fences (cross the line anywhere to reach the next stage)
//  - falls (16 studs below your last course footing with nothing of the course below you)
//  - the toxic sweeper bar, route fall zones, bounce pads (85) and route springs (72)
//  - Leaf pickups (+1, back after 20 s), the habitat bridge prompt, the finish and the extended trail
//  - Leaves: 50 / 75 / 100 for finishing, paid only after a passed quiz (4 or 5 out of 5); 25 per right answer, paid at
//    once and kept whatever the score; 25 / 45 / 65 for the extended trail
//  - the level briefing, stage lessons, the end-of-course quiz (Phase 4) and what follows it: stars, the trail choice,
//    the Biome Complete card
//  - the City eco mission after the quiz (Phase 5a): GameManager startPostQuiz and EcoActionWorld.onAction,
//    in the Eco Yard at the back of the Extended Trail; 50 Leaves per finished mission
import { ChoiceCard } from '../ui/choiceCard.js';
import { Warmup } from '../learn/warmup.js';
import { Save } from '../game/save.js';
import { guideOn } from './guide.js';
import * as THREE from 'three';
import { cfMatrix } from './course.js';
import { Hud } from '../ui/hud.js';
import { StageLesson } from '../ui/lesson.js';
import { Briefing } from '../ui/briefing.js';
import { Quiz } from '../ui/quiz.js';
import { StarsCard, TrailChoice, Celebration, Progress } from '../ui/results.js';
import { QuizBank } from '../learn/quizBank.js';
import { MissionTracker } from '../ui/mission.js';
import { YardPrompts } from './yard.js';

const FALL_DROP = 16;                                   // GameManager FALL_DROP
const COMPLETION_LEAVES = { Easy: 50, Medium: 75, Hard: 100 };
const TRAIL_LEAVES = { Easy: 25, Medium: 45, Hard: 65 };
const LEAVES_PER_QUESTION = 25;                         // per right quiz answer
const PASS_SCORE = 4;                                   // GameConfig.QuizPassScore
const LEAVES_PER_TASK = 50;                             // per finished eco mission
const RESPAWN_TIME = 3;                                 // Players.RespawnTime
const NEXT = { Easy: 'Medium', Medium: 'Hard', Hard: null };

const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), corner = new THREE.Vector3();

// An oriented box (a Roblox part) that the player can touch
function obb(cf, size) {
  const m = cfMatrix(cf);
  return { m, inv: m.clone().invert(), half: new THREE.Vector3(size[0] / 2, size[1] / 2, size[2] / 2), pos: new THREE.Vector3(cf[0], cf[1], cf[2]) };
}

// Does the player's body (feet at `feet`) touch this box? Like BasePart.Touched for an R15 body.
function touches(box, feet, grow = 0.1) {
  let minX = Infinity, minY = Infinity, minZ = Infinity, maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
  for (let i = 0; i < 8; i++) {
    corner.set(feet.x + (i & 1 ? 1.5 : -1.5), feet.y + (i & 2 ? 5.2 : -grow), feet.z + (i & 4 ? 0.8 : -0.8)).applyMatrix4(box.inv);
    minX = Math.min(minX, corner.x); maxX = Math.max(maxX, corner.x);
    minY = Math.min(minY, corner.y); maxY = Math.max(maxY, corner.y);
    minZ = Math.min(minZ, corner.z); maxZ = Math.max(maxZ, corner.z);
  }
  const h = box.half;
  return maxX >= -h.x && minX <= h.x && maxY >= -h.y && minY <= h.y && maxZ >= -h.z && minZ <= h.z;
}

export class Run {
  constructor({ courses, city, controller, character, rcam, collider, billboards, content, yards = {} }) {
    Object.assign(this, { courses, city, controller, character, rcam, collider, yards });
    this.cityEco = null; this.species = null;                                // set by the page (Phase 5b)
    this.eco = content.EcoActions;                                           // ReplicatedStorage.EcoActions
    this.tracker = new MissionTracker(this.eco.Stations);                    // EcoActionClient
    this.yardPrompts = new YardPrompts(billboards);                          // the station ProximityPrompts
    this.hud = new Hud(billboards);
    this.paidLessons = new Set();
    this.lesson = new StageLesson(content.StageLessons.Lessons.ModernCity);   // StageLearningGui
    this.briefing = new Briefing(content.LevelBriefings.ModernCity);         // LevelBriefingClient
    this.card = new ChoiceCard();                                            // Quick guess (WarmupClient)
    this.quiz = new Quiz(content.QuizReflections, content.RealLifeMissions);                                                  // BiomeQuizGui
    this.lesson.onRead = stage => this.lessonRead(stage);
    this.bank = new QuizBank(content.CityQuizPools);                         // BiomeQuizQuestions + QuizMemory
    this.starsCard = new StarsCard(); this.trailChoice = new TrailChoice(); this.celebration = new Celebration();
    this.onHub = null;                                                       // set by the page (the hub comes in Phase 7)
    this.leaves = Number(localStorage.getItem('bioforce.leaves') || 0);
    this.hud.setLeaves(this.leaves);
    this.ray = new THREE.Raycaster(); this.ray.firstHitOnly = true;
    this.runId = 0;
    this.prompt = this.hud.prompt;
    this.prompt.onTrigger = () => this.course?.habitat?.grow(this.now);
    this.buildCourseBoxes();
    for (const c of Object.values(courses)) for (const col of c.colliders()) controller.addDynamic(col);
  }

  // Leaves wallet (saved in this browser), shared with the shop
  setLeaves(n) {
    this.leaves = n;
    localStorage.setItem('bioforce.leaves', String(n));
    this.hud.setLeaves(n);
  }
  spend(amount) { if (amount > this.leaves) return false; this.setLeaves(this.leaves - amount); return true; }

  // Leaves paid with their own card (litter sorting, species): no Leaves toast
  payQuiet(amount) { if (amount > 0) this.setLeaves(this.leaves + amount); }

  pay(amount, why) {
    if (amount <= 0) return;
    this.leaves += amount;
    localStorage.setItem('bioforce.leaves', String(this.leaves));
    this.hud.setLeaves(this.leaves);
    this.hud.toast(`+${amount} 🍃 Leaves`, why);
  }

  // Course parts with CanCollide on, as boxes, for "touching the course" and "course below you"
  buildCourseBoxes() {
    const { meta, data, solid } = this.city, hidden = this.city.hiddenParts;
    const half = new THREE.Vector3(), q = new THREE.Quaternion(), m = new THREE.Matrix3(), m4 = new THREE.Matrix4();
    const box = (d, o) => {
      q.set(d[o + 4], d[o + 5], d[o + 6], d[o + 7]); m.setFromMatrix4(m4.makeRotationFromQuaternion(q));
      const e = m.elements, sx = d[o + 8] / 2, sy = d[o + 9] / 2, sz = d[o + 10] / 2;
      half.set(Math.abs(e[0]) * sx + Math.abs(e[3]) * sy + Math.abs(e[6]) * sz,
        Math.abs(e[1]) * sx + Math.abs(e[4]) * sy + Math.abs(e[7]) * sz,
        Math.abs(e[2]) * sx + Math.abs(e[5]) * sy + Math.abs(e[8]) * sz);
      return [d[o + 1] - half.x, d[o + 2] - half.y, d[o + 3] - half.z, d[o + 1] + half.x, d[o + 2] + half.y, d[o + 3] + half.z];
    };
    this.courseBoxes = {};
    for (const [name, c] of Object.entries(this.courses)) {
      const gi = meta.groups.indexOf(name), list = [];
      for (const i of solid.parts) if (!hidden.has(i) && data[i * meta.stride + 16] === gi) list.push(box(data, i * meta.stride));
      const extra = this.city.runtimeParts;
      for (let k = 0; k < extra.count; k++) if (extra.solid[k] && extra.data[k * 17 + 16] === gi) list.push(box(extra.data, k * 17));
      this.courseBoxes[name] = Float32Array.from(list.flat());
      c.boxes = {
        checkpoints: c.data.checkpoints.map(cp => ({ ...cp, box: obb(cp.cf, cp.size) })),
        fences: Object.fromEntries(c.data.fences.map(f => [f.stage, obb(f.cf, f.size)])),
        zones: c.data.stageZones.map(z => ({ stage: z.stage, box: obb(z.cf, z.size) })),
        fall: c.data.fallZones.map(z => obb(z.cf, z.size)),
        bounce: c.data.bounce.map(b => ({ vy: b.vy, box: obb(b.cf, b.size) })),
        springs: c.data.springs.map(s => ({ vy: s.vy, box: obb(s.cf, s.size) })),
        finish: obb(c.data.finish.cf, c.data.finish.size),
        trail: c.data.trail.map(t => ({ ...t, box: obb(t.cf, t.size), surfaces: (t.surfaces || []).map(s => obb(s[0], s[1])) })),
      };
    }
  }

  // touchingCourse (GameManager): a body part, grown by 1 stud, overlaps a solid course part
  touchingCourse(feet) {
    const b = this.courseBoxes[this.course.name];
    const x0 = feet.x - 2.5, x1 = feet.x + 2.5, y0 = feet.y - 1, y1 = feet.y + 6, z0 = feet.z - 2, z1 = feet.z + 2;
    for (let i = 0; i < b.length; i += 6) if (b[i + 3] >= x0 && b[i] <= x1 && b[i + 4] >= y0 && b[i + 1] <= y1 && b[i + 5] >= z0 && b[i + 2] <= z1) return true;
    for (const d of this.controller.dynamic) if (d.enabled && this.dynamicNear(d, feet, 2.5)) return true;
    return false;
  }

  // courseBelow: any course part within 14 studs to each side and 160 below, with its top under you
  courseBelow(root) {
    const b = this.courseBoxes[this.course.name];
    for (let i = 0; i < b.length; i += 6) {
      if (b[i + 3] >= root.x - 14 && b[i] <= root.x + 14 && b[i + 5] >= root.z - 14 && b[i + 2] <= root.z + 14
        && b[i + 4] < root.y && b[i + 4] >= root.y - 160) return true;
    }
    return false;
  }

  dynamicNear(d, p, r) {
    const s = d.mesh.geometry.boundingSphere;
    v1.copy(s.center).applyMatrix4(d.object.matrixWorld);
    return v1.distanceTo(p) < s.radius + r;
  }

  // ---------- run flow ----------
  start(name, fresh) {
    this.course = this.courses[name];
    this.runId++;
    this.stage = 1; this.checkpoint = null;
    this.trailCheckpoint = null; this.trailFinished = false; this.trailPassRun = null; this.trailPaidRun = null;
    this.completionPaidRun = null; this.falls = 0;
    this.quizPaidRun = null; this.quizPaidScore = 0; this.quizRetryRun = null;
    this.actionRun = null; this.actionStep = 1; this.cityTaskDone = null; this.taskLeavesRun = null; this.taskLeavesOwed = 0;
    // EcoActionClient: a new run clears the mission card and puts the yards back as they were
    this.tracker.clear();
    for (const y of Object.values(this.yards)) y.restore();
    // startLevelForPlayer: the run waits in "briefing" until the player presses "Got it"
    this.phase = 'briefing';
    this.fall = { y: -Infinity, onCourse: false };
    this.hud.hidePanel();
    this.lesson.hide(); this.card.close();    // a new course closes any open lesson
    this.quiz.close(); this.trailChoice.hide(); this.celebration.hide();
    this.hud.setLevel(this.course.difficulty, this.stage);
    this.cityEco?.setCourse(this.course.name);
    this.spawnAt(this.spawnDestination());
    const runId = this.runId;
    // CourseResume: a course left in the middle can go on from the stage you reached
    const saved = !fresh && Save.get('resume')?.[name];
    if (saved?.stage > 1) { this.offerResume(name, saved, runId); return; }
    this.briefing.show(this.course.difficulty, () => { if (this.runId === runId && this.phase === 'briefing') this.beginCourse(); });
  }

  offerResume(name, saved, runId) {
    const mine = () => this.runId === runId && this.phase === 'briefing';
    this.card.ask({
      header: '👋 Welcome back!', question: `You got to stage ${saved.stage} of Modern City ${this.course.difficulty}. Go on from there?`,
      options: [{ text: 'Go on from stage ' + saved.stage, icon: '▶️', color: 'rgb(28,128,68)' }, { text: 'Start over', icon: '🔄', color: 'rgb(28,108,205)' }],
      onPick: i => {
        this.card.close();
        if (!mine()) return;
        if (i === 1) { this.saveStage(null); this.start(name, true); return; }
        this.phase = 'playing'; this.stage = saved.stage; this.falls = saved.falls || 0;
        this.checkpoint = this.course.boxes.checkpoints.find(c => c.stage === saved.stage);
        this.hud.setLevel(this.course.difficulty, this.stage);
        this.spawnAt(this.respawnDestination());
        setTimeout(() => { if (this.runId === runId && this.phase === 'playing' && this.stage === saved.stage) this.lesson.show(this.course.difficulty, saved.stage); }, 1000);
      },
    });
  }

  // null = the course is finished or starts again from the beginning
  saveStage(stage) {
    const all = { ...(Save.get('resume') || {}) };
    if (stage) all[this.course.name] = { stage, falls: this.falls }; else delete all[this.course.name];
    Save.set('resume', all);
  }

  // FallHelpClient: after 10 falls in one run (and again after 25) a card offers help
  offerHelp() {
    const key = this.runId + ':' + this.falls;
    if (this.phase !== 'playing' || this.trailCheckpoint || !(this.falls === 10 || this.falls === 25) || this.helpedAt === key) return;
    this.helpedAt = key;
    const runId = this.runId, d = this.course.difficulty, below = { Medium: 'Easy', Hard: 'Medium' }[d];
    const fits = () => this.runId === runId && this.phase === 'playing' && this.alive;
    const show = tries => {
      if (this.runId !== runId || tries <= 0) return;
      if (!fits() || this.lesson.open || this.card.open) { setTimeout(() => show(tries - 1), 250); return; }
      const tip = 'Tip: ' + (this.briefing.copy?.[d]?.route || 'Take your time and watch the platforms before you jump.');
      const options = [];
      if (!this.guideIsOn()) options.push({ text: 'Show me the way', icon: '✨', color: 'rgb(196,84,0)', pick: () => Save.set('courseGuide', true) });
      if (below) options.push({ text: `Try ${below} instead`, icon: '⬇️', color: 'rgb(28,108,205)', pick: () => this.start('ModernCity_' + below) });
      options.push({ text: 'Keep going!', icon: '💪', color: 'rgb(28,128,68)' });
      this.card.ask({ header: '💪 This part is tricky!', question: tip, options, onPick: i => { this.card.close(); if (fits()) options[i].pick?.(); } });
    };
    setTimeout(() => show(60), 1000);
  }

  guideIsOn() { return guideOn(Object.values(Progress.stars()).filter(n => n > 0).length); }
  // the guide hides while there is something to read (CourseGuideClient reading())
  get guiding() { return this.alive && this.phase === 'playing' && !this.trailCheckpoint && !this.lesson.open && !this.card.open && this.guideIsOn(); }

  // LevelBriefingReady → beginCourse
  beginCourse() {
    this.phase = 'playing';
    // scheduleFirstLesson(player, state, 1): Stage 1's lesson a second after the course starts
    const runId = this.runId;
    setTimeout(() => { if (this.runId === runId && this.phase === 'playing' && this.stage === 1) this.firstLesson(runId); }, 1000);
  }

  // "Quick guess!" (Logic.Warmup): 3 questions before the first lesson of a level that is new to this player
  firstLesson(runId) {
    const d = this.course.difficulty, atStart = () => this.runId === runId && this.phase === 'playing' && this.stage === 1;
    if (!Warmup.eligible(d)) { this.lesson.show(d, 1); return; }
    Warmup.run(this.card, this.bank.pools, d, leaves => {
      if (leaves) this.pay(leaves, 'for the Quick guess');
      if (atStart()) this.lesson.show(d, 1);
    });
  }

  // +1 Leaf for reading a lesson: open for 5 seconds and closed with the button, once per lesson and run
  lessonRead(stage) {
    if (!this.course) return;
    const key = this.runId + ':' + stage;
    if (!this.paidLessons.has(key)) { this.paidLessons.add(key); this.pay(1, 'for reading the lesson'); }
  }

  // movement and jumping are sunk while the briefing is open
  get movementLocked() { return this.briefing.open || this.phase === 'briefing'; }

  spawnDestination() {
    const d = this.course.data;
    // CourseSpawn.Position, then teleportPlayer puts the root 5 studs up (feet 3 below the root)
    return { feet: new THREE.Vector3(d.spawn[0], d.spawn[1] + 2, d.spawn[2]), look: d.spawnLook };
  }

  respawnDestination() {
    // after the quiz, the City's eco mission respawns you at the yard's arrival pad
    if (this.phase === 'postQuiz' && this.yard()) return this.postQuizDestination();
    if (this.trailCheckpoint) {
      const t = this.trailCheckpoint, m = cfMatrix(t.cf);
      const look = new THREE.Vector3(0, 0, -1).transformDirection(m);
      return { feet: new THREE.Vector3(t.cf[0], t.cf[1] + t.size[1] / 2 + 2, t.cf[2]), look: [look.x, 0, look.z] };
    }
    if (this.checkpoint) {
      const c = this.checkpoint.cf;
      // trigger.Position + (0, 4, 0), and the root goes 5 up from there
      return { feet: new THREE.Vector3(c[0], c[1] + 6, c[2]), look: this.checkpoint.look || this.course.data.routeDir };
    }
    return this.spawnDestination();
  }

  spawnAt(dest) {
    this.controller.teleport(dest.feet);
    this.alive = true; this.character.root.visible = true;
    const look = dest.look;
    this.character.facing = Math.atan2(-look[0], -look[2]);
    this.character.body.rotation.y = this.character.facing;
    // ClientController alignEntryCamera: 13 studs behind and 4 above the root + 2
    this.rcam.yaw = Math.atan2(-look[0], -look[2]);
    this.rcam.pitch = -Math.atan2(4, 13);
    this.rcam.distance = Math.hypot(13, 4);
    this.rcam.target.copy(dest.feet).add(v1.set(0, 4.5, 0));
    this.fall = { y: dest.feet.y + 3, onCourse: false };
  }

  die(quick) {
    if (!this.alive) return;
    this.alive = false;
    this.falls++;
    if (this.phase === 'playing' && !this.trailCheckpoint && this.stage > 1) this.saveStage(this.stage);   // the falls count when you go on later
    this.character.root.visible = false;
    this.respawnAt = this.now + (quick ? 0.3 : RESPAWN_TIME);
  }

  reach(stage, cp) {
    if (this.phase !== 'playing' || stage <= this.stage) return;
    this.stage = stage;
    this.saveStage(stage);
    this.checkpoint = cp || this.course.boxes.checkpoints.find(c => c.stage === stage);
    this.hud.setLevel(this.course.difficulty, stage);
    this.card.close(); this.lesson.show(this.course.difficulty, stage); // ShowStageLearning: this stage's lesson pops up
  }

  trailUnlocked() { return this.trailPassRun === this.runId; }

  onLevelComplete() {
    if (this.phase !== 'playing') return;
    const trail = this.course.data.trail.length > 0;
    if (trail) {
      if (this.trailUnlocked()) {
        if (this.trailFinished) this.advanceAfterQuiz();
        else if (!this.trailCheckpoint) this.enterTrail();
        return;
      }
      // not passed yet: anyone who reached the trail goes back to the main finish for the quiz
      this.trailCheckpoint = null; this.trailFinished = false;
      const f = this.course.boxes.finish.pos;
      if (this.controller.position.distanceTo(f) > 12) this.spawnAt({ feet: v2.set(f.x, f.y + 2, f.z).clone(), look: this.course.data.routeDir });
    }
    this.saveStage(null);                     // at the finish: nothing left to go on from
    // Real players draw 5 questions from the bank, skipping ones they have seen (QuizMemory)
    const questions = this.bank.draw(this.course.difficulty);
    this.phase = 'quiz';
    this.lesson.hide(); this.card.close();    // StartBiomeQuiz closes the lesson
    const runId = this.runId;
    // a failed first quiz offers Restart Quiz (new questions) or Restart Level; the second quiz is final
    this.quiz.start({
      difficulty: this.course.difficulty, questions,
      canRetry: this.quizRetryRun !== runId, retry: this.quizRetryRun === runId,
      paidScore: this.quizPaidRun === runId ? this.quizPaidScore : undefined,
      leavesPerQuestion: LEAVES_PER_QUESTION, taskLeaves: 0,
      completionLeaves: COMPLETION_LEAVES[this.course.difficulty],
      onAnswer: (score, complete) => {
        if (this.runId !== runId || this.phase !== 'quiz') return;
        this.payQuiz(score);
        if (complete && score >= PASS_SCORE) this.payCompletion();
      },
    }, (score, choice) => { if (this.runId === runId && this.phase === 'quiz') this.quizFinished(score, choice); });
  }

  // Every right answer is paid when it is given, so a player who leaves early or does not pass keeps those Leaves.
  // A Restart Quiz only tops up to the better score; the same answers are never paid twice.
  payQuiz(score) {
    if (this.quizPaidRun !== this.runId) { this.quizPaidRun = this.runId; this.quizPaidScore = 0; }
    const extra = score - this.quizPaidScore;
    if (extra > 0) { this.quizPaidScore = score; this.payQuiet(extra * LEAVES_PER_QUESTION); }   // the results page shows the sum
  }

  // When the fifth answer makes the quiz a pass: the Leaves for finishing the course (once per run) and for a mission done before the quiz
  payCompletion() {
    if (this.completionPaidRun !== this.runId) {
      this.completionPaidRun = this.runId;
      this.payQuiet(COMPLETION_LEAVES[this.course.difficulty]);                                    // on the results page too
    }
    if (this.taskLeavesRun === this.runId) {
      // a mission finished before the quiz is paid with the quiz (no City mission comes before it)
      const owed = this.taskLeavesOwed; this.taskLeavesRun = null; this.taskLeavesOwed = 0;
      this.pay(owed, 'for the eco mission');
    }
  }

  payTask() {
    if (this.trailUnlocked()) this.pay(LEAVES_PER_TASK, 'for the eco mission');            // quiz passed
    else { this.taskLeavesOwed = (this.taskLeavesRun === this.runId ? this.taskLeavesOwed : 0) + LEAVES_PER_TASK; this.taskLeavesRun = this.runId; }
  }

  // BiomeQuizFinished
  quizFinished(score, choice) {
    const passed = score >= PASS_SCORE;
    Warmup.quizCompleted(this.course.difficulty, this.quiz.rights);
    if (passed) {
      Progress.passed(this.course.difficulty);
      // Star rating: pass the quiz, finish with no falls, and get a perfect 5/5
      const checks = { passed: true, noFalls: this.falls === 0, perfect: score >= 5 };
      const earned = 1 + (checks.noFalls ? 1 : 0) + (checks.perfect ? 1 : 0);
      const { best, newBest } = Progress.recordStars(this.course.name, earned);
      this.starsCard.show({ stars: earned, best, newBest, falls: this.falls, score, checks });
    } else {
      // Restart Quiz: once per run, new questions right here at the finish
      if (choice === 'quiz' && this.quizRetryRun !== this.runId) {
        this.quizRetryRun = this.runId;
        this.phase = 'playing';
        this.onLevelComplete();
        return;
      }
      this.start(this.course.name);           // below the pass score, the level starts again
      return;
    }
    this.trailPassRun = this.runId;
    if (this.startPostQuiz()) return;         // the City's eco mission comes before the trail choice
    this.advanceAfterQuiz();
  }

  // ---------- the eco mission after the quiz ----------
  yard() { return this.course && this.yards[this.course.name]; }
  mission() { return this.eco.Missions.ModernCity?.[this.course.difficulty]; }

  // getPostQuizDestination: the YardArrival pad's position, facing its LookVector
  postQuizDestination() { const a = this.yard().arrival; return { feet: a.feet.clone(), look: a.look }; }

  startPostQuiz() {
    const mission = this.mission(), yard = this.yard();
    if (!mission || !yard || !mission.steps.length) return false;
    this.phase = 'postQuiz';
    this.actionRun = this.runId; this.actionStep = 1;
    this.spawnAt(this.postQuizDestination());
    this.tracker.start(this.runId, mission, this.course.difficulty);      // "actionStart", afterQuiz = true
    yard.setGuide(mission.steps[0].station);
    return true;
  }

  // EcoActionWorld.onAction: a station prompt was used
  onAction(key, correct) {
    if (this.phase !== 'postQuiz' || this.actionRun !== this.runId || this.cityTaskDone === this.runId) return;
    const mission = this.mission(), stepIndex = this.actionStep, step = mission.steps[stepIndex - 1];
    if (!step) return;
    if (key !== step.station) { this.tracker.hint(stepIndex, 'otherStation'); return; }
    if (!correct) { this.tracker.hint(stepIndex, 'decoy'); return; }
    this.actionStep = stepIndex + 1;
    const done = this.actionStep > mission.steps.length;
    if (done) { this.cityTaskDone = this.runId; this.payTask(); }
    this.yard().switchOff(key);
    this.tracker.step(stepIndex, key, done);
    this.yard().setGuide(done ? null : mission.steps[this.actionStep - 1].station);
    // after the quiz the client sends "continue" right away: on to the Extended Trail choice
    if (done) this.advanceAfterQuiz();
  }

  advanceAfterQuiz() {
    const diff = this.course.difficulty, next = NEXT[diff];
    // the extended trail is optional: ask whether to take it, go to the next level, or return to the hub.
    // Hard shows the biome congrats first. After the trail it pays once, then asks again without the trail.
    if (this.course.data.trail.length && (this.trailUnlocked() || this.trailFinished)) {
      if (this.trailFinished && this.trailPaidRun !== this.runId) { this.trailPaidRun = this.runId; this.pay(TRAIL_LEAVES[diff], 'for the Extended Trail'); }
      const celebrate = !next && !this.trailFinished;
      this.phase = 'trailChoice';
      if (celebrate) this.celebration.show('choice');
      const runId = this.runId;
      // the popup waits out the celebration (5 s) and the 2 s it gives the level rating to appear
      this.trailChoice.show({ trailDone: this.trailFinished, trailLeaves: TRAIL_LEAVES[diff], nextDifficulty: next, celebrate },
        (celebrate ? 5000 : 0) + 2000,
        choice => {
          if (this.runId !== runId || this.phase !== 'trailChoice') return;
          if (choice === 'trail') { if (!this.trailFinished && this.trailUnlocked()) this.enterTrail(); }
          else if (choice === 'next') { if (next) this.start('ModernCity_' + next); }
          else if (choice === 'hub') this.onHub?.();
        });
      return;
    }
    if (next) this.start('ModernCity_' + next);
    else {
      // completion closes the course; back to the hub after the celebration
      this.phase = 'celebrating';
      const runId = this.runId;
      this.celebration.show('final', () => { if (this.runId === runId && this.phase === 'celebrating') this.onHub?.(); });
    }
  }

  enterTrail() {
    const entry = this.course.boxes.trail.find(t => t.name === 'TrailStart');
    if (!entry) return;
    this.phase = 'playing'; this.trailFinished = false; this.trailCheckpoint = entry;
    this.spawnAt(this.respawnDestination());
  }

  trailTouch(pad) {
    if (this.phase !== 'playing') return;
    if (!this.trailUnlocked()) { this.onLevelComplete(); return; }
    if (!(pad.checkpoint || pad.name === 'TrailFinish') || !this.trailCheckpoint) return;
    if (pad.name === 'TrailFinish') {
      if (this.trailFinished) return;
      this.trailFinished = true; this.trailCheckpoint = pad;
      this.onLevelComplete();
    } else if ((pad.index ?? 0) > (this.trailCheckpoint.index ?? 0)) this.trailCheckpoint = pad;
  }

  // ---------- every frame ----------
  update(dt, now) {
    this.now = now;
    const c = this.course;
    if (!c) return;
    if (!this.alive) {
      this.yardPrompts.update(null, null, now, null);   // prompts hide while you respawn
      this.prompt.show(null, now);
      if (now >= this.respawnAt) { this.spawnAt(this.respawnDestination()); this.offerHelp(); }
      return;
    }
    const feet = this.controller.position, root = v2.set(feet.x, feet.y + 3, feet.z).clone();
    const B = c.boxes;

    // checkpoint dots and route stage zones
    for (const cp of B.checkpoints) if (touches(cp.box, feet)) this.reach(cp.stage, cp);
    for (const z of B.zones) if (touches(z.box, feet, 0)) this.reach(z.stage);
    // stage lines: past the next checkpoint's line, inside its fence, not falling far below it
    const next = B.checkpoints.find(cp => cp.stage === this.stage + 1);
    const fence = next && B.fences[next.stage];
    if (next && fence && this.phase === 'playing') {
      corner.copy(root).applyMatrix4(fence.inv);
      const inside = Math.abs(corner.x) <= fence.half.x && corner.y <= fence.half.y;
      const d = c.data.routeDir;
      const rx = root.x - next.box.pos.x, rz = root.z - next.box.pos.z;
      if (inside && rx * d[0] + rz * d[2] >= 0 && root.y - next.box.pos.y > -10) this.reach(next.stage, next);
    }

    // pads that launch you
    this.bounceCool = Math.max(0, (this.bounceCool || 0) - dt);
    if (this.bounceCool === 0) {
      for (const b of [...B.bounce, ...B.springs]) if (touches(b.box, feet)) { this.controller.launch(b.vy); this.bounceCool = 0.35; break; }
    }

    // the sweeper bar kills; route fall zones kill a real fall
    for (const bl of c.blades) {
      const box = { inv: bl.world.clone().invert(), half: bl.sizeV.clone().multiplyScalar(0.5) };
      if (touches(box, feet, 0)) { this.die(false); return; }
    }
    if (!this.controller.grounded) for (const z of B.fall) if (touches(z, feet, 0) && !this.touchingCourse(feet)) { this.die(false); return; }

    // Leaf pickups
    for (const l of c.leaves) {
      if (now >= l.back && now - l.lastTaken > 600 && root.distanceTo(l.pos) < 3.6) {
        l.lastTaken = now; l.back = now + 20; this.pay(1, 'Leaf pickup');
      }
    }

    // finish pad and the extended trail
    if (this.phase === 'playing' && touches(B.finish, feet)) this.onLevelComplete();
    for (const t of B.trail) if (touches(t.box, feet) || t.surfaces.some(s => touches(s, feet))) this.trailTouch(t);

    // habitat bridge prompt (ProximityPrompt, hold 0.8 s within 12 studs)
    const h = c.habitat;
    const near = h && !h.grown && root.distanceTo(h.boxPos) <= h.h.reach;
    // ProximityPrompt Exclusivity OnePerButton: of the E prompts in reach, only the closest shows
    // (the habitat bridge, litter, the sorting bins and the rinse tap all use E)
    let best = near ? { action: h.h.action, object: h.h.object, hold: h.h.hold, id: 'habitat', d: root.distanceTo(h.boxPos), at: v1.copy(h.boxPos).setY(h.boxPos.y + 1.5).clone() } : null;
    for (const p of this.cityEco ? this.cityEco.candidates(root) : []) if (!best || p.d < best.d) best = { ...p, at: p.pos };
    this.prompt.show(best, now, best && best.at);

    // Eco Yard station prompts (E: the eco choice, F: the decoy), and the guide arrow
    const yard = this.yard();
    yard?.update(now);
    this.yardPrompts.update(yard, root, now, (key, correct) => this.onAction(key, correct));

    // fall guard, ten times a second
    this.fallT = (this.fallT || 0) + dt;
    if (this.fallT >= 0.1) { this.fallT = 0; this.fallGuard(feet, root); }
  }

  fallGuard(feet, root) {
    const rec = this.fall, c = this.course;
    if (root.y < c.data.minTop - FALL_DROP && !this.touchingCourse(feet)) { this.die(true); return; }
    if (this.controller.grounded) {
      for (const d of this.controller.dynamic) if (d.enabled) d.mesh.matrixWorld.copy(d.object.matrixWorld); // local-space meshes
      this.ray.set(root, v1.set(0, -1, 0)); this.ray.far = 4.5; // HipHeight + root half height + 1.5
      const hits = this.ray.intersectObjects([this.collider, ...this.controller.dynamic.filter(d => d.enabled).map(d => d.mesh)], false);
      let hit = null, course = false;
      if (hits.length) {
        hit = hits.sort((a, b) => a.distance - b.distance)[0];
        course = hit.object === this.collider ? this.collider.geometry.userData.course[hit.faceIndex] === 1 : true;
      }
      if (hit) {
        if (course) { rec.y = root.y; rec.onCourse = true; }
        else if (root.y < rec.y - FALL_DROP && !this.touchingCourse(feet)) this.die(true);
        else rec.onCourse = false;
      }
    } else {
      rec.onCourse = false;
      if (root.y < rec.y - FALL_DROP && !this.courseBelow(root) && !this.touchingCourse(feet)) this.die(true);
    }
  }
}
