/**
 * Cuts the real ground around Mount Kastro out of the Copernicus elevation model and turns it to lie along the tunnel.
 * Runs in the build (`npm run terrain`) and writes data/kastro.json, which is not kept in the repository.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fromArrayBuffer } from 'geotiff';

const TILE = 'Copernicus_DSM_COG_10_N37_00_E026_00_DEM', N = 3600, L = 1036;
// OpenStreetMap nodes 915625081 and 275565117. They stand 1,020 m apart: the rest of the 1,036 is shared between the ends.
const north = { lat: 37.7029952, lon: 26.9250442 }, south = { lat: 37.6946753, lon: 26.9299528 };

mkdirSync('.cache', { recursive: true }); mkdirSync('data', { recursive: true });
const file = `.cache/${TILE}.tif`;
if (!existsSync(file)) {
  const res = await fetch(`https://copernicus-dem-30m.s3.eu-central-1.amazonaws.com/${TILE}/${TILE}.tif`);
  if (!res.ok) throw new Error(`terrain: ${res.status}`);
  writeFileSync(file, Buffer.from(await res.arrayBuffer()));
}
const image = await (await fromArrayBuffer(new Uint8Array(readFileSync(file)).buffer)).getImage();
if (image.getWidth() !== N || image.getHeight() !== N) throw new Error('unexpected tile size');
const px = await image.readRasters({ interleave: true });

const post = (r, c) => px[r * N + c];
const cubic = (a, b, c, d, t) => b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
const ground = (lat, lon) => {
  const r = (38 - lat) * N, c = (lon - 26) * N, r0 = Math.floor(r), c0 = Math.floor(c);
  const row = (k) => cubic(post(k, c0 - 1), post(k, c0), post(k, c0 + 1), post(k, c0 + 2), c - c0);
  return cubic(row(r0 - 1), row(r0), row(r0 + 1), row(r0 + 2), r - r0);
};
const mid = { lat: (north.lat + south.lat) / 2, lon: (north.lon + south.lon) / 2 }, f = (mid.lat * Math.PI) / 180;
const perLat = 111132.92 - 559.82 * Math.cos(2 * f) + 1.175 * Math.cos(4 * f), perLon = 111412.84 * Math.cos(f) - 93.5 * Math.cos(3 * f);
const de = (south.lon - north.lon) * perLon, dn = (south.lat - north.lat) * perLat, apart = Math.hypot(de, dn);
const ue = de / apart, un = dn / apart; // along the line; its left hand, (-un, ue), points east
const step = 15, x0 = -300, y0 = -945, cols = Math.round((L + 600) / step) + 1, rows = Math.round(1950 / step) + 1, heights = [];
for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
  const a = x0 + i * step - L / 2, b = y0 + j * step;
  heights.push(Math.round(ground(mid.lat + (a * un + b * ue) / perLat, mid.lon + (a * ue - b * un) / perLon) * 10));
}
writeFileSync('data/kastro.json', JSON.stringify({ source: `${TILE}, decimetres`, step, x0, y0, cols, rows, heights }));
const at = (x, y) => heights[Math.round((y - y0) / step) * cols + Math.round((x - x0) / step)] / 10;
console.log(`mouths ${apart.toFixed(1)} m apart on the map, heading ${((Math.atan2(ue, un) * 180) / Math.PI).toFixed(1)}°; ground ${at(0, 0)} m and ${at(L, 0)} m`);
console.log('along the line, every 60 m from the north mouth:', Array.from({ length: 19 }, (_, i) => Math.round(at(Math.min(L, i * 60), 0))).join(' '));
for (const y of [-900, -750, -600, -450, -300, -150, 150, 300, 450, 600, 750, 900]) console.log(`${Math.abs(y)} m ${y < 0 ? 'west' : 'east'}:`.padEnd(12), Array.from({ length: 14 }, (_, i) => String(Math.round(at(-240 + i * 120, y))).padStart(4)).join(''));
