// Everything the Roblox version keeps in its DataStores, saved in this browser instead (localStorage).
// Keys already used by earlier phases stay as they were: bioforce.leaves, bioforce.owned, bioforce.avatar,
// bioforce.trail, bioforce.stars, bioforce.passed, species finds.
const KEY = 'bioforce.profile';
const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };

export const Save = {
  data: read(),
  get(k, d) { return this.data[k] ?? d; },
  set(k, v) { this.data[k] = v; localStorage.setItem(KEY, JSON.stringify(this.data)); },
  add(k, n) { this.set(k, (this.data[k] || 0) + n); return this.data[k]; },
};

// The DailyRewards wallet fields that the shop uses (LeafWallet / Logic.DailyRewards.normalize)
export const Wallet = {
  // owned trails (owned avatars stay in bioforce.owned, Phase 4)
  trails() { return new Set(Save.get('trailsOwned', [])); },
  ownTrail(id) { const s = this.trails(); s.add(id); Save.set('trailsOwned', [...s]); },
  get passes() { return Save.get('passes', 0); },
  set passes(n) { Save.set('passes', Math.max(0, Math.min(1000, n))); },
  get lives() { return Save.get('lives', 0); },          // LeafLives (a player attribute in Roblox, so per visit there)
  set lives(n) { Save.set('lives', n); },
  settings() { return { effects: Save.get('setEffects', true) }; },
};
