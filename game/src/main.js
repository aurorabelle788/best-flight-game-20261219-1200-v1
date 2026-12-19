// main.js — Dawnpost Skies: game state, the mission loop from first light
// to night mail, camera, and the render pipeline (sky, island mesh, scenery,
// Postie, instrument panel, HUD). Everything else lives in its own module.

import { buildScenery, groundHeight, RUNWAYS } from './terrain.js';
import { paletteAt, buildClouds } from './weather.js';
import { newFlightState, stepFlight, headingDegrees } from './flight-model.js';
import { MISSIONS, objectivePoint, crossedRing, gradeForScore } from './missions.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { drawSky } from './render-sky.js';
import { makeCamera, project, drawTerrainMesh, drawScenery } from './render-world.js';
import { drawPostieChase, drawCockpitFrame } from './aircraft.js';
import { drawInstrumentPanel, PANEL_HEIGHT } from './cockpit.js';
import { drawHud, drawMenuCard, drawHelpCard, drawVerdictCard, drawPauseCard } from './hud.js';
import { SHOT_SCENES } from './shots.js';

const canvas = document.getElementById('sky');
const ctx = canvas.getContext('2d');
const statusLine = document.getElementById('status');
const audio = createAudio();
const scenery = buildScenery();
const clouds = buildClouds();
const shotName = new URLSearchParams(location.search).get('shot');

const game = {
  mode: 'menu', // menu | flying | paused | help | crashed | complete
  flight: newFlightState(),
  missionIndex: 0, objectiveIndex: 0, score: 0,
  dayT: 0, dayTarget: 0, view: 'chase', time: 0,
  camPitch: 0, toast: null, verdictText: '', finalGrade: null,
  targetPoint: null, targetScreen: null, legStartScore: 0,
  get mission() { return MISSIONS[this.missionIndex]; },
};

const input = createInput(canvas, {
  onKey: handleKey,
  onPointer: () => { audio.unlock(); if (game.mode === 'menu') startDay(); },
  onWheel: (delta) => { game.flight.throttle = clamp(game.flight.throttle + delta, 0, 1); },
});

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

function handleKey(code) {
  audio.unlock();
  const f = game.flight;
  if (code === 'KeyM') { toast(audio.toggleMute() ? 'Sound off' : 'Sound on'); return; }
  if (game.mode === 'menu' && (code === 'Enter' || code === 'Space')) return startDay();
  if ((game.mode === 'crashed' || game.mode === 'complete') && code === 'Enter') {
    return game.mode === 'crashed' ? restartLeg() : startDay();
  }
  if (code === 'KeyH') { game.mode = game.mode === 'help' ? 'flying' : 'help'; return; }
  if (game.mode === 'help' && code === 'Enter') { game.mode = 'flying'; return; }
  if (code === 'KeyP' && (game.mode === 'flying' || game.mode === 'paused')) {
    game.mode = game.mode === 'flying' ? 'paused' : 'flying';
    return;
  }
  if (game.mode !== 'flying') return;
  if (code === 'KeyF') { f.flaps = f.flaps ? 0 : 1; toast(f.flaps ? 'Flaps down' : 'Flaps up'); }
  if (code === 'KeyG') {
    if (f.onGround) toast('Gear stays down on the ground');
    else { f.gearDown = !f.gearDown; toast(f.gearDown ? 'Gear down — three greens' : 'Gear up'); }
  }
  if (code === 'KeyB') { f.brake = !f.brake; toast(f.brake ? 'Brake on' : 'Brake off'); }
  if (code === 'KeyC') { game.view = game.view === 'chase' ? 'cockpit' : 'chase'; }
  if (code === 'KeyR') restartLeg();
}

function toast(title, sub = '', seconds = 2.6) {
  game.toast = { title, sub, until: game.time + seconds };
  statusLine.textContent = sub ? `${title}. ${sub}` : title;
}

function startDay() {
  game.flight = newFlightState();
  game.missionIndex = 0;
  game.objectiveIndex = 0;
  game.score = 0;
  game.legStartScore = 0;
  game.dayT = 0;
  game.dayTarget = MISSIONS[0].dayT;
  game.mode = 'flying';
  game.finalGrade = null;
  toast('✉  LEG 1 · FIRST LIGHT', MISSIONS[0].brief, 4);
  audio.mailHorn();
}

// Restart the current leg from its natural starting place.
function restartLeg() {
  const keepScore = game.legStartScore;
  const missionIndex = game.missionIndex;
  game.flight = newFlightState();
  game.score = keepScore;
  game.missionIndex = missionIndex;
  game.objectiveIndex = 0;
  game.dayTarget = MISSIONS[missionIndex].dayT;
  game.dayT = MISSIONS[missionIndex].dayT;
  const f = game.flight;
  if (missionIndex === 3) { // dusk run starts parked at Ember Field
    f.x = 4650; f.z = 1425; f.heading = (55 * Math.PI) / 180; f.alt = 23.4; f.fuel = 100;
  } else if (missionIndex > 0) { // later legs restart airborne near the action
    const obj = MISSIONS[missionIndex].objectives[0];
    const p = objectivePoint(obj);
    f.x = p.x - 1600; f.z = p.z + 500; f.alt = Math.max(320, p.alt + 60);
    f.heading = Math.atan2(p.x - f.x, -(p.z - f.z));
    f.speed = 48; f.throttle = 0.8; f.gearDown = false; f.onGround = false; f.fuel = 85;
  }
  game.mode = 'flying';
  toast(MISSIONS[missionIndex].title, MISSIONS[missionIndex].brief, 3.6);
}

function completeObjective(bonus = 0, note = '') {
  const mission = game.mission;
  const obj = mission.objectives[game.objectiveIndex];
  const pay = obj.pay + bonus;
  game.score += pay;
  game.objectiveIndex += 1;
  audio.objectiveDone();
  if (game.objectiveIndex >= mission.objectives.length) {
    if (game.missionIndex >= MISSIONS.length - 1) return finishDay();
    game.missionIndex += 1;
    game.objectiveIndex = 0;
    game.legStartScore = game.score;
    const next = game.mission;
    game.dayTarget = next.dayT;
    if (next.title.includes('DUSK')) game.flight.fuel = 100; // refuelled at Ember
    toast(`✉  ${next.title}`, `${note} ${next.brief}`.trim(), 4.4);
    audio.mailHorn();
  } else {
    toast(`+${pay}  ${note || 'Objective complete'}`, mission.objectives[game.objectiveIndex].label, 3);
  }
}

function finishDay() {
  const f = game.flight;
  game.finalGrade = gradeForScore(game.score, f.damage, f.fuel);
  game.verdictText = 'Postie is home, tanks near dry, every sack delivered.';
  game.mode = 'complete';
  audio.mailHorn();
}

function crashOut(verdict) {
  game.verdictText = verdict.reason;
  game.mode = 'crashed';
  audio.thud(true);
}

function update(dt) {
  game.time += dt;
  game.dayT += (game.dayTarget - game.dayT) * Math.min(1, dt * 0.25);
  if (game.mode !== 'flying') return;
  const f = game.flight;
  const prev = { x: f.x, z: f.z, alt: f.alt };
  const controls = input.poll();
  const events = stepFlight(f, controls, dt, game.time, game.mission?.wind ?? 1);
  game.camPitch += (f.pitch * 0.72 - game.camPitch) * Math.min(1, dt * 2.2);
  audio.update(f.throttle, f.speed, f.engineOn);
  if (f.stalled && Math.sin(game.time * 6) > 0.92) audio.stallHorn();

  for (const event of events) {
    if (event.type === 'liftoff') {
      const obj = game.mission.objectives[game.objectiveIndex];
      if (obj?.kind === 'takeoff') completeObjective(0, 'Airborne!');
      else toast('Airborne', 'Gear up with G when ready');
    }
    if (event.type === 'touchdown') {
      const v = event.verdict;
      audio.thud(v.damage > 10);
      const obj = game.mission.objectives[game.objectiveIndex];
      const wanted = obj?.kind === 'land' && v.runway?.id === obj.runwayId;
      const bonus = v.grade === 'GREASED IT' ? 250 : v.grade === 'SMOOTH' ? 120 : 0;
      if (wanted && f.speed < 40) {
        // Count it once she's rolling safely on the right strip.
        game.pendingLanding = { bonus, grade: v.grade };
      } else {
        toast(`${v.grade} touchdown`, `${v.reason} Sink ${Math.round(v.sink * 197)} fpm · damage +${v.damage}%`, 3.6);
      }
    }
    if (event.type === 'crash') crashOut(event.verdict);
  }
  // A landing objective completes once she has slowed on the strip.
  if (game.pendingLanding && f.onGround && f.speed < 16) {
    const { bonus, grade } = game.pendingLanding;
    game.pendingLanding = null;
    completeObjective(bonus, `${grade} landing!`);
  }

  // Ring threading.
  const obj = game.mission?.objectives[game.objectiveIndex];
  if (obj?.kind === 'ring') {
    const cross = crossedRing(prev, f, obj.ring);
    if (cross?.through) {
      const centred = cross.offCentre < obj.ring.radius * 0.38;
      audio.ringChime(centred);
      completeObjective(centred ? 120 : 0, centred ? 'Dead centre!' : 'Through the ring!');
    } else if (cross && !cross.through) {
      toast('Missed the ring', 'Circle back and thread it clean', 2.2);
    }
  }
  // Soft world edge: nudge the pilot home.
  if (Math.hypot(f.x - 1600, f.z + 500) > 9500) {
    toast('Edge of the chart', 'Turn back toward the archipelago', 2);
    f.heading += dt * 0.4;
  }
}

function render() {
  const W = canvas.width, H = canvas.height;
  const f = game.flight;
  const palette = paletteAt(game.dayT);
  const camera = makeCamera(f, W, H, game.view, game.camPitch);
  drawSky(ctx, W, H, palette, game.dayT, headingDegrees(f), camera.horizonY, camera.focal, game.time);
  drawTerrainMesh(ctx, camera, f, palette);

  const obj = game.mission?.objectives[game.objectiveIndex];
  game.targetPoint = obj && game.mode !== 'menu' ? objectivePoint(obj) : null;
  game.targetScreen = game.targetPoint
    ? project(camera, game.targetPoint.x, game.targetPoint.alt, game.targetPoint.z)
    : null;
  drawScenery(ctx, camera, f, palette, scenery, clouds, game.time, obj?.kind === 'ring' ? obj.ring.id : null);

  // Postie's shadow on land or sea.
  if (game.view === 'chase') {
    const shadow = project(camera, f.x, groundHeight(f.x, f.z) + 0.5, f.z);
    if (shadow && f.alt - groundHeight(f.x, f.z) < 420) {
      const r = Math.max(8, shadow.scale * 13);
      ctx.fillStyle = `rgba(10,18,30,${0.34 * palette.light})`;
      ctx.beginPath(); ctx.ellipse(shadow.x, shadow.y, r, r * 0.32, 0, 0, Math.PI * 2); ctx.fill();
    }
    const planeP = project(camera, f.x, f.alt, f.z);
    const size = clamp(W * 0.30, 250, 430);
    drawPostieChase(ctx, planeP ? planeP.x : W / 2, (planeP ? planeP.y : H * 0.52) + H * 0.012,
      size, f, game.time, input);
  } else {
    drawCockpitFrame(ctx, W, H, f, game.time);
  }

  drawInstrumentPanel(ctx, W, H, f, game.time);
  if (game.mode !== 'menu') drawHud(ctx, W, H, game);
  if (game.mode === 'menu') drawMenuCard(ctx, W, H, game.time);
  if (game.mode === 'help') drawHelpCard(ctx, W, H);
  if (game.mode === 'paused') drawPauseCard(ctx, W, H);
  if (game.mode === 'crashed' || game.mode === 'complete') drawVerdictCard(ctx, W, H, game);
}

function resize() {
  const dpr = shotName ? 1 : Math.min(1.6, window.devicePixelRatio || 1);
  canvas.width = Math.round(window.innerWidth * dpr);
  canvas.height = Math.round(window.innerHeight * dpr);
}
window.addEventListener('resize', resize);
resize();

if (shotName && SHOT_SCENES[shotName]) {
  SHOT_SCENES[shotName](game);
  render(); // one deterministic frame for the camera
} else {
  let last = performance.now();
  const frame = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (game.mode === 'menu') { // slow dawn orbit behind the menu card
      game.time += dt;
      const f = game.flight;
      f.x = Math.cos(game.time * 0.05) * 1500 + 600;
      f.z = Math.sin(game.time * 0.05) * 1500 - 500;
      f.alt = 330;
      f.heading = Math.atan2(-Math.sin(game.time * 0.05), -Math.cos(game.time * 0.05)) + Math.PI;
      f.roll = 0.34; f.speed = 48; f.throttle = 0.8; f.gearDown = false; f.onGround = false;
      game.dayT = 0.04;
    } else if (game.mode === 'flying') {
      update(dt);
    } else {
      game.time += dt * 0.25;
    }
    render();
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
