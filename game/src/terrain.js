// terrain.js — the Dawnpost archipelago: analytic heightfield islands, sea,
// airstrips flattened into the hills, and every placed thing (harbour town,
// villages, pine forests, lighthouse, boats) generated deterministically.

export const ISLANDS = [
  { name: 'Gullwing', x: 0, z: 0, sigma: 620, peak: 225 },
  { name: 'Harbour Isle', x: 2700, z: -1900, sigma: 760, peak: 300 },
  { name: 'Ember Isle', x: 5400, z: 700, sigma: 560, peak: 430 },
  { name: 'Canyon Isle', x: -2600, z: -2700, sigma: 700, peak: 390 },
  { name: 'Sister Rock', x: 1500, z: -750, sigma: 190, peak: 120 },
  { name: 'Far Peak', x: -900, z: -5200, sigma: 900, peak: 460 },
  { name: 'Eastwatch', x: 6800, z: -2600, sigma: 800, peak: 380 },
  { name: 'Southmere', x: 900, z: 3400, sigma: 720, peak: 190 },
  { name: 'Westhorn', x: -4600, z: 600, sigma: 820, peak: 420 },
];

// Airstrips: centre, heading (degrees, 0 = north), length, flattened elevation.
export const RUNWAYS = [
  { id: 'gullwing', name: 'Gullwing Strip', x: 0, z: 120, heading: 90, length: 620, width: 34, elev: 16 },
  { id: 'ember', name: 'Ember Field', x: 4900, z: 1280, heading: 55, length: 560, width: 32, elev: 22 },
  { id: 'harbour', name: 'Harbour Strip', x: 3050, z: -1250, heading: 130, length: 520, width: 30, elev: 14 },
];

export function runwayEnds(rw) {
  const a = (rw.heading * Math.PI) / 180;
  const dx = Math.sin(a), dz = -Math.cos(a);
  return {
    dx, dz,
    ax: rw.x - dx * rw.length / 2, az: rw.z - dz * rw.length / 2,
    bx: rw.x + dx * rw.length / 2, bz: rw.z + dz * rw.length / 2,
  };
}

// Distance from a point to a runway centreline segment, and where along it.
export function runwayDistance(rw, x, z) {
  const e = runwayEnds(rw);
  const px = x - e.ax, pz = z - e.az;
  const along = px * e.dx + pz * e.dz;
  const clamped = Math.max(0, Math.min(rw.length, along));
  const cx = e.ax + e.dx * clamped, cz = e.az + e.dz * clamped;
  return { dist: Math.hypot(x - cx, z - cz), along, lateral: px * e.dz - pz * e.dx };
}

// --- deterministic value noise ---------------------------------------------
function hash2(ix, iz) {
  let n = (ix * 374761393 + iz * 668265263) | 0;
  n = (n ^ (n >> 13)) | 0;
  n = Math.imul(n, 1274126177);
  return ((n ^ (n >> 16)) >>> 0) / 4294967295;
}
function smoothNoise(x, z) {
  const ix = Math.floor(x), iz = Math.floor(z);
  const fx = x - ix, fz = z - iz;
  const sx = fx * fx * (3 - 2 * fx), sz = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz), b = hash2(ix + 1, iz), c = hash2(ix, iz + 1), d = hash2(ix + 1, iz + 1);
  return a + (b - a) * sx + (c - a) * sz + (a - b - c + d) * sx * sz;
}
export function fbm(x, z) {
  return smoothNoise(x, z) * 0.55 + smoothNoise(x * 2.13 + 7, z * 2.13 + 3) * 0.3 +
    smoothNoise(x * 4.7 + 13, z * 4.7 + 9) * 0.15;
}

// Height of the land (metres above sea level; negative is seabed).
export function terrainHeight(x, z) {
  let h = -26;
  for (const isl of ISLANDS) {
    const dx = x - isl.x, dz = z - isl.z;
    const d2 = dx * dx + dz * dz;
    const fall = Math.exp(-d2 / (2 * isl.sigma * isl.sigma));
    if (fall < 0.004) continue;
    const ridge = 0.55 + 0.75 * fbm(x / 420 + isl.x * 0.001, z / 420 + isl.z * 0.001);
    h += isl.peak * fall * ridge;
  }
  // Gentle seabed undulation so shallows read through the water colour.
  h += (fbm(x / 900, z / 900) - 0.5) * 4;
  // Flatten a shelf around each airstrip so strips sit in the land.
  for (const rw of RUNWAYS) {
    const { dist } = runwayDistance(rw, x, z);
    const shelf = 300;
    if (dist < shelf) {
      const t = dist / shelf;
      const blend = 1 - t * t * (3 - 2 * t);
      h = h * (1 - blend) + rw.elev * blend;
    }
  }
  return h;
}

export function groundHeight(x, z) {
  return Math.max(0, terrainHeight(x, z));
}

// Colour of a terrain facet from its height, slope and a patchwork field tint.
export function terrainColour(h, slope, x, z, palette) {
  if (h < 0.4) { // sea: deep to shallow turquoise
    const t = Math.max(0, Math.min(1, (h + 26) / 26));
    return mix(palette.seaDeep, palette.seaShallow, t * t);
  }
  if (h < 2.1) return palette.sand;
  const field = hash2(Math.floor(x / 270), Math.floor(z / 270));
  let base;
  if (h < 42) base = field > 0.62 ? palette.fieldGold : field > 0.3 ? palette.grass : palette.meadow;
  else if (h < 170) base = field > 0.5 ? palette.forest : palette.grass;
  else if (h < 310) base = palette.forestDark;
  else base = palette.rock;
  if (slope > 0.85) base = palette.rock;
  if (h > 300 && slope < 1.4) base = palette.snow;
  const shade = 0.95 + field * 0.1;
  return [base[0] * shade, base[1] * shade, base[2] * shade];
}

export function mix(a, b, t) {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}
export function css(c, alpha = 1) {
  return `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${alpha})`;
}

// --- placed things ----------------------------------------------------------
function seededRandom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function buildScenery() {
  const rand = seededRandom(20261219);
  const trees = [], houses = [], boats = [];

  for (const isl of ISLANDS) {
    const count = Math.floor(isl.sigma * 0.55);
    for (let i = 0; i < count; i++) {
      const a = rand() * Math.PI * 2;
      const r = Math.sqrt(rand()) * isl.sigma * 1.55;
      const x = isl.x + Math.cos(a) * r, z = isl.z + Math.sin(a) * r;
      const h = terrainHeight(x, z);
      if (h < 5 || h > 210) continue;
      if (RUNWAYS.some((rw) => runwayDistance(rw, x, z).dist < 90)) continue;
      trees.push({ x, z, h, s: 9 + rand() * 13, tint: rand() });
    }
  }

  // Harbour town: a lit crescent of houses around the bay on Harbour Isle.
  for (let i = 0; i < 150; i++) {
    const a = -2.5 + rand() * 2.1;
    const r = 380 + rand() * 520;
    const x = 2700 + Math.cos(a) * r, z = -1900 + Math.sin(a) * r;
    const h = terrainHeight(x, z);
    if (h < 3 || h > 85) continue;
    if (RUNWAYS.some((rw) => runwayDistance(rw, x, z).dist < 110)) continue;
    houses.push({ x, z, h, w: 12 + rand() * 14, d: 11 + rand() * 12, tall: 8 + rand() * 14, rot: rand() * Math.PI, hue: rand() });
  }
  // Villages by the home strip and Ember Field.
  for (const [cx, cz, n] of [[-560, 600, 34], [5300, 1620, 26], [3300, -950, 20]]) {
    for (let i = 0; i < n; i++) {
      const x = cx + (rand() - 0.5) * 620, z = cz + (rand() - 0.5) * 620;
      const h = terrainHeight(x, z);
      if (h < 3 || h > 70) continue;
      if (RUNWAYS.some((rw) => runwayDistance(rw, x, z).dist < 100)) continue;
      houses.push({ x, z, h, w: 11 + rand() * 12, d: 10 + rand() * 11, tall: 7 + rand() * 10, rot: rand() * Math.PI, hue: rand() });
    }
  }
  for (let i = 0; i < 26; i++) {
    const x = (rand() - 0.5) * 9000 + 1800, z = (rand() - 0.5) * 7000 - 600;
    if (terrainHeight(x, z) > -4) continue;
    boats.push({ x, z, rot: rand() * Math.PI * 2, s: 14 + rand() * 16 });
  }

  const lighthouse = { x: 1500, z: -750, h: terrainHeight(1500, -750) };
  return { trees, houses, boats, lighthouse };
}
