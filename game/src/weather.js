// weather.js — time-of-day palettes (dawn to night), sun and moon, drifting
// cloud puffs, and the gusting crosswind that makes landings honest work.

// dayT: 0 = first light, 0.35 = morning, 0.7 = dusk, 1 = night.
const STOPS = [
  { t: 0.0, skyTop: [38, 52, 110], skyMid: [122, 110, 168], horizon: [255, 166, 102], fog: [246, 178, 132],
    sun: [255, 196, 120], seaDeep: [16, 52, 92], seaShallow: [52, 140, 150], sand: [238, 205, 150],
    grass: [96, 152, 74], meadow: [128, 172, 82], fieldGold: [214, 176, 92], forest: [52, 110, 64],
    forestDark: [38, 86, 56], rock: [128, 112, 104], snow: [245, 240, 238], light: 0.82, lamps: 0.75 },
  { t: 0.35, skyTop: [52, 118, 196], skyMid: [118, 178, 226], horizon: [206, 232, 244], fog: [196, 224, 238],
    sun: [255, 244, 200], seaDeep: [14, 70, 130], seaShallow: [64, 170, 178], sand: [244, 218, 164],
    grass: [104, 168, 80], meadow: [140, 190, 90], fieldGold: [226, 190, 100], forest: [56, 122, 70],
    forestDark: [42, 96, 60], rock: [140, 124, 112], snow: [252, 250, 248], light: 1.0, lamps: 0.15 },
  { t: 0.7, skyTop: [44, 44, 96], skyMid: [150, 84, 120], horizon: [255, 128, 74], fog: [232, 140, 104],
    sun: [255, 150, 80], seaDeep: [18, 44, 84], seaShallow: [70, 118, 132], sand: [226, 182, 134],
    grass: [78, 128, 66], meadow: [104, 146, 72], fieldGold: [198, 152, 80], forest: [42, 92, 56],
    forestDark: [30, 70, 46], rock: [112, 94, 92], snow: [240, 214, 206], light: 0.78, lamps: 0.85 },
  { t: 1.0, skyTop: [6, 10, 32], skyMid: [16, 26, 58], horizon: [38, 52, 88], fog: [30, 42, 72],
    sun: [230, 238, 255], seaDeep: [6, 18, 44], seaShallow: [18, 48, 78], sand: [110, 104, 96],
    grass: [34, 64, 44], meadow: [42, 74, 48], fieldGold: [96, 82, 52], forest: [22, 52, 38],
    forestDark: [16, 40, 30], rock: [62, 60, 66], snow: [170, 182, 205], light: 0.5, lamps: 1.0 },
];

export function paletteAt(dayT) {
  const t = Math.max(0, Math.min(1, dayT));
  let a = STOPS[0], b = STOPS[STOPS.length - 1];
  for (let i = 0; i < STOPS.length - 1; i++) {
    if (t >= STOPS[i].t && t <= STOPS[i + 1].t) { a = STOPS[i]; b = STOPS[i + 1]; break; }
  }
  const f = b.t === a.t ? 0 : (t - a.t) / (b.t - a.t);
  const out = {};
  for (const key of Object.keys(a)) {
    if (key === 't') continue;
    out[key] = Array.isArray(a[key])
      ? a[key].map((v, i) => v + (b[key][i] - v) * f)
      : a[key] + (b[key] - a[key]) * f;
  }
  return out;
}

// Sun azimuth/elevation from dayT; at night this becomes the moon.
export function sunDirection(dayT) {
  const arc = Math.PI * (0.08 + dayT * 0.95);
  return {
    azimuth: dayT > 0.86 ? 108 : 84 + dayT * 178, // degrees, east -> west; moon rises east again
    elevation: dayT > 0.86 ? 0.42 : Math.sin(arc) * 0.85 - 0.08, // moon rides high
    isMoon: dayT > 0.86,
  };
}

export function buildClouds() {
  const clouds = [];
  let s = 987654321;
  const rand = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
  for (let i = 0; i < 64; i++) {
    clouds.push({
      x: (rand() - 0.5) * 16000 + 1500,
      z: (rand() - 0.5) * 14000 - 800,
      alt: 680 + rand() * 460,
      r: 80 + rand() * 150,
      puffs: 4 + Math.floor(rand() * 4),
      seed: rand() * 100,
    });
  }
  return clouds;
}

// Gusting wind: a steady breeze plus slow sine gusts and a whisper of
// turbulence near the ground. Returns metres/second in world axes.
export function windAt(time, alt, strength = 1) {
  const gust = Math.sin(time * 0.23) * 0.5 + Math.sin(time * 0.71 + 1.7) * 0.35;
  const base = (3.2 + gust * 2.4) * strength;
  const dir = 2.25 + Math.sin(time * 0.05) * 0.35; // roughly from the south-west
  const groundRough = alt < 90 ? Math.sin(time * 2.7) * (90 - alt) / 90 * 1.6 : 0;
  return { x: Math.sin(dir) * base, z: -Math.cos(dir) * base, lift: groundRough };
}

export function compassName(headingDeg) {
  const names = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  return names[Math.round(((headingDeg % 360) + 360) % 360 / 45) % 8];
}
