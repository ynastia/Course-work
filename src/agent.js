// Агент-кур'єр. Реалізує цикл раціонального агента:
// сприйняття (perceive) → оцінка корисності (evaluate) → рішення (bid / decideIdle) → дія (step).

import { distance } from './utils.js';

export const AgentState = Object.freeze({
  IDLE: 'idle',             // вільний, чекає на замовлення
  TO_PICKUP: 'toPickup',    // їде забрати замовлення
  TO_DROPOFF: 'toDropoff',  // везе замовлення клієнту
  TO_CHARGE: 'toCharge',    // їде на зарядну станцію
  CHARGING: 'charging',     // заряджається
});

export class CourierAgent {
  /**
   * @param {number} id
   * @param {{x:number,y:number}} pos - початкова позиція
   * @param {'rational'|'random'} strategy - стратегія вибору замовлень
   * @param {() => number} rng - генератор випадкових чисел
   */
  constructor(id, pos, strategy, rng) {
    this.id = id;
    this.pos = { x: pos.x, y: pos.y };
    this.strategy = strategy;
    this.rng = rng;
    this.battery = 100;
    this.state = AgentState.IDLE;
    this.order = null;
    this.target = null;
    this.stats = { delivered: 0, earned: 0, travelled: 0 };
  }

  get isIdle() {
    return this.state === AgentState.IDLE;
  }

  /**
   * Функція корисності: очікуваний «прибуток» від виконання замовлення.
   * U = винагорода − вартість_одиниці_шляху × (шлях_до_клієнта + шлях_доставки).
   * Якщо заряду не вистачить із запасом, дія недопустима (−∞).
   */
  evaluate(order, cfg) {
    const toPickup = distance(this.pos, order.pickup);
    const trip = distance(order.pickup, order.dropoff);
    const path = toPickup + trip;
    const energyNeeded = path * cfg.energyPerUnit;
    if (this.battery - energyNeeded < cfg.batteryReserve) return -Infinity;
    return order.reward - cfg.costPerUnit * path;
  }

  /**
   * Відповідь на оголошення замовлення (Contract Net: пропозиція / bid).
   * Раціональний агент пропонує свою корисність і відмовляється від збиткових замовлень.
   * Випадковий агент (базова лінія для порівняння) пропонує випадкове число.
   * @returns {number|null} ставка або null, якщо агент відмовився
   */
  bid(order, cfg) {
    if (!this.isIdle) return null;
    const utility = this.evaluate(order, cfg);
    if (utility === -Infinity) return null;
    if (this.strategy === 'random') return this.rng();
    return utility > 0 ? utility : null;
  }

  /** Агент отримав замовлення (Contract Net: award). */
  assign(order) {
    this.order = order;
    this.state = AgentState.TO_PICKUP;
    this.target = order.pickup;
  }

  /** Рішення вільного агента: якщо заряд низький — їхати на найближчу станцію. */
  decideIdle(stations, cfg) {
    if (!this.isIdle || this.battery >= cfg.chargeThreshold) return;
    let best = stations[0];
    for (const s of stations) {
      if (distance(this.pos, s) < distance(this.pos, best)) best = s;
    }
    this.state = AgentState.TO_CHARGE;
    this.target = best;
  }

  /** Один такт дії: рух до цілі, витрата заряду, зміна стану після прибуття. */
  step(tick, cfg, onDelivered) {
    if (this.state === AgentState.CHARGING) {
      this.battery = Math.min(100, this.battery + cfg.chargeRate);
      if (this.battery >= 100) this.state = AgentState.IDLE;
      return;
    }
    if (!this.target) return;

    const d = distance(this.pos, this.target);
    const move = Math.min(cfg.speed, d);
    if (d > 0) {
      this.pos.x += ((this.target.x - this.pos.x) / d) * move;
      this.pos.y += ((this.target.y - this.pos.y) / d) * move;
    }
    this.battery = Math.max(0, this.battery - move * cfg.energyPerUnit);
    this.stats.travelled += move;

    if (move < d) return; // ще не доїхали

    if (this.state === AgentState.TO_PICKUP) {
      this.order.status = 'picked';
      this.state = AgentState.TO_DROPOFF;
      this.target = this.order.dropoff;
    } else if (this.state === AgentState.TO_DROPOFF) {
      this.order.status = 'delivered';
      this.order.deliveredAt = tick;
      this.stats.delivered += 1;
      this.stats.earned += this.order.reward;
      onDelivered(this.order);
      this.order = null;
      this.target = null;
      this.state = AgentState.IDLE;
    } else if (this.state === AgentState.TO_CHARGE) {
      this.target = null;
      this.state = AgentState.CHARGING;
    }
  }
}
