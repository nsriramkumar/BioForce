// "Quick guess!" and the before/after comparison, ported from BioForce's Logic.Warmup:
//  - 3 questions from 3 of the level's 5 lessons, before the first lesson, the first time a player opens a level
//  - those questions count as seen, so the quiz asks another version of the same ideas
//  - the first quiz on that level is compared with the guesses on the same lessons
// Roblox saves the totals of all players; here they stay in this browser.
import { QuizBank } from './quizBank.js';
import { Save } from '../game/save.js';

export const WARMUP_REWARD = 5;
const pending = {};

export const Warmup = {
  eligible(difficulty) { return Object.keys(QuizBank.loadSeen()['ModernCity_' + difficulty] || {}).length === 0; },

  // asks the questions on the card, then calls onDone(leaves)
  run(card, pools, difficulty, onDone) {
    const all = QuizBank.loadSeen(), seen = all['ModernCity_' + difficulty] = all['ModernCity_' + difficulty] || {};
    const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    const questions = shuffle([1, 2, 3, 4, 5]).slice(0, 3).map(stage => {
      const pool = pools[difficulty][stage - 1], q = pool[Math.floor(Math.random() * pool.length)];
      seen[q.id] = true;
      return { stage, question: q.question, options: shuffle(q.options.map((text, i) => ({ text, right: i + 1 === q.correctIndex }))) };
    });
    seen.warmup = Date.now();
    QuizBank.saveSeen(all);
    const results = {};
    const finish = () => {
      card.close();
      const answered = Object.keys(results).length;
      if (answered) pending[difficulty] = results;
      onDone(answered ? WARMUP_REWARD : 0);
    };
    const ask = i => card.ask({
      header: `💭 Quick guess! ${i + 1} of ${questions.length}  +${WARMUP_REWARD} 🍃`, question: questions[i].question, options: questions[i].options,
      note: 'Just guess! You will find the answers on this course.', skip: 'Skip', onSkip: finish,
      onPick: k => { results[questions[i].stage] = questions[i].options[k].right; if (i + 1 < questions.length) ask(i + 1); else finish(); },
    });
    ask(0);
  },

  // rights = { [stage]: true | false } from the finished quiz
  quizCompleted(difficulty, rights) {
    const pre = pending[difficulty];
    if (!pre) return;
    delete pending[difficulty];
    const g = Save.get('learningGain', { levels: 0, asked: 0, before: 0, after: 0 });
    g.levels++;
    for (const stage in pre) if (stage in rights) { g.asked++; if (pre[stage]) g.before++; if (rights[stage]) g.after++; }
    Save.set('learningGain', g);
  },
  drop() { for (const k in pending) delete pending[k]; },
};
