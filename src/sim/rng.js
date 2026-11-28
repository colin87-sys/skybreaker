// Deterministic Mulberry32 PRNG for reproducible courses, rivals, and tests.

export function createRng(seed = 1337) {
  let state = (seed >>> 0) || 1;
  function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  return {
    next,
    range(min, max) {
      return min + (max - min) * next();
    },
    int(min, maxInclusive) {
      return Math.floor(min + (maxInclusive - min + 1) * next());
    },
    pick(arr) {
      return arr[Math.floor(next() * arr.length)];
    },
    chance(prob) {
      return next() < prob;
    },
    sign() {
      return next() < 0.5 ? -1 : 1;
    },
    getState() {
      return state >>> 0;
    },
    setState(s) {
      state = (s >>> 0) || 1;
    },
  };
}
