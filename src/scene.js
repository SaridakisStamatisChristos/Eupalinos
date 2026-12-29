/** The mountain as a cut block of stone, drawn far to near on a plain canvas. It can turn, and it can turn to glass. */
import { css, fit, gestures } from './canvas.js';
import { POLES, route } from './survey.js';

const NX = 96, NY = 84, END = 250;

export class Scene {
  constructor(canvas) {
    this.canvas = canvas;
    this.yaw = -0.42; this.pitch = 0.5; this.glass = 0; this.grow = 1; this.world = null; this.near = 1;
    const redraw = () => this.draw();
    gestures(canvas, {
      drag: (dx, dy) => { this.yaw += dx * 0.006; this.pitch = Math.min(1.35, Math.max(0.08, this.pitch + dy * 0.005)); redraw(); },
      zoom: (k) => { this.near = Math.min(4, Math.max(0.8, this.near * k)); redraw(); },
    });
    canvas.tabIndex = 0;
    canvas.addEventListener('keydown', (e) => {
      const k = { ArrowLeft: [-0.1, 0], ArrowRight: [0.1, 0], ArrowUp: [0, 0.08], ArrowDown: [0, -0.08] }[e.key];
      if (!k) return;
      e.preventDefault(); this.yaw += k[0]; this.pitch = Math.min(1.35, Math.max(0.08, this.pitch + k[1])); redraw();
    });
  }

  load(mountain) {
    this.m = mountain; this.world = null; this.plan = null;
    const { L, height } = mountain;
    [this.west, this.wide] = mountain.terrain ? [-900, 1420] : [-760, 1400];
    this.xs = Float64Array.from({ length: NX + 1 }, (_, i) => -END + ((L + 2 * END) * i) / NX);
    this.ys = Float64Array.from({ length: NY + 1 }, (_, j) => this.west + (this.wide * j) / NY);
    this.z = new Float64Array((NX + 1) * (NY + 1));
    for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) this.z[j * (NX + 1) + i] = height(this.xs[i], this.ys[j]);
    this.low = Math.min(...this.z) - 25;
    this.tint = [];
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
      const a = this.z[j * (NX + 1) + i], dx = this.xs[1] - this.xs[0], dy = this.ys[1] - this.ys[0];
      const X = this.xs[i] + dx / 2, Y = this.ys[j] + dy / 2, r = 24;
      const gx = (height(X + r, Y) - height(X - r, Y)) / (2 * r), gy = (height(X, Y + r) - height(X, Y - r)) / (2 * r), n = Math.hypot(gx, gy, 1);
      const light = Math.max(0, (0.5 * gx + 0.55 * gy + 0.68) / n); // low sun in the south-west
      const slope = Math.min(1, Math.hypot(gx, gy) * 1.5), h = (a - this.low) / 230;
      const scrub = Math.max(0, Math.min(1, 1.15 - slope - h * 0.35 + 0.1 * Math.sin(i * 12.9 + j * 78.2)));
      const mix = (s, r) => Math.round((s * scrub + r * (1 - scrub)) * (0.42 + 0.78 * light));
      this.tint.push(`${mix(142, 214)},${mix(152, 211)},${mix(112, 196)}`);
    }
    this.level = this.contour(mountain.z0);
  }
  quad(i, j) { const w = NX + 1, k = j * w + i; return [this.z[k], this.z[k + 1], this.z[k + w], this.z[k + w + 1]]; }

  /** Pieces of the contour at one height, filed under the cell they cross. */
  contour(h) {
    const out = new Map();
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
      const [a, b, c, d] = this.quad(i, j), [x0, x1, y0, y1] = [this.xs[i], this.xs[i + 1], this.ys[j], this.ys[j + 1]], pts = [];
      const cut = (p, q, x, y, X, Y) => { if ((p < h) !== (q < h)) { const t = (h - p) / (q - p); pts.push([x + (X - x) * t, y + (Y - y) * t, h + 1]); } };
      cut(a, b, x0, y0, x1, y0); cut(b, d, x1, y0, x1, y1); cut(c, d, x0, y1, x1, y1); cut(a, c, x0, y0, x0, y1);
      if (pts.length >= 2) out.set(j * NX + i, pts.slice(0, 2));
    }
    return out;
  }

  showPlan(plan) {
    this.plan = plan;
    const m = this.m, pts = [], lift = [];
    if (plan.way === 'over') {
      const up = POLES[plan.pole].up, xs = [0, ...plan.poles, m.L];
      xs.forEach((x) => { pts.push([x, 0, m.height(x, 0) + up]); lift.push([[x, 0, m.height(x, 0)], [x, 0, m.height(x, 0) + up * 2.2]]); });
    } else for (const [x, y] of route(m, plan.pillar).points) pts.push([x, y, m.z0 + 4]);
    // fine pieces, filed by cell, so the hill hides what lies behind it
    this.trace = new Map(); this.posts = lift;
    const total = pts.length - 1;
    for (let k = 0; k < total; k++) {
      const [p, q] = [pts[k], pts[k + 1]], n = Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 9);
      for (let i = 0; i < n; i++) {
        const at = (t) => p.map((v, a) => v + (q[a] - v) * t), a = at(i / n), b = at((i + 1) / n), c = this.cell(a[0], a[1]);
        if (!this.trace.has(c)) this.trace.set(c, []);
        this.trace.get(c).push([(k + i / n) / total, a, b]);
      }
    }
    this.draw();
  }
  cell(x, y) {
    const i = Math.min(NX - 1, Math.max(0, Math.floor(((x + END) / (this.m.L + 2 * END)) * NX)));
    const j = Math.min(NY - 1, Math.max(0, Math.floor(((y - this.west) / this.wide) * NY)));
    return j * NX + i;
  }

  project(w, h) {
    const cy = Math.cos(this.yaw), sy = Math.sin(this.yaw), cp = Math.cos(this.pitch), sp = Math.sin(this.pitch);
    const L = this.m.L, my = (this.west + this.wide / 2) * 0.6, far = 3200, size = Math.min(w / (L + 1.7 * END), h / 640) * this.near;
    return (x, y, z) => {
      const X = x - L / 2, Y = y - my, Z = z - this.m.z0 - 45, sx = X * cy - Y * sy, depth = X * sy + Y * cy;
      const k = (size * far) / (far + depth * cp - Z * sp);
      return [w / 2 + sx * k, h * 0.54 - (Z * cp + depth * sp) * k];
    };
  }

  draw() {
    if (!this.m || !this.canvas.clientWidth) return;
    const { g, w, h } = fit(this.canvas), at = this.project(w, h), a = 1 - 0.8 * this.glass;
    const line = (p, q) => { const s = at(...p), t = at(...q); g.beginPath(); g.moveTo(...s); g.lineTo(...t); g.stroke(); };
    const P = new Array((NX + 1) * (NY + 1));
    for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) P[j * (NX + 1) + i] = at(this.xs[i], this.ys[j], this.z[j * (NX + 1) + i]);
    const ink = css('--ink'), red = css('--miltos');
    if (this.glass > 0) this.tunnels(g, at, Math.min(1, this.glass * 1.4));
    // depth grows with x·sin + y·cos: walk both axes from the far end
    const dx = Math.sin(this.yaw) > 0 ? -1 : 1, dy = Math.cos(this.yaw) > 0 ? -1 : 1;
    g.lineWidth = 0.8; g.lineJoin = 'round';
    for (let jj = 0; jj < NY; jj++) {
      const j = dy < 0 ? NY - 1 - jj : jj;
      for (let ii = 0; ii < NX; ii++) {
        const i = dx < 0 ? NX - 1 - ii : ii, k = j * (NX + 1) + i, id = j * NX + i;
        const [p, q, r, s] = [P[k], P[k + 1], P[k + NX + 2], P[k + NX + 1]];
        g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]); g.lineTo(r[0], r[1]); g.lineTo(s[0], s[1]); g.closePath();
        g.fillStyle = `rgba(${this.tint[id]},${a})`; g.fill();
        if (a > 0.98) { g.strokeStyle = g.fillStyle; g.stroke(); }
        const c = this.level.get(id);
        if (c) { g.globalAlpha = 0.45; g.strokeStyle = ink; line(c[0], c[1]); g.globalAlpha = 1; }
        const t = this.trace?.get(id);
        if (t) { g.strokeStyle = red; g.lineWidth = 2.6; g.globalAlpha = 1 - 0.6 * this.glass; for (const [f, u, v] of t) if (f <= this.grow) line(u, v); g.lineWidth = 0.8; g.globalAlpha = 1; }
      }
    }
    this.walls(g, at, dx, dy, a);
    if (this.plan?.way === 'over' && this.posts) {
      g.strokeStyle = ink; g.lineWidth = 2; g.globalAlpha = 1 - 0.7 * this.glass;
      this.posts.forEach(([p, q], k) => { if (k / (this.posts.length - 1) <= this.grow + 0.001) line(p, q); });
      g.globalAlpha = 1;
    }
    if (this.glass > 0) this.tunnels(g, at, 0.55 * this.glass);
    g.font = '700 16px Neohellenic, sans-serif'; g.textBaseline = 'bottom';
    for (const [x, text] of [[0, 'North mouth'], [this.m.L, 'South mouth']]) {
      const p = at(x, 0, this.m.z0);
      g.fillStyle = '#14181d'; g.beginPath(); g.arc(p[0], p[1], 5, 0, 7); g.fill();
      const tw = g.measureText(text).width, X = Math.min(w - tw - 8, Math.max(8, p[0] - tw / 2)), Y = p[1] + 27;
      g.lineWidth = 4; g.strokeStyle = 'rgba(232,237,234,0.85)'; g.strokeText(text, X, Y); g.fillStyle = '#17282b'; g.fillText(text, X, Y);
    }
  }
  walls(g, at, dx, dy, a) {
    const side = (pts, shade) => {
      g.beginPath();
      pts.forEach(([x, y, z], i) => { const p = at(x, y, z); if (i) g.lineTo(...p); else g.moveTo(...p); });
      const [p, q] = [pts[pts.length - 1], pts[0]];
      g.lineTo(...at(p[0], p[1], this.low)); g.lineTo(...at(q[0], q[1], this.low)); g.closePath();
      g.fillStyle = `rgba(${shade},${a})`; g.fill();
    };
    const j = dy < 0 ? 0 : NY, i = dx < 0 ? 0 : NX, w = NX + 1;
    side(Array.from(this.xs, (x, k) => [x, this.ys[j], this.z[j * w + k]]), '128,132,120');
    side(Array.from(this.ys, (y, k) => [this.xs[i], y, this.z[k * w + i]]), '104,110,102');
  }
  tunnels(g, at, alpha) {
    if (!this.world) return;
    g.save(); g.lineCap = 'round'; g.lineJoin = 'round'; g.globalAlpha = alpha;
    for (const id of ['N', 'S']) {
      const segs = this.world[id].segs;
      if (!segs.length) continue;
      for (const [width, colour] of [[7, '#14181d'], [3.4, id === 'N' ? '#f0b84a' : '#e0694a']]) {
        g.strokeStyle = colour; g.lineWidth = width; g.beginPath();
        g.moveTo(...at(segs[0].x0, segs[0].y0, segs[0].z0));
        for (const s of segs) g.lineTo(...at(s.x1, s.y1, s.z1));
        g.stroke();
      }
    }
    const m = this.world.met;
    if (m) { const p = at(m.x, m.y, m.z); g.strokeStyle = '#14181d'; g.lineWidth = 2.5; g.beginPath(); g.arc(p[0], p[1], 13, 0, 7); g.stroke(); }
    g.restore();
  }
}
