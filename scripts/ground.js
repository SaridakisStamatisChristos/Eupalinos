/** For Node only: load the terrain the build made, if it is there. */
import { existsSync, readFileSync } from 'node:fs';
import { useGround } from '../src/mountain.js';

const file = new URL('../data/kastro.json', import.meta.url);
export const loaded = existsSync(file) && useGround(JSON.parse(readFileSync(file, 'utf8')));
