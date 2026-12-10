// Відображення стану симуляції на Canvas.

const COLORS = {
  idle: '#2f9e44',
  toPickup: '#f08c00',
  toDropoff: '#2f6fed',
  toCharge: '#9c36b5',
  charging: '#9c36b5',
};

/** Малює карту: станції, замовлення, агентів (масштабується під розмір canvas). */
export function drawWorld(ctx, sim) {
  const { width, height } = ctx.canvas;
  const sx = width / sim.cfg.width;
  const sy = height / sim.cfg.height;
  ctx.clearRect(0, 0, width, height);

  // Зарядні станції
  ctx.fillStyle = '#ffd43b';
  ctx.strokeStyle = '#b08900';
  for (const s of sim.stations) {
    ctx.fillRect(s.x * sx - 7, s.y * sy - 7, 14, 14);
    ctx.strokeRect(s.x * sx - 7, s.y * sy - 7, 14, 14);
  }

  // Замовлення: нові — червоні квадрати; призначені — лінія до точки доставки
  for (const o of sim.orders) {
    if (o.status === 'open') {
      ctx.fillStyle = '#e03131';
      ctx.fillRect(o.pickup.x * sx - 3, o.pickup.y * sy - 3, 6, 6);
    } else {
      ctx.strokeStyle = 'rgba(47,111,237,0.25)';
      ctx.beginPath();
      ctx.moveTo(o.pickup.x * sx, o.pickup.y * sy);
      ctx.lineTo(o.dropoff.x * sx, o.dropoff.y * sy);
      ctx.stroke();
    }
  }

  // Агенти
  const r = sim.agents.length > 200 ? 2.5 : 4;
  for (const a of sim.agents) {
    ctx.fillStyle = COLORS[a.state];
    ctx.beginPath();
    ctx.arc(a.pos.x * sx, a.pos.y * sy, r, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Простий лінійний графік: доставлені (синій) і скасовані (червоний) замовлення. */
export function drawChart(ctx, history) {
  const { width, height } = ctx.canvas;
  ctx.clearRect(0, 0, width, height);
  if (history.length < 2) return;
  const last = history[history.length - 1];
  const maxY = Math.max(1, last.delivered, last.expired);
  const maxX = last.tick;
  const pad = 6;
  const line = (key, color) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    history.forEach((h, i) => {
      const x = pad + (h.tick / maxX) * (width - 2 * pad);
      const y = height - pad - (h[key] / maxY) * (height - 2 * pad);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();
  };
  line('delivered', '#2f6fed');
  line('expired', '#e03131');
  ctx.fillStyle = '#667085';
  ctx.font = '11px system-ui';
  ctx.fillText('доставлено', 8, 14);
  ctx.fillStyle = '#e03131';
  ctx.fillText('скасовано', 80, 14);
}
