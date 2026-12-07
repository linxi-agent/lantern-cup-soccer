// Small seeded random generator so screenshot scenes and test matches reproduce exactly.

export function createSeededRandom(seed) {
  let state = (seed >>> 0) || 1;
  function nextRandom() {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  }
  function randomBetween(low, high) {
    return low + nextRandom() * (high - low);
  }
  function randomChance(probability) {
    return nextRandom() < probability;
  }
  function pickRandomItem(items) {
    return items[Math.floor(nextRandom() * items.length)];
  }
  return { nextRandom, randomBetween, randomChance, pickRandomItem };
}
