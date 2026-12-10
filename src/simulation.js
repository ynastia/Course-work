// Середовище (environment) мультиагентної системи: карта, замовлення, станції, такти часу.

import { createRng, randomPoint, poisson, distance } from './utils.js';
import { CourierAgent } from './agent.js';
import { Dispatcher } from './dispatcher.js';

export const DEFAULT_CONFIG = Object.freeze({
  seed: 42,
  agents: 60,                 // кількість агентів-кур'єрів
  strategy: 'rational',       // 'rational' | 'random'
  allocation: 'spatial',      // 'spatial' | 'broadcast'
  width: 900,                 // розмір карти (умовні метри)
  height: 560,
  ordersPerTick: 0.8,         // середня кількість нових замовлень за такт
  maxTrip: 300,               // максимальна відстань від забору до доставки
  maxWait: 150,               // через скільки тактів непризначене замовлення скасовується
  stationSpacing: 300,        // відстань між зарядними станціями
  agent: {
    speed: 5,                 // шлях за один такт
    energyPerUnit: 0.03,      // витрата заряду на одиницю шляху
    batteryReserve: 10,       // мінімальний залишок заряду після замовлення
    chargeThreshold: 30,      // нижче цього рівня вільний агент їде заряджатися
    chargeRate: 4,            // приріст заряду за такт на станції
    costPerUnit: 0.05,        // «вартість» одиниці шляху у функції корисності
  },
  dispatcher: {
    searchRadius: 200,        // початковий радіус пошуку кандидатів
    cellSize: 100,            // розмір клітинки просторової сітки
    maxRadiusSteps: 3,        // скільки разів подвоювати радіус
  },
});

/** Об'єднує користувацькі налаштування з типовими (з урахуванням вкладених об'єктів). */
export function makeConfig(overrides = {}) {
  return {
    ...DEFAULT_CONFIG,
    ...overrides,
    agent: { ...DEFAULT_CONFIG.agent, ...(overrides.agent || {}) },
    dispatcher: { ...DEFAULT_CONFIG.dispatcher, ...(overrides.dispatcher || {}) },
  };
}

export class Simulation {
  constructor(overrides = {}) {
    this.cfg = makeConfig(overrides);
    this.rng = createRng(this.cfg.seed);
    this.tick = 0;
    this.nextOrderId = 1;
    this.orders = [];        // активні замовлення (open / assigned / picked)
    this.stations = this.createStations();
    this.agents = [];
    for (let i = 0; i < this.cfg.agents; i++) {
      const pos = randomPoint(this.rng, this.cfg.width, this.cfg.height);
      this.agents.push(new CourierAgent(i, pos, this.cfg.strategy, this.rng));
    }
    this.dispatcher = new Dispatcher(this.cfg.allocation, this.cfg.dispatcher);
    this.metrics = {
      created: 0,
      delivered: 0,
      expired: 0,
      totalDeliveryTime: 0,
      lastStepMs: 0,
      history: [],           // [{tick, delivered, expired, avgDelivery}]
    };
  }

  createStations() {
    const { width, height, stationSpacing } = this.cfg;
    const stations = [];
    for (let x = stationSpacing / 2; x < width; x += stationSpacing) {
      for (let y = stationSpacing / 2; y < height; y += stationSpacing) {
        stations.push({ x, y });
      }
    }
    return stations;
  }

  /** Нове замовлення: точка забору, точка доставки, винагорода залежить від довжини поїздки. */
  createOrder() {
    const { width, height, maxTrip } = this.cfg;
    const pickup = randomPoint(this.rng, width, height);
    // Точка доставки — у межах maxTrip від точки забору (як доставка в межах району міста).
    const angle = this.rng() * 2 * Math.PI;
    const len = (0.2 + 0.8 * this.rng()) * maxTrip;
    const dropoff = {
      x: Math.min(width, Math.max(0, pickup.x + Math.cos(angle) * len)),
      y: Math.min(height, Math.max(0, pickup.y + Math.sin(angle) * len)),
    };
    const reward = 5 + 0.08 * distance(pickup, dropoff);
    const order = {
      id: this.nextOrderId++,
      pickup,
      dropoff,
      reward,
      createdAt: this.tick,
      status: 'open',
      assignedTo: null,
      deliveredAt: null,
    };
    this.metrics.created += 1;
    return order;
  }

  /** Один такт симуляції. */
  step() {
    const t0 = performance.now();
    this.tick += 1;

    // 1. Середовище: нові замовлення
    const n = poisson(this.rng, this.cfg.ordersPerTick);
    for (let i = 0; i < n; i++) this.orders.push(this.createOrder());

    // 2. Скасування замовлень, які чекали занадто довго
    for (const o of this.orders) {
      if (o.status === 'open' && this.tick - o.createdAt > this.cfg.maxWait) {
        o.status = 'expired';
        this.metrics.expired += 1;
      }
    }

    // 3. Розподіл замовлень (Contract Net)
    const open = this.orders.filter((o) => o.status === 'open');
    if (open.length) this.dispatcher.allocate(open, this.agents, this.cfg.agent);

    // 4. Рішення і дії агентів
    const onDelivered = (order) => {
      this.metrics.delivered += 1;
      this.metrics.totalDeliveryTime += order.deliveredAt - order.createdAt;
    };
    for (const a of this.agents) {
      a.decideIdle(this.stations, this.cfg.agent);
      a.step(this.tick, this.cfg.agent, onDelivered);
    }

    // 5. Прибирання завершених замовлень
    this.orders = this.orders.filter((o) => o.status !== 'delivered' && o.status !== 'expired');

    this.metrics.lastStepMs = performance.now() - t0;
    if (this.tick % 10 === 0) {
      this.metrics.history.push({
        tick: this.tick,
        delivered: this.metrics.delivered,
        expired: this.metrics.expired,
        avgDelivery: this.averageDeliveryTime(),
      });
    }
  }

  run(ticks) {
    for (let i = 0; i < ticks; i++) this.step();
    return this.summary();
  }

  averageDeliveryTime() {
    return this.metrics.delivered ? this.metrics.totalDeliveryTime / this.metrics.delivered : 0;
  }

  /** Підсумкові показники для інтерфейсу, тестів і заміру продуктивності. */
  summary() {
    const busy = this.agents.filter((a) => !a.isIdle).length;
    const finished = this.metrics.delivered + this.metrics.expired;
    return {
      tick: this.tick,
      agents: this.agents.length,
      created: this.metrics.created,
      delivered: this.metrics.delivered,
      expired: this.metrics.expired,
      serviceRate: finished ? this.metrics.delivered / finished : 0,
      avgDeliveryTime: this.averageDeliveryTime(),
      utilization: this.agents.length ? busy / this.agents.length : 0,
      messages: this.dispatcher.messages,
      messagesPerOrder: this.metrics.created ? this.dispatcher.messages / this.metrics.created : 0,
      lastStepMs: this.metrics.lastStepMs,
    };
  }
}
