/**
 * Two crews underground. Each knows only where it believes it is (`bel`); the rock knows where it really is.
 * An order moves both. Galleries are chains of straight pieces, so all the geometry is exact.
 */
import { stream } from './rng.js';
import { inMud } from './mountain.js';
import { ALL, survey } from './survey.js';

const DEG = Math.PI / 180;
export const WIDE = 1.8, TALL = 1.8;
export const RATE = 0.2;              // metres a day for each crew at full section
export const PATIENCE = 16 * 365;     // days
export const LETTER = 20.59;          // metres between the letters painted on the wall
export const BACK = 10;               // a higher roof or lower floor is also cut this far back from the face
export const MAX_UP = 5, MAX_DOWN = 3;
const HOLLOW = 3;                     // through less rock than this, everyone hears the other crew's picks
const TURN = 0.4 * DEG, TURN_SHARE = 0.02, PACE = 0.004, SLOPE = 0.0009;

export const newCrew = (id, L, head, z, rand, on) => ({
  id, x: id === 'N' ? 0 : L, y: 0, z, head,
  bel: { x: id === 'N' ? 0 : L, y: 0, head: id === 'N' ? 0 : Math.PI, trail: [[id === 'N' ? 0 : L, 0]] },
  segs: [], up: 0, down: 0, turns: 0, days: 0, dug: 0, mud: -1, hollow: false,
  pace: on.rope * PACE * rand.normal(), slope: on.floor * SLOPE * rand.normal(), rand, on,
});

export function startDig(mountain, plan, seed, on = ALL) {
  const s = survey(mountain, plan, seed, on);
  return {
    mountain, seed, survey: s, met: null, listened: 0,
    N: newCrew('N', mountain.L, s.north, mountain.z0, stream(seed, 'dig', 'N'), on),
    S: newCrew('S', mountain.L, Math.PI + s.south, mountain.z0 + s.rise, stream(seed, 'dig', 'S'), on),
  };
}

export const wrap = (a) => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));
export const other = (id) => (id === 'N' ? 'S' : 'N');

/** Nearest point of a piece to (x, y): distance and how far along, 0..1. */
function nearest(seg, x, y) {
  const dx = seg.x1 - seg.x0, dy = seg.y1 - seg.y0, l2 = dx * dx + dy * dy;
  const t = l2 ? Math.min(1, Math.max(0, ((x - seg.x0) * dx + (y - seg.y0) * dy) / l2)) : 0;
  return { t, d: Math.hypot(seg.x0 + dx * t - x, seg.y0 + dy * t - y) };
}
function apart(a, b) {
  const cross = (ox, oy, ax, ay, bx, by) => (ax - ox) * (by - oy) - (ay - oy) * (bx - ox);
  const s1 = cross(a.x0, a.y0, a.x1, a.y1, b.x0, b.y0), s2 = cross(a.x0, a.y0, a.x1, a.y1, b.x1, b.y1);
  const s3 = cross(b.x0, b.y0, b.x1, b.y1, a.x0, a.y0), s4 = cross(b.x0, b.y0, b.x1, b.y1, a.x1, a.y1);
  if (s1 * s2 < 0 && s3 * s4 < 0) return 0;
  return Math.min(nearest(a, b.x0, b.y0).d, nearest(a, b.x1, b.y1).d, nearest(b, a.x0, a.y0).d, nearest(b, a.x1, a.y1).d);
}

/** Walk along a new piece and report where it first breaks into, or first comes near, the other gallery. */
export function touch(seg, others) {
  const near = others.filter((o) => apart(seg, o) < WIDE + HOLLOW);
  if (!near.length) return null;
  const len = Math.hypot(seg.x1 - seg.x0, seg.y1 - seg.y0), n = Math.max(1, Math.ceil(len / 0.25));
  let hollow = null;
  for (let i = 0; i <= n; i++) {
    const t = i / n, x = seg.x0 + (seg.x1 - seg.x0) * t, y = seg.y0 + (seg.y1 - seg.y0) * t, z = seg.z0 + (seg.z1 - seg.z0) * t;
    for (const o of near) {
      const p = nearest(o, x, y);
      const side = Math.max(0, p.d - WIDE);
      if (side >= HOLLOW) continue;
      const oz = o.z0 + (o.z1 - o.z0) * p.t;
      const above = oz - o.down - (z + TALL + seg.up), below = z - seg.down - (oz + TALL + o.up);
      const gap = Math.max(0, above, below), rock = Math.hypot(side, gap);
      if (rock <= 0) return { kind: 'met', t, at: t * len, x, y, z, oz, dz: z - oz, ot: p.t, side: p.d };
      if (!hollow && rock < HOLLOW) {
        hollow = {
          kind: 'hollow', t, at: t * len, rock,
          ox: o.x0 + (o.x1 - o.x0) * p.t, oy: o.y0 + (o.y1 - o.y0) * p.t, x, y,
          vert: gap > 0.05 ? (above > below ? 'above' : 'below') : 'level',
        };
      }
    }
  }
  return hollow;
}

/** Turn a believed target into a true piece of gallery. Draws an error only when the crew turns. */
function aim(crew, bx, by) {
  const dx = bx - crew.bel.x, dy = by - crew.bel.y, len = Math.hypot(dx, dy);
  if (len < 0.05) return null;
  let turn = wrap(Math.atan2(dy, dx) - crew.bel.head);
  if (Math.abs(turn) < 0.15 * DEG) turn = 0;
  if (turn) {
    crew.turns++;
    crew.head += turn + crew.on.floor * (TURN + TURN_SHARE * Math.abs(turn)) * crew.rand.normal();
    crew.bel.head = wrap(crew.bel.head + turn);
    if (crew.bel.trail.length) crew.bel.trail.push([crew.bel.x, crew.bel.y]);
  }
  return { len, turn };
}

function extend(crew, len) {
  const real = len * (1 + crew.pace);
  const seg = {
    x0: crew.x, y0: crew.y, z0: crew.z, x1: crew.x + Math.cos(crew.head) * real, y1: crew.y + Math.sin(crew.head) * real,
    z1: crew.z + crew.slope * real, up: crew.up, down: crew.down,
  };
  return seg;
}
function commit(crew, seg, len, share = 1) {
  if (share < 1) {
    seg.x1 = seg.x0 + (seg.x1 - seg.x0) * share; seg.y1 = seg.y0 + (seg.y1 - seg.y0) * share; seg.z1 = seg.z0 + (seg.z1 - seg.z0) * share;
  }
  const last = crew.segs[crew.segs.length - 1];
  const same = last && last.up === seg.up && last.down === seg.down
    && Math.abs(wrap(Math.atan2(last.y1 - last.y0, last.x1 - last.x0) - crew.head)) < 1e-9;
  if (same) { last.x1 = seg.x1; last.y1 = seg.y1; last.z1 = seg.z1; } else if (share > 0) crew.segs.push(seg);
  crew.x = seg.x1; crew.y = seg.y1; crew.z = seg.z1;
  crew.bel.x += Math.cos(crew.bel.head) * len * share; crew.bel.y += Math.sin(crew.bel.head) * len * share;
  crew.dug += len * share;
}
const pace = (crew) => (RATE * TALL) / (TALL + crew.up + crew.down);

/**
 * Dig to a believed point. Stops early at a breakthrough, at the first hollow sound, or on entering bad ground.
 * Returns what the crew can tell you.
 */
export function digTo(w, id, bx, by, { mud = true } = {}) {
  const crew = w[id];
  if (w.met) return { kind: 'done' };
  const a = aim(crew, bx, by);
  if (!a) return { kind: 'nothing' };
  let seg = extend(crew, a.len), stop = 1, event = { kind: 'dug' };
  const hit = touch(seg, w[other(id)].segs);
  if (hit && (hit.kind === 'met' || !crew.hollow)) {
    // a first hollow sound stops the picks, but the break itself may lie a few metres on in the same piece
    stop = hit.t; event = hit;
  } else if (hit) event = hit;
  let slow = 0;
  if (mud) {
    const n = Math.max(1, Math.ceil(a.len / 0.5));
    for (let i = 1; i <= n && i / n <= stop + 1e-9; i++) {
      const t = i / n, m = inMud(w.mountain, seg.x0 + (seg.x1 - seg.x0) * t, seg.y0 + (seg.y1 - seg.y0) * t);
      if (m >= 0 && crew.mud !== m) { crew.mud = m; stop = t; event = { kind: 'mud' }; break; }
      if (m >= 0) slow += a.len / n;
      else if (crew.mud >= 0) { crew.mud = -1; event = event.kind === 'dug' ? { kind: 'clear' } : event; }
    }
  }
  commit(crew, seg, a.len, stop);
  const done = a.len * stop;
  crew.days += (done + 2 * Math.min(slow, done)) / pace(crew);
  if (slow > 0) crew.propped = (crew.propped ?? 0) + slow;
  if (event.kind === 'hollow' || (hit && hit.kind === 'hollow')) crew.hollow = true;
  if (event.kind === 'met') w.met = { ...event, by: id };
  return { ...event, len: done, turn: a.turn, bearing: event.ox === undefined ? undefined : bearing(crew, event.ox, event.oy) };
}

/** Direction to a true point as the crew would feel it: 0 is straight ahead, positive is to the east of the line. */
const bearing = (crew, x, y) => wrap(Math.atan2(y - crew.y, x - crew.x) - crew.head);

/** Raise the roof or lower the floor from ten metres behind the face onward. */
export function shape(w, id, up, down) {
  const crew = w[id];
  up = Math.min(MAX_UP, Math.max(crew.up, up)); down = Math.min(MAX_DOWN, Math.max(crew.down, down));
  const extra = up - crew.up + down - crew.down;
  if (w.met || extra <= 0) return { kind: 'nothing' };
  crew.up = up; crew.down = down;
  let left = BACK;
  const cut = [];
  for (let k = crew.segs.length - 1; k >= 0 && left > 1e-6; k--) {
    const s = crew.segs[k], len = Math.hypot(s.x1 - s.x0, s.y1 - s.y0);
    if (len > left + 0.01) {
      const t = 1 - left / len, x = s.x0 + (s.x1 - s.x0) * t, y = s.y0 + (s.y1 - s.y0) * t, z = s.z0 + (s.z1 - s.z0) * t;
      crew.segs.splice(k, 1, { ...s, x1: x, y1: y, z1: z }, { ...s, x0: x, y0: y, z0: z, up, down });
      cut.push(crew.segs[k + 1]); left = 0;
    } else { s.up = up; s.down = down; cut.push(s); left -= len; }
  }
  crew.days += ((BACK - left) * extra) / TALL / RATE;
  for (const s of cut.reverse()) {
    const hit = touch(s, w[other(id)].segs);
    if (hit?.kind === 'met') { w.met = { ...hit, by: id }; return hit; }
  }
  return { kind: 'shaped' };
}

/** All tools down on one side while the other taps on its face. Sound through rock is short, and vague. */
export function listen(w, id) {
  const crew = w[id], far = w[other(id)], rand = stream(w.seed, 'listen', w.listened++);
  const d = Math.hypot(far.x - crew.x, far.y - crew.y, far.z - crew.z), R = w.mountain.ear;
  const now = Math.max(crew.days, far.days) + 1;
  crew.days = far.days = now;
  const heard = d < R * (1 + 0.08 * rand.normal());
  const blurB = rand.normal(), blurL = rand.normal();
  if (!heard) return { kind: 'silence' };
  const flat = Math.hypot(far.x - crew.x, far.y - crew.y), dz = far.z - crew.z;
  return {
    kind: 'heard', loud: Math.min(1, Math.max(0.03, 1 - d / R + 0.08 * blurL)),
    bearing: bearing(crew, far.x, far.y) + blurB * (6 + (12 * d) / R) * DEG,
    vert: Math.abs(dz) > 0.45 * flat && Math.abs(dz) > 1 ? (dz > 0 ? 'above' : 'below') : 'level',
  };
}

export const clock = (w) => Math.max(w.N.days, w.S.days);
export const dug = (w) => w.N.dug + w.S.dug;

/** Orders are plain data, so a whole game fits in a link and replays exactly. */
export function obey(w, order) {
  const [id, what, a, b] = order;
  if (what === 'go') return digTo(w, id, a, b);
  if (what === 'cut') return shape(w, id, a, b);
  if (what === 'hear') return listen(w, id);
  throw new Error(`unknown order ${what}`);
}

export const NET = 17, ROOF = 2.5, FLOOR = 0.6;
/**
 * Eupalinos' insurance, as this game plays it: one crew cuts a net across the line, 17 m wide with a raised roof,
 * and the other digs on until it runs into it.
 */
export function hook(crew, L, at = L / 2) {
  const fwd = crew.id === 'N' ? 1 : -1;
  return [
    [crew.id, 'cut', ROOF, 0],
    [crew.id, 'go', at - fwd * 6, NET / 2],
    [crew.id, 'go', at, NET / 2],
    [crew.id, 'go', at, -NET / 2],
  ].map((o) => o.map((v) => (typeof v === 'number' ? Math.round(v * 10) / 10 : v)));
}
