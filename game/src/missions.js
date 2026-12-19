// missions.js — one day's mail run in five legs: dawn takeoff, harbour
// rings, the far delivery, a dusk canyon dash, and the night landing home.
// Each objective knows its place in the sky and what it pays.

export const RINGS = [
  { id: 'dawn-ring', x: 950, z: -420, alt: 240, radius: 62, heading: 55 },
  { id: 'harbour-1', x: 1850, z: -1150, alt: 300, radius: 58, heading: 62 },
  { id: 'harbour-2', x: 2450, z: -1620, alt: 250, radius: 54, heading: 78 },
  { id: 'harbour-3', x: 3050, z: -2050, alt: 320, radius: 54, heading: 95 },
  { id: 'ember-gate', x: 4450, z: 250, alt: 380, radius: 60, heading: 105 },
  { id: 'canyon-1', x: 3600, z: -600, alt: 420, radius: 56, heading: 245 },
  { id: 'canyon-2', x: 1500, z: -2350, alt: 360, radius: 52, heading: 262 },
  { id: 'canyon-3', x: -900, z: -2750, alt: 430, radius: 52, heading: 250 },
  { id: 'home-gate', x: -1500, z: -900, alt: 300, radius: 60, heading: 128 },
];

const ring = (id) => RINGS.find((r) => r.id === id);

export const MISSIONS = [
  {
    title: 'LEG 1 · FIRST LIGHT', dayT: 0.0, wind: 0.7,
    brief: 'Take off from Gullwing Strip and climb through the dawn ring.',
    objectives: [
      { kind: 'takeoff', label: 'Take off — full throttle, rotate at 58 kt', x: 0, z: 120, alt: 60, pay: 150 },
      { kind: 'ring', ring: ring('dawn-ring'), label: 'Thread the dawn ring', pay: 300 },
    ],
  },
  {
    title: 'LEG 2 · HARBOUR POST', dayT: 0.16, wind: 0.9,
    brief: 'Three rings over the harbour town — mind the rooftops.',
    objectives: [
      { kind: 'ring', ring: ring('harbour-1'), label: 'Harbour ring 1 of 3', pay: 300 },
      { kind: 'ring', ring: ring('harbour-2'), label: 'Harbour ring 2 of 3', pay: 300 },
      { kind: 'ring', ring: ring('harbour-3'), label: 'Harbour ring 3 of 3', pay: 350 },
    ],
  },
  {
    title: 'LEG 3 · THE FAR SACK', dayT: 0.34, wind: 1.0,
    brief: 'Carry the mail sack to Ember Isle and put her down gently.',
    objectives: [
      { kind: 'ring', ring: ring('ember-gate'), label: 'Through the Ember gate', pay: 350 },
      { kind: 'land', runwayId: 'ember', label: 'Land at Ember Field (gear G, flaps F)', x: 4900, z: 1280, alt: 22, pay: 600 },
    ],
  },
  {
    title: 'LEG 4 · DUSK RUN', dayT: 0.68, wind: 1.25,
    brief: 'Refuelled and reloaded. Race the sunset through the canyon gates.',
    objectives: [
      { kind: 'takeoff', label: 'Take off from Ember Field', x: 4900, z: 1280, alt: 80, pay: 150 },
      { kind: 'ring', ring: ring('canyon-1'), label: 'Canyon gate 1 of 3', pay: 400 },
      { kind: 'ring', ring: ring('canyon-2'), label: 'Canyon gate 2 of 3', pay: 400 },
      { kind: 'ring', ring: ring('canyon-3'), label: 'Canyon gate 3 of 3', pay: 450 },
    ],
  },
  {
    title: 'LEG 5 · NIGHT MAIL', dayT: 0.94, wind: 1.1,
    brief: 'Home in the dark. Follow the gate, then land on the runway lights.',
    objectives: [
      { kind: 'ring', ring: ring('home-gate'), label: 'Through the home gate', pay: 450 },
      { kind: 'land', runwayId: 'gullwing', label: 'Land at Gullwing Strip — grease it', x: 0, z: 120, alt: 16, pay: 800 },
    ],
  },
];

export function objectivePoint(obj) {
  if (obj.kind === 'ring') return { x: obj.ring.x, z: obj.ring.z, alt: obj.ring.alt };
  return { x: obj.x, z: obj.z, alt: obj.alt };
}

// Did the plane pass through the ring's disc this frame? Segment vs plane.
export function crossedRing(prev, now, ringDef) {
  const a = (ringDef.heading * Math.PI) / 180;
  const nx = Math.sin(a), nz = -Math.cos(a);
  const dPrev = (prev.x - ringDef.x) * nx + (prev.z - ringDef.z) * nz;
  const dNow = (now.x - ringDef.x) * nx + (now.z - ringDef.z) * nz;
  if (dPrev === 0 || Math.sign(dPrev) === Math.sign(dNow)) return null;
  const t = Math.abs(dPrev) / (Math.abs(dPrev) + Math.abs(dNow));
  const cx = prev.x + (now.x - prev.x) * t;
  const cz = prev.z + (now.z - prev.z) * t;
  const calt = prev.alt + (now.alt - prev.alt) * t;
  const offCentre = Math.hypot(cx - ringDef.x, cz - ringDef.z, calt - ringDef.alt);
  return { through: offCentre < ringDef.radius, offCentre };
}

export function gradeForScore(score, damage, fuelLeft) {
  const total = score + Math.round(fuelLeft * 4) - Math.round(damage * 6);
  if (total >= 5200) return { letter: 'S', title: 'Legend of the Dawnpost', total };
  if (total >= 4400) return { letter: 'A', title: 'First-class mail pilot', total };
  if (total >= 3500) return { letter: 'B', title: 'Steady postie', total };
  if (total >= 2400) return { letter: 'C', title: 'The mail got there. Mostly.', total };
  return { letter: 'D', title: 'Soggy envelopes', total };
}
