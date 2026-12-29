/** What the rock knew: the true tunnels, the size of the miss, and which mistake caused it. */
import { fit } from './canvas.js';
import { SOURCES } from './survey.js';
import { TALL, WIDE, clock, dug } from './dig.js';
import { blame } from './odds.js';

export const m1 = (v) => { const a = Math.abs(v); return a < 0.995 ? `${Math.round(a * 100)} cm` : `${a.toFixed(1)} m`; };
export const years = (days) => { const y = days / 365; return y < 1 ? `${Math.round(days)} days` : `${y.toFixed(1)} years`; };

/** Least rock between two galleries that never met, sampled every half metre. */
export function leastRock(w) {
  let best = { rock: Infinity };
  const walk = function* (segs) {
    for (const s of segs) {
      const n = Math.max(1, Math.ceil(Math.hypot(s.x1 - s.x0, s.y1 - s.y0) / 2));
      for (let i = 0; i <= n; i++) { const t = i / n; yield { x: s.x0 + (s.x1 - s.x0) * t, y: s.y0 + (s.y1 - s.y0) * t, z: s.z0 + (s.z1 - s.z0) * t, up: s.up, down: s.down }; }
    }
  };
  const S = [...walk(w.S.segs)];
  if (!S.length || !w.N.segs.length) return { rock: Math.hypot(w.S.x - w.N.x, w.S.y - w.N.y), x: w.mountain.L / 2, y: 0, z: w.N.z };
  for (const n of walk(w.N.segs)) for (const s of S) {
    const side = Math.max(0, Math.hypot(n.x - s.x, n.y - s.y) - WIDE);
    if (side >= best.rock) continue;
    const gap = Math.max(0, n.z - n.down - s.z - TALL - s.up, s.z - s.down - n.z - TALL - n.up), rock = Math.hypot(side, gap);
    if (rock < best.rock) best = { rock, side, gap, x: (n.x + s.x) / 2, y: (n.y + s.y) / 2, z: (n.z + s.z) / 2 };
  }
  return best;
}

export function verdict(w, gaveUp) {
  const m = w.met;
  if (m) {
    const step = m1(m.dz);
    return { title: 'They met.', text: `After ${years(clock(w))} and ${Math.round(dug(w)).toLocaleString('en')} m of digging, a pick went through. ${Math.abs(m.dz) < 0.1 ? 'The two floors are level with each other.' : `One floor is ${step} higher than the other.`}` };
  }
  const r = leastRock(w);
  const how = r.gap > r.side ? `one passed ${m1(r.gap)} above the other` : `${m1(r.rock)} of rock was left between them`;
  return { title: 'They never met.', text: `${gaveUp === 'time' ? 'Sixteen years were up. ' : ''}After ${Math.round(dug(w)).toLocaleString('en')} m of digging in ${years(clock(w))}, ${how} at the closest point.` };
}

export function blameList(mountain, plan, seed) {
  const { all, parts } = blame(mountain, plan, seed);
  const shown = parts.filter((p) => Math.abs(p.side) > 0.02 || Math.abs(p.up) > 0.02);
  const block = (key, plus, minus) => {
    const list = shown.filter((p) => Math.abs(p[key]) > 0.02).sort((a, b) => Math.abs(b[key]) - Math.abs(a[key]));
    const most = Math.max(...list.map((p) => Math.abs(p[key])), 0.01);
    return list.map((p) => {
      const width = (Math.abs(p[key]) / most) * 50, name = p.key === 'eye' && plan.hand ? (plan.runs > 1 ? 'Sighting, yours and theirs' : 'Your own eye') : SOURCES[p.key];
      return `<li><span>${name}</span><span class="bar"><i style="width:${width}%;left:${p[key] < 0 ? 50 - width : 50}%"></i></span><span class="num" title="${p[key] < 0 ? minus : plus}">${m1(p[key])}</span></li>`;
    }).join('');
  };
  return { all, side: block('side', 'east', 'west'), up: block('up', 'high', 'low') };
}

/** Plan and long section of the meeting place, at one true scale. */
export function insets(plan, section, w) {
  const c = w.met ?? leastRock(w), span = 54;
  const one = (canvas, pos, half, label) => {
    const { g, w: W, h: H } = fit(canvas), k = Math.min(W / span, H / 20);
    const X = (x) => W / 2 + (x - c.x) * k, Y = (v) => H / 2 - (v - pos(c)) * k;
    for (const [id, colour] of [['N', '#f0b84a'], ['S', '#e0694a']]) {
      g.fillStyle = g.strokeStyle = colour; 
      half(g, w[id].segs, X, Y, k);
    }
    g.fillStyle = '#a59f92'; g.font = '15px Neohellenic, sans-serif'; g.textBaseline = 'top';
    g.fillText(label, 10, 8); g.fillRect(10, H - 14, 5 * k, 2); g.textBaseline = 'bottom'; g.fillText('5 m', 10, H - 16);
    g.textAlign = 'right'; g.fillText('south →', W - 10, H - 10); g.textAlign = 'left';
  };
  one(plan, (p) => p.y, (g, segs, X, Y, k) => {
    // a gallery is as wide as it is tall, and its face stands half a width ahead of the men
    g.lineWidth = WIDE * k; g.lineCap = 'square'; g.lineJoin = 'miter'; g.beginPath();
    segs.forEach((s, i) => { if (!i) g.moveTo(X(s.x0), Y(s.y0)); g.lineTo(X(s.x1), Y(s.y1)); });
    g.stroke();
  }, 'From above');
  one(section, (p) => p.z + 0.9, (g, segs, X, Y) => {
    for (const s of segs) {
      const e = (s.x1 < s.x0 ? -1 : 1) * WIDE / 2;
      g.beginPath(); g.moveTo(X(s.x0 - e), Y(s.z0 - s.down)); g.lineTo(X(s.x1 + e), Y(s.z1 - s.down)); g.lineTo(X(s.x1 + e), Y(s.z1 + TALL + s.up)); g.lineTo(X(s.x0 - e), Y(s.z0 + TALL + s.up)); g.closePath(); g.fill();
    }
  }, 'From the side');
}
