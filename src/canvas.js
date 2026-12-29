export const css = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
export const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Size a canvas to its box and return a context in CSS pixels. */
export function fit(canvas) {
  const w = canvas.clientWidth, h = canvas.clientHeight, r = Math.min(2, devicePixelRatio || 1);
  if (canvas.width !== Math.round(w * r) || canvas.height !== Math.round(h * r)) {
    canvas.width = Math.round(w * r); canvas.height = Math.round(h * r);
  }
  const g = canvas.getContext('2d');
  g.setTransform(r, 0, 0, r, 0, 0);
  g.clearRect(0, 0, w, h);
  return { g, w, h };
}

/** Run `step(0..1)` over some time. Resolves when finished; jumps to the end if motion is unwelcome. */
export function animate(ms, step) {
  return new Promise((done) => {
    if (still() || document.hidden) { step(1); done(); return; }
    const from = performance.now();
    let over = false;
    const finish = () => { if (over) return; over = true; step(1); done(); };
    const tick = (now) => {
      if (over) return;
      const t = Math.min(1, Math.max(0, (now - from) / ms));
      if (t < 1) { step(t); requestAnimationFrame(tick); } else finish();
    };
    requestAnimationFrame(tick);
    // a hidden tab stops frames: never leave the game waiting
    setTimeout(finish, ms + 600);
  });
}

/** Drag, pinch, wheel and tap on a canvas, for mouse and touch alike. */
export function gestures(el, { drag, zoom, tap, start, end }) {
  const down = new Map();
  let moved = 0, spread = 0, first = null;
  const at = (e) => { const r = el.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  el.addEventListener('pointerdown', (e) => {
    if (e.button) return;
    el.setPointerCapture(e.pointerId);
    const p = at(e);
    down.set(e.pointerId, p);
    if (down.size === 1) { moved = 0; first = p; start?.(p); }
    spread = 0;
  });
  el.addEventListener('pointermove', (e) => {
    const was = down.get(e.pointerId);
    if (!was) return;
    const p = at(e);
    down.set(e.pointerId, p);
    if (down.size === 2) {
      const [a, b] = [...down.values()], d = Math.hypot(a.x - b.x, a.y - b.y);
      if (spread) zoom?.(d / spread, { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
      spread = d; moved = 99;
    } else {
      moved = Math.max(moved, Math.hypot(p.x - first.x, p.y - first.y));
      if (moved > 7) drag?.(p.x - was.x, p.y - was.y, p);
    }
  });
  const up = (e) => {
    if (!down.delete(e.pointerId)) return;
    if (!down.size) { if (moved <= 7 && e.type === 'pointerup') tap?.(first); end?.(moved > 7); }
  };
  el.addEventListener('pointerup', up);
  el.addEventListener('pointercancel', up);
  el.addEventListener('wheel', (e) => { if (!zoom) return; e.preventDefault(); zoom(Math.exp(-e.deltaY * 0.0015), at(e)); }, { passive: false });
}
