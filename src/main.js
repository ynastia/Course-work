// Точка входу веб-інтерфейсу: зв'язує елементи керування, симуляцію і відображення.

import { Simulation } from './simulation.js';
import { drawWorld, drawChart } from './render.js';

const $ = (id) => document.getElementById(id);
const worldCtx = $('world').getContext('2d');
const chartCtx = $('chart').getContext('2d');

let sim = null;
let running = false;

function readSettings() {
  return {
    agents: Number($('agents').value),
    ordersPerTick: Number($('rate').value),
    strategy: $('strategy').value,
    allocation: $('allocation').value,
    seed: Number($('seed').value) || 1,
  };
}

function reset() {
  sim = new Simulation(readSettings());
  render();
}

function render() {
  drawWorld(worldCtx, sim);
  drawChart(chartCtx, sim.metrics.history);
  const s = sim.summary();
  const rows = [
    ['Такт', s.tick],
    ['Агентів', s.agents],
    ['Створено замовлень', s.created],
    ['Доставлено', s.delivered],
    ['Скасовано (не дочекались)', s.expired],
    ['Частка доставлених', (s.serviceRate * 100).toFixed(1) + ' %'],
    ['Середній час доставки', s.avgDeliveryTime.toFixed(1) + ' тактів'],
    ['Завантаженість агентів', (s.utilization * 100).toFixed(0) + ' %'],
    ['Повідомлень на замовлення', s.messagesPerOrder.toFixed(1)],
    ['Час одного такту', s.lastStepMs.toFixed(3) + ' мс'],
  ];
  $('stats').innerHTML = rows.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('');
}

function loop() {
  if (!running) return;
  const ticksPerFrame = Number($('speed').value);
  for (let i = 0; i < ticksPerFrame; i++) sim.step();
  render();
  requestAnimationFrame(loop);
}

$('start').addEventListener('click', () => {
  running = !running;
  $('start').textContent = running ? '❚❚ Пауза' : '▶ Старт';
  if (running) requestAnimationFrame(loop);
});

$('reset').addEventListener('click', reset);

// Зміна параметрів, що впливають на склад системи, перезапускає симуляцію.
for (const id of ['agents', 'rate', 'strategy', 'allocation', 'seed']) {
  $(id).addEventListener('change', reset);
}
$('agents').addEventListener('input', () => ($('agentsVal').textContent = $('agents').value));
$('rate').addEventListener('input', () => ($('rateVal').textContent = $('rate').value));
$('speed').addEventListener('input', () => ($('speedVal').textContent = $('speed').value));

// Замір масштабованості прямо в браузері (короткий варіант bench/benchmark.js).
$('runBench').addEventListener('click', async () => {
  const btn = $('runBench');
  btn.disabled = true;
  const sizes = [50, 200, 500, 1000, 2000];
  const rows = [];
  for (const n of sizes) {
    btn.textContent = `Вимірювання: ${n} агентів…`;
    await new Promise((r) => setTimeout(r, 0)); // дати браузеру оновити екран
    const row = { n };
    for (const mode of ['broadcast', 'spatial']) {
      const scale = Math.sqrt(n / 60);
      const s = new Simulation({
        seed: 7, agents: n, allocation: mode,
        width: Math.round(900 * scale), height: Math.round(560 * scale),
        ordersPerTick: 0.8 * (n / 60),
      });
      for (let i = 0; i < 30; i++) s.step();
      const t0 = performance.now();
      for (let i = 0; i < 150; i++) s.step();
      row[mode] = { ms: (performance.now() - t0) / 150, ...s.summary() };
    }
    rows.push(row);
  }
  $('benchOut').innerHTML = `
    <table>
      <tr><th>Агентів</th><th>broadcast, мс/такт</th><th>spatial, мс/такт</th>
          <th>broadcast, повідомл./замовл.</th><th>spatial, повідомл./замовл.</th>
          <th>доставлено, % (обидва)</th></tr>
      ${rows.map((r) => `<tr><td>${r.n}</td><td>${r.broadcast.ms.toFixed(3)}</td><td>${r.spatial.ms.toFixed(3)}</td>
        <td>${r.broadcast.messagesPerOrder.toFixed(0)}</td><td>${r.spatial.messagesPerOrder.toFixed(0)}</td>
        <td>${(r.spatial.serviceRate * 100).toFixed(1)}</td></tr>`).join('')}
    </table>`;
  btn.textContent = 'Запустити замір';
  btn.disabled = false;
});

reset();
