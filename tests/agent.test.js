import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CourierAgent, AgentState } from '../src/agent.js';
import { DEFAULT_CONFIG } from '../src/simulation.js';
import { createRng } from '../src/utils.js';

const cfg = DEFAULT_CONFIG.agent;
const order = (px, py, dx, dy, reward = 20) => ({
  pickup: { x: px, y: py },
  dropoff: { x: dx, y: dy },
  reward,
  status: 'open',
});

test('корисність зменшується зі збільшенням відстані до замовлення', () => {
  const near = new CourierAgent(1, { x: 10, y: 0 }, 'rational', createRng(1));
  const far = new CourierAgent(2, { x: 200, y: 0 }, 'rational', createRng(1));
  const o = order(0, 0, 100, 0);
  assert.ok(near.evaluate(o, cfg) > far.evaluate(o, cfg));
});

test('агент відмовляється від замовлення, якщо не вистачить заряду', () => {
  const a = new CourierAgent(1, { x: 0, y: 0 }, 'rational', createRng(1));
  a.battery = 12;
  assert.equal(a.evaluate(order(0, 0, 300, 0), cfg), -Infinity);
  assert.equal(a.bid(order(0, 0, 300, 0), cfg), null);
});

test('раціональний агент не бере збиткове замовлення', () => {
  const a = new CourierAgent(1, { x: 800, y: 0 }, 'rational', createRng(1));
  assert.equal(a.bid(order(0, 0, 10, 0, 6), cfg), null);
});

test('зайнятий агент не робить пропозицій', () => {
  const a = new CourierAgent(1, { x: 0, y: 0 }, 'rational', createRng(1));
  a.assign(order(5, 5, 50, 50));
  assert.equal(a.state, AgentState.TO_PICKUP);
  assert.equal(a.bid(order(1, 1, 20, 20), cfg), null);
});

test('агент проходить цикл: забір → доставка → вільний', () => {
  const a = new CourierAgent(1, { x: 0, y: 0 }, 'rational', createRng(1));
  const o = order(10, 0, 20, 0);
  a.assign(o);
  let delivered = null;
  for (let t = 1; t <= 20 && !delivered; t++) a.step(t, cfg, (x) => (delivered = x));
  assert.equal(delivered, o);
  assert.equal(o.status, 'delivered');
  assert.equal(a.state, AgentState.IDLE);
  assert.equal(a.stats.delivered, 1);
});

test('агент із низьким зарядом їде на найближчу станцію і заряджається', () => {
  const a = new CourierAgent(1, { x: 0, y: 0 }, 'rational', createRng(1));
  a.battery = 20;
  const stations = [{ x: 500, y: 500 }, { x: 10, y: 0 }];
  a.decideIdle(stations, cfg);
  assert.equal(a.state, AgentState.TO_CHARGE);
  assert.deepEqual(a.target, { x: 10, y: 0 });
  for (let t = 1; t <= 40; t++) a.step(t, cfg, () => {});
  assert.equal(a.battery, 100);
  assert.equal(a.state, AgentState.IDLE);
});
