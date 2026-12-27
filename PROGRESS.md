# BioForce Web: progress notes

Each session adds a short note here: what was done, what to test, what comes next.

## 2026-12-17: plan
- Wrote `PLAN.md`: 8 phases, Modern City only. Waiting for approval and the 4 decisions at the end of the plan.
- Studio survey: City courses are about 1,500 plain parts each. City scenery is about 32,000 parts, with 1,750 meshes and 800 unions. Game logic is spread over 137 scripts.
- Next: Phase 1 (export from Studio and a viewer page). It needs the BioForce place open in Studio with the MCP connected.

## 2026-12-17: Phase 1 (export and viewer)
**Done**
- Plan approved. Decisions 1–6 are in `PLAN.md`.
- three.js 0.187.0 is in `vendor/three` (official npm package, MIT licence). There's no build step.
- Studio's **File → Export as glTF** wrote the whole Workspace (1 GB, in `source/`, not uploaded). `tools/gltf_to_glb.py` packs it, and `tools/build_city.py` pulls out the 10 City groups:
  - `data/city_parts.bin` + `.json`: 31,595 simple parts (block, wedge, cylinder, ball) with exact position, rotation, size, colour, material and transparency, plus the names of course parts (2.1 MB).
  - `assets/city_meshes.glb`: 1,009 unions and special shapes, 473 unique meshes (15 MB).
- `data/content.json` (200 KB): GameConfig, StageLessons, LevelBriefings, BiomeLearningContent, CityTasks, EcoActions, CityEcoContent, SpeciesBook, LeafCatalog, GearUnlocks, UITheme, and the final City quiz pools (rewrites applied), at 19–21 questions per stage for each difficulty.
- `viewer/index.html`: fly around the City, jump to each course, turn groups on and off, show invisible parts.
- Checked: course bounds match Studio exactly (Easy x 500–1038, y 1–53, z −84 to 26). The page loads with no errors.

**You test**
- Run `python -m http.server 8080 -d C:\Work\bioforce-web`, then open http://localhost:8080/viewer/. Try Easy / Medium / Hard / Whole city.

**Not done yet / known**
- The 1,744 Creator Store MeshParts (cars, trees and so on) are missing. Lookalikes come in Phase 6 (decision 5).
- 1,624 decals (38 images), 259 SurfaceGuis, 290 BillboardGuis, 167 lights and 65 particle emitters aren't drawn yet (Phase 6).
- The sky is too hazy and there are about 2,100 draw calls (≈28 fps in the preview pane). Merging and tuning come in Phase 6.
- Runtime-built parts (side routes, stage fences, eco litter, species finds) come in Phases 3 and 5 by porting their scripts (decision 6).
- Studio crashed once when exporting Creator Store meshes as .obj. Team Create keeps everything, so nothing was lost. Don't try that export again.

**Next: Phase 2.** Player, Roblox-style camera, keyboard and touch controls, and collision against the exported parts.

## 2026-12-17: Phase 2 (player, camera, controls)
**Done**
- `play.html`: the Phase 2 test page. It spawns you on the Easy CourseSpawn, with buttons for Easy, Medium and Hard, and Reset (R).
- `src/player/controller.js`: capsule controller tuned to Roblox defaults (5 studs tall, radius 1).
  - Walk 16, run 24, jump height 7.2 (JumpPower 50), gravity 196.2, near-instant speed changes like a Humanoid.
  - Runs at 120 steps a second, so landings are steady at low frame rates.
- `src/world/collision.js`: one collision mesh with a BVH (three-mesh-bvh 0.10.1, MIT, in `vendor/`). It covers every visible City part (blocks, wedges, cylinders, balls, rotated parts) and all union shapes.
- `src/player/camera.js`: Roblox Classic camera.
  - Orbits the head. Right-drag turns it, ←/→ turn it, wheel or I/O zoom (0.5–128), and it pops in front of walls.
- `src/input/input.js`: on computers, WASD, Space and Shift. On touch screens:
  - A thumbstick appears where your left thumb lands.
  - There's a jump button and a RUN toggle.
  - Drag to turn and pinch to zoom.
- `src/player/character.js`: blocky R6-style character with walk swing, jump and fall poses, and a face.
- `src/world/city.js` and `environment.js`: City loading, sky and lights, now shared by the viewer and the game.

**Checked in the browser**
- On a flat test floor: walk 15.7 studs/s, run 23.9, jump 7.20 studs, 0.55 s in the air, stays grounded at rest.
- On the Easy course: spawns grounded, jumps 7.1, walks off ledges, lands on lower floors, slides along walls.
- Phone size (375×812): the thumbstick moved the player, the jump button jumped 7.2, drag turned the camera, and pinch zoomed (12.5 → 8.3).
- No console errors. About 45 fps in the preview pane, which is a slow, hidden-tab-throttled browser.

**You test**
- Run `python -m http.server 8080 -d C:\Work\bioforce-web`, then open http://localhost:8080/play.html. Use Ctrl+F5 if you've opened it before, because the browser can hold old files.
- Walk, run and jump on Easy, Medium and Hard on a computer.
- For a phone on the same Wi-Fi, start the server with `--bind 0.0.0.0` and open `http://<this PC's IP>:8080/play.html`.

**Checked against BioForce in Studio (same day, after Studio reopened)**
- StarterPlayer: walk 16, JumpHeight 7.2, gravity 196.2, camera zoom 0.5–128, Classic camera, AutoJump on. All match.
- Sprint (SprintController) is a **toggle** at **26**: Shift or the Sprint button, labelled "Sprint" / "Sprint ON", placed just left of Jump. Now the same on the web.
- MobileJumpZone: the whole **bottom-right quarter** of a touch screen jumps, and even a quick tap works. Now the same: the left half moves, the top-right turns the camera, and the bottom-right jumps.
- AutoJump for touch players: walking into a ledge you can clear jumps by itself.
- **Solid parts:** only 1,223 City parts have CanCollide on (the course pieces and the start plaza). The other 31,000+ (building windows, stripes, lamps, crowds) are decoration you walk through. `tools/mark_solid.py` matched 1,218 of them to the export, and the 5 invisible "Railing collision" walls round Canopy Park were added by hand. Result: `data/city_solid.json`. The player's collision dropped from about 2 M triangles to 21 k.
- The camera has its own collision set made of every opaque part, like Roblox's Poppercam, so it still stays in front of buildings.
- Retested: sprint 26 on/off, zone tap jump 7.15, top-right turn, Sprint ON label, no console errors.

**Not in this phase:** checkpoints, kill zones, moving and fading parts, bounce and slide pads (Phase 3). Character clothes and avatars (Phases 5 and 7).

**Next: Phase 3.** Course gameplay.

## Phase 3: course gameplay (2026-12-17) ✅ ready for you to test

**How the course matches Roblox:** I ran BioForce's own course builders (ObbyMechanics, BiomeObstacles, CourseExpansion, HabitatBridge, StageBorders) on unsaved copies in Studio's Edit mode. Nothing was added to the place, and there was no playtest. I exported what they build. `tools/build_course.py` turns that into `data/course_runtime.json`, which the web game draws and runs.

**What's in the game now**
- **Stages:** 4 checkpoints per course, plus the invisible stage fences. Crossing a stage line anywhere inside the fence counts, the same as GameManager. The HUD pill reads "🏙 Modern City · Easy · Stage N/5".
- **Falls:** the same fall guard as Roblox. Falling 16 studs below your last footing with nothing of the course under you sends you back to your checkpoint after 0.3 s. Other deaths, like the sweeper bar or a route fall zone, respawn after 3 s (Players.RespawnTime). R resets you.
- **Pads and obstacles:**
  - Bounce pads launch at 85 and route springs at 72.
  - Sliding platforms move every 3rd platform. They don't carry you, the same as in Roblox.
  - Side-route Hover Pads, Window Lifts and Turntables move and do carry you.
  - The toxic sweeper bar spins at 40, 65 or 90°/s on Easy, Medium or Hard, and touching it kills.
  - Barrier hops, stepping discs, zigzags and the other obstacle pieces are in.
- **Side routes:** all 11 route signs per course (Rooftop Hop, Hover Pads, Spring Roofs, Turntables, Window Lifts, with stars and Leaf counts), plus Leaf pickups: +1, back after 20 s.
- **Green the city bridge:** P1→P2 starts paved over, so you can't stand on it. Hold E (or press and hold the prompt on touch) for 0.8 s to plant a pocket park. It turns to grass, two trees grow, and it closes again after 40 s, but never while you're near it.
- **Finish:** completion Leaves Easy 50, Medium 75, Hard 100, paid once per run. Then a stand-in panel, because the quiz is Phase 4. Its "Pass the quiz (test)" button opens the choice of Extended Trail (+10 Leaves), next level, or play again.
- **Extended Trail:** trail checkpoints and the trail finish work. A fall respawns you at the last trail pad.
- **Leaves pill:** the balance is saved in this browser.

**Checked in the browser (scripted)**
- Easy, Medium and Hard: each spawns grounded, all 4 checkpoints reach Stage 5, a fall respawns at the Stage 5 checkpoint, all sliders move, and the finish pays 50, 75 and 100.
- Easy in detail:
  - Bounce pad rose 18.4 studs and a route spring 13.3.
  - The sweeper bar killed, and you were back after 3 s.
  - A Leaf paid +1 and hid.
  - A Hover Pad carried the player with 0 drift, and a non-carrying slider moved the player 0.
  - The habitat prompt grew the bridge, and it became solid.
  - The stage line counted without touching the checkpoint.
  - Trail: TrailStart, then TrailPad_12; a fall returned you to TrailStart; the finish paid +10.
- Phone size: the prompt shows a tap icon, and Sprint sits beside Jump. No console errors.

**You test**
- Open http://localhost:8080/play.html (Ctrl+F5) and finish Easy, Medium and Hard from start to end.
- Try a side route, the bounce pads, the Green the city bridge and a fall.

**Known differences, still to do**
- Quiz, lessons and briefing come in Phase 4. Eco tasks and the City task gate before the finish come in Phase 5.
- The first-3-courses guide arc and NEXT marker (CourseGuideClient) are not in yet.
- The Turntable stripe keeps its starting angle offset. Roblox resets it to a pure spin, a tiny visual difference.
- **Avatars:** done, see the next section.

**Next: Phase 4.** Learning flow: briefing, lessons with Read Aloud, the quiz and its results.

## Avatars, done before Phase 4 (2026-12-17) ✅ ready for you to test

You asked for the avatars to be replicated, then said "Do avatars first".

**How they match Roblox:** LeafAvatars builds every avatar from plain parts on the body (no meshes). I read its data in Studio without changing the place: `Designs`, `Outfits`, `PartColors`, `HideHats`, and the LeafCatalog names, icons, rarities, prices and crate weights. It is saved in `data/avatars.json`, checked against Studio with a checksum (4,370 numbers, same total). There are **20** avatars.
- `src/player/character.js`: the character is now **R15**, 15 parts with the sizes of Roblox's default R15 rig, read from Studio. The pieces attach to the same parts as in Roblox (UpperTorso, LowerTorso, LeftHand, RightFoot and so on).
- `src/avatars/avatars.js` is a port of `LeafAvatars.apply`:
  - Each piece is sized and placed the same way, including the "fit" pieces that scale with their body part.
  - Outfit colours go on by limb group, and the extra part colours too (Liger, Bug Mix, Bat Bro, Mega Bot).
  - Firewolf gets its fire and an orange light (Range 12).
  - The 10 premium avatars get the sparkle aura with the same colours and rates (8/s for the Mythicals and 4/s for the rest). Liger and Bug Mix use the colour gradient, and Firewolf's sparkles drift up.
  - Spheres and cylinders stretch on every axis, as Roblox draws them (the oval eyes in the Firewolf picture show this).
- `src/avatars/shop.js` is the Avatars page of the shop, with the same layout and rules as GameMenu:
  - The Leaves pill, the LEAVE button, and the crate row ("Legendary: 9 in 268 • Mythical: 5 in 268 • Repeat? Get 22 back").
  - "Wear my own look — Free".
  - 20 cards in the Roblox order and rarity colours, showing a price, "Owned • Wear" or "✅ WEARING".
  - Tapping an avatar you don't own buys it, if you have the Leaves, then wears it. The messages are the same as in Roblox.
  - The 90-Leaf crate picks by weight, a repeat gives 22 back, the prize is worn at once, and the reveal spins the icons and then shows the prize for 3 s.
  - What you own and what you wear are saved in this browser.

**Checked in the browser**
- All 20 avatars shown side by side. Firewolf and Mega Bot compared with `C:\Work\BioForce_Avatar_Screenshots`: they match (flame crown, eyes, ears, chest patch, claws; antennae, teeth, shoulders, core).
- Buying with 300 Leaves gives "Not enough Leaves.". With 1,000, buying Fox Scout leaves 450, it is worn, and wearing it again costs nothing.
- 400 crate pulls: Common 67%, Rare 21%, Epic 5%, Legendary 5%, Mythical 2% (Roblox weights: 67 / 22 / 5 / 3 / 2). 382 repeats each refunded 22, and the Leaves added up exactly.
- No console errors.

**You test:** on http://localhost:8080/play.html, press "+1000 🍃 (test)", open "🦊 Avatars", buy and wear a few, open the crate, and play a course wearing one.

**Small differences**
- Your own Roblox avatar has its own body shapes. The web character is the default blocky R15. So Mega Bot's yellow hands and feet show on the web, where your Roblox avatar keeps its own hands.
- The fire and sparkles are browser particles made to look like Roblox's Fire and sparkle effects.
- In Roblox the Avatars tile hides while you're in a course. Here the test button is always there. The real left dock with that rule comes in Phase 7, with the Trails, Power Ups and Daily tabs.
- The Leaf Ranger hat brim and the Lion and Owl cylinders use Roblox's cylinder data exactly as it is. If one looks different from Roblox, it's the design data, and the fix would go in both versions.

## Stage lesson pop-ups, done before Phase 4 (2026-12-18) ✅ ready for you to test

You asked: "make sure that the web version has stages pop up." The web game now shows the same stage lesson card as Roblox's StageLearningGui.

**What it does (same as Roblox)**
- Stage 1's lesson pops up one second after a course starts (GameManager `scheduleFirstLesson`, 1 s).
- Every new stage you reach pops up its lesson card: at a checkpoint, a stage line or a route zone (`ShowStageLearning`).
- The card shows "📘 STAGE N OF 5", the 🔊 Read Aloud button, the title, the fact, "⭐ Remember this — it's on the end-of-level quiz!" and "✅ Got it!".
- It uses the same look: cream card, ink outline, orange ribbon, green button, and a pop-in from 85%.
- You can keep playing while it's open, as in Roblox. "Got it!" closes it.
- Starting a course and reaching the quiz both close it.
- It's 520 px wide, or 680 on landscape screens, and at most 420 tall. Text shrinks to fit before anything scrolls.
- All 15 City lessons (Easy, Medium, Hard) come from `data/content.json` (StageLessons), and they match Studio today.
- Read Aloud uses the browser's built-in voice at speed 0.95. Tapping it again stops it, and closing the card stops it too.

**Checked in the browser (2026-12-18)**
- Easy course: Stage 1 popped up after 1 s. Walking into checkpoints 2 to 5 popped up "City Habitats", "Pollution", "Paving Green Space" and "Helping City Wildlife".
- The finish closed the card for the quiz. Starting Hard showed "Habitat Fragmentation" after 1 s.
- Landscape phone (812×375) and portrait phone (375×812) with the longest Hard lessons: the whole card fits with no scrolling.
- Real taps on 🔊 (it speaks and shows ⏹) and on "Got it!" (it closes and stops the voice) work. There are no console errors.

**Not yet (Phase 4 and Phase 7)**
- The 📚 LESSONS dock tile, which reopens earlier lessons, comes with the left dock in Phase 7. Tutorial Help and HICOP Help come there too.
- The level briefing and the quiz itself are Phase 4.
- The card uses the system font until the Fredoka One font is added in Phase 6/7.

## Phase 4: learning flow (2026-12-18) ✅ ready for you to test

Everything here follows the Roblox scripts, read in Studio without changing the place: LevelBriefingClient, StageLearningScript, BiomeQuizScript, BiomeQuizQuestions, QuizAttempt, QuizMemory, GameManager (quiz, Leaves, stars, trail choice), StarsClient, TrailChoiceClient and the ClientController celebration.

**Level briefing** (`src/ui/briefing.js`)
- It shows at the start of every course run: a new course, the next level, or a level restart.
- You can't move or jump until you press "Got it". Stage 1's lesson comes 1 s later.
- It uses the same look as Roblox:
  - a blue City header with "EASY  ·  LEVEL INSTRUCTIONS" over "Modern City"
  - three numbered steps: Cross the course, Pass the quiz ("Get 4 right to pass"), then the City mission name
  - a dark green "Got it" button
- On short screens (phones held sideways) it uses the compact header and a wider sheet.

**Quiz** (`src/ui/quiz.js`, `src/learn/quizBank.js`)
- It opens at the finish after the 50/75/100 finishing Leaves.
- It has 5 questions, one per stage. Each stage's question comes from that stage's pool of about 20 versions.
- The pools are Roblox's own final pools: rewrites applied and giveaway answers filtered out. I checked all 15 pools against Studio today, and every id and every letter matches.
- Questions you have seen are skipped until a stage's pool runs out, and then a new cycle starts with no back-to-back repeat. "Seen" is saved in the browser.
- Answers are shuffled with matching full stops, and the 5 questions are shuffled too.
- Same look as Roblox:
  - City blue card and the "Q1 of 5 · 🏙 Modern City Easy" header with five progress dots
  - question card with 🔊 Read Aloud, which reads the question and the choices
  - A/B/C/D answers in purple, blue, orange and pink, in a 2×2 grid on wide screens
  - green and red feedback with the explanation, and a burst of emojis on a right answer
- Results:
  - the score, then "🍃 +N Leaves · Quiz N × 25 = …"
  - one review page per missed question, showing your answer, the right answer and why
- Pass mark 4/5. Each right answer pays 25 Leaves.
- A failed first quiz offers Restart Quiz (new questions, right there) or Restart Level. A Restart Quiz only pays the extra right answers.
- A failed second quiz restarts the level from the briefing.

**After a pass** (`src/ui/results.js`)
- **Stars card:**
  - ⭐ for passing the quiz, ⭐ for no falls (any death counts), ⭐ for a perfect 5/5.
  - It says "New best!" when you beat your best, and keeps the best per course.
  - It moves into the top-right corner after 2.8 s and closes after 7 s.
  - Passed levels and stars are saved in the browser, ready for the Phase 7 course select.
- **Trail choice:** "🎉 Tasks complete!", with Extended Trail (+10 🍃), ▶ Next Level and 🏠 Return to Hub.
  - After the trail it shows "🥾 Extended Trail complete!", pays +10 once, and leaves out the trail button.
- **Hard:** the Biome Complete card (🏆, "🏙 Modern City Hero", confetti) shows for 5 s, then the trail choice.

**Checked in the browser (2026-12-18)**
- **Easy:**
  - The briefing blocked W and Space (the player moved 0 studs).
  - The lesson came 1 s after "Got it".
  - At the finish: +50, then the quiz. 5/5 paid +125 and showed 3 stars ("New best!").
  - The trail choice appeared 2 s later.
- **Medium:**
  - First quiz 0/5: the fail page, 5 review pages, then Restart Quiz and Restart Level.
  - Restart Quiz brought 5 questions not seen before. 4/5 paid +100 ("4 more right than your first try") and gave 2 stars.
- **Hard:**
  - Failed twice, and the level restarted from the briefing.
  - Then 5/5: the Biome Complete card, then the trail choice without Next Level.
  - The trail paid +10, then "Extended Trail complete!" with only Return to Hub.
- **Draw rules over 60 quizzes per level:**
  - No question repeated before its stage's pool ran out, and no back-to-back repeats.
  - Always one question per stage, with no mixed full stops.
  - The right answer spread evenly over A–D.
- **Phones:**
  - Landscape (812×375): the briefing, the 2×2 quiz and the answer feedback all fit with no scrolling, and a real tap on an answer worked.
  - Portrait (375×812): the briefing and the quiz both fit.
- No console errors. The test browser was reset afterwards (Leaves 0, nothing seen, no stars).

**You test:** open http://localhost:8080/play.html and press Ctrl+F5.
1. Read the briefing and press "Got it".
2. Play to the finish, or press "🏁 To finish (test)".
3. Pass the quiz. Fail once on another level to see Restart Quiz and Restart Level.

**Not here yet, or different**
- **City eco missions:** done in Phase 5a (see below).
- **Return to Hub:** the hub comes in Phase 7. Here it shows a note and starts Easy.
- **Rating and survey pop-ups:** Roblox asks you to rate the level (and sometimes a survey) before the trail choice. Not done yet. The 2 s wait for it is kept.
- **Celebration sound and Fredoka One font:** these come with the sounds and fonts work (Phase 6/7).
- **Grading in the browser:** Roblox grades answers on the server. Here the browser does it, so there is no "Checking your answer..." pause.



## Phase 5a: the eco mission after the quiz (2026-12-18) ✅ ready for you to test
Phase 5 is split in two. 5a finishes the course flow; 5b (litter, species hunt, Species Book, gear and trails) comes next.

**What it does (same as Roblox: GameManager startPostQuiz, EcoActionWorld, EcoActionClient)**
- **The yard:** "CITY CONSERVATION LAB", at the back of each course's Extended Trail. It was read from the place as saved (Workspace.Levels.ModernCity_*.EcoYard), so it is exactly the Roblox yard. Data: `data/yard_runtime.json`, made by `tools/build_yard.py`.
- **After a passed quiz** (stars first, as before), you are moved to the yard's arrival pad and the mission starts:
  - Easy, 🏙 Help City Wildlife: 💧 Water Station, 💡 Empty Room, 🚲 Garage.
  - Medium, 🐦 Wildlife-Friendly Neighborhood: 🪟 Big Glass Window, 🌱 Food Scraps, 🌸 Balcony Planters.
  - Hard, 🌳 Reconnect the City: 🌧 Storm Drain, 🌿 Streamside Buffer, 🐾 Wildlife Crossing.
- **Mission card:** title, step dots, the station icon, "time · Step n of 3", the step text and "👉 Walk to the … and press E" ("tap the button" on touch). It shows at the bottom, then after 2.5 s moves to the top-left corner and gets smaller.
- **Stations:** each has a sign, an E prompt for the eco choice and an F prompt for the decoy (some need a 0.3 or 0.8 s hold). The current station has a yellow highlight and a bobbing ⬇️ arrow.
  - Decoy: red toast "🤔 Hmm, not the eco way!" with the hint. Wrong station: "👀 Not this one yet!".
  - Eco choice: green toast with the fact, and the station changes: the lights go dark, the drain litter goes, the stream and crossing get their new plants, and a ✅ shows.
- **Done:** confetti, "🌟 Mission complete! +50 🍃", +50 Leaves, then the trail choice ("🎉 Tasks complete!"). Hard shows the Biome Complete card first, as before.
- **Respawn:** a fall during the mission puts you back on the yard's arrival pad. A new run puts the yards back as they were.

**Checked in the browser (2026-12-18)**
- Easy, Medium and Hard missions all finish: +50 each, 3 ✅, then the trail choice.
- Wrong station and decoy show the right toasts and do not move the step on. A short tap on the 0.3 s light switch does nothing; holding it works.
- Bulbs go grey and their lights go off; Hard's drain litter and fences go and 29 plant parts appear; everything comes back on a new run.
- A fall during the mission respawns on the arrival pad.
- All 12 signs fit their boxes.
- Phones: landscape 812×375 and portrait 375×812. Real taps on the decoy and then the eco prompt worked, and the card says "tap the button".
- No console errors. The test browser was reset afterwards.

**You test:** open http://localhost:8080/play.html and press Ctrl+F5.
1. Press "Got it", then "🏁 To finish (test)", and pass the quiz.
2. Follow the arrow to each station. Try the F choice once to see the hint, then press E.
3. After the third station you get +50 and the trail choice. Try Medium and Hard too.

**Not here yet, or different**
- **Prompts on touch:** in Roblox the E and F prompt bubbles can overlap from some camera angles. On the web, when they overlap, the F prompt moves just below the E prompt so each can be tapped.
- **The card's spot:** it docks under anything along the top. On this test page the grey test panel at the top right can push it lower on a narrow phone. The real game page (Phase 7) has no test panel.
- **Activity logging:** Roblox records each finished step and mission for the Tasks board. The web version has no server, so it records nothing.
- **Phase 5b:** litter pickup, the species hunt, Species Book, gear and trails (done, see below).

## Phase 5b: litter, species, gear and trails (2026-12-18) ✅ ready for you to test
Ported from the Roblox scripts CityEco, CityEcoClient, SpeciesHunt, SpeciesClient, SpeciesBook, GameMenu (Species Book page), GearUnlocks, GearClient, SprintController, GameMenu cosmetic() and TrailExtras. The litter, station and bubble spots were worked out in Studio with the scripts' own rules, read-only (`data/eco_runtime.json`). Nothing in the Roblox place was changed.

**Litter clean-up (CityEco)**
- 6 / 8 / 10 pieces of litter on the Easy / Medium / Hard course (cans, bottles, newspapers, milk jugs, banana peels, apple cores, chip bags, straws), every third one on a side route.
- Walk up and press E (tap 👆 on touch) to pick one up, within 10 studs. You can carry 3.
- A sorting station beside checkpoints and at the finish: ♻ Recycle, 🌱 Compost and 🗑 Trash bins, and a 🚰 rinse tap (hold 1 s). Milk jugs must be rinsed first.
- +25 Leaves for each piece sorted right, +5 more for the last piece of a course. A wrong bin shows a hint.
- The counter "♻ Sorted n/total" with 3 carry slots sits under the level bar and steps aside while a lesson or the quiz is open. The toasts use the Roblox wording.
- Like Roblox, picked and sorted litter lasts for this visit only (a page reload starts fresh, like joining a new server).
- Only the closest E prompt shows (the habitat prompt, litter or a bin), like Roblox's one-prompt-per-key rule.

**Species hunt (SpeciesHunt, SpeciesClient)**
- A glowing ❓ bubble above checkpoints 2, 3 and 4 of each course (9 City species), bobbing with sparkles.
- Touch one to find it: +5 (Easy, Common), +10 (Medium, Rare), +15 (Hard, Epic). Finding all 9 City species pays the 250 page bonus once.
- The card at the top right: "NEW SPECIES FOUND! • RARITY", tap it to read the fact and "💚 How you can help". It waits while a lesson, the quiz or the stars card is open.
- Finds are saved in this browser.

**Species Book page**: all 36 species by biome, found ones in colour, "✅ Page complete", tap a card to read it or see where a hidden one is. Test button: 📖 Species.

**Explorer Gear (GearClient)**: 🔭 Binoculars at 3 finds (unfound bubbles within 150 studs glow through walls), 🚲 Trail Bike at 7 (25% faster), 📘 Field Guide at 12 (a glowing beam to the nearest unfound bubble). "NEW GEAR" pop-up when one unlocks. Test button: 🧭 Gear.

**Trails**: the ribbon (GameMenu colours, 0.9 s, fading) for all 8 trails, plus the extras: falling leaves (Forest), tiny Art Deco towers (City), bats, bugs, fox heads and robot heads. Water and Meadow are the ribbon only. Test picker: "Trail:" in the test panel.

**Checked in the browser (2026-12-18)**
- Litter: picked up the can, banana and milk jug; the fourth piece gave "🎒 Your hands are full!"; banana → Compost, can → Recycle, milk jug → "rinse first" hint, rinse, → Recycle. +75 Leaves, "Sorted 3/6". Station decks and bins are solid.
- Species: walking into the falcon bubble gave the card and +5; 3 finds unlocked the Binoculars, 7 the bike (speed × 1.25); all 9 paid 15 + 30 + 45 + 250. Finds and the bonus survive a reload; the bonus is not paid twice.
- Species Book and Gear panel texts match Roblox; long names shrink to fit like TextScaled.
- Binoculars glow and the Field Guide beam (shown by lowering its need for the test only).
- All 8 trails: ribbon and extras appear while walking and clear away afterwards.
- Phone portrait 375×812: a real tap on the 👆 prompt picked up litter; the hint says "Tap to pick up litter"; the species card expands on tap.
- No new console errors. The test browser was reset afterwards.

**You test:** open http://localhost:8080/play.html and press Ctrl+F5.
1. Press "Got it", plant the pocket park and pick up the can on the next platform. Carry litter to the bins by checkpoint 2 and sort it (rinse the milk jug first).
2. Touch the ❓ bubble above checkpoint 2 and tap the card. Open 📖 Species and 🧭 Gear.
3. Pick a trail in the test panel and walk around.
4. "Forget species (test)" clears your finds so you can try again (the 250 page bonus stays paid, like Roblox).

**Not here yet, or different**
- **Can't be reached on the web:** the 500 Leaves for the whole 36-species book and the Field Guide (needs 12 finds) need the other biomes, which are pictures only on the web. The code for both is there.
- **Opening the panels:** in Roblox the Species Book, Gear and trails open from the menu tiles and the Leaf Shop. Those come in Phase 7; until then the test panel has buttons. The Effects setting that hides trails also comes with the menu.
- **Screen spots:** the litter counter and toast sit a little lower than in Roblox so they don't cover the web level bar.
- **Other players:** Roblox draws other players' trails too. The web version is single player.


## Phase 6: City visuals (2026-12-20)

**What's new**
- **Vehicles (data/vehicles.json, src/world/vehicles.js):** all 52 cars, taxis, buses, police cars, helicopters, subway cars and the airliner, in their Roblox places, sizes and colours. Each is a lookalike built in code (rounded bodies, real wheels, tinted windows, glowing lights) because the Roblox meshes belong to other creators.
- **Signs (data/signs.json, src/world/signs.js):** 285 SurfaceGui and BillboardGui signs ("CARPOOL = CLEAN AIR", "PICK UP LITTER", "SAVE THE BEES", shop and street signs) with the same text, colours, outlines and fonts. The Roblox fonts were copied from the Roblox install: Fredoka One, and Montserrat for "Gotham". Both use the free OFL licence (assets/fonts).
- **Roblox look (src/world/look.js, environment.js):** BiomeAmbience's City colour grade (brightness, contrast, saturation, blue-white tint) and bloom, so neon signs glow. Also the Lighting values (sun at 14:30, Ambient, OutdoorAmbient, soft shadows), and a blue sky with Atmosphere haze. The sky colours were taken from a Roblox screenshot.
- **Materials (src/world/surfaces.js):** concrete, brick, asphalt, pavement, grass, wood planks, diamond plate, slate, marble and more each get a lookalike surface pattern drawn in code. The patterns keep the same size on every part, like Roblox, and keep the part's exact colour.
- **Factory smoke (src/world/effects.js):** the three Smog Factory stacks use the Roblox ParticleEmitter values (rate, life, speed, drift, size 6→28, colour and fade).
- **City sound (src/audio/ambience.js):** a city ambience (traffic hum, passing cars, birds, a horn now and then) and a bouncy music loop, made in the browser. Volumes follow Roblox: music 0.35, ambience 0.2 while music plays and 0.5 without it. It starts on the first tap or key press. Test panel: 🎵 Music and 🔊 City sounds (saved).
- **Detail modes (src/world/quality.js):** Auto, High or Low, saved in the browser. Auto picks Low on phones and low-memory devices. It also drops to Low once if the first 40 s run under 28 fps, with a toast. Low turns off shadows and the bloom/grade, renders at 1× pixel ratio, shortens the view distance with thicker haze, uses smaller sign textures and draws half the smoke. Test panel: "Detail:".
- **Speed:** the 1,009 union models are now merged by group, material and see-through level. The City drew about 1,440 meshes before; now about 350 draw calls a frame on Low and about 650 on High (shadows and bloom passes included). Collision still uses the original union shapes.
- The viewer (viewer/index.html) shows the vehicles, signs, smoke and the Roblox look too.

**Checked in the browser (2026-12-20)**
- The game page and viewer load with no console errors.
- Compared with Roblox screenshots: the course start looks very close, with route signs, eco billboards and the stage sign. The cars on the street have wheels, windows and lights in the right places.
- Desktop 1280×720 in the preview pane: High 15–43 fps, Low about 40 fps (the pane is a slow test browser; a normal browser is faster).
- Phone 375×812 (emulated): Auto picked Low by itself. About 50 fps, 350 draws.
- The detail switch changes shadows, bloom, sharpness and view distance as expected.

**You test:** open http://localhost:8080/play.html and press Ctrl+F5.
1. Put the Roblox City and the web City side by side at the Easy start and on the street. Look at the signs, cars, sky, haze and colours.
2. Tap once to start the sound. Try 🎵 Music and 🔊 City sounds.
3. On a phone, open the same page (same Wi-Fi: http://<this PC's address>:8080/play.html) and read the fps in the test panel. Try "Detail: High" and "Low".

**Can't be the same as Roblox, and why**
- **Decals (1,612, mostly car liveries and logos):** they use 38 images uploaded by other creators, which can't be copied. Body colours are exact, but logos and printed details are missing.
- **Creator Store meshes:** cars, trees and street furniture are lookalikes in the same places, sizes and colours, not the original models.
- **Music:** Roblox plays APM tracks licensed for Roblox only ("It's Party Time", "Higher Ground", "Happening"), and a library city loop. The web version has its own music and city sound in the same style. A free-licence track could be added later, but downloading one needs your OK.
- **Material textures:** Roblox's own material images can't be copied, so the patterns are drawn lookalikes.
- **Lights:** Roblox's 29 street PointLights barely show in daytime, so the web version uses glowing materials, not real lights. That is cheaper on phones and looks the same at 14:30.
- **Lighting engine:** Roblox's renderer is its own, so shading is close, not identical.

## Phase 7: Game shell and menus (2026-12-20)

The real game page is now **index.html** (play.html stays as the test page with its test buttons).

**What's new**
- **Title screen (src/ui/shell.js, Splash):** SplashScreen ported: "FLL TEAM 26096 • DARTH RAPPERS PRESENT", the BIOFORCE logo with its gradient, outline, shadow and glint, the "A NEW HOPE" ribbon, the tagline, the four biome cards (only CITY says ✅ PLAY), Species Book progress, the pulsing PLAY button, drifting leaves and the "💡 Did you know?" fact bar that changes every 7 s. The camera glides through City shots behind it (paths checked clear of buildings). Phones held sideways get the compact layout; phones held upright get the cards in two rows and a bigger PLAY. The "explorers online" pill is left out (it needs Roblox's servers).
- **Hub (Hub):** the four biome portals as pictures cut from the Roblox hub screenshot (assets/biomes). Only Modern City opens; the others are pictures with their name only. City shows the biome intro once per visit (BiomeLearningScript: "🏙 The Modern City Biome 🏙", three fact cards, "I'm Ready! ▶"), then "🎯 Pick Your Challenge" with 🔒 locks ("pass Easy first") and best stars.
- **How to Play (Tutorial):** the TutorialUI card carousel, shown by itself on the first visit and from the HELP tile. The party-pad and survey cards are left out (multiplayer and the survey need Roblox).
- **Left dock and menus (src/ui/menu.js):** the GameMenu dock (Leaves pill + tiles; 2 columns on computers, 3 on touch). Course: HUB, SPECIES, SKIP, HELP, LESSONS, SHOP, SETTINGS, RATE. Hub: SPECIES, GEAR, HELP, LESSONS, SHOP, LEADERS, SETTINGS, RATE. It hides while the briefing, a lesson, the quiz or the tutorial is open. Top-right Music and Hide GUI pills.
- **Shop:** full screen with Trails, Power Ups, Daily and Avatars tabs and 🚪 LEAVE, with the server rules and messages: buying, equipping and unequipping trails, the 70-Leaf trail crate (weighted, repeat gives 17 back) with its reveal, and the avatar shop from Phase 4.
- **Power-ups (src/game/powerups.js):** ⚡ Cheetah Speed (walk 34, sprint 39, 90 s), 🦘 Kangaroo Jump (+40%, 90 s), ❤️ Extra Life (hold up to 5; a fall puts you back where you last stood safely, 1.2–20 s ago), the timer badges, and the Stage Pass. SKIP buys and uses a pass, moves you to the next checkpoint and shows its lesson; lessons and quizzes are never skipped.
- **Daily rewards:** 7 rewards (10–60 Leaves), one every 3 hours, with "Habitat Guardian" on reward 7.
- **Settings:** Biome ambience, My visual effects (trail on/off), plus web-only Graphics (Auto/High/Low) and Music.
- **Rate:** the 5-star game rating, and the "🎉 Level complete!" rating pop-up after each level.
- **Leaderboards:** the four boards (Leaves, Playtime, Eco Tasks, Quiz Answers Right) with your own records on this device.
- **LESSONS** cycles through the lessons you met this visit. **HUB** goes back to the portals.
- Everything is saved in the browser (localStorage).

**Checked in the browser (2026-12-20):** desktop 1280×720, tablet 768×1024 and phone 375×812 (emulated). Title → tutorial → hub → intro → challenge → briefing → course, all shop tabs, buying, the trail crate, a daily claim, speed and extra life, SKIP, settings, rate, leaderboard and the level rating pop-up. No console errors.

**Left out on the web (they need Roblox or a server):** MUTATE and TROLL (other players), INVITE, SURVEY and BUG (they send to the team's server), party pads (the HICOP obby was added on 2026-12-27, see below), and the online leaderboards (local "your best" boards instead).

## Phase 8: Final QA and package (2026-12-20)
- README.md with how to play and the GitHub Pages steps.
- The upload-ready folder holds only what the game needs (index.html, src, data, assets, vendor; about 22 MB). The 1.7 GB export source files and the tools stay on this PC.
- Tested in the Chromium preview pane at desktop, tablet and phone sizes. Safari, Firefox and real phones are still to try from the live link.

## Final QA against Roblox (2026-12-20)
- Surface check: Studio raycasts on every solid course part vs the web collider. Found wedges built inside-out (src/world/parts.js); after the fix only 2 of ~5,200 points differ (a 0.2-stud low-poly deck, and an eco prop that BioForce's scripts build at run time).
- Played Easy, Medium and Hard start to finish with a walking bot (tools/qa_bot.js, not shipped): every stage, spinner, bounce pad, moving platform, quiz pass/fail/restart, eco mission (right and wrong picks), Extended Trail, stars, unlocks, Hard celebration, back to hub, reload keeps progress.
- Fixed: R15 step-up (walk up ledges under 2 studs, as a Roblox Humanoid does); holding E carried over to the next prompt and finished two eco steps at once; level pill text cut off (now GothamBold 18 like Roblox, shrinks to fit); a new level-rating pop-up replaces an old one (Roblox GameMenu); course signs showed through the hub cards; hub portals overlapped the menu at in-between window sizes.

## Speed-up with the same graphics (2026-12-20)
Measured on an Intel UHD laptop at 1920x1080 (GPU timer): 28.6 ms -> about 24 ms per frame, processor 13 -> 6 ms.
- Heavy round parts, unions and parked vehicles are split by 128-stud city block, so off-screen blocks are skipped
  (they were city-wide meshes that could never be culled). City parts from all folders share meshes (CityDrawn).
- Ball parts more than 120 studs from the camera use a 16x10 sphere instead of 24x16 (a few pixels wide there).
- Sun shadows of the city and vehicles are cached (shadowCache.js) and redrawn only when the shadow box steps
  (24 studs) or a city part is hidden; moving things are drawn on top every frame. Pixel-identical.
- Surface patterns skip the texture lookups that have zero weight on flat faces (identical result).
- The page canvas has no multisampling or depth: the scene's own 4x MSAA HDR target does the anti-aliasing;
  its depth is no longer copied out. Low detail also goes through that target (still anti-aliased).
- Smooth turning: every shader is built before play (renderer.compileAsync), and the number of lights never
  changes during play (yard bulbs dim to 0 instead of being removed). Before, turning brought new things into
  view and three.js built their shaders on the spot: freezes of 0.5-1.2 s. Worst frame now about 50-75 ms.
- Even motion (pacer.js): when the computer can't hold 60 fps, the game draws at a locked 30 fps so each
  frame turns/moves the same amount (before: 16-63 ms frames, 2-9 degrees of turn per frame; now 33.3 ms,
  4.7-4.8 degrees). It returns to 60 when the GPU timer shows under 11 ms a frame. Same picture.

## Roblox vs web look match (2026-12-20)
Compared Studio Edit captures with the web game at the same camera spots (Lighting: ClockTime 14.5, Brightness 3,
Bloom 0.6/24/2.0, Atmosphere density 0.28, SunRays 0.12, skybox with clouds).
- Sky: soft procedural clouds low in the sky (the Roblox skybox has clouds; drawn in the shader, not copied).
- Glass/Metal/Foil/Ice: reflect the sky (PMREM of the sky dome, set before the city builds); glass is a lighter, more solid pane with a faint ripple.
- Neon a bit less glowing (1.6 → 1.15) and bloom 0.35 → 0.25, Roblox's threshold 2.0 only blooms the brightest parts.
- Grass/ground/brick/concrete...: stronger Grass pattern plus bump shading from the pattern (Roblox materials have normal maps).

- 240p resolution option. A fixed resolution (e.g. 1080p) that is too slow now switches Graphics Auto to Low instead of dropping to a choppy 30 fps.
- Resolutions are now Auto, 480p, 360p, 250p, 240p, 100p (1080p and 720p removed as too slow). Auto draws at most 360p and goes lower only if needed; its chip shows just "Auto". GPU per frame on the Intel UHD laptop: High 9.1/8.2/6.6 ms and Low 5.7/2.9/2.7 ms at 360/250/100p.
- 2160p (4K) resolution option added at the top; fixed resolutions may now draw up to 4x the window pixels.

## 2026-12-20: Leaves prices (matches Roblox LeafCatalog)
- Avatars: Common 500, Rare 650, Epic 800, Legendary 1000, Mythical 1150. Mystery Avatar Crate 250.
- Trails: Forest + River 350, Meadow + City 500, Bat 650, Insect/Fox/Bot 800. Mystery Trail Crate 150.
- Trail crate line now names the top trail price instead of "100-Leaf trails".

## 2026-12-25: Leaves (matches Roblox) and the public impact page
- Everything in the shop costs 25 more; troll and size items stayed the same. Extended Trails pay 25 / 45 / 65.
- impact/ is the public impact page, built by BioForce_Analytics/make_public_page.py. Totals only.

## 2026-12-25: City brought in line with the Roblox game
- Courses rebuilt from today's Roblox place (tools/studio/export_courses.lua → tools/read_studio_export.py → tools/build_course.py):
  platform lengths per stage, side routes, new pads, moved parts. Sliding platforms now carry the player.
- Learning: "Quick guess!" (3 questions) before a level that is new, story line on the start card, +1 Leaf for reading a lesson,
  longer right/wrong explanations, "Remember this" cards, 10-second thinking pause in the reflection, real-life mission + "How did it go?" on a later visit.
- Help for new players: glowing arc and NEXT marker (until 3 courses are finished), help card after 10 and 25 falls,
  "Go on from stage N", and Big / Smaller / Tiny platforms on the level buttons.
- Phones: long quiz titles shrink instead of being cut off.
- Tested with tools/qa_bot.js: Easy, Medium and Hard up to the quiz, passed and failed quiz, phone size.
- Phones play sideways only: `src/ui/landscape.js` shows "Turn your phone sideways" on an upright phone and, where the
  browser allows it (Android), PLAY goes full screen and turns the picture by itself. Tablets and computers are left alone.
- Readable text: signs never get an outline in the letters' own colour or a thick one (`outlineOf` in `src/world/signs.js`);
  quiz badges are dark on white; the blue, green and pink buttons are a little darker behind white words.

## 2026-12-25 (evening): graphics round, together with the Roblox game
- Trees: green Ball parts and the "Leaves" unions are drawn as leafy crowns (`src/world/foliage.js`); autumn trees stay golden.
- Towers: glass walls with window panes, floor bands and frames, each pane reflecting the sky a little differently
  (`src/world/facade.js`). The reflection picture now has a rough skyline and street, so low panes reflect "buildings".
- Canal: moving waves with sky reflections (`src/world/water.js`).
- Light: Roblox's new time of day (ClockTime 15.2, latitude 28), warmer sun, brighter shadows, calmer colours (`look.js`).
- Sharper picture: the scene is enlarged with a Catmull-Rom curve and light sharpening, and Auto resolution climbs above 360p
  step by step (up to 1080p, 720p on Low) while the graphics chip has room. Slow computers stay at 360p or lower, as before.
- Readable text: the fact box on the title page grows with its text; "Press E to pick up litter" is no longer cut off;
  labels with a border fit on one line; floating labels never cover each other or hide behind the top panels;
  on phones the top panels use the empty top edge. The boards that Roblox hides while playing are hidden here too.
- Checked with tools/qa_views.js: 145 cards, menus and quiz screens at 1280x720, 812x375 and 1024x768.
- Cost on the Intel UHD laptop at 360p: no measurable difference.

## 2026-12-25 (night): menus and words, together with the Roblox game
- "Not enough Leaves" is a card that says how many more are needed, in the shop and for avatars.
- Low computer windows: menu tiles in 3 columns with bigger captions, the title screen fits without touching parts,
  leaderboard titles never touch, avatar names are never cut.
- Every icon is drawn in colour (some showed as plain black shapes); all words use the game's own fonts.
- Checked with tools/qa_views.js: 144 screens each at 812x375, 1274x440, 1280x720 and 1024x768, nothing cut off.

## 2026-12-26: realistic city, stylish menu tiles, small phones (together with the Roblox game, v671)
- City materials follow the Roblox game: steel edges, neutral glass and concrete instead of glowing neon. The data files were
  restyled with `restyle_city.py` (kept outside this repo, in bioforce-web/tools); only colours, materials and transparency change.
- Course: concrete platforms, steel sky bridges, red danger bars ("RED BAR = DANGER"), black bounce mats that say BOUNCE,
  calmer leaf pickups. Light a little calmer (exposure 1.08, bloom 0.14).
- Menu: raised glossy tiles with the word on a dark label, gold-edged Leaves pill, dark glass Music / Hide GUI pills.
- Small phones (`src/ui/topSpace.js`): the level pill, the litter counter and the hub pill centre themselves between the menu
  tiles and the Music button; the pill drops the biome name where there is no room, never the stage; floating signs step out
  from behind the menu tiles; long mission hints shrink instead of being cut.
- Checked with tools/qa_views.js: 144 screens each at 667x375 and 1280x720; looked at levels at 667x375, 844x390, 1024x768, 1280x720.

## 2026-12-26 (later): Pick Your Challenge card
- Easy, Medium and Hard have deeper colours, so their words are white on every button. Stars you have are gold; stars still
  to get have the colour of the words. Same in the Roblox game.

## 2026-12-26 (evening): Leaves for finishing a level come with a passed quiz
- The +50 / +75 / +100 for a level is paid when the quiz is passed (4 or 5 out of 5), not at the finish. Leaving before
  the quiz or scoring lower pays nothing for the level.
- Every right answer still pays +25, whatever the score, and now at once, so leaving in the middle keeps those Leaves.
- The results page lists Level and Quiz, or says how much a pass would add. Same in the Roblox game.
- Checked through the real quiz screens: left after 3 questions, 1/5, 3/5, 4/5, 5/5, Restart Quiz; 1280x720 and 667x375.

## 2026-12-26 (night): one text colour on all pop-ups, new menu tiles, no repeated stages
- Every word on cards, buttons and pop-ups is white; pale card colours became deep shades (`src/ui/readable.js`). Only stars keep
  their gold. Same rule as in the Roblox game.
- Menu tiles have the newest Roblox look: two bright colours in a white frame, big icon, small stars, word on its own label.
  Neighbouring labels never touch, also in narrow windows.
- Stage names and questions follow the Roblox game: no two stages teach the same thing.
- The fonts' licence text is included (`assets/fonts/OFL.txt`).
- Checked with tools/qa_views.js: 141-144 screens each at 667x375, 844x390 and 1024x768, plus tutorial and title.

## 2026-12-26 (after the v726 release): US and North Carolina flags in the City
- Both flags wave on tall poles at the start of Easy, Medium and Hard (`src/world/flags.js`): same places, size and wind as in
  the Roblox game (`ModernCity_Flags`, `FlagWave`). Drawn in code from the official layouts, no models or picture files.
- The North Carolina flag reads the right way round from both sides. Flags out of view or far away do not move (0.04 ms a frame).
- Checked at 1280x720, 1080x810 and 852x393: all three levels, the hub tour, no errors.

## Web City brought in line with Roblox (2026-12-26)
- All city parts, colours, materials, signs, trees and vehicles were read again from the Roblox place and written by `bioforce-web/tools/sync_city.py` (part numbers stay the same, so the course and yard files still fit).
- `src/world/vehicles.js`: 109 vehicles now move (cars, robotaxis, police, buses, subway, metro, maglev, planes, helicopters, air taxis, drones, lifts) with the same routes, speeds and clock as `CityLifeClient` in Roblox. Cars are drawn by code (`car()`), because Creator Store meshes may not leave Roblox.
- `src/world/life.js`: 211 trees in their Roblox colours, 17 canal animals, 16 plant tags with a fact (they give way to the course signs).
- Signs on buses, taxis and drones ride along.
- Fixed on the way: the litter counter stayed on screen in the hub; the canal had lost its blue; leaves right in front of the camera now fade.
- Found by the comparison: in Roblox 45 cars drove tail first and the police light bars sat off centre. Both fixed in Studio and saved (version 730).

## 2026-12-27: the HICOP obby
- New wide tile in the hub: "HICOP OBBY, Majestic Staircase". The web hub has no staircase to climb, so the tile starts the obby.
- Same obby as in Roblox, read from the place (`data/hicop.json`): 20 platforms, five zones (Habitat Destruction, Invasive Species,
  Climate Change, Overexploitation, Pollution) with a gate each, the big letters and scenes, and the five letter trails (Double H,
  I Jump, C Curve, Overdo, P Trail). Animals, trees and people in the scenes are drawn by code (`src/course/hicop.js`).
- A card per letter on platforms 5, 9, 14, 17 and 20, a quiz with 10 questions, then back to the hub. +3 Leaves per right answer,
  +10 from 8 of 10.
- HELP and the level instructions say where to learn HICOP.
- Fixed on the way: walking down a slope no longer loses the ground under the feet (jumps got lost, also in the City); fish and other
  sea animals are rounder.
- Checked: whole obby with and without a fall, quiz with 10, 7 and 6 right; 568x320, 915x412, 390x844, 768x1024, 1024x768, 1280x720,
  1366x768; every platform hop of City Easy, Medium and Hard. No console errors.
