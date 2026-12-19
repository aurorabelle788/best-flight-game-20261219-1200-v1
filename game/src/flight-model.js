// flight-model.js — Postie's arcade-but-honest aerodynamics: throttle and
// drag, bank-to-turn, stall buffet, flaps and gear drag, ground effect,
// fuel burn, and landing verdicts graded by sink, speed and centreline.

import { groundHeight, runwayDistance, RUNWAYS } from './terrain.js';
import { windAt } from './weather.js';

export const PLANE = {
  stallSpeed: 23,        // m/s, clean
  flapStallSpeed: 18,
  rotateSpeed: 30,
  maxSpeed: 82,
  fuelCapacity: 100,
};

export function newFlightState() {
  return {
    x: -240, z: 120, alt: 17.4,          // parked at the Gullwing threshold
    heading: Math.PI / 2,                  // facing east down the strip
    pitch: 0, roll: 0, speed: 0, vs: 0,
    throttle: 0, fuel: PLANE.fuelCapacity, damage: 0,
    gearDown: true, flaps: 0, brake: false,
    onGround: true, stalled: false, engineOn: true,
    groundRoll: 0, lastTouchdown: null,
  };
}

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// controls: { pitchInput -1..1 (nose up +), rollInput -1..1, throttleDelta }
export function stepFlight(s, controls, dt, time, windStrength = 1) {
  const events = [];
  const wind = windAt(time, s.alt, windStrength);

  if (controls.throttleDelta) s.throttle = clamp(s.throttle + controls.throttleDelta * dt, 0, 1);
  if (s.fuel <= 0) { s.engineOn = false; s.throttle = 0; }

  // Attitude chases the stick; authority fades at low speed, bites at cruise.
  const authority = clamp(s.speed / 38, 0.25, 1.15);
  const targetRoll = controls.rollInput * 1.05;
  s.roll += (targetRoll - s.roll) * Math.min(1, dt * 3.2 * authority);
  if (!s.onGround) {
    const targetPitch = controls.pitchInput * 0.34;
    s.pitch += (targetPitch - s.pitch) * Math.min(1, dt * 2.4 * authority);
  } else {
    s.pitch += ((s.speed > PLANE.rotateSpeed ? controls.pitchInput * 0.3 : 0) - s.pitch) * Math.min(1, dt * 3);
  }

  // Stall: below the wing's speed the nose drops and she mushes down.
  const stallAt = s.flaps ? PLANE.flapStallSpeed : PLANE.stallSpeed;
  s.stalled = !s.onGround && s.speed < stallAt;
  if (s.stalled) s.pitch += (-0.34 - s.pitch) * Math.min(1, dt * 2.6);

  // Longitudinal: thrust, drag (gear/flaps/brake), gravity along the flight path.
  const drag = 0.0016 * s.speed * s.speed * (1 + (s.gearDown ? 0.35 : 0) + s.flaps * 0.55);
  const thrust = s.engineOn ? s.throttle * 6.4 : 0;
  s.speed += (thrust - drag - Math.sin(s.pitch) * 6.4) * dt;
  if (s.onGround) {
    s.speed -= (s.brake ? 9 : 1.1) * dt;
    if (s.throttle < 0.05 && s.speed < 2) s.speed = Math.max(0, s.speed - 4 * dt);
  }
  s.speed = clamp(s.speed, 0, PLANE.maxSpeed + 14);

  // Bank turns the nose; coordinated-ish, tighter when slow.
  if (!s.onGround && s.speed > 6) {
    s.heading += (Math.tan(s.roll) * 9.81 / Math.max(18, s.speed)) * dt;
  } else if (s.onGround && s.speed > 3) {
    s.heading += controls.rollInput * 0.35 * dt * clamp(s.speed / 20, 0, 1);
  }

  // Vertical: flight-path climb plus ground-effect cushion near the surface.
  const ground = groundHeight(s.x, s.z);
  const heightAbove = s.alt - ground;
  let vs = Math.sin(s.pitch) * s.speed;
  if (s.stalled) vs -= (stallAt - s.speed) * 0.55;
  if (!s.onGround && heightAbove < 26 && vs < 0) vs *= 0.55 + heightAbove / 60; // ground effect
  s.vs = vs + wind.lift * (s.onGround ? 0 : 1);

  const vx = Math.sin(s.heading) * Math.cos(s.pitch) * s.speed + wind.x * (s.onGround ? 0 : 0.55);
  const vz = -Math.cos(s.heading) * Math.cos(s.pitch) * s.speed + wind.z * (s.onGround ? 0 : 0.55);
  s.x += vx * dt;
  s.z += vz * dt;
  if (!s.onGround) s.alt += s.vs * dt;

  // Fuel: idle sip to full-throttle gulp.
  if (s.engineOn) s.fuel = Math.max(0, s.fuel - (0.055 + s.throttle * 0.34) * dt);

  // Ground contact.
  const floor = groundHeight(s.x, s.z) + 1.4;
  if (s.onGround) {
    s.alt = floor;
    if (s.speed > PLANE.rotateSpeed && controls.pitchInput > 0.25) {
      s.onGround = false;
      s.alt = floor + 0.6;
      events.push({ type: 'liftoff' });
    }
  } else if (s.alt <= floor) {
    s.alt = floor;
    const verdict = judgeTouchdown(s);
    s.lastTouchdown = verdict;
    if (verdict.crash) {
      events.push({ type: 'crash', verdict });
    } else {
      s.onGround = true;
      s.pitch = Math.min(s.pitch, 0.05);
      s.damage = clamp(s.damage + verdict.damage, 0, 100);
      events.push({ type: 'touchdown', verdict });
      if (s.damage >= 100) events.push({ type: 'crash', verdict: { ...verdict, reason: 'The airframe gave up.' } });
    }
  }
  return events;
}

// A touchdown is judged on where, how fast, how hard and how straight.
export function judgeTouchdown(s) {
  const overWater = s.alt <= 2.2 && groundHeight(s.x, s.z) <= 0.01;
  let best = null;
  for (const rw of RUNWAYS) {
    const d = runwayDistance(rw, s.x, s.z);
    if (!best || d.dist < best.dist) best = { rw, ...d };
  }
  const onStrip = best.dist < best.rw.width * 0.9 && best.along > -40 && best.along < best.rw.length + 40;
  const headingDeg = ((s.heading * 180 / Math.PI) % 360 + 360) % 360;
  const stripDeg = best.rw.heading;
  const alignErr = Math.min(
    Math.abs(headingDeg - stripDeg),
    Math.abs(headingDeg - ((stripDeg + 180) % 360)),
    360 - Math.abs(headingDeg - stripDeg),
  );
  const sink = -s.vs;
  if (overWater) return { crash: true, grade: 'DITCHED', reason: 'Postie ditched in the sea. The mail is soggy.', damage: 100, onStrip: false };
  if (!onStrip && sink > 3.2) return { crash: true, grade: 'CRASH', reason: 'She came down hard in the rough.', damage: 100, onStrip: false };
  if (sink > 7.5) return { crash: true, grade: 'CRASH', reason: 'Too much sink — the gear folded.', damage: 100, onStrip };
  if (Math.abs(s.roll) > 0.62) return { crash: true, grade: 'CRASH', reason: 'A wingtip dug in and she cartwheeled.', damage: 100, onStrip };

  let grade, damage;
  if (sink < 1.1 && s.speed < 34 && alignErr < 9 && onStrip) { grade = 'GREASED IT'; damage = 0; }
  else if (sink < 2.4 && s.speed < 42 && onStrip) { grade = 'SMOOTH'; damage = 2; }
  else if (sink < 4.2) { grade = onStrip ? 'FIRM' : 'ROUGH FIELD'; damage = onStrip ? 8 : 18; }
  else { grade = 'HEAVY'; damage = 26; }
  if (!s.gearDown) { grade = 'BELLY LANDING'; damage = Math.max(damage, 34); }
  return {
    crash: false, grade, damage, onStrip, runway: best.rw,
    sink, speed: s.speed, alignErr, centreline: Math.abs(best.lateral),
    reason: onStrip ? `Down on ${best.rw.name}.` : 'Down in the rough — no strip under her.',
  };
}

export function headingDegrees(s) {
  return ((s.heading * 180 / Math.PI) % 360 + 360) % 360;
}
export function speedKnots(s) { return s.speed * 1.94384; }
export function altitudeFeet(s) { return s.alt * 3.28084; }
