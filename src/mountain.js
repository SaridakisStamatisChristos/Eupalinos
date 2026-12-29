/**
 * The mountain. x runs along the true line from the north mouth (0) to the south mouth (L), y is metres east of it,
 * heights are metres above the sea. "Samos" is the real Mount Kastro once `useGround` has been given its terrain, and a
 * hill shaped from published figures until then. Any other name grows a mountain of its own.
 */
import { stream } from './rng.js';

export const SAMOS = 'Samos';

let ground = null;
/** The real terrain, cut and turned by scripts/terrain.mjs. Returns whether it was fit to use. */
export function useGround(data) {
  const ok = data && data.cols > 3 && data.rows > 3 && data.step > 0 && Array.isArray(data.heights)
    && data.heights.length === data.cols * data.rows && data.heights.every(Number.isFinite);
  ground = ok ? data : null;
  return !!ok;
}
/** Smooth height between the posts (Catmull-Rom), held level beyond the edge. */
function sample({ step, x0, y0, cols, rows, heights }, x, y) {
  const u = Math.min(cols - 1, Math.max(0, (x - x0) / step)), v = Math.min(rows - 1, Math.max(0, (y - y0) / step));
  const i = Math.min(cols - 2, Math.floor(u)), j = Math.min(rows - 2, Math.floor(v));
  const post = (a, b) => heights[Math.min(rows - 1, Math.max(0, b)) * cols + Math.min(cols - 1, Math.max(0, a))];
  const curve = (a, b, c, d, t) => b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
  const row = (b) => curve(post(i - 1, b), post(i, b), post(i + 1, b), post(i + 2, b), u - i);
  return curve(row(j - 1), row(j), row(j + 1), row(j + 2), v - j) / 10;
}

function lattice(seed) {
  const r = stream(seed, 'lattice');
  const v = Float64Array.from({ length: 1024 }, () => r.next() * 2 - 1);
  const at = (i, j) => v[(Math.imul(i, 73856093) ^ Math.imul(j, 19349663)) & 1023];
  const ease = (t) => t * t * t * (t * (t * 6 - 15) + 10);
  return (x, y) => {
    const i = Math.floor(x), j = Math.floor(y), u = ease(x - i), w = ease(y - j);
    const top = at(i, j) + (at(i + 1, j) - at(i, j)) * u;
    const low = at(i, j + 1) + (at(i + 1, j + 1) - at(i, j + 1)) * u;
    return top + (low - top) * w;
  };
}

export function cleanName(name) {
  const n = String(name ?? '').normalize('NFC').replace(/[^\p{L}\p{N} '’.-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 40);
  return !n || n.toLowerCase() === 'samos' || n.toLowerCase() === 'σάμος' ? SAMOS : n;
}

export function makeMountain(given) {
  const name = cleanName(given);
  const real = name === SAMOS;
  const r = stream(name.toLowerCase(), 'shape');
  const L = real ? 1036 : Math.round(r.between(760, 1300));
  const z0 = real ? 55 : Math.round(r.between(40, 120));
  const cx = real ? 605 : L * r.between(0.38, 0.62);
  const cy = real ? 90 : r.between(-110, 130);
  const rise = real ? 192 : r.between(120, 260);
  const foot = z0 - (real ? 20 : r.between(14, 28));
  const west = real ? 780 : r.between(560, 820), east = real ? 900 : r.between(700, 950);
  const grid = (real ? 27 : r.between(12, 40)) * Math.PI / 180;
  const n1 = lattice(name + 'a'), n2 = lattice(name + 'b'), n3 = lattice(name + 'c');
  // how far out the hill's foot must lie for its flank to pass through a mouth
  const reach = Math.sqrt(1 - Math.sqrt((z0 - foot) / rise));
  const north = cx / reach, south = (L - cx) / reach;

  const raw = (x, y) => {
    const dx = (x - cx) / (x < cx ? north : south), dy = (y - cy) / (y < cy ? west : east);
    const warp = 1 + 0.1 * n1(x / 310 + 9, y / 310);
    const u2 = (dx * dx + dy * dy) * warp;
    const dome = u2 < 1 ? (1 - u2) * (1 - u2) : 0;
    const flank = 4 * dome * (1 - dome); // ravines cut the flanks, not the top or the plain
    const cut = n2(x / 170, y / 170), gully = Math.sqrt(cut * cut + 0.006) - 0.03;
    return foot + rise * dome + 9 * n1(x / 190, y / 190) + 3.5 * n3(x / 65, y / 65) - 22 * flank * (0.35 - Math.min(0.35, gully)) / 0.35;
  };
  const dn = z0 - raw(0, 0), ds = z0 - raw(L, 0);
  const land = real ? ground : null;
  // the mouths are cut into the slope: bring the ground there down to the known height, and leave the rest alone
  const cutN = land ? z0 - sample(land, 0, 0) : 0, cutS = land ? z0 - sample(land, L, 0) : 0;
  const near = (x, y) => Math.exp(-(x * x + y * y) / 3600);
  const height = land ? (x, y) => sample(land, x, y) + cutN * near(x, y) + cutS * near(x - L, y) : (x, y) => {
    const t = Math.min(1, Math.max(0, x / L));
    return raw(x, y) + dn + (ds - dn) * t;
  };

  // Bad ground: mud and broken rock. Kastro's north heading left its line somewhere between 244 and 273 m in, and came back beyond 400.
  const mud = [];
  if (real) mud.push({ x: 332, y: 3, a: 72, b: 13 });
  else {
    const h = stream(name.toLowerCase(), 'mud');
    const count = 1 + Math.floor(h.next() * 2.4);
    for (let i = 0; i < count; i++) {
      const side = h.next() < 0.5;
      mud.push({ x: L * (side ? h.between(0.14, 0.4) : h.between(0.6, 0.86)), y: h.normal() * 7, a: h.between(22, 60), b: h.between(8, 15) });
    }
  }
  return { name, real, terrain: !!land, L, z0, grid, height, mud, ear: real ? 12 : Math.round(r.between(9, 15)), top: { x: cx, y: cy } };
}

export const inMud = (mountain, x, y) =>
  mountain.mud.findIndex((m) => ((x - m.x) / m.a) ** 2 + ((y - m.y) / m.b) ** 2 < 1);

/** Does the straight line between two pole tops clear the ground on the way? */
export function sees(mountain, x0, x1, up0, up1) {
  const a = mountain.height(x0, 0) + up0, b = mountain.height(x1, 0) + up1;
  const n = Math.max(2, Math.ceil(Math.abs(x1 - x0) / 5));
  for (let i = 1; i < n; i++) {
    const t = i / n;
    if (a + (b - a) * t < mountain.height(x0 + (x1 - x0) * t, 0)) return false;
  }
  return true;
}

/** The fewest poles that carry a line over the mountain, each in sight of the next. */
export function fewestPoles(mountain, up) {
  const step = 14, xs = [0];
  for (let x = step; x < mountain.L - step / 2; x += step) xs.push(x);
  xs.push(mountain.L);
  const from = xs.map(() => -1), hops = xs.map(() => Infinity);
  hops[0] = 0;
  // the cost favours few poles, then evenly long sights
  for (let i = 0; i < xs.length; i++) {
    for (let j = i + 1; j < xs.length; j++) {
      const d = (xs[j] - xs[i]) / mountain.L;
      const c = hops[i] + 1 + d * d;
      if (c < hops[j] && (j === i + 1 || sees(mountain, xs[i], xs[j], up, up))) { hops[j] = c; from[j] = i; }
    }
  }
  const out = [];
  for (let k = from[xs.length - 1]; k > 0; k = from[k]) out.unshift(xs[k]);
  return out;
}

/**
 * Hero's route: right-angled legs round the side of the mountain, staying near the height of the mouths.
 * Shortest path over (cell, direction), where a corner costs length and so does leaving the level.
 */
export function routeRound(mountain, pillar) {
  const { L, z0, grid, height } = mountain;
  const cell = 14, c = Math.cos(grid), s = Math.sin(grid);
  const toGrid = (x, y) => [(x * c + y * s) / cell, (-x * s + y * c) / cell];
  const toWorld = (i, j) => [(i * c - j * s) * cell, (i * s + j * c) * cell];
  const corners = [[-260, -900], [L + 260, -900], [-260, 950], [L + 260, 950]].map(([x, y]) => toGrid(x, y));
  const i0 = Math.floor(Math.min(...corners.map((p) => p[0]))), i1 = Math.ceil(Math.max(...corners.map((p) => p[0])));
  const j0 = Math.floor(Math.min(...corners.map((p) => p[1]))), j1 = Math.ceil(Math.max(...corners.map((p) => p[1])));
  const w = i1 - i0 + 1, h = j1 - j0 + 1;
  const goal = toGrid(L, 0).map(Math.round);
  const cost = new Float64Array(w * h).fill(-1);
  const price = (i, j) => {
    const k = (j - j0) * w + i - i0;
    if (cost[k] < 0) {
      const [x, y] = toWorld(i, j);
      const off = Math.abs(height(x, y) - z0) / pillar;
      cost[k] = x < -260 || x > L + 260 || y < -900 || y > 950 ? 1e6 : cell * (1 + 0.25 * off + (off > 1 ? 14 * (off - 1) : 0));
    }
    return cost[k];
  };
  const DI = [1, 0, -1, 0], DJ = [0, 1, 0, -1], corner = 70;
  const best = new Float64Array(w * h * 4).fill(Infinity), back = new Int32Array(w * h * 4).fill(-1);
  const heap = [], keys = [];
  const push = (k, v) => {
    let n = heap.length; heap.push(k); keys.push(v);
    while (n > 0) { const p = (n - 1) >> 1; if (keys[p] <= v) break; heap[n] = heap[p]; keys[n] = keys[p]; n = p; }
    heap[n] = k; keys[n] = v;
  };
  const pop = () => {
    const k = heap[0], v = keys[0], lk = heap.pop(), lv = keys.pop();
    const n = heap.length;
    if (n) {
      let p = 0;
      for (;;) {
        let q = 2 * p + 1;
        if (q >= n) break;
        if (q + 1 < n && keys[q + 1] < keys[q]) q++;
        if (keys[q] >= lv) break;
        heap[p] = heap[q]; keys[p] = keys[q]; p = q;
      }
      heap[p] = lk; keys[p] = lv;
    }
    return [k, v];
  };
  const id = (i, j, d) => ((j - j0) * w + i - i0) * 4 + d;
  for (let d = 0; d < 4; d++) { best[id(0, 0, d)] = 0; push(id(0, 0, d), 0); }
  let end = -1;
  while (heap.length) {
    const [k, v] = pop();
    if (v > best[k]) continue;
    const d = k & 3, at = k >> 2, i = (at % w) + i0, j = Math.floor(at / w) + j0;
    if (i === goal[0] && j === goal[1]) { end = k; break; }
    for (const e of [d, (d + 1) & 3, (d + 3) & 3]) {
      const a = i + DI[e], b = j + DJ[e];
      if (a < i0 || a > i1 || b < j0 || b > j1) continue;
      const nv = v + price(a, b) + (e === d ? 0 : corner), nk = id(a, b, e);
      if (nv < best[nk]) { best[nk] = nv; back[nk] = k; push(nk, nv); }
    }
  }
  const dirs = [];
  let climb = 0;
  for (let k = end; back[k] >= 0; k = back[k]) {
    dirs.unshift(k & 3);
    const at = k >> 2, [x, y] = toWorld((at % w) + i0, Math.floor(at / w) + j0);
    climb += Math.abs(height(x, y) - z0) * cell;
  }
  const legs = [];
  for (const d of dirs) {
    if (legs.length && legs[legs.length - 1].d === d) legs[legs.length - 1].len += cell;
    else legs.push({ d, len: cell });
  }
  // the cells miss the south mouth by a few metres: let the last leg each way take that up
  const [gx, gy] = [L * c, -L * s];
  let sx = 0, sy = 0;
  for (const l of legs) { sx += DI[l.d] * l.len; sy += DJ[l.d] * l.len; }
  const take = (axis, miss) => {
    for (let k = legs.length - 1; k >= 0; k--) if ((legs[k].d & 1) === axis) { legs[k].len += miss * (axis ? DJ : DI)[legs[k].d]; return; }
  };
  take(0, gx - sx); take(1, gy - sy);
  let a = 0, b = 0;
  const points = [[0, 0]];
  for (const l of legs) {
    l.angle = grid + (l.d * Math.PI) / 2;
    a += Math.cos(l.angle) * l.len; b += Math.sin(l.angle) * l.len;
    points.push([a, b]);
  }
  return { legs, points, length: legs.reduce((t, l) => t + l.len, 0), corners: legs.length - 1, climb: climb / (dirs.length * cell) };
}
