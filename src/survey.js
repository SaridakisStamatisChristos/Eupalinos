/**
 * The survey: two ways to carry a direction from one mouth to the other, and one job of levelling.
 * Everything here is geometry plus named errors. Constants are explained in docs/MODEL.md.
 */
import { stream } from './rng.js';
import { fewestPoles, routeRound, sees } from './mountain.js';

const DEG = Math.PI / 180;
export const DAYS = 120;

export const POLES = {
  rod: { name: 'Hand rods', up: 2.5, plumb: 0.05, days: 1 },
  mast: { name: 'Masts', up: 6, plumb: 0.08, days: 3 },
  tower: { name: 'Towers', up: 12, plumb: 0.14, days: 8 },
};
export const PILLARS = {
  low: { name: '3 m pillars', up: 3, note: 'hugs the hillside, many corners' },
  mid: { name: '7 m pillars', up: 7, note: 'cuts some corners' },
  high: { name: '14 m scaffolds', up: 14, note: 'long legs, slow to build' },
};
export const LEVELS = {
  frame: { name: 'A-frame and plumb line', span: 4, sigma: 0.008, bias: 0.0015, perDay: 90 },
  trough: { name: 'Water trough', span: 6, sigma: 0.004, bias: 0.0004, perDay: 18 },
};
export const EYE = 0.0035; // radians, one alignment of three marks, at short range
export const CORNER = 0.16 * DEG, SQUARE = 0.1 * DEG, ROPE = 0.004;
export const LEAD = 0.003; // radians, carrying the outside line into the gallery

export const SOURCES = {
  eye: 'Sighting by eye',
  plumb: 'Poles off plumb',
  corner: 'Right angles set out by hand',
  square: 'A square that is not square',
  rope: 'Rope lengths',
  lead: 'Carrying the line underground',
  level: 'Level readings',
  tilt: 'A level that leans',
  floor: 'Floors that drift',
};

export function defaultPlan(mountain) {
  return { way: 'over', pole: 'mast', poles: fewestPoles(mountain, POLES.mast.up), runs: 1, pillar: 'mid', level: 'frame', levels: 1, hand: null };
}

const cache = new WeakMap();
export function route(mountain, pillar) {
  if (!cache.has(mountain)) cache.set(mountain, {});
  const c = cache.get(mountain);
  return (c[pillar] ??= routeRound(mountain, PILLARS[pillar].up));
}

/** The links between neighbouring poles, and whether each can be seen along. */
export function links(mountain, plan) {
  const xs = [0, ...plan.poles, mountain.L], up = POLES[plan.pole].up;
  return xs.slice(1).map((x, i) => ({ from: xs[i], to: x, clear: sees(mountain, xs[i], x, up, up) }));
}

export function surveyDays(mountain, plan) {
  let line;
  if (plan.way === 'over') {
    const n = plan.poles.length;
    line = n * POLES[plan.pole].days + plan.runs * Math.ceil(2 + n * 0.8);
  } else {
    const r = route(mountain, plan.pillar);
    line = Math.ceil(r.length * r.climb * 0.0045) + plan.runs * Math.ceil(r.corners * 0.5 + r.length / 300);
  }
  const tool = LEVELS[plan.level];
  const setups = Math.round(route(mountain, 'low').length / tool.span);
  const level = plan.levels * Math.ceil(setups / tool.perDay);
  return { line, level, total: line + level };
}

export function problems(mountain, plan) {
  const out = [];
  if (plan.way === 'over') {
    if (!plan.poles.length) out.push('Plant at least one pole on the mountain.');
    else if (links(mountain, plan).some((l) => !l.clear)) out.push('Two neighbouring poles cannot see each other. The broken sights are drawn in red.');
  }
  const { total } = surveyDays(mountain, plan);
  if (total > DAYS) out.push(`This takes ${total} days and you have ${DAYS}.`);
  return out;
}

/** One line of poles over the top. Returns how far each crew's heading is off, in radians. */
function overTop(mountain, plan, seed, run, on) {
  const xs = [0, ...plan.poles, mountain.L], n = xs.length - 1, y = new Float64Array(n + 1);
  const eye = stream(seed, 'eye', run), plumb = stream(seed, 'plumb', run);
  const lean = on.plumb * POLES[plan.pole].plumb;
  y[1] = plumb.normal() * lean;
  for (let k = 1; k < n; k++) {
    const back = xs[k] - xs[k - 1], ahead = xs[k + 1] - xs[k];
    let miss = eye.normal() * EYE * (1 + (Math.max(back, ahead) / 500) ** 2);
    if (run === 0 && plan.hand && Number.isFinite(plan.hand[k - 1])) miss = plan.hand[k - 1];
    y[k + 1] = y[k] + ((y[k] - y[k - 1]) / back) * ahead + on.eye * miss * ahead + plumb.normal() * lean;
  }
  // the trial line comes down beside the south mouth: measure by how much, and shift every pole in proportion
  const off = y[n];
  for (let k = 1; k < n; k++) y[k] += (-off * xs[k]) / mountain.L + plumb.normal() * lean;
  return { north: Math.atan2(y[1], xs[1]), south: -Math.atan2(y[n - 1], mountain.L - xs[n - 1]), y };
}

/** One walk round the side in right angles. The walk truly ends at the far mouth; only the notebook is wrong. */
function roundSide(mountain, plan, seed, run, on) {
  const { legs } = route(mountain, plan.pillar);
  const flip = run % 2 === 1; // every second walk goes the other way
  const walk = flip ? [...legs].reverse().map((l) => ({ len: l.len, angle: l.angle + Math.PI })) : legs;
  const turn = stream(seed, 'corner', run), rope = stream(seed, 'rope', run);
  const skew = on.square * SQUARE * stream(seed, 'square').normal();
  const dirs = [walk[0].angle], n = walk.length;
  let psi = 0;
  for (let k = 1; k < n; k++) {
    const left = Math.sin(walk[k].angle - walk[k - 1].angle) > 0 ? 1 : -1;
    psi += left * skew + on.corner * CORNER * turn.normal();
    dirs.push(walk[k].angle + psi);
  }
  const goal = flip ? -mountain.L : mountain.L;
  let sx = 0, sy = 0;
  for (let k = 0; k < n - 2; k++) { sx += Math.cos(dirs[k]) * walk[k].len; sy += Math.sin(dirs[k]) * walk[k].len; }
  // the last two legs are paced until the mouth is reached
  const [c1, s1, c2, s2] = [Math.cos(dirs[n - 2]), Math.sin(dirs[n - 2]), Math.cos(dirs[n - 1]), Math.sin(dirs[n - 1])];
  const det = c1 * s2 - s1 * c2, rx = goal - sx, ry = -sy;
  const lens = walk.map((l) => l.len);
  lens[n - 2] = (rx * s2 - ry * c2) / det; lens[n - 1] = (c1 * ry - s1 * rx) / det;
  let bx = 0, by = 0;
  for (let k = 0; k < n; k++) {
    const len = lens[k] + on.rope * rope.normal() * ROPE * Math.abs(lens[k]);
    bx += Math.cos(walk[k].angle) * len; by += Math.sin(walk[k].angle) * len;
  }
  const off = flip ? Math.atan2(-by, -bx) : Math.atan2(by, bx);
  return flip ? { south: off, north: off + psi } : { north: off, south: off + psi };
}

/** Everything the survey hands to the two crews, true errors included. `on` switches error sources. */
export function survey(mountain, plan, seed, on = ALL) {
  const line = [];
  for (let r = 0; r < plan.runs; r++) line.push((plan.way === 'over' ? overTop : roundSide)(mountain, plan, seed, r, on));
  const tool = LEVELS[plan.level], setups = route(mountain, 'low').length / tool.span;
  const lean = on.tilt * tool.bias * stream(seed, 'tilt', plan.level).normal();
  const levels = [];
  for (let r = 0; r < plan.levels; r++) {
    levels.push((r % 2 ? -1 : 1) * lean * setups + on.level * tool.sigma * Math.sqrt(setups) * stream(seed, 'level', plan.level, r).normal());
  }
  const mean = (a) => a.reduce((t, v) => t + v, 0) / a.length;
  const lead = stream(seed, 'lead');
  return {
    north: mean(line.map((l) => l.north)) + on.lead * LEAD * lead.normal(),
    south: mean(line.map((l) => l.south)) + on.lead * LEAD * lead.normal(),
    rise: mean(levels),
    line, levels,
  };
}

export const ALL = Object.fromEntries(Object.keys(SOURCES).map((k) => [k, 1]));
export const only = (key) => Object.fromEntries(Object.keys(SOURCES).map((k) => [k, k === key ? 1 : 0]));

/** What the surveyor may write down: how repeated runs disagree, never how wrong they are. */
export function notes(mountain, result) {
  const mid = mountain.L / 2, first = result.line[0];
  return {
    line: result.line.slice(1).map((l) => (l.north - first.north) * mid + (l.south - first.south) * mid),
    level: result.levels.slice(1).map((v) => v - result.levels[0]),
  };
}
