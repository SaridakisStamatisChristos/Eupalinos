/** A whole game in the address: the mountain, the luck, the plan and every order given. */
import { cleanName } from './mountain.js';
import { LEVELS, PILLARS, POLES, defaultPlan } from './survey.js';

const b64 = (s) => btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64 = (s) => atob(s.replace(/-/g, '+').replace(/_/g, '/'));

export function encode({ name, luck, plan, orders, ended }) {
  const p = new URLSearchParams({ m: name, l: String(luck) });
  if (plan) {
    const body = [plan.way === 'over' ? 0 : 1, plan.pole, plan.poles, plan.runs, plan.pillar, plan.level, plan.levels,
      plan.hand ? plan.hand.map((v) => Math.round(v * 1e5)) : 0, (orders ?? []).map(([c, w, a, b]) => (w === 'hear' ? [c, 'h'] : [c, w === 'go' ? 'g' : 'c', a, b]))];
    p.set('d', b64(JSON.stringify(body)));
    if (ended) p.set('e', '1');
  }
  return p.toString();
}

const num = (v, lo, hi) => { if (typeof v !== 'number' || !(v >= lo && v <= hi)) throw new Error('out of range'); return v; };
const pick = (v, table) => { if (!Object.hasOwn(table, v)) throw new Error('unknown tool'); return v; };

/** Never trusts the address: anything odd in the saved part drops that part and keeps the mountain. */
export function decode(hash, makeMountain) {
  const p = new URLSearchParams(String(hash).replace(/^#/, ''));
  const name = cleanName(p.get('m')), l = Number(p.get('l'));
  const out = { name, luck: Number.isInteger(l) && l > 0 && l < 1e6 ? l : 1, plan: null, orders: [], ended: false };
  if (!p.get('d')) return out;
  try {
    const mountain = makeMountain(name), L = mountain.L, base = defaultPlan(mountain);
    const [way, pole, poles, runs, pillar, level, levels, hand, orders] = JSON.parse(unb64(p.get('d')));
    if (!Array.isArray(poles) || poles.length > 40 || !Array.isArray(orders) || orders.length > 600) throw new Error('too long');
    const plan = {
      ...base, way: way ? 'round' : 'over', pole: pick(pole, POLES), poles: poles.map((x) => num(x, 1, L - 1)).sort((a, b) => a - b),
      runs: Math.round(num(runs, 1, 9)), pillar: pick(pillar, PILLARS), level: pick(level, LEVELS), levels: Math.round(num(levels, 1, 9)),
      hand: Array.isArray(hand) ? hand.slice(0, 40).map((v) => num(v, -5000, 5000) / 1e5) : null,
    };
    out.orders = orders.map(([c, w, a, b]) => {
      if (c !== 'N' && c !== 'S') throw new Error('unknown crew');
      if (w === 'h') return [c, 'hear'];
      if (w === 'g') return [c, 'go', num(a, -500, L + 500), num(b, -700, 700)];
      if (w === 'c') return [c, 'cut', num(a, 0, 5), num(b, 0, 3)];
      throw new Error('unknown order');
    });
    out.plan = plan; out.ended = p.get('e') === '1';
  } catch { out.plan = null; out.orders = []; }
  return out;
}
