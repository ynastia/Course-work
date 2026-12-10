// Просторова хеш-сітка: швидкий пошук агентів поблизу точки.
// Замість перебору всіх N агентів (O(N)) перевіряємо лише кілька сусідніх клітинок.

export class SpatialGrid {
  /** @param {number} cellSize - розмір клітинки в одиницях карти */
  constructor(cellSize) {
    this.cellSize = cellSize;
    this.cells = new Map();   // "cx,cy" → масив об'єктів у клітинці
    this.cellOf = new Map();  // об'єкт → ключ його клітинки (для швидкого видалення)
  }

  key(cx, cy) {
    return cx + ',' + cy;
  }

  clear() {
    this.cells.clear();
    this.cellOf.clear();
  }

  /** Додає об'єкт із полем pos = {x, y} у відповідну клітинку. */
  insert(item) {
    const cx = Math.floor(item.pos.x / this.cellSize);
    const cy = Math.floor(item.pos.y / this.cellSize);
    const k = this.key(cx, cy);
    let bucket = this.cells.get(k);
    if (!bucket) {
      bucket = [];
      this.cells.set(k, bucket);
    }
    bucket.push(item);
    this.cellOf.set(item, k);
  }

  /** Видаляє об'єкт із сітки (наприклад, агента, який отримав замовлення). */
  remove(item) {
    const k = this.cellOf.get(item);
    if (k === undefined) return;
    const bucket = this.cells.get(k);
    const i = bucket.indexOf(item);
    if (i >= 0) bucket.splice(i, 1);
    if (bucket.length === 0) this.cells.delete(k);
    this.cellOf.delete(item);
  }

  /** Кількість об'єктів у сітці. */
  get size() {
    return this.cellOf.size;
  }

  /** Перебудовує сітку з нуля для заданого списку об'єктів. */
  rebuild(items) {
    this.clear();
    for (const item of items) this.insert(item);
  }

  /**
   * Повертає всі об'єкти на відстані не більше radius від точки p.
   * Переглядаються лише клітинки, які перетинає коло пошуку.
   */
  queryRadius(p, radius) {
    const result = [];
    const r2 = radius * radius;
    const minX = Math.floor((p.x - radius) / this.cellSize);
    const maxX = Math.floor((p.x + radius) / this.cellSize);
    const minY = Math.floor((p.y - radius) / this.cellSize);
    const maxY = Math.floor((p.y + radius) / this.cellSize);
    for (let cx = minX; cx <= maxX; cx++) {
      for (let cy = minY; cy <= maxY; cy++) {
        const bucket = this.cells.get(this.key(cx, cy));
        if (!bucket) continue;
        for (const item of bucket) {
          const dx = item.pos.x - p.x;
          const dy = item.pos.y - p.y;
          if (dx * dx + dy * dy <= r2) result.push(item);
        }
      }
    }
    return result;
  }
}
