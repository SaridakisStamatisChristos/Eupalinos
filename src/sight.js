/** Taking a sight by hand. You stand behind a plumb line and wave a man with a pole left or right until he is in line. */
import { css, fit, gestures } from './canvas.js';

const PX = 0.00025; // radians in one pixel

export function takeSights(dialog, distances) {
  return new Promise((done) => {
    const out = [];
    let k = 0, off = 0, born = 0, frame = 0;
    dialog.innerHTML = `<h2 id="sightTitle"></h2><p>Drag until the far pole stands behind the plumb line, then mark it. Wind sways the line and hot air bends the pole. The longer you wait, the worse it gets.</p>
      <canvas id="view" role="img" aria-label="Plumb line and far pole"></canvas>
      <div class="row"><button type="button" data-n="-1" aria-label="Wave him left">Left</button><button type="button" data-n="1" aria-label="Wave him right">Right</button><button type="button" class="go" id="mark">Mark it</button></div>`;
    const view = dialog.querySelector('#view'), title = dialog.querySelector('h2');
    const next = () => {
      title.textContent = `Sight ${k + 1} of ${distances.length}: ${Math.round(distances[k])} m`;
      off = (Math.random() < 0.5 ? -1 : 1) * (45 + Math.random() * 60); born = performance.now();
    };
    const sway = (t, a, b) => Math.sin(t * a) * 0.6 + Math.sin(t * b + 1.3) * 0.4;
    const draw = (now) => {
      const { g, w, h } = fit(view), t = (now - born) / 1000, rough = Math.min(2.2, 1 + t * 0.06), base = h * 0.62;
      const sky = g.createLinearGradient(0, 0, 0, base); sky.addColorStop(0, '#b9cdd2'); sky.addColorStop(1, '#e4e9e2');
      g.fillStyle = sky; g.fillRect(0, 0, w, h);
      g.fillStyle = '#a7b29a'; g.beginPath(); g.moveTo(0, h);
      for (let x = 0; x <= w; x += 8) g.lineTo(x, base + 7 * Math.sin(x / 47 + k) + 4 * Math.sin(x / 19 + 2 * k));
      g.lineTo(w, h); g.fill();
      const tall = Math.min(110, Math.max(38, 9000 / distances[k])), x0 = w / 2 + off;
      g.strokeStyle = '#a63d26'; g.lineWidth = Math.max(2.5, 700 / distances[k]); g.beginPath();
      for (let i = 0; i <= 16; i++) { const y = base + 8 - (tall * i) / 16; g.lineTo(x0 + rough * 5 * sway(t + i * 0.13, 2.7, 6.1), y); }
      g.stroke();
      const swing = rough * 6 * sway(t, 1.7, 0.9);
      g.strokeStyle = '#17282b'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(w / 2, 0); g.quadraticCurveTo(w / 2 + swing * 0.4, h * 0.5, w / 2 + swing, h - 34); g.stroke();
      g.fillStyle = '#17282b'; g.beginPath(); g.moveTo(w / 2 + swing - 8, h - 34); g.lineTo(w / 2 + swing + 8, h - 34); g.lineTo(w / 2 + swing, h - 10); g.fill();
      frame = requestAnimationFrame(draw);
    };
    gestures(view, { drag: (dx) => { off += dx * 0.5; } });
    dialog.querySelectorAll('[data-n]').forEach((b) => { b.onclick = () => { off += Number(b.dataset.n) * 4; }; });
    const finish = (v) => { cancelAnimationFrame(frame); dialog.onclose = null; if (dialog.open) dialog.close(); done(v); };
    dialog.querySelector('#mark').onclick = () => {
      // looking south, a pole too far right stands too far west
      out.push(Math.max(-0.05, Math.min(0.05, Math.round(-off * PX * 1e5) / 1e5)));
      if (++k === distances.length) finish(out); else next();
    };
    dialog.onclose = () => finish(null);
    dialog.showModal(); next(); frame = requestAnimationFrame(draw);
    dialog.style.borderTop = `6px solid ${css('--miltos')}`;
  });
}
