/** Seeded randomness. Every source of error has its own named stream, so one can be switched off without disturbing the rest. */

function hash(text) {
  let a = 0xdeadbeef, b = 0x41c6ce57, c = 0x9e3779b9, d = 0x7f4a7c15;
  for (let i = 0; i < text.length; i++) {
    const k = text.charCodeAt(i);
    a = Math.imul(a ^ k, 2654435761); b = Math.imul(b ^ k, 1597334677);
    c = Math.imul(c ^ k, 3266489909); d = Math.imul(d ^ k, 668265263);
    a ^= b >>> 15; b ^= c >>> 13; c ^= d >>> 16; d ^= a >>> 14;
  }
  return [a >>> 0, b >>> 0, c >>> 0, d >>> 0];
}

export function stream(...parts) {
  let [a, b, c, d] = hash(parts.join('|'));
  const next = () => {
    const t = (((a + b) | 0) + d) | 0;
    d = (d + 1) | 0;
    a = b ^ (b >>> 9);
    b = (c + (c << 3)) | 0;
    c = (c << 21) | (c >>> 11);
    c = (c + t) | 0;
    return (t >>> 0) / 4294967296;
  };
  for (let i = 0; i < 12; i++) next();
  let spare = null;
  const normal = () => {
    if (spare !== null) { const s = spare; spare = null; return s; }
    let u, v, s;
    do { u = next() * 2 - 1; v = next() * 2 - 1; s = u * u + v * v; } while (s >= 1 || s === 0);
    const m = Math.sqrt((-2 * Math.log(s)) / s);
    spare = v * m;
    return u * m;
  };
  return { next, normal, between: (lo, hi) => lo + (hi - lo) * next() };
}
