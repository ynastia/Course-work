// Допоміжні функції: детермінований генератор випадкових чисел і геометрія.

/**
 * Генератор псевдовипадкових чисел Mulberry32.
 * Однаковий seed дає однакову послідовність, тому симуляцію можна відтворити.
 * @param {number} seed - початкове значення
 * @returns {() => number} функція, що повертає число з [0, 1)
 */
export function createRng(seed) {
  let s = seed >>> 0;
  return function rng() {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Евклідова відстань між двома точками {x, y}. */
export function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/** Випадкова точка всередині прямокутника width × height. */
export function randomPoint(rng, width, height) {
  return { x: rng() * width, y: rng() * height };
}

/**
 * Кількість подій за один такт для потоку Пуассона з інтенсивністю rate.
 * Для rate < 1 це «з імовірністю rate з'явиться одне замовлення».
 */
export function poisson(rng, rate) {
  const limit = Math.exp(-rate);
  let k = 0;
  let p = 1;
  do {
    k += 1;
    p *= rng();
  } while (p > limit);
  return k - 1;
}
