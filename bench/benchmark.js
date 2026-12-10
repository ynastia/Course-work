// Замір масштабованості: як змінюється час такту і кількість повідомлень
// при зростанні кількості агентів для режимів 'broadcast' і 'spatial'.
// Запуск: npm run bench

import { Simulation } from '../src/simulation.js';

const SIZES = [50, 100, 200, 500, 1000, 2000, 5000];
const TICKS = 400;
const WARMUP = 50;

function scenario(agents, allocation) {
  // Щільність агентів і замовлень однакова для всіх розмірів:
  // площа карти і потік замовлень ростуть пропорційно кількості агентів.
  const scale = Math.sqrt(agents / 60);
  return {
    seed: 7,
    agents,
    allocation,
    strategy: 'rational',
    width: Math.round(900 * scale),
    height: Math.round(560 * scale),
    ordersPerTick: 0.8 * (agents / 60),
  };
}

function measure(agents, allocation) {
  const sim = new Simulation(scenario(agents, allocation));
  for (let i = 0; i < WARMUP; i++) sim.step();
  const t0 = performance.now();
  for (let i = 0; i < TICKS; i++) sim.step();
  const msPerTick = (performance.now() - t0) / TICKS;
  const s = sim.summary();
  return { msPerTick, ...s };
}

const rows = [];
for (const n of SIZES) {
  const b = measure(n, 'broadcast');
  const s = measure(n, 'spatial');
  rows.push({ n, b, s });
}

const fmt = (x, d = 2) => x.toFixed(d);
console.log('| Агентів | broadcast, мс/такт | spatial, мс/такт | broadcast, повідомл./замовл. | spatial, повідомл./замовл. | broadcast, доставлено % | spatial, доставлено % | broadcast, сер. час | spatial, сер. час |');
console.log('|---|---|---|---|---|---|---|---|---|');
for (const { n, b, s } of rows) {
  console.log(
    `| ${n} | ${fmt(b.msPerTick, 3)} | ${fmt(s.msPerTick, 3)} | ${fmt(b.messagesPerOrder, 0)} | ${fmt(s.messagesPerOrder, 0)} | ${fmt(b.serviceRate * 100, 1)} | ${fmt(s.serviceRate * 100, 1)} | ${fmt(b.avgDeliveryTime, 1)} | ${fmt(s.avgDeliveryTime, 1)} |`
  );
}
