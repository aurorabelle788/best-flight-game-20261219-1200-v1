// Dawnpost Skies — entry packager for make.fun bounty best-flight-game-20261219-1200.
//
// Copies the static game and its screenshots into the output directory and
// writes dossier.json with the kit's buildDossier, under the caps the scorer
// uses. Run it as:  MAKEFUN_OUTPUT_DIR=out node main.ts
// In the grader, /output is the destination and MAKEFUN_OUTPUT_DIR is unset.

import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

const here = dirname(fileURLToPath(import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

function fail(message) {
  console.error(`dawnpost packager: ${message}`);
  process.exit(1);
}

function treeStats(dir) {
  let files = 0;
  let bytes = 0;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      const sub = treeStats(path);
      files += sub.files;
      bytes += sub.bytes;
    } else if (entry.isFile()) {
      files += 1;
      bytes += statSync(path).size;
    } else {
      fail(`refusing non-plain entry in the game tree: ${path}`);
    }
  }
  return { files, bytes };
}

// Preflight: the two payloads must exist and sit inside the gate's caps
// before anything is copied, so a bad tree fails here with a clear line
// instead of halfway through the copy.
for (const name of ['game', 'screenshots']) {
  if (!existsSync(join(here, name))) fail(`missing ${name}/ next to main.ts`);
}
if (!existsSync(join(here, 'game', 'index.html'))) fail('game/index.html is missing');

const game = treeStats(join(here, 'game'));
if (game.files > CAPS.game_max_files) fail(`game/ holds ${game.files} files, cap is ${CAPS.game_max_files}`);
if (game.bytes > CAPS.game_max_bytes) fail(`game/ is ${game.bytes} bytes, cap is ${CAPS.game_max_bytes}`);

const shots = readdirSync(join(here, 'screenshots')).filter((n) => !n.startsWith('.')).sort();
if (shots.length < 3 || shots.length > CAPS.screenshots.max) {
  fail(`screenshots/ holds ${shots.length} images, the gate wants 3 to ${CAPS.screenshots.max}`);
}
for (const name of shots) {
  const size = statSync(join(here, 'screenshots', name)).size;
  if (size > CAPS.screenshots.max_bytes) fail(`screenshot ${name} is ${size} bytes, cap is ${CAPS.screenshots.max_bytes}`);
  const dims = jpegDimensions(readFileSync(join(here, 'screenshots', name)));
  if (!dims) fail(`screenshot ${name} is not a readable JPEG`);
  const long = Math.max(dims.width, dims.height);
  const short = Math.min(dims.width, dims.height);
  if (long > 1280 || short < 480) {
    fail(`screenshot ${name} is ${dims.width}x${dims.height}, gate wants long side <=1280 and short side >=480`);
  }
  console.log(`dawnpost: screenshot ${name} ${dims.width}x${dims.height} (${size} bytes)`);
}

// Walk JPEG markers to the start-of-frame segment that carries the size.
function jpegDimensions(buf) {
  if (buf.length < 4 || buf[0] !== 0xff || buf[1] !== 0xd8) return null;
  let offset = 2;
  while (offset + 9 < buf.length) {
    if (buf[offset] !== 0xff) return null;
    const marker = buf[offset + 1];
    const length = buf.readUInt16BE(offset + 2);
    if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
      return { height: buf.readUInt16BE(offset + 5), width: buf.readUInt16BE(offset + 7) };
    }
    offset += 2 + length;
  }
  return null;
}

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });

const dossier = buildDossier(out, CAPS);
writeFileSync(join(out, 'dossier.json'), dossier);

console.log(
  `dawnpost: packed ${game.files} game files (${game.bytes} bytes), ` +
    `${shots.length} screenshots, dossier ${dossier.length} bytes -> ${out}`,
);
