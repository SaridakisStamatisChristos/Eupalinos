/** Picks tapping through rock: louder when near, and from the side it comes from. */
let ctx = null;
export function taps(loud, side) {
  try {
    ctx ??= new AudioContext();
    ctx.resume();
    const t0 = ctx.currentTime + 0.08;
    const noise = ctx.createBuffer(1, ctx.sampleRate * 0.2, ctx.sampleRate), d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.012));
    for (const at of [0, 0.42, 0.84, 1.26]) {
      const src = ctx.createBufferSource(), low = ctx.createBiquadFilter(), gain = ctx.createGain(), pan = ctx.createStereoPanner();
      src.buffer = noise; low.type = 'lowpass'; low.frequency.value = 350 + 2200 * loud; gain.gain.value = 0.08 + 0.7 * loud; pan.pan.value = Math.max(-1, Math.min(1, side));
      src.connect(low).connect(gain).connect(pan).connect(ctx.destination); src.start(t0 + at);
    }
  } catch { /* no sound here: the words say the same */ }
}
