// Seeded random numbers (mulberry32) so screenshot scenes and self-tests reproduce exactly.
export function createSeededRandom(seed) {
  let state = (seed >>> 0) || 1;
  function nextRandom() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  function randomBetween(low, high) {
    return low + nextRandom() * (high - low);
  }
  function randomChance(probability) {
    return nextRandom() < probability;
  }
  function randomInteger(low, high) {
    return Math.floor(randomBetween(low, high + 1));
  }
  function pickRandomItem(items) {
    return items[Math.floor(nextRandom() * items.length)];
  }
  return { next: nextRandom, between: randomBetween, chance: randomChance, integer: randomInteger, pick: pickRandomItem };
}
