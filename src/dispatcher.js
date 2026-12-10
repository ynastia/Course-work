// Диспетчер замовлень за протоколом Contract Net:
// 1) оголошення замовлення (call for proposals) кандидатам;
// 2) кандидати надсилають пропозиції (bid) або відмову;
// 3) диспетчер обирає найкращу пропозицію і призначає виконавця (award).
//
// Режим 'broadcast' — оголошення надсилається всім агентам (O(N) повідомлень на замовлення).
// Режим 'spatial'   — лише вільним агентам поблизу (через SpatialGrid);
//                     якщо пропозицій немає, радіус пошуку подвоюється.

import { SpatialGrid } from './spatialGrid.js';

export class Dispatcher {
  /**
   * @param {'broadcast'|'spatial'} mode
   * @param {{searchRadius:number, cellSize:number, maxRadiusSteps:number}} cfg
   */
  constructor(mode, cfg) {
    this.mode = mode;
    this.cfg = cfg;
    this.grid = new SpatialGrid(cfg.cellSize);
    this.messages = 0; // загальна кількість повідомлень (оголошення + відповіді + призначення)
  }

  /** Послідовність груп кандидатів, яким оголошується замовлення. */
  *candidateRounds(order, agents) {
    if (this.mode === 'broadcast') {
      yield agents;
      return;
    }
    let radius = this.cfg.searchRadius;
    for (let i = 0; i < this.cfg.maxRadiusSteps; i++) {
      yield this.grid.queryRadius(order.pickup, radius);
      radius *= 2;
    }
  }

  /**
   * Розподіляє відкриті замовлення між агентами.
   * @returns {number} кількість призначених замовлень
   */
  allocate(openOrders, agents, agentCfg) {
    let idleLeft = 0;
    for (const a of agents) if (a.isIdle) idleLeft += 1;
    if (idleLeft === 0) return 0;
    if (this.mode === 'spatial') this.grid.rebuild(agents.filter((a) => a.isIdle));

    let assigned = 0;
    for (const order of openOrders) {
      if (idleLeft === 0) break; // усі вільні агенти вже отримали замовлення
      let winner = null;
      for (const candidates of this.candidateRounds(order, agents)) {
        let bestBid = -Infinity;
        for (const agent of candidates) {
          this.messages += 2; // оголошення + відповідь (пропозиція або відмова)
          const b = agent.bid(order, agentCfg);
          if (b !== null && b > bestBid) {
            bestBid = b;
            winner = agent;
          }
        }
        if (winner) break;
      }
      if (winner) {
        this.messages += 1; // повідомлення про призначення (award)
        winner.assign(order);
        order.status = 'assigned';
        order.assignedTo = winner.id;
        if (this.mode === 'spatial') this.grid.remove(winner);
        idleLeft -= 1;
        assigned += 1;
      }
    }
    return assigned;
  }
}
