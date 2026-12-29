/** The line over the mountain, side on. Tap to plant a pole, drag to move it, tap it to pull it out. */
import { css, fit, gestures } from './canvas.js';
import { POLES, links } from './survey.js';

export function profile(canvas, mountain, plan, change) {
  const { L, height } = mountain, pad = 14;
  let held = -1;
  const top = Math.max(...Array.from({ length: 200 }, (_, i) => height((i * L) / 199, 0)));
  const X = (x, w) => pad + (x / L) * (w - 2 * pad);
  const back = (px) => ((px - pad) / (canvas.clientWidth - 2 * pad)) * L;
  const clamp = (x) => Math.round(Math.min(L - 8, Math.max(8, x)));
  const draw = () => {
    const { g, w, h } = fit(canvas), lo = mountain.z0 - 14, k = (h - 34) / (top - lo);
    const Y = (z) => h - (z - lo) * k, up = POLES[plan.pole].up;
    g.beginPath(); g.moveTo(X(0, w), h);
    for (let i = 0; i <= 160; i++) g.lineTo(X((i * L) / 160, w), Y(height((i * L) / 160, 0)));
    g.lineTo(X(L, w), h); g.closePath(); g.fillStyle = css('--line'); g.fill();
    for (const l of links(mountain, plan)) {
      g.beginPath(); g.moveTo(X(l.from, w), Y(height(l.from, 0) + up)); g.lineTo(X(l.to, w), Y(height(l.to, 0) + up));
      g.strokeStyle = css(l.clear ? '--ink' : '--miltos'); g.lineWidth = l.clear ? 1.5 : 3; g.setLineDash(l.clear ? [] : [6, 5]); g.stroke(); g.setLineDash([]);
    }
    for (const x of [0, ...plan.poles, L]) {
      const mouth = x === 0 || x === L;
      g.strokeStyle = g.fillStyle = css('--ink'); g.lineWidth = 2.5;
      g.beginPath(); g.moveTo(X(x, w), Y(height(x, 0))); g.lineTo(X(x, w), Y(height(x, 0) + up)); g.stroke();
      if (!mouth) { g.beginPath(); g.arc(X(x, w), Y(height(x, 0) + up) - 5, 5.5, 0, 7); g.fill(); }
    }
    g.fillStyle = css('--soft'); g.font = '15px Neohellenic, sans-serif'; g.textBaseline = 'top';
    g.fillText('North', 4, 2); g.textAlign = 'right'; g.fillText('South', w - 4, 2);
  };
  const find = (px) => {
    let best = -1, d = 20;
    plan.poles.forEach((x, i) => { const e = Math.abs(X(x, canvas.clientWidth) - px); if (e < d) { d = e; best = i; } });
    return best;
  };
  gestures(canvas, {
    start: (p) => { held = find(p.x); },
    drag: (dx, dy, p) => { if (held >= 0) { plan.poles[held] = clamp(back(p.x)); draw(); } },
    tap: (p) => { if (held >= 0) plan.poles.splice(held, 1); else if (plan.poles.length < 30) plan.poles.push(clamp(back(p.x))); held = -1; settle(); },
    end: (moved) => { if (moved && held >= 0) { held = -1; settle(); } },
  });
  const settle = () => { plan.poles = [...new Set(plan.poles)].sort((a, b) => a - b); change(); };
  draw();
  return draw;
}
