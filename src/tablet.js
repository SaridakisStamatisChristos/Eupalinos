/** The notebook: where each crew believes it is, and nothing else. */
import { css, fit, gestures } from './canvas.js';
import { LETTER, other } from './dig.js';

// painted letters for the twenty-odd stations of a heading
const LETTERS = 'ΑΒΓΔΕϜΖΗΘΙΚΛΜΝΞΟΠϘΡΣΤΥΦΧΨΩ';

export class Tablet {
  constructor(canvas, strip, pick) {
    this.canvas = canvas; this.strip = strip; this.scale = 3; this.c = { x: 0, y: 0 }; this.game = null; this.target = null; this.tip = null;
    const redraw = () => this.draw();
    gestures(canvas, {
      drag: (dx, dy) => { this.c.x -= dx / this.scale; this.c.y += dy / this.scale; redraw(); },
      zoom: (k, p) => { const a = this.toWorld(p); this.zoom(k); const b = this.toWorld(p); this.c.x += a.x - b.x; this.c.y += a.y - b.y; redraw(); },
      tap: (p) => { const q = this.toWorld(p); pick(Math.round(q.x * 10) / 10, Math.round(q.y * 10) / 10); },
    });
  }
  zoom(k) { this.scale = Math.min(14, Math.max(0.3, this.scale * k)); }
  toWorld(p) { return { x: this.c.x + (p.x - this.canvas.clientWidth / 2) / this.scale, y: this.c.y - (p.y - (this.canvas.clientHeight - 58) / 2) / this.scale }; }
  fitBoth() {
    const { N, S } = this.game.w;
    this.c = { x: (N.bel.x + S.bel.x) / 2, y: (N.bel.y + S.bel.y) / 2 };
    this.scale = Math.min(6, Math.max(0.3, (this.canvas.clientWidth * 0.84) / (Math.abs(N.bel.x - S.bel.x) + 1)));
  }
  focus(crew) { this.c = { x: crew.bel.x, y: crew.bel.y }; }

  draw() {
    const G = this.game;
    if (!G || !this.canvas.clientWidth) return;
    const { g, w, h } = fit(this.canvas), k = this.scale, H = h - 58, L = G.w.mountain.L;
    const X = (x) => w / 2 + (x - this.c.x) * k, Y = (y) => H / 2 - (y - this.c.y) * k;
    const lamp = css('--lamp'), red = css('--miltos'), soft = css('--soft'), ink = css('--ink'), rule = css('--line');
    const step = k > 5 ? 5 : k > 1.6 ? 10 : 50, a = this.toWorld({ x: 0, y: H }), b = this.toWorld({ x: w, y: 0 });
    g.strokeStyle = rule; g.lineWidth = 1; g.globalAlpha = 0.55; g.beginPath();
    for (let x = Math.ceil(a.x / step) * step; x <= b.x; x += step) { g.moveTo(X(x), 0); g.lineTo(X(x), H); }
    for (let y = Math.ceil(a.y / step) * step; y <= b.y; y += step) { g.moveTo(0, Y(y)); g.lineTo(w, Y(y)); }
    g.stroke(); g.globalAlpha = 1;
    g.strokeStyle = red; g.lineWidth = 1.5; g.setLineDash([9, 7]); g.beginPath(); g.moveTo(X(0), Y(0)); g.lineTo(X(L), Y(0)); g.moveTo(X(L / 2), Y(9)); g.lineTo(X(L / 2), Y(-9)); g.stroke(); g.setLineDash([]);

    const me = G.w[G.sel], far = G.w[other(G.sel)];
    if (G.cloud && G.dots) {
      g.fillStyle = css('--good');
      for (const [x, y, , weight] of G.dots) if (weight > 0.02) { g.globalAlpha = 0.12 + 0.5 * weight; g.fillRect(X(x) - 1.4, Y(y) - 1.4, 2.8, 2.8); }
      g.globalAlpha = 1;
    }
    for (const s of G.sounds) {
      if (s.crew !== G.sel) continue;
      const R = G.w.mountain.ear * k;
      g.strokeStyle = g.fillStyle = s.heard ? lamp : soft; g.lineWidth = 1.2;
      if (s.heard) {
        const mid = -(s.head + s.bearing), half = 0.12 + 0.24 * (1 - s.loud), r = R * Math.max(0.35, 1.15 - s.loud);
        g.globalAlpha = 0.25; g.beginPath(); g.moveTo(X(s.x), Y(s.y)); g.arc(X(s.x), Y(s.y), r, mid - half, mid + half); g.closePath(); g.fill(); g.globalAlpha = 1; g.stroke();
      } else { g.setLineDash([2, 5]); g.beginPath(); g.arc(X(s.x), Y(s.y), R, 0, 7); g.stroke(); g.setLineDash([]); }
    }
    for (const crew of [far, me]) {
      const mine = crew === me, trail = [...crew.bel.trail, this.tip?.id === crew.id ? this.tip.at : [crew.bel.x, crew.bel.y]];
      g.lineJoin = 'miter'; g.lineCap = 'butt'; g.beginPath();
      trail.forEach(([x, y], i) => (i ? g.lineTo(X(x), Y(y)) : g.moveTo(X(x), Y(y))));
      g.strokeStyle = mine ? lamp : soft; g.globalAlpha = mine ? 1 : 0.6; g.lineWidth = Math.max(3, 1.8 * k); g.stroke(); g.globalAlpha = 1;
      if (mine) {
        g.fillStyle = red; g.font = '700 16px Neohellenic, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'bottom';
        let run = 0, n = 0, next = LETTER;
        for (let i = 1; i < trail.length; i++) {
          const [p, q] = [trail[i - 1], trail[i]], len = Math.hypot(q[0] - p[0], q[1] - p[1]);
          while (next <= run + len) { const t = (next - run) / len, x = X(p[0] + (q[0] - p[0]) * t); if (k > 0.8) g.fillText(LETTERS[n % LETTERS.length], x, Y(p[1] + (q[1] - p[1]) * t) - Math.max(5, k + 3)); n++; next += LETTER; }
          run += len;
        }
      }
      const tip = trail[trail.length - 1], fx = X(tip[0]), fy = Y(tip[1]);
      if (mine) { const glow = g.createRadialGradient(fx, fy, 0, fx, fy, 46); glow.addColorStop(0, 'rgba(240,184,74,0.45)'); glow.addColorStop(1, 'rgba(240,184,74,0)'); g.fillStyle = glow; g.fillRect(fx - 46, fy - 46, 92, 92); }
      g.fillStyle = mine ? '#fff3d0' : soft; g.beginPath(); g.arc(fx, fy, mine ? 5 : 4, 0, 7); g.fill();
      if (!mine) { g.font = '15px Neohellenic, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'top'; g.fillStyle = soft; g.fillText(`${crew.id === 'N' ? 'north' : 'south'} crew, by the notes`, fx > -20 && fx < w + 20 ? Math.min(w - 86, Math.max(86, fx)) : fx, fy + 10); }
    }
    if (this.target) {
      const [tx, ty] = this.target;
      g.strokeStyle = ink; g.lineWidth = 2; g.setLineDash([4, 5]); g.beginPath(); g.moveTo(X(me.bel.x), Y(me.bel.y)); g.lineTo(X(tx), Y(ty)); g.stroke(); g.setLineDash([]);
      g.beginPath(); g.moveTo(X(tx) - 7, Y(ty) - 7); g.lineTo(X(tx) + 7, Y(ty) + 7); g.moveTo(X(tx) - 7, Y(ty) + 7); g.lineTo(X(tx) + 7, Y(ty) - 7); g.stroke();
    }
    g.fillStyle = soft; g.font = '15px Neohellenic, sans-serif'; g.textBaseline = 'top'; g.textAlign = 'left';
    const bar = step * k; g.fillText(`${step} m squares`, 14, 12); g.fillRect(14, 32, Math.min(bar, 120), 2);
    g.fillText('west ↓  ↑ east', 14, 40);
    this.drawStrip(lamp, soft);
  }
  drawStrip(lamp, soft) {
    const G = this.game, m = G.w.mountain, { g, w, h } = fit(this.strip), X = (x) => 10 + (x / m.L) * (w - 20);
    g.fillStyle = css('--sheet'); g.fillRect(0, 0, w, h);
    const top = Math.max(...Array.from({ length: 100 }, (_, i) => m.height((i * m.L) / 99, 0)));
    g.beginPath(); g.moveTo(X(0), h);
    for (let i = 0; i <= 120; i++) g.lineTo(X((i * m.L) / 120), h - 12 - ((m.height((i * m.L) / 120, 0) - m.z0) / (top - m.z0)) * (h - 20));
    g.lineTo(X(m.L), h); g.closePath(); g.fillStyle = css('--line'); g.fill();
    for (const c of [G.w.N, G.w.S]) {
      const from = X(c.id === 'N' ? 0 : m.L), to = X(this.tip?.id === c.id ? this.tip.at[0] : c.bel.x);
      g.fillStyle = c.id === G.sel ? lamp : soft; g.fillRect(Math.min(from, to), h - 13, Math.max(1, Math.abs(to - from)), 4);
    }
  }
}
