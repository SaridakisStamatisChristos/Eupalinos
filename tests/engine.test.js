import test from 'node:test';
import assert from 'node:assert/strict';
import { loaded } from '../scripts/ground.js';
import { SAMOS, cleanName, fewestPoles, makeMountain, sees, useGround } from '../src/mountain.js';
import { ALL, LEVELS, POLES, SOURCES, defaultPlan, links, notes, only, problems, route, survey, surveyDays } from '../src/survey.js';
import { NET, digTo, dug, hook, listen, obey, shape, startDig, touch } from '../src/dig.js';
import { Cloud, blame, odds, straightGap } from '../src/odds.js';
import { decode, encode } from '../src/link.js';

const samos = makeMountain(SAMOS);

test('the build tests the real ground, not the stand-in', { skip: !process.env.CI && 'only in CI' }, () => {
  assert.ok(loaded && samos.terrain);
  // published: the ridge stands about 175 m over the tunnel, near where the crews met, some 600 m from the north
  const line = Array.from({ length: 1037 }, (_, x) => samos.height(x, 0)), top = Math.max(...line);
  assert.ok(top > 205 && top < 240, `ridge ${top}`);
  assert.ok(Math.abs(line.indexOf(top) - 610) < 60, `ridge at ${line.indexOf(top)}`);
});

test('damaged terrain is refused', () => {
  const keep = loaded; if (keep) return;
  assert.equal(useGround({ cols: 9, rows: 9, step: 15, heights: [1] }), false);
  assert.equal(useGround(null), false);
  assert.equal(makeMountain(SAMOS).terrain, false);
});
const NONE = Object.fromEntries(Object.keys(SOURCES).map((k) => [k, 0]));
const plans = (m) => [defaultPlan(m), ...['low', 'mid', 'high'].map((pillar) => ({ ...defaultPlan(m), way: 'round', pillar, runs: 2, levels: 2 }))];
const names = ['Samos', 'Pelion', 'Ithaca', 'Όλυμπος', 'x', 'Naxos', 'a b c', '42'];

test('Samos has the published length, level and depth', () => {
  assert.equal(samos.L, 1036);
  assert.ok(Math.abs(samos.height(0, 0) - 55) < 1e-9 && Math.abs(samos.height(1036, 0) - 55) < 1e-9);
  const cover = Math.max(...Array.from({ length: 300 }, (_, i) => samos.height((i * 1036) / 300, 0))) - 55;
  assert.ok(cover > 150 && cover < 185, `cover ${cover}`);
  const round = route(samos, 'low').length;
  assert.ok(round > 1900 && round < 2800, `route ${round}`);
  assert.equal(cleanName(' samos '), SAMOS); assert.equal(cleanName('Σάμος'), SAMOS); assert.equal(cleanName('<b>'), 'b');
});

test('every mountain can be surveyed both ways within the time allowed', () => {
  for (const n of names) {
    const m = makeMountain(n);
    assert.deepEqual(problems(m, defaultPlan(m)), [], n);
    for (const pole of Object.keys(POLES)) {
      const poles = fewestPoles(m, POLES[pole].up);
      assert.ok(links(m, { ...defaultPlan(m), pole, poles }).every((l) => l.clear), `${n} ${pole}`);
      assert.ok(poles.length >= 1);
    }
    assert.ok(!sees(m, 0, m.L, 12, 12), 'the mouths never see each other');
    for (const p of ['low', 'mid', 'high']) {
      const r = route(m, p);
      const [ex, ey] = r.points.at(-1);
      assert.ok(Math.hypot(ex - m.L, ey) < 1e-6, `${n} ${p} ends at ${ex},${ey}`);
      for (let i = 1; i < r.legs.length; i++) assert.ok(Math.abs(Math.cos(r.legs[i].angle - r.legs[i - 1].angle)) < 1e-9);
      assert.ok(surveyDays(m, { ...defaultPlan(m), way: 'round', pillar: p }).total <= 120, `${n} ${p}`);
    }
  }
});

test('without errors both ways are perfect, and the tunnels meet', () => {
  for (const n of names) {
    const m = makeMountain(n);
    for (const plan of plans(m)) {
      const s = survey(m, plan, 'q', NONE);
      assert.ok(Math.abs(s.north) < 1e-9 && Math.abs(s.south) < 1e-9 && Math.abs(s.rise) < 1e-12, `${n} ${plan.way}`);
      const w = startDig(m, plan, 'q', NONE);
      digTo(w, 'N', m.L / 2, 0, { mud: false }); digTo(w, 'S', m.L / 2 - 5, 0, { mud: false });
      assert.equal(w.met?.kind, 'met');
      assert.ok(Math.abs(w.met.dz) < 1e-9 && w.met.side < 1.81);
    }
  }
});

test('a rope that is uniformly wrong does not change the direction, only uneven rope does', () => {
  const plan = { ...defaultPlan(samos), way: 'round' };
  let sum = 0;
  for (let i = 0; i < 200; i++) sum += survey(samos, plan, `r${i}`, only('rope')).north ** 2;
  const rms = Math.sqrt(sum / 200);
  assert.ok(rms > 1e-4 && rms < 0.01, `rope ${rms}`);
});

test('walking there and back cancels a leaning level; one way does not', () => {
  const one = defaultPlan(samos);
  const lean = (levels) => Math.abs(survey(samos, { ...one, levels }, 'z', only('tilt')).rise);
  assert.ok(lean(1) > 0.01); assert.ok(lean(2) < 1e-12);
  const n = notes(samos, survey(samos, { ...one, levels: 2 }, 'z', only('tilt')));
  assert.ok(Math.abs(Math.abs(n.level[0]) - 2 * lean(1)) < 1e-9, 'the disagreement shows twice the lean');
});

test('a square that is not square cannot be caught by walking the route back', () => {
  // each corner repeats the same mistake in either direction, so two walks agree and are both wrong
  const p = { ...defaultPlan(samos), way: 'round' };
  const twist = (runs) => { const s = survey(samos, { ...p, runs }, 'k', only('square')); return s.south - s.north; };
  assert.ok(Math.abs(twist(1)) > 1e-5);
  assert.ok(Math.abs(twist(2) - twist(1)) < 1e-9);
});

test('level errors grow as the theory says', () => {
  const plan = defaultPlan(samos), t = LEVELS.frame, k = route(samos, 'low').length / t.span;
  let s = 0; const n = 4000;
  for (let i = 0; i < n; i++) s += survey(samos, plan, `v${i}`).rise ** 2;
  const want = Math.sqrt(t.sigma ** 2 * k + (t.bias * k) ** 2);
  assert.ok(Math.abs(Math.sqrt(s / n) / want - 1) < 0.05);
});

test('blame adds up to the whole miss', () => {
  for (const plan of plans(samos)) for (let i = 0; i < 20; i++) {
    const { all, parts } = blame(samos, plan, `b${i}`);
    const side = parts.reduce((t, p) => t + p.side, 0), up = parts.reduce((t, p) => t + p.up, 0);
    assert.ok(Math.abs(side - all.side) < 0.12, `${plan.way} ${side} ${all.side}`);
    assert.ok(Math.abs(up - all.up) < 0.02);
  }
});

test('contact: crossing, passing above, passing beside', () => {
  const g = (x0, y0, x1, y1, z = 0, up = 0, down = 0) => ({ x0, y0, z0: z, x1, y1, z1: z, up, down });
  const a = g(0, 0, 100, 0);
  assert.equal(touch(g(50, 30, 50, -30), [a]).kind, 'met');
  assert.equal(touch(g(50, 30, 50, -30, 2.5), [a]).vert, 'below');
  assert.equal(touch(g(50, 30, 50, -30, -2.5), [a]).vert, 'above');
  assert.equal(touch(g(50, 30, 50, -30, 6), [a]), null);
  assert.equal(touch(g(50, 30, 50, -30, 2.5, 0, 1), [a]).kind, 'met');
  assert.equal(touch(g(0, 4, 100, 4), [a]).vert, 'level');
  assert.equal(touch(g(0, 5, 100, 5), [a]), null);
  assert.equal(touch(g(0, 1.7, 100, 1.7), [a]).kind, 'met');
});

test('lowering the floor afterwards can break through', () => {
  const w = startDig(samos, defaultPlan(samos), 'f', NONE);
  w.S.z += 3.5;
  digTo(w, 'N', 520, 0, { mud: false });
  let e = digTo(w, 'S', 505, 0, { mud: false });
  assert.equal(e.kind, 'hollow'); assert.equal(e.vert, 'below');
  digTo(w, 'S', 505, 0, { mud: false });
  assert.equal(w.met, null);
  assert.equal(shape(w, 'S', 0, 2).kind, 'met');
});

test('bad ground stops the crew at its edge, and costs three times the days', () => {
  const w = startDig(samos, defaultPlan(samos), 'm', NONE);
  const e = digTo(w, 'N', 400, 0);
  assert.equal(e.kind, 'mud');
  assert.ok(w.N.x > 255 && w.N.x < 270, `${w.N.x}`);
  const before = w.N.days;
  digTo(w, 'N', w.N.bel.x + 10, 0);
  assert.ok(Math.abs(w.N.days - before - 150) < 1);
});

test('listening hears only what is close, and points roughly the right way', () => {
  let err = 0, n = 0;
  for (let i = 0; i < 300; i++) {
    const w = startDig(samos, defaultPlan(samos), `h${i}`, NONE);
    w.S.y = 5; digTo(w, 'N', 510, 0, { mud: false });
    assert.equal(listen(w, 'N').kind, 'silence');
    digTo(w, 'S', 516, 0, { mud: false });
    const e = listen(w, 'N');
    if (e.kind === 'heard') { n++; err += e.bearing - Math.atan2(5, 6); }
  }
  assert.ok(n > 290); assert.ok(Math.abs(err / n) < 0.05);
});

test('the net catches what a straight dig misses, on every mountain', () => {
  for (const n of names) {
    const m = makeMountain(n), o = odds(m, defaultPlan(m), 250);
    assert.ok(o.hooked > o.straight + 0.1, `${n}: ${o.hooked} against ${o.straight}`);
    assert.ok(o.straight > 0.25 && o.straight < 0.8, `${n}: ${o.straight}`);
  }
});

test('surveying twice helps', () => {
  const p = defaultPlan(samos), once = odds(samos, p, 500), more = odds(samos, { ...p, runs: 3, levels: 2 }, 500);
  assert.ok(more.straight > once.straight && more.side < once.side && more.up < once.up);
});

test('the same orders always give the same tunnel; a link brings it all back', () => {
  const plan = { ...defaultPlan(samos), hand: [0.001, -0.002] };
  const orders = [['N', 'go', 250, 0], ['S', 'go', 530, 0], ['S', 'cut', 0, 0.6], ['N', 'go', 300.5, 20.5], ['N', 'go', 420, 0], ['N', 'hear'], ...hook({ id: 'N' }, samos.L)];
  const play = (p, os) => { const w = startDig(samos, p, 'Samos#3'); os.forEach((o) => obey(w, o)); return w; };
  const back = decode(`#${encode({ name: 'Samos', luck: 3, plan, orders })}`, makeMountain);
  assert.equal(back.luck, 3); assert.deepEqual(back.orders, orders); assert.deepEqual(back.plan, plan);
  const a = play(plan, orders), b = play(back.plan, back.orders);
  assert.equal(a.N.x, b.N.x); assert.equal(a.N.y, b.N.y); assert.equal(dug(a), dug(b));
  assert.deepEqual(a.met, b.met);
});

test('a broken or hostile link keeps the mountain and drops the rest', () => {
  for (const d of ['%%%', 'AAAA', btoa('[0,"__proto__",[],1,"mid","frame",1,0,[]]'), btoa('[0,"rod",[1e9],1,"mid","frame",1,0,[]]'), btoa('{"a":1}')]) {
    const r = decode(`#m=Naxos&l=-4&d=${encodeURIComponent(d)}`, makeMountain);
    assert.equal(r.name, 'Naxos'); assert.equal(r.luck, 1); assert.equal(r.plan, null); assert.deepEqual(r.orders, []);
  }
});

test('the cloud is honest: the true face lies in its middle half about half the time', () => {
  const plan = defaultPlan(samos);
  const orders = [['N', 'go', 250, 0], ['N', 'go', 300, 20], ['N', 'go', 400, 20], ['N', 'go', 450, 0], ['N', 'go', 500, 0], ['S', 'go', 540, 0], ['N', 'hear']];
  let inside = 0; const n = 60;
  for (let i = 0; i < n; i++) {
    const w = startDig(samos, plan, `true${i}`), c = new Cloud(samos, plan, 300);
    for (const o of orders) {
      const e = o[1] === 'go' ? digTo(w, o[0], o[2], o[3], { mud: false }) : obey(w, o);
      c.after(o, e, [w[o[0]].bel.x, w[o[0]].bel.y]);
    }
    const f = w.S, k = w.N, a = k.bel.head - k.head;
    const y = k.bel.y + (f.x - k.x) * Math.sin(a) + (f.y - k.y) * Math.cos(a);
    const pts = c.seen('N').map((p) => [p[1], p[3]]).sort((p, q) => p[0] - q[0]);
    const total = pts.reduce((t, p) => t + p[1], 0);
    let below = 0; for (const p of pts) if (p[0] < y) below += p[1];
    if (below / total > 0.25 && below / total < 0.75) inside++;
  }
  assert.ok(inside / n > 0.33 && inside / n < 0.67, `${inside} of ${n}`);
});

test('a leg turned and dug in two goes is the same as in one', () => {
  const run = (steps) => { const w = startDig(samos, defaultPlan(samos), 'two'); steps.forEach((x) => digTo(w, 'S', x, 0)); return w.S; };
  const a = run([800]), b = run([950, 900, 800]);
  assert.ok(Math.abs(a.x - b.x) < 1e-6 && Math.abs(a.y - b.y) < 1e-6 && Math.abs(a.z - b.z) < 1e-6);
  assert.equal(NET, 17); assert.ok(straightGap(samos, defaultPlan(samos), 'g', NONE).side ** 2 < 1e-12); assert.ok(ALL.eye);
});
