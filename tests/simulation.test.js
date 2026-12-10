import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Simulation } from '../src/simulation.js';
import { Dispatcher } from '../src/dispatcher.js';
import { CourierAgent } from '../src/agent.js';
import { DEFAULT_CONFIG } from '../src/simulation.js';
import { createRng } from '../src/utils.js';

const pick = ({ delivered, expired, avgDeliveryTime }) => ({ delivered, expired, avgDeliveryTime });

test('однаковий seed дає однаковий результат (відтворюваність)', () => {
  const a = new Simulation({ seed: 5 }).run(500);
  const b = new Simulation({ seed: 5 }).run(500);
  assert.deepEqual(pick(a), pick(b));
});

test('диспетчер призначає замовлення агенту з найбільшою корисністю', () => {
  const rng = createRng(1);
  const agents = [
    new CourierAgent(0, { x: 300, y: 0 }, 'rational', rng),
    new CourierAgent(1, { x: 20, y: 0 }, 'rational', rng),
    new CourierAgent(2, { x: 150, y: 0 }, 'rational', rng),
  ];
  const order = { pickup: { x: 0, y: 0 }, dropoff: { x: 100, y: 0 }, reward: 30, status: 'open' };
  for (const mode of ['broadcast', 'spatial']) {
    for (const a of agents) { a.state = 'idle'; a.order = null; }
    order.status = 'open';
    const d = new Dispatcher(mode, DEFAULT_CONFIG.dispatcher);
    d.allocate([order], agents, DEFAULT_CONFIG.agent);
    assert.equal(order.assignedTo, 1, `режим ${mode}`);
  }
});

test('раціональні агенти доставляють швидше і більше, ніж випадкові', () => {
  const rational = new Simulation({ strategy: 'rational', seed: 11 }).run(3000);
  const random = new Simulation({ strategy: 'random', seed: 11 }).run(3000);
  assert.ok(rational.avgDeliveryTime < random.avgDeliveryTime);
  assert.ok(rational.serviceRate >= random.serviceRate);
});

test('просторовий режим дає ту саму якість при значно меншій кількості повідомлень', () => {
  const spatial = new Simulation({ allocation: 'spatial', agents: 300, width: 2000, height: 1250, ordersPerTick: 4 }).run(800);
  const broadcast = new Simulation({ allocation: 'broadcast', agents: 300, width: 2000, height: 1250, ordersPerTick: 4 }).run(800);
  assert.equal(spatial.delivered, broadcast.delivered);
  assert.ok(spatial.messagesPerOrder * 3 < broadcast.messagesPerOrder);
});
