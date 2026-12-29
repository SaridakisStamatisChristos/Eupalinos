import { SAMOS, cleanName, fewestPoles, makeMountain, useGround } from './mountain.js';
import { DAYS, LEVELS, PILLARS, POLES, defaultPlan, notes, problems, route, survey, surveyDays } from './survey.js';
import { FLOOR, LETTER, MAX_DOWN, MAX_UP, NET, PATIENCE, clock, dug, hook, obey, startDig } from './dig.js';
import { Cloud, odds } from './odds.js';
import { decode, encode } from './link.js';
import { animate, still } from './canvas.js';
import { Scene } from './scene.js';
import { Tablet } from './tablet.js';
import { profile } from './profile.js';
import { takeSights } from './sight.js';
import { taps } from './sound.js';
import { blameList, insets, m1, verdict, years } from './reveal.js';

const $ = (s) => document.querySelector(s);
const panel = $('#panel'), root = document.documentElement;
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const pct = (v) => (v > 0.995 ? 'over 99' : v < 0.005 ? 'under 1' : Math.round(v * 100));
const side = (id) => (id === 'N' ? 'north' : 'south');
const Side = (id) => (id === 'N' ? 'North' : 'South');

const S = { name: SAMOS, luck: 1, mountain: null, plan: null, surveyed: false, orders: [], phase: 'survey', busy: false, game: null, gaveUp: '' };
const seed = () => `${S.name}#${S.luck}`;
const scene = new Scene($('#scene'));
const tablet = new Tablet($('#tablet'), $('#strip'), aimAt);

// ---------------------------------------------------------------- shared

function phase(p) {
  S.phase = p; root.dataset.phase = p;
  document.querySelectorAll('#steps li').forEach((li) => (li.dataset.step === p ? li.setAttribute('aria-current', 'step') : li.removeAttribute('aria-current')));
  const below = p === 'dig';
  for (const id of ['#tablet', '#strip', '#zoom']) $(id).hidden = !below;
  $('#scene').hidden = below;
  $('#hint').textContent = below ? 'Tap where the crew should dig to.' : p === 'survey' ? 'Drag to turn the mountain.' : 'Drag to turn it. Pinch or scroll to look closer.';
  document.querySelector('meta[name=theme-color]').content = below ? '#14181d' : '#d3dcd9';
}
/** Swap the panel's contents without losing the reader's place or the keyboard's. */
function fill(html, keep = true) {
  const at = panel.contains(document.activeElement) ? document.activeElement.id : '', y = panel.scrollTop;
  const open = [...panel.querySelectorAll('details[open]')].map((d) => d.id);
  panel.innerHTML = html;
  for (const id of open) { const d = id && document.getElementById(id); if (d) d.open = true; }
  if (keep) { panel.scrollTop = y; if (at) document.getElementById(at)?.focus({ preventScroll: true }); } else toTop();
}
function toTop() { panel.scrollTop = 0; window.scrollTo({ top: 0 }); }
const on = (id, what, f) => document.getElementById(id)?.addEventListener(what, f);
const say = (text) => { $('#say').textContent = text; };
function save(full = S.surveyed) {
  const hash = `#${encode(full ? { name: S.name, luck: S.luck, plan: S.plan, orders: S.orders, ended: S.phase === 'reveal' } : { name: S.name, luck: S.luck })}`;
  try { history.replaceState(null, '', hash); } catch { /* some frames forbid it; the game goes on */ }
}
const choice = (name, table, value) => `<div class="choice" role="radiogroup" aria-label="${name}">${Object.entries(table).map(([k, v]) => `<label><input type="radio" id="${name}-${k}" name="${name}" value="${k}"${k === value ? ' checked' : ''}><span>${typeof v === 'string' ? v : v.name}</span></label>`).join('')}</div>`;
const picks = (name, f) => panel.querySelectorAll(`[name="${name}"]`).forEach((i) => i.addEventListener('change', () => f(i.value)));
const stepper = (id, label, value, max) => `<div class="step"><span id="${id}-t">${label}</span><div role="group" aria-labelledby="${id}-t"><button type="button" id="${id}-less" aria-label="Fewer"${value <= 1 ? ' disabled' : ''}>−</button><output>${value}</output><button type="button" id="${id}-more" aria-label="More"${value >= max ? ' disabled' : ''}>+</button></div></div>`;

// ---------------------------------------------------------------- survey

function newMountain(name, luck = 1) {
  Object.assign(S, { name: cleanName(name), luck, surveyed: false, orders: [], game: null, gaveUp: '' });
  S.mountain = makeMountain(S.name); S.plan = defaultPlan(S.mountain);
  scene.load(S.mountain); scene.glass = 0; scene.grow = 1;
}
function openSurvey() {
  phase('survey'); scene.glass = 0; scene.world = null; scene.grow = 1;
  save(false); showSurvey(false);
}

function showSurvey(keep = true) {
  const m = S.mountain, p = S.plan, d = surveyDays(m, p), wrong = problems(m, p), r = p.way === 'round' ? route(m, p.pillar) : null;
  scene.showPlan(p);
  fill(`
    <h2>Two mouths, one mountain, and no way to see through it</h2>
    <p>${m.real ? 'Samos, around 550 BC. The spring is north of the mountain and the city south of it.' : `This is ${esc(S.name)}, a mountain grown from its name.`} Two crews will dig ${m.L.toLocaleString('en')} m between them, from both sides at once. First you have to tell each crew which way to face, and at what height.</p>
    <form class="name" id="nameForm"><label class="sr" for="name">Mountain</label><input id="name" maxlength="40" value="${esc(S.name)}" autocomplete="off" spellcheck="false"><button>Go to this mountain</button></form>
    <p class="soft">${m.real ? (m.terrain ? 'This is the real Mount Kastro.' : 'This is a hill shaped from published figures for Mount Kastro.') : 'Samos is the real one.'} Any other name grows its own.</p>

    <h3>Carry the direction across</h3>
    ${choice('way', { over: 'Over the top', round: 'Round the side' }, p.way)}
    ${p.way === 'over' ? `
      <p>Plant poles over the ridge, each in sight of the next, and line them up by eye. Tap the hill to add a pole, drag one to move it, tap it to remove it.</p>
      <canvas id="profile" role="img" aria-label="Side view of the mountain with ${p.poles.length} poles"></canvas>
      <div class="row" style="margin:10px 0"><button type="button" id="fewest">Fewest poles</button><button type="button" id="addPole">Add one in the longest gap</button></div>
      ${choice('pole', POLES, p.pole)}
      ${stepper('runs', 'Lines, each from scratch', p.runs, 6)}
      <label class="check"><input type="checkbox" id="hand"${S.byHand ? ' checked' : ''}><span>I'll take the first line's sights myself</span></label>` : `
      <p>Walk round at one height, turning only in right angles, and measure every leg with a rope. Hero of Alexandria wrote this method down some six centuries later. Pillars keep the walk level where the ground falls away.</p>
      ${choice('pillar', PILLARS, p.pillar)}
      <p class="soft">${r.corners} corners over ${Math.round(r.length).toLocaleString('en')} m. ${PILLARS[p.pillar].note[0].toUpperCase() + PILLARS[p.pillar].note.slice(1)}.</p>
      ${stepper('runs', 'Walks, there and then back', p.runs, 4)}`}

    <h3>Set both mouths at one height</h3>
    ${choice('level', LEVELS, p.level)}
    ${stepper('levels', 'Times levelled, there and then back', p.levels, 6)}

    <h3>Time</h3>
    <div class="time${d.total > DAYS ? ' over' : ''}"><i style="width:${Math.min(100, (d.total / DAYS) * 100)}%"></i></div>
    <p class="num">${d.total} of ${DAYS} days: ${d.line} for the line, ${d.level} for the level.</p>

    <h3>If many surveyors followed this plan</h3>
    <ul class="odds" id="odds"><li><span>Working it out…</span></li></ul>
    ${wrong.map((t) => `<p class="warn">${t}</p>`).join('')}
    <button type="button" class="go wide" id="carry"${wrong.length ? ' disabled' : ''}>Carry out the survey</button>
    ${about()}`, keep);
  if (p.way === 'over') profile($('#profile'), m, p, () => { p.hand = null; showSurvey(); });
  $('#nameForm').addEventListener('submit', (e) => { e.preventDefault(); newMountain($('#name').value); openSurvey(); });
  const set = (k) => (v) => { p[k] = v; showSurvey(); };
  picks('way', (v) => { p.way = v; p.runs = Math.min(p.runs, 4); p.hand = null; showSurvey(); });
  picks('pole', (v) => { p.pole = v; p.poles = fewestPoles(m, POLES[v].up); showSurvey(); });
  picks('pillar', set('pillar')); picks('level', set('level'));
  for (const k of ['runs', 'levels']) for (const [id, by] of [['less', -1], ['more', 1]]) on(`${k}-${id}`, 'click', () => { p[k] += by; showSurvey(); });
  on('fewest', 'click', () => { p.poles = fewestPoles(m, POLES[p.pole].up); showSurvey(); });
  on('addPole', 'click', () => {
    const xs = [0, ...p.poles, m.L]; let k = 1;
    for (let i = 1; i < xs.length; i++) if (xs[i] - xs[i - 1] > xs[k] - xs[k - 1]) k = i;
    p.poles.splice(k - 1, 0, Math.round((xs[k] + xs[k - 1]) / 2)); showSurvey();
  });
  on('hand', 'change', (e) => { S.byHand = e.target.checked; });
  on('carry', 'click', carryOut);
  clearTimeout(S.wait);
  S.wait = setTimeout(() => showOdds(), 60);
}
function showOdds() {
  const box = $('#odds');
  if (!box) return;
  if (S.plan.way === 'over' && problems(S.mountain, S.plan).some((t) => !t.startsWith('This takes'))) { box.innerHTML = '<li><span>The line is not finished yet.</span></li>'; return; }
  const o = odds(S.mountain, S.plan, 400);
  const row = (label, v) => `<li><span>${label}</span><b class="num">${pct(v)}%</b><i style="--p:${v * 100}"></i></li>`;
  box.innerHTML = row('meet by simply digging straight', o.straight) + row(`meet with a ${NET} m net cut across the line`, o.hooked)
    + row(`end within ${S.mountain.ear} m, close enough to hear each other`, o.heard)
    + `<li><span class="soft">A typical miss at the middle: ${m1(o.side)} sideways, ${m1(o.up)} up or down. Mud not counted.</span></li>`;
}

async function carryOut() {
  if (S.busy) return;
  const p = S.plan;
  if (p.way === 'over' && S.byHand) {
    const xs = [0, ...p.poles, S.mountain.L];
    const taken = await takeSights($('#sight'), p.poles.map((x, i) => xs[i + 2] - x));
    if (!taken) return;
    p.hand = taken;
  } else p.hand = null;
  S.busy = true; $('#carry').disabled = true; $('#carry').textContent = 'Out on the mountain…';
  if (innerWidth <= 860) window.scrollTo({ top: 0, behavior: still() ? 'auto' : 'smooth' });
  await animate(2600, (t) => { scene.grow = t; scene.draw(); });
  S.busy = false; S.surveyed = true; S.orders = []; save(); showNotes(false);
}

function showNotes(keep = true) {
  const m = S.mountain, p = S.plan, r = survey(m, p, seed()), n = notes(m, r), d = surveyDays(m, p);
  const tried = (k) => surveyDays(m, { ...p, [k]: p[k] + 1 }), more = (k, max) => p[k] < max && tried(k).total <= DAYS;
  const line = p.runs === 1 ? 'One line, with nothing to check it against. It may be good. You cannot tell.'
    : `Carried to the middle of the mountain, ${n.line.map((v, i) => `line ${i + 2} disagrees with line 1 by ${m1(v)}`).join(', ')}. The crews get the average.`;
  const level = p.levels === 1 ? 'Levelled once, with nothing to check it against.'
    : `Against the first levelling, the south mouth came out ${n.level.map((v) => `${m1(v)} ${v > 0 ? 'higher' : 'lower'}`).join(', ')}. You use the average, and averaging there and back cancels a level that leans.`;
  fill(`
    <h2>Your notes</h2>
    <p>These are all you will ever know. The notes show how far your measurements disagree with each other, not how far they are from the truth.</p>
    <h3>The line</h3><p>${line}</p>
    ${p.hand ? '<p class="soft">The first line was sighted by your own eye.</p>' : ''}
    ${p.way === 'round' && p.runs > 1 ? '<p class="soft">Careful: a square that is not quite square makes the same mistake both ways, so two walks can agree and still be wrong.</p>' : ''}
    ${more('runs', p.way === 'over' ? 6 : 4) ? `<button type="button" id="againLine">Do it again: ${tried('runs').line - d.line} more days</button>` : ''}
    <h3>The level</h3><p>${level}</p>
    ${more('levels', 6) ? `<button type="button" id="againLevel">Level again: ${tried('levels').level - d.level} more days</button>` : ''}
    <h3>Time</h3>
    <div class="time"><i style="width:${(d.total / DAYS) * 100}%"></i></div><p class="num">${d.total} of ${DAYS} days used.</p>
    <button type="button" class="go wide" id="begin">Start digging</button>`, keep);
  on('againLine', 'click', () => { p.runs++; save(); showNotes(); });
  on('againLevel', 'click', () => { p.levels++; save(); showNotes(); });
  on('begin', 'click', () => openDig([]));
}

// ---------------------------------------------------------------- dig

function openDig(orders, ended = false) {
  phase('dig');
  const w = startDig(S.mountain, S.plan, seed());
  S.game = tablet.game = { w, sel: 'N', sounds: [], log: [], cloud: true, dots: null, cl: new Cloud(S.mountain, S.plan, innerWidth <= 860 ? 700 : 1200), news: '' };
  S.orders = []; tablet.target = null; tablet.tip = null;
  tablet.scale = Math.max(1.6, Math.min(3.2, tablet.canvas.clientWidth / 170));
  for (const o of orders) { if (w.met) break; record(o, true); }
  refreshDots(); tablet.focus(w[S.game.sel]);
  if (!orders.length) news(`Both crews stand at their mouths, facing the way you told them. ${S.mountain.L.toLocaleString('en')} m of rock lie between them. The green dots show where the other crew could really be, given how good your survey is. Press All to see them.`);
  if (w.met || ended || clock(w) > PATIENCE) { if (!w.met) S.gaveUp = clock(w) > PATIENCE ? 'time' : 'you'; finish(true); return; }
  save(); showDig(false); tablet.draw();
}
const news = (t) => { S.game.news = t; S.game.log.unshift(t); say(t); };
function refreshDots() { const G = S.game; G.dots = G.cl.seen(G.sel); }

/** Carry out one order, tell the cloud what was learned, and put it into words. */
function record(order, quiet = false) {
  const G = S.game, id = order[0], c = G.w[id], before = [c.bel.x, c.bel.y], e = obey(G.w, order);
  if (e.kind === 'nothing' || e.kind === 'done') return { e, before };
  S.orders.push(order);
  G.cl.after(order, e, [c.bel.x, c.bel.y]);
  if (e.kind === 'silence' || e.kind === 'heard') G.sounds.push({ crew: id, x: c.bel.x, y: c.bel.y, head: c.bel.head, heard: e.kind === 'heard', bearing: e.bearing, loud: e.loud });
  if (!quiet) news(words(id, e)); else if (e.kind !== 'met') { G.news = words(id, e); G.log.unshift(G.news); }
  return { e, before };
}
function whereabouts(id, angle, vert) {
  const c = S.game.w[id], a = ((angle * 180) / Math.PI + 540) % 360 - 180;
  const ahead = Math.abs(a) < 25 ? 'straight ahead' : Math.abs(a) > 150 ? 'behind you' : `${Math.abs(a) > 100 ? 'behind and ' : ''}to the ${a > 0 ? 'left' : 'right'}`;
  const compass = Math.sin(c.bel.head + angle) > 0 ? 'east' : 'west';
  return `${ahead}${ahead.includes('left') || ahead.includes('right') ? ` (${compass})` : ''}${vert === 'level' ? '' : `, and ${vert} you`}`;
}
function words(id, e) {
  const G = S.game, gap = Math.hypot(G.w.N.bel.x - G.w.S.bel.x, G.w.N.bel.y - G.w.S.bel.y);
  switch (e.kind) {
    case 'dug': return `The ${side(id)} crew dug ${Math.round(e.len)} m${e.turn ? `, turning ${Math.abs((e.turn * 180) / Math.PI).toFixed(0)}°` : ''}. By your notes the two faces are ${Math.round(gap)} m apart.`;
    case 'mud': return `The ${side(id)} crew has struck mud and broken rock. Propping a way through takes three times as long. Going round costs a few metres, and every turn adds an error. You cannot see how far the bad ground reaches.`;
    case 'clear': return `The ${side(id)} crew dug ${Math.round(e.len)} m and is back in sound rock.`;
    case 'hollow': return `The wall sounds hollow. The ${side(id)} crew hears picks through less than three metres of rock, ${whereabouts(id, e.bearing, e.vert)}.`;
    case 'met': return 'A pick goes through.';
    case 'silence': return `All tools down. The ${side(id)} crew listens and hears nothing. The other face is probably more than ${S.mountain.ear} m away.`;
    case 'heard': return `All tools down. The ${side(id)} crew hears tapping, ${e.loud > 0.6 ? 'loud' : e.loud > 0.3 ? 'clear' : 'faint'}, ${whereabouts(id, e.bearing, e.vert)}. Rock blurs the direction.`;
    case 'shaped': return `The ${side(id)} crew cut its gallery taller, from ten metres back. It now stands ${(1.8 + G.w[id].up + G.w[id].down).toFixed(1)} m high, and digs more slowly.`;
    default: return '';
  }
}

async function give(orders) {
  const G = S.game;
  if (S.busy || !G || G.w.met) return;
  S.busy = true; tablet.target = null;
  panel.querySelectorAll('button').forEach((b) => { b.disabled = true; });
  for (const o of orders) {
    const c = G.w[o[0]], before = [c.bel.x, c.bel.y];
    const { e } = record(o);
    if (o[1] === 'go' && e.len) {
      const to = [c.bel.x, c.bel.y];
      tablet.tip = { id: o[0], at: before };
      await animate(Math.min(1500, 350 + e.len * 9), (t) => {
        tablet.tip.at = [before[0] + (to[0] - before[0]) * t, before[1] + (to[1] - before[1]) * t];
        tablet.c = { x: tablet.tip.at[0], y: tablet.tip.at[1] }; tablet.draw();
      });
      tablet.tip = null;
    }
    if (e.kind === 'heard') taps(e.loud, -Math.sin(e.bearing));
    if (e.kind === 'hollow') taps(0.95, -Math.sin(e.bearing));
    if (!['dug', 'clear', 'shaped', 'nothing'].includes(e.kind)) break;
  }
  S.busy = false; refreshDots(); save();
  if (G.w.met) { await animate(700, () => {}); finish(); return; }
  if (clock(G.w) > PATIENCE) { S.gaveUp = 'time'; finish(); return; }
  showDig(); tablet.draw();
}
function aimAt(x, y) {
  const G = S.game;
  if (S.busy || !G || S.phase !== 'dig') return;
  const L = S.mountain.L;
  tablet.target = [Math.min(L + 200, Math.max(-200, x)), Math.min(400, Math.max(-400, y))];
  tablet.draw(); showDig();
}

function showDig(keep = true) {
  const G = S.game, w = G.w, c = w[G.sel], L = S.mountain.L, f = c.id === 'N' ? 1 : -1, mid = L / 2;
  const stuck = c.mud >= 0, left = (mid - c.bel.x) * f;
  const card = (k) => `<button type="button" id="crew${k.id}" aria-pressed="${k.id === G.sel}"><b>${Side(k.id)} crew</b><span class="num">${Math.round(k.dug)} m dug</span>${k.mud >= 0 ? '<br><span class="warn">in mud</span>' : ''}</button>`;
  let aim = '';
  if (tablet.target) {
    const [tx, ty] = tablet.target, dx = tx - c.bel.x, dy = ty - c.bel.y, len = Math.hypot(dx, dy);
    let turn = ((Math.atan2(dy, dx) - c.bel.head) * 180) / Math.PI; turn = ((turn + 540) % 360) - 180;
    const t = Math.abs(turn) < 0.5 ? 'straight on' : `turning ${Math.abs(turn).toFixed(0)}° ${turn > 0 ? 'left' : 'right'}`;
    aim = `<div class="row" style="margin-bottom:8px"><button type="button" class="go" id="there">Dig to the cross: ${len.toFixed(0)} m, ${t}</button><button type="button" id="drop" style="flex:0 1 auto">Cancel</button></div>`;
  }
  fill(`
    <div class="crews">${card(w.N)}${card(w.S)}</div>
    <p id="news">${esc(G.news)}</p>
    ${aim}
    ${stuck ? `<div class="row" style="margin-bottom:8px"><button type="button" id="goWest">Turn aside, west</button><button type="button" id="goEast">Turn aside, east</button></div>` : ''}
    <div class="row">
      <button type="button" id="on20">${stuck ? 'Prop and push on 20 m' : 'Straight on 20 m'}</button>
      ${left > 1 && !stuck ? `<button type="button" id="toMid">To the middle, ${Math.round(Math.hypot(left, c.bel.y))} m</button>` : ''}
      <button type="button" id="hear">Tools down, listen</button>
    </div>
    <h3>Insurance</h3>
    <p class="soft">Two level tunnels can pass each other for ever. A crew that cuts across the line makes a net for the other to run into, and extra height forgives a bad level.</p>
    <div class="row">
      <button type="button" id="net"${left > 14 && !stuck ? '' : ' disabled'}>Dig on and cut a ${NET} m net</button>
      <button type="button" id="roof"${c.up >= MAX_UP ? ' disabled' : ''}>Roof 1 m higher</button>
      <button type="button" id="floor"${c.down >= MAX_DOWN ? ' disabled' : ''}>Floor ${FLOOR * 100} cm lower</button>
    </div>
    <h3>Time</h3>
    <div class="time"><i style="width:${Math.min(100, (clock(w) / PATIENCE) * 100)}%"></i></div>
    <p class="num">${years(clock(w))} of 16 years. North ${years(w.N.days)}, south ${years(w.S.days)}.</p>
    <label class="check"><input type="checkbox" id="dots"${G.cloud ? ' checked' : ''}><span>Show where the other crew could be</span></label>
    <details id="logBox"><summary>What has happened so far</summary><ul id="log">${G.log.map((t) => `<li>${esc(t)}</li>`).join('')}</ul></details>
    <button type="button" class="wide" id="stop">Stop and open the mountain</button>`, keep);
  for (const id of ['N', 'S']) on(`crew${id}`, 'click', () => { G.sel = id; tablet.target = null; tablet.focus(w[id]); refreshDots(); showDig(); tablet.draw(); });
  const r1 = (v) => Math.round(v * 10) / 10, go = (x, y) => [c.id, 'go', r1(x), r1(y)];
  const ahead = (d) => go(c.bel.x + Math.cos(c.bel.head) * d, c.bel.y + Math.sin(c.bel.head) * d);
  on('there', 'click', () => give([go(...tablet.target)]));
  on('drop', 'click', () => { tablet.target = null; tablet.draw(); showDig(); });
  on('on20', 'click', () => give([ahead(20)]));
  on('toMid', 'click', () => give([go(mid, 0)]));
  on('goWest', 'click', () => give([go(c.bel.x + f * 48, c.bel.y - 20)]));
  on('goEast', 'click', () => give([go(c.bel.x + f * 48, c.bel.y + 20)]));
  on('hear', 'click', () => give([[c.id, 'hear']]));
  on('roof', 'click', () => give([[c.id, 'cut', r1(c.up + 1), r1(c.down)]]));
  on('floor', 'click', () => give([[c.id, 'cut', r1(c.up), r1(c.down + FLOOR)]]));
  on('net', 'click', () => { const [cut, ...rest] = hook(c, L), start = mid - f * 16; give([...(left > 18 ? [go(start, 0)] : []), [cut[0], cut[1], Math.max(c.up, cut[2]), c.down], ...rest]); });
  on('dots', 'change', (e) => { G.cloud = e.target.checked; tablet.draw(); });
  on('stop', 'click', () => { S.gaveUp = 'you'; finish(); });
}
for (const [id, f] of [['#zoomIn', () => tablet.zoom(1.5)], ['#zoomOut', () => tablet.zoom(1 / 1.5)], ['#centre', () => { tablet.scale = Math.max(3, tablet.scale); tablet.focus(S.game.w[S.game.sel]); }], ['#all', () => tablet.fitBoth()]]) $(id).addEventListener('click', () => { f(); tablet.draw(); });

// ---------------------------------------------------------------- reveal

async function finish(atOnce = false) {
  const G = S.game, w = G.w, m = S.mountain, p = S.plan;
  phase('reveal'); save();
  scene.showPlan(p); scene.world = w; scene.grow = 1;
  const v = verdict(w, S.gaveUp), b = blameList(m, p, seed()), o = odds(m, p, 400);
  const miss = Math.abs(b.all.side), worse = o.sides.reduce((t, s) => t + (Math.abs(s) > miss), 0) / o.n;
  const total = dug(w), turns = w.N.turns + w.S.turns;
  const straight = miss < 1.8 && Math.abs(b.all.up) < 1.8;
  fill(`
    <h2>${v.title}</h2><p>${v.text}</p>
    <canvas class="inset" id="fromAbove" role="img" aria-label="Plan of the meeting place"></canvas>
    <canvas class="inset" id="fromSide" role="img" aria-label="Side view of the meeting place"></canvas>
    <p class="soft">Yellow is the north crew, red the south. Both views are to scale.</p>

    <h3>What your survey was really worth</h3>
    <p>Had both crews just dug straight to the middle, they would have been <b>${m1(b.all.side)}</b> apart sideways and <b>${m1(b.all.up)}</b> in height. ${straight ? 'That is close enough to meet.' : 'That is a miss.'} ${worse > 0.5 ? `You were lucky: ${Math.round(worse * 100)} in 100 surveyors with your plan would have missed by more.` : `You were unlucky: ${Math.round((1 - worse) * 100)} in 100 surveyors with your plan would have come closer.`}</p>
    <h3>Where the sideways miss came from</h3><ul class="blame">${b.side}</ul>
    <h3>Where the height came from</h3><ul class="blame">${b.up}</ul>
    <p class="soft">Bars to the right moved the north crew east, or up, relative to the south crew. Bars to the left did the opposite. Mistakes on opposite sides cancel.</p>
    ${turns ? `<p class="soft">Your ${turns} turns underground added errors of their own, which are not in these lists.</p>` : ''}

    ${m.real ? `<h3>You and Eupalinos</h3>
    <table><thead><tr><th></th><th>You</th><th>Eupalinos</th></tr></thead><tbody>
      <tr><th>Met</th><td>${w.met ? 'yes' : 'no'}</td><td>yes</td></tr>
      <tr><th>Step between the floors</th><td>${w.met ? m1(w.met.dz) : 'none'}</td><td>about 60 cm</td></tr>
      <tr><th>Dug beyond the straight line</th><td>${total > m.L ? `${Math.round(total - m.L)} m` : 'none'}</td><td>about 20 m</td></tr>
      <tr><th>Time</th><td>${years(clock(w))}</td><td>8 years or more (Kienast), 4 at most (Zambas)</td></tr>
    </tbody></table>
    <p class="soft" style="margin-top:8px">He turned aside for bad rock too, on the north side, then widened the target: both headings were bent to meet nearly at a right angle, and the northern roof was cut 2.5 m higher.</p>` : ''}

    <h3>Again</h3>
    <button type="button" class="go wide" id="share">Copy a link to this tunnel</button>
    <button type="button" class="wide" id="luck">Same mountain, new luck</button>
    <button type="button" class="wide" id="same">Same mountain, same luck, better plan</button>
    <p class="soft" id="shared" role="status"></p>
    ${about()}`, false);
  say(`${v.title} ${v.text}`);
  const paint = () => { if ($('#fromAbove')) insets($('#fromAbove'), $('#fromSide'), w); };
  paint(); S.paint = paint;
  on('share', 'click', async () => {
    const text = `${w.met ? 'My two tunnels met' : 'My two tunnels missed each other'} under ${S.name}.`;
    try { await navigator.clipboard.writeText(`${text} ${location.href}`); $('#shared').textContent = 'Copied. It opens on this tunnel, and lets your friend try the same mountain.'; } catch { $('#shared').textContent = 'Could not copy. The address bar already holds the link.'; }
  });
  on('luck', 'click', () => { newMountain(S.name, S.luck + 1); openSurvey(); });
  on('same', 'click', () => { newMountain(S.name, S.luck); openSurvey(); });
  const y0 = scene.yaw;
  if (atOnce) { scene.glass = 1; scene.draw(); return; }
  await animate(2600, (t) => { const s = t * t * (3 - 2 * t); scene.glass = s; scene.yaw = y0 + (-0.15 - y0) * s; scene.pitch = 0.5 + 0.12 * Math.sin(s * Math.PI); scene.draw(); });
}

function about() {
  return `<details id="about"><summary>What is known, and what is made up</summary>
    <p>The tunnel is real: 1,036 m long, dug from both ends in the 6th century BC, and still open to visitors on Samos. The two headings meet with a step of about 60 cm in the floor. Nobody wrote down how the line was set out. Over the top and round the side are the two main answers.</p>
    <p>The lengths, levels, letters on the wall (every ${LETTER} m), earshot and Eupalinos' precautions come from published studies. ${S.mountain.terrain || !S.mountain.real ? 'On Samos the hill itself is real, from satellite measurements 30 m apart.' : 'The real terrain could not be loaded, so this hill is only modelled.'} How badly a man aims a pole or cuts a right angle is my estimate, as are the days, the 120-day limit and the 16 years. <a href="https://github.com/SaridakisStamatisChristos/Eupalinos/blob/main/docs/MODEL.md">Every number and its source</a>.</p>
    <p class="soft">Terrain: Copernicus DEM GLO-30, © DLR e.V. 2010–2014 and © Airbus Defence and Space GmbH 2014–2018, provided under COPERNICUS by the European Union and ESA. Tunnel mouths: © OpenStreetMap contributors.</p>
  </details>`;
}

// ---------------------------------------------------------------- start

function open() {
  const g = decode(location.hash, makeMountain);
  newMountain(g.name, g.luck);
  if (!g.plan || problems(S.mountain, g.plan).length) { openSurvey(); return; }
  S.plan = g.plan; S.surveyed = true;
  if (!g.orders.length && !g.ended) { phase('survey'); scene.showPlan(S.plan); showNotes(false); return; }
  S.gaveUp = '';
  openDig(g.orders, g.ended);
}
let sized = 0;
new ResizeObserver(() => { cancelAnimationFrame(sized); sized = requestAnimationFrame(() => { if (!S.mountain) return; scene.draw(); tablet.draw(); if (S.phase === 'reveal') S.paint?.(); }); }).observe($('#stage'));
addEventListener('hashchange', () => { if (!S.busy) open(); });
document.fonts?.ready.then(() => { scene.draw(); tablet.draw(); });
try {
  const res = await fetch('data/kastro.json');
  if (res.ok) useGround(await res.json());
} catch { /* without the terrain, Samos falls back to the modelled hill and says so */ }
open();
