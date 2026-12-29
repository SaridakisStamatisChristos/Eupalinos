/** What the model says about the two methods. `npm run report` */
import { loaded } from './ground.js';
import { SAMOS, fewestPoles, makeMountain } from '../src/mountain.js';
import { PILLARS, POLES, defaultPlan, problems, route, surveyDays } from '../src/survey.js';
import { odds } from '../src/odds.js';

console.log(loaded ? 'Samos: real terrain' : 'Samos: modelled hill (run `npm run terrain` for the real one)');
const pct = (v) => `${Math.round(v * 100)}%`.padStart(4);
for (const name of process.argv.length > 2 ? process.argv.slice(2) : [SAMOS, 'Pelion', 'Ithaca']) {
  const m = makeMountain(name);
  const crest = Math.round(Math.max(...Array.from({ length: 200 }, (_, i) => m.height((i * m.L) / 200, 0))));
  console.log(`\n${name}: ${m.L} m between mouths at ${m.z0} m, the line crosses the ridge at ${crest} m`);
  for (const k of Object.keys(PILLARS)) { const r = route(m, k); console.log(`  round the side, ${k}: ${Math.round(r.length)} m, ${r.corners} corners`); }
  console.log('  plan                              days   straight  hook  listen   sideways  up/down (RMS)');
  const base = defaultPlan(m);
  const row = (label, p) => {
    const o = odds(m, p, 500), bad = problems(m, p).length ? ' !' : '';
    console.log(`  ${label.padEnd(32)} ${String(surveyDays(m, p).total).padStart(4)}${bad.padEnd(2)}  ${pct(o.straight)}     ${pct(o.hooked)}  ${pct(o.heard)}     ${o.side.toFixed(1).padStart(5)} m  ${o.up.toFixed(2)} m`);
  };
  for (const pole of Object.keys(POLES)) {
    const poles = fewestPoles(m, POLES[pole].up);
    row(`over, ${pole} x${poles.length}, once`, { ...base, pole, poles });
    row(`over, ${pole}, 3 lines, 2 levels`, { ...base, pole, poles, runs: 3, levels: 2 });
  }
  for (const pillar of Object.keys(PILLARS)) {
    row(`round, ${pillar}, once`, { ...base, way: 'round', pillar });
    row(`round, ${pillar}, 2 walks, 2 levels`, { ...base, way: 'round', pillar, runs: 2, levels: 2 });
  }
  row('over, water trough twice', { ...base, level: 'trough', levels: 2 });
}
