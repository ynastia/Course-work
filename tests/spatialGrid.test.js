import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SpatialGrid } from '../src/spatialGrid.js';
import { createRng, distance } from '../src/utils.js';

function randomItems(n, seed) {
  const rng = createRng(seed);
  return Array.from({ length: n }, (_, id) => ({ id, pos: { x: rng() * 1000, y: rng() * 1000 } }));
}

test('queryRadius повертає ті самі об\'єкти, що й повний перебір', () => {
  const items = randomItems(500, 1);
  const grid = new SpatialGrid(100);
  grid.rebuild(items);
  const rng = createRng(2);
  for (let i = 0; i < 50; i++) {
    const p = { x: rng() * 1000, y: rng() * 1000 };
    const r = 50 + rng() * 300;
    const expected = items.filter((it) => distance(it.pos, p) <= r).map((it) => it.id).sort((a, b) => a - b);
    const actual = grid.queryRadius(p, r).map((it) => it.id).sort((a, b) => a - b);
    assert.deepEqual(actual, expected);
  }
});

test('remove видаляє об\'єкт із результатів пошуку', () => {
  const items = randomItems(20, 3);
  const grid = new SpatialGrid(100);
  grid.rebuild(items);
  grid.remove(items[5]);
  assert.equal(grid.size, 19);
  const found = grid.queryRadius(items[5].pos, 1);
  assert.ok(!found.includes(items[5]));
});
