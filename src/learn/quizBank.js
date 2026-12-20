// The City quiz draw, ported from BioForce's BiomeQuizQuestions.Draw and Logic.QuizMemory.
// data/content.json CityQuizPools holds BiomeQuizQuestions.StagePools("ModernCity", difficulty) exactly as Studio
// builds them: the fixed question, the bank replays, QuizBanks, QuizBanksMore and QuizBanksBalanced, with
// QuizRewrites applied and length giveaways left out (checked against Studio on 2026-12-18: same ids, same text).
//  - one question per stage (each stage's lesson answers its question)
//  - questions the player has already seen are skipped; when a stage runs out, its cycle starts again
//    without repeating the last pick
//  - answers shuffled (with matching full stops), then the five questions shuffled
// "Seen" questions are saved in this browser, as Roblox saves them in a DataStore.
const SEEN_KEY = 'bioforce.quizSeen';

export class QuizBank {
  constructor(pools) { this.pools = pools; }                       // CityQuizPools: { Easy: [5 pools], ... }

  static loadSeen() { try { return JSON.parse(localStorage.getItem(SEEN_KEY)) || {}; } catch { return {}; } }
  static saveSeen(all) { localStorage.setItem(SEEN_KEY, JSON.stringify(all)); }

  // Memory.seen(player, biome, difficulty): the live seen set for one course
  draw(difficulty, rng = Math.random) {
    const all = QuizBank.loadSeen(), key = 'ModernCity_' + difficulty;
    const seen = all[key] = all[key] || {};
    const pools = this.pools[difficulty];
    const int = (a, b) => a + Math.floor(rng() * (b - a + 1));     // Random:NextInteger(a, b)
    const picked = [];
    for (let stage = 1; stage <= 5; stage++) {
      const pool = pools[stage - 1];
      let fresh = pool.filter(q => !seen[q.id]);
      if (fresh.length === 0) {
        // every version of this stage has been seen: start a new cycle, avoiding a repeat of the last pick
        for (const q of pool) delete seen[q.id];
        fresh = pool.filter(q => q.id !== seen['last' + stage]);
        if (fresh.length === 0) fresh = pool;
      }
      const q = fresh[int(1, fresh.length) - 1];
      seen[q.id] = true;
      seen['last' + stage] = q.id;
      picked[stage - 1] = shuffleAnswers(q, int);
    }
    for (let i = 5; i >= 2; i--) { const j = int(1, i); [picked[i - 1], picked[j - 1]] = [picked[j - 1], picked[i - 1]]; }
    QuizBank.saveSeen(all);                                         // QuizMemory.save
    return picked;
  }
}

// The answer choices of one question all end with a full stop or none do
function matchStops(options) {
  const dots = options.filter(o => /\.\s*$/.test(o)).length;
  if (dots === 0 || dots === options.length) return options;
  return options.map(o => o.replace(/\.\s*$/, ''));
}

function shuffleAnswers(q, int) {
  const order = [1, 2, 3, 4];
  for (let k = 4; k >= 2; k--) { const j = int(1, k); [order[k - 1], order[j - 1]] = [order[j - 1], order[k - 1]]; }
  const source = matchStops(q.options), options = [];
  let correct = 1;
  order.forEach((from, n) => { options[n] = source[from - 1]; if (from === q.correctIndex) correct = n + 1; });
  return { question: q.question, options, correctIndex: correct, explanation: q.explanation, id: q.id, stage: q.stage };
}
