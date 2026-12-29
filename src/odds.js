/** Many surveyors with the same plan, each with luck of their own. */
import { stream } from './rng.js';
import { ALL, SOURCES, only, survey } from './survey.js';
import { FLOOR, NET, ROOF, digTo, newCrew, obey, other, shape, startDig, touch, wrap } from './dig.js';

/** Sideways and vertical gap if both crews simply dug straight to the middle. */
export function straightGap(mountain, plan, seed, on = ALL) {
  const w = startDig(mountain, plan, seed, on), mid = mountain.L / 2;
  digTo(w, 'N', mid, 0, { mud: false }); const n = { ...w.N };
  const v = startDig(mountain, plan, seed, on);
  digTo(v, 'S', mid, 0, { mud: false }); const s = v.S;
  return { side: n.y - s.y, up: n.z - s.z, along: n.x - s.x };
}

/** Which mistake moved the two faces apart, and by how much. The parts add up to the whole. */
export function blame(mountain, plan, seed) {
  const all = straightGap(mountain, plan, seed);
  const parts = Object.keys(SOURCES).map((key) => ({ key, ...straightGap(mountain, plan, seed, only(key)) }));
  return { all, parts };
}

export function tryStyle(mountain, plan, seed, style) {
  const w = startDig(mountain, plan, seed), L = mountain.L, mid = L / 2, o = { mud: false };
  if (style === 'hook') {
    digTo(w, 'N', mid - 16, 0, o);
    shape(w, 'N', ROOF, 0);
    digTo(w, 'N', mid - 6, NET / 2, o); digTo(w, 'N', mid, NET / 2, o); digTo(w, 'N', mid, -NET / 2, o);
    digTo(w, 'S', mid + 12, 0, o); w.S.hollow = true;
    shape(w, 'S', 0, FLOOR);
    digTo(w, 'S', mid - 8, 0, o);
  } else {
    digTo(w, 'N', mid + 8, 0, o); w.S.hollow = true;
    digTo(w, 'S', mid - 8, 0, o);
  }
  return !!w.met;
}

export function odds(mountain, plan, n = 600, salt = 'odds') {
  let straight = 0, hooked = 0, heard = 0;
  const sides = new Float64Array(n), ups = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const seed = `${salt}#${i}`;
    if (tryStyle(mountain, plan, seed, 'straight')) straight++;
    if (tryStyle(mountain, plan, seed, 'hook')) hooked++;
    const g = straightGap(mountain, plan, seed);
    sides[i] = g.side; ups[i] = g.up;
    if (Math.hypot(g.side, g.up, g.along) < mountain.ear) heard++;
  }
  const spread = (a) => Math.sqrt(a.reduce((t, v) => t + v * v, 0) / n);
  return { n, straight: straight / n, hooked: hooked / n, heard: heard / n, sides, ups, side: spread(sides), up: spread(ups) };
}

/**
 * Where could the other crew be? A cloud of surveyors who gave the same orders. Those whose tunnels would already
 * have met, or who would have heard something you did not, lose weight.
 */
export class Cloud {
  constructor(mountain, plan, n = 1200) {
    this.mountain = mountain;
    this.w = Array.from({ length: n }, (_, i) => {
      const seed = `cloud#${i}`, s = survey(mountain, plan, seed), r = stream(seed, 'dig');
      return { mountain, met: null, weight: 1, N: newCrew('N', mountain.L, s.north, mountain.z0, r, ALL), S: newCrew('S', mountain.L, Math.PI + s.south, mountain.z0 + s.rise, r, ALL) };
    });
  }
  /** `real` is what happened to the true crew: only things the player was told. */
  after(order, real, believed) {
    const [id, what] = order, R = this.mountain.ear;
    for (const p of this.w) {
      if (what === 'go' && real.len > 0) {
        const before = { x: p[id].x, y: p[id].y, z: p[id].z };
        p.met = null;
        const quiet = p[id].hollow; p[id].hollow = true;
        const others = p[other(id)].segs;
        p[other(id)].segs = [];
        digTo(p, id, believed[0], believed[1], { mud: false });
        p[other(id)].segs = others; p[id].hollow = quiet;
        const c = p[id], hit = touch({ x0: before.x, y0: before.y, z0: before.z, x1: c.x, y1: c.y, z1: c.z, up: c.up, down: c.down }, others);
        const said = real.kind === 'met' || real.kind === 'hollow' ? 1 : 0;
        if (!!hit !== !!said && !(p.known && !said)) p.weight *= 0.02;
        if (said) p.known = true;
      } else if (what === 'cut') { obey({ ...p, met: null }, order); }
      else if (what === 'hear') {
        const c = p[id], f = p[other(id)], flat = Math.hypot(f.x - c.x, f.y - c.y), d = Math.hypot(flat, f.z - c.z);
        const pHear = 1 / (1 + Math.exp((d - R) / (0.05 * R)));
        if (real.kind === 'silence') p.weight *= Math.max(0.001, 1 - pHear);
        else {
          const sb = ((6 + (12 * d) / R) * Math.PI) / 180;
          const db = wrap(Math.atan2(f.y - c.y, f.x - c.x) - c.head - real.bearing) / sb, dl = (1 - d / R - real.loud) / 0.1;
          p.weight *= Math.max(1e-6, pHear * Math.exp(-0.5 * (db * db + dl * dl)) / sb);
        }
      }
    }
    const top = Math.max(...this.w.map((p) => p.weight));
    for (const p of this.w) p.weight /= top;
  }
  /** The other face as seen from `id`'s own notebook: [x, y, z, weight]. */
  seen(id) {
    return this.w.map((p) => {
      const c = p[id], f = p[other(id)], a = c.bel.head - c.head, dx = f.x - c.x, dy = f.y - c.y;
      return [c.bel.x + dx * Math.cos(a) - dy * Math.sin(a), c.bel.y + dx * Math.sin(a) + dy * Math.cos(a), f.z - c.z, p.weight];
    });
  }
}
