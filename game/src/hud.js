// hud.js — what the pilot reads at a glance: ALT / SPD / HDG tapes, the
// mission banner with a waypoint diamond, a parchment minimap of the
// archipelago, score and toasts — plus menu, help, pause and verdict cards.

import { headingDegrees, speedKnots, altitudeFeet } from './flight-model.js';
import { ISLANDS, RUNWAYS } from './terrain.js';
import { compassName } from './weather.js';
import { roundRect } from './cockpit.js';

export function drawHud(ctx, W, H, game) {
  const f = game.flight;
  drawFlightDataBoxes(ctx, f);
  drawMissionBanner(ctx, W, game);
  drawMinimap(ctx, W, game);
  drawWaypointMarker(ctx, W, H, game);
  if (f.stalled) drawStallWarning(ctx, W, H, game.time);
  if (game.toast && game.time < game.toast.until) drawToast(ctx, W, H, game);
}

function drawFlightDataBoxes(ctx, f) {
  const boxes = [
    ['ALT', `${Math.round(altitudeFeet(f)).toLocaleString('en-US')} ft`],
    ['SPD', `${Math.round(speedKnots(f))} kt`],
    ['HDG', `${String(Math.round(headingDegrees(f))).padStart(3, '0')}° ${compassName(headingDegrees(f))}`],
    ['V/S', `${f.vs >= 0 ? '+' : ''}${Math.round(f.vs * 196.85)} fpm`],
  ];
  ctx.save();
  boxes.forEach(([label, value], i) => {
    const x = 16, y = 16 + i * 52;
    ctx.fillStyle = 'rgba(16,22,38,0.72)';
    roundRect(ctx, x, y, 158, 44, 9); ctx.fill();
    ctx.strokeStyle = 'rgba(255,205,120,0.55)'; ctx.lineWidth = 1.4; ctx.stroke();
    ctx.fillStyle = '#ffd98a';
    ctx.font = 'bold 12px Georgia, serif';
    ctx.textAlign = 'left';
    ctx.fillText(label, x + 12, y + 18);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 21px Georgia, serif';
    ctx.fillText(value, x + 12, y + 39);
  });
  ctx.restore();
}

function drawMissionBanner(ctx, W, game) {
  const mission = game.mission;
  if (!mission) return;
  const obj = mission.objectives[game.objectiveIndex];
  const width = Math.min(560, W * 0.46);
  const x = W / 2 - width / 2, y = 14;
  ctx.save();
  ctx.fillStyle = 'rgba(16,22,38,0.78)';
  roundRect(ctx, x, y, width, 66, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(255,205,120,0.65)'; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd98a';
  ctx.font = 'bold 14px Georgia, serif';
  ctx.fillText(mission.title, W / 2, y + 22);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 19px Georgia, serif';
  ctx.fillText(obj ? obj.label : mission.brief, W / 2, y + 47);
  // Objective pips.
  mission.objectives.forEach((_, i) => {
    const px = W / 2 + (i - (mission.objectives.length - 1) / 2) * 22;
    ctx.beginPath(); ctx.arc(px, y + 58, 4.6, 0, Math.PI * 2);
    ctx.fillStyle = i < game.objectiveIndex ? '#57e07a' : i === game.objectiveIndex ? '#ffd23c' : 'rgba(255,255,255,0.35)';
    ctx.fill();
  });
  // Score, top-right of the banner.
  ctx.fillStyle = 'rgba(16,22,38,0.72)';
  roundRect(ctx, W - 196, 16, 180, 44, 9); ctx.fill();
  ctx.strokeStyle = 'rgba(255,205,120,0.55)'; ctx.stroke();
  ctx.fillStyle = '#ffd98a';
  ctx.font = 'bold 12px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText('MAIL SCORE', W - 182, 34);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 21px Georgia, serif';
  ctx.textAlign = 'right';
  ctx.fillText(game.score.toLocaleString('en-US'), W - 28, 54);
  ctx.restore();
}

function drawMinimap(ctx, W, game) {
  const r = 74, cx = W - 96, cy = 152;
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(18,52,86,0.82)'; ctx.fill();
  ctx.strokeStyle = '#c9a45c'; ctx.lineWidth = 2.4; ctx.stroke();
  ctx.clip();
  const scale = r / 6200;
  const toMap = (x, z) => [cx + (x - 1600) * scale, cy + (z + 500) * scale];
  for (const isl of ISLANDS) {
    const [ix, iy] = toMap(isl.x, isl.z);
    ctx.beginPath();
    ctx.ellipse(ix, iy, isl.sigma * 1.5 * scale, isl.sigma * 1.5 * scale, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(110,168,92,0.92)'; ctx.fill();
    ctx.beginPath();
    ctx.ellipse(ix, iy, isl.sigma * 0.62 * scale, isl.sigma * 0.62 * scale, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(84,140,76,0.85)'; ctx.fill();
  }
  ctx.fillStyle = '#ffffff';
  for (const rw of RUNWAYS) {
    const [x, y] = toMap(rw.x, rw.z);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(((rw.heading - 90) * Math.PI) / 180);
    ctx.fillRect(-9, -2, 18, 4);
    ctx.restore();
  }
  if (game.targetPoint) {
    const [tx, ty] = toMap(game.targetPoint.x, game.targetPoint.z);
    const pulse = 5 + Math.sin(game.time * 4) * 1.8;
    ctx.strokeStyle = '#ffd23c'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(tx, ty, pulse + 3, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#ffd23c';
    ctx.beginPath(); ctx.arc(tx, ty, 3, 0, Math.PI * 2); ctx.fill();
  }
  // Postie, nose pointing along heading.
  const [px, py] = toMap(game.flight.x, game.flight.z);
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(game.flight.heading);
  ctx.fillStyle = '#ff5a44';
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(0, -9); ctx.lineTo(5.5, 7); ctx.lineTo(0, 3.6); ctx.lineTo(-5.5, 7);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
  ctx.restore();
  ctx.fillStyle = '#ffd98a';
  ctx.font = 'bold 13px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('N', cx, cy - r - 7);
}

function drawWaypointMarker(ctx, W, H, game) {
  if (!game.targetPoint || !game.targetScreen) return;
  const { x, y, depth } = game.targetScreen;
  const dist = Math.hypot(game.targetPoint.x - game.flight.x, game.targetPoint.z - game.flight.z);
  const label = dist > 1000 ? `${(dist / 1000).toFixed(1)} km` : `${Math.round(dist)} m`;
  const onScreen = x > 60 && x < W - 60 && y > 90 && y < H - 190 && depth > 0;
  ctx.save();
  if (onScreen) {
    const s = 15 + Math.sin(game.time * 4) * 2.5;
    ctx.strokeStyle = '#ffd23c'; ctx.lineWidth = 3;
    ctx.shadowColor = 'rgba(255,205,84,0.9)'; ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.moveTo(x, y - s); ctx.lineTo(x + s, y); ctx.lineTo(x, y + s); ctx.lineTo(x - s, y);
    ctx.closePath(); ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(16,22,38,0.75)';
    roundRect(ctx, x - 38, y + s + 6, 76, 24, 7); ctx.fill();
    ctx.fillStyle = '#ffe9b8';
    ctx.font = 'bold 14px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(label, x, y + s + 23);
  } else {
    // Edge arrow pointing toward the objective.
    const angle = Math.atan2(y - H / 2, x - W / 2);
    const ex = W / 2 + Math.cos(angle) * (W * 0.4);
    const ey = H / 2 + Math.sin(angle) * (H * 0.3);
    ctx.translate(ex, ey);
    ctx.rotate(angle);
    ctx.fillStyle = '#ffd23c';
    ctx.shadowColor = 'rgba(255,205,84,0.9)'; ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.moveTo(20, 0); ctx.lineTo(-12, -13); ctx.lineTo(-5, 0); ctx.lineTo(-12, 13);
    ctx.closePath(); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.rotate(-angle);
    ctx.fillStyle = '#ffe9b8';
    ctx.font = 'bold 14px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(label, 0, 32);
  }
  ctx.restore();
}

function drawStallWarning(ctx, W, H, time) {
  if (Math.sin(time * 10) < -0.35) return;
  ctx.save();
  ctx.fillStyle = 'rgba(150,22,14,0.88)';
  roundRect(ctx, W / 2 - 108, H * 0.3, 216, 46, 10); ctx.fill();
  ctx.strokeStyle = '#ffb0a0'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('⚠ STALL', W / 2, H * 0.3 + 33);
  ctx.restore();
}

function drawToast(ctx, W, H, game) {
  const { title, sub } = game.toast;
  const age = game.toast.until - game.time;
  const alpha = Math.min(1, age / 0.5);
  ctx.save();
  ctx.globalAlpha = alpha;
  const width = Math.max(360, title.length * 17);
  ctx.fillStyle = 'rgba(16,22,38,0.85)';
  roundRect(ctx, W / 2 - width / 2, H * 0.2, width, sub ? 78 : 56, 14); ctx.fill();
  ctx.strokeStyle = '#ffd23c'; ctx.lineWidth = 2; ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd98a';
  ctx.font = 'bold 27px Georgia, serif';
  ctx.fillText(title, W / 2, H * 0.2 + 38);
  if (sub) {
    ctx.fillStyle = '#ffffff';
    ctx.font = '16px Georgia, serif';
    ctx.fillText(sub, W / 2, H * 0.2 + 63);
  }
  ctx.restore();
}

// --- full-screen cards -------------------------------------------------------
function card(ctx, W, H, width, height) {
  ctx.fillStyle = 'rgba(8,12,26,0.55)';
  ctx.fillRect(0, 0, W, H);
  const x = W / 2 - width / 2, y = H / 2 - height / 2;
  const grad = ctx.createLinearGradient(0, y, 0, y + height);
  grad.addColorStop(0, '#fdf3da');
  grad.addColorStop(1, '#f0dcb2');
  ctx.fillStyle = grad;
  roundRect(ctx, x, y, width, height, 18); ctx.fill();
  ctx.strokeStyle = '#b03a2c'; ctx.lineWidth = 3; ctx.stroke();
  ctx.strokeStyle = 'rgba(176,58,44,0.4)'; ctx.lineWidth = 1.4;
  roundRect(ctx, x + 9, y + 9, width - 18, height - 18, 13); ctx.stroke();
  return { x, y };
}

export function drawMenuCard(ctx, W, H, time) {
  const { x, y } = card(ctx, W, H, Math.min(680, W * 0.9), 470);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#b03a2c';
  ctx.font = 'bold 15px Georgia, serif';
  ctx.fillText('✉  THE ARCHIPELAGO MAIL SERVICE  ✉', W / 2, y + 52);
  ctx.fillStyle = '#2c2620';
  ctx.font = 'bold 64px Georgia, serif';
  ctx.fillText('Dawnpost Skies', W / 2, y + 122);
  ctx.fillStyle = '#5a4a38';
  ctx.font = 'italic 19px Georgia, serif';
  ctx.fillText('Five legs, one little red plane, and the mail must get through.', W / 2, y + 156);
  ctx.font = '17px Georgia, serif';
  const lines = [
    'Dawn takeoff · harbour rings · the far delivery',
    'a dusk canyon dash · and home by runway lights.',
    '',
    'Shift/Ctrl throttle · arrows pitch & roll · mouse steers',
    'F flaps · G gear · B brake · C camera · H help',
  ];
  lines.forEach((line, i) => ctx.fillText(line, W / 2, y + 202 + i * 27));
  const pulse = 0.75 + Math.sin(time * 3.4) * 0.25;
  ctx.fillStyle = `rgba(176,58,44,${pulse})`;
  roundRect(ctx, W / 2 - 170, y + 368, 340, 56, 14); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 24px Georgia, serif';
  ctx.fillText('▶  PRESS ENTER TO FLY', W / 2, y + 404);
  ctx.restore();
}

export function drawHelpCard(ctx, W, H) {
  const { y } = card(ctx, W, H, Math.min(640, W * 0.9), 500);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#2c2620';
  ctx.font = 'bold 36px Georgia, serif';
  ctx.fillText('Flying Postie', W / 2, y + 58);
  ctx.textAlign = 'left';
  ctx.font = '17px Georgia, serif';
  ctx.fillStyle = '#43372a';
  const rows = [
    ['Shift / Ctrl  (E / Q)', 'throttle up / down'],
    ['↓ pull · ↑ push', 'climb / descend (or S / W)'],
    ['← →  (A / D)', 'bank to turn — gentle banks keep speed'],
    ['Mouse hold + move', 'steer · wheel = throttle'],
    ['F · G · B', 'flaps · gear · wheel brake'],
    ['C · P · R · M', 'camera · pause · restart leg · mute'],
    ['', ''],
    ['Watch', 'stall below ~45 kt · fuel gauge · sink on landing'],
    ['Landing', 'gear down, flaps out, under 500 fpm sink,'],
    ['', 'lined up with the strip — grease it for bonus'],
  ];
  rows.forEach(([key, what], i) => {
    ctx.font = 'bold 16px Georgia, serif';
    ctx.fillStyle = '#b03a2c';
    ctx.fillText(key, W / 2 - 280, y + 108 + i * 31);
    ctx.font = '16px Georgia, serif';
    ctx.fillStyle = '#43372a';
    ctx.fillText(what, W / 2 - 40, y + 108 + i * 31);
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = '#5a4a38';
  ctx.font = 'italic 16px Georgia, serif';
  ctx.fillText('Press H or Enter to return to the sky', W / 2, y + 462);
  ctx.restore();
}

export function drawVerdictCard(ctx, W, H, game) {
  const crashed = game.mode === 'crashed';
  const { y } = card(ctx, W, H, Math.min(620, W * 0.9), crashed ? 380 : 470);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = crashed ? '#b03a2c' : '#2e7a44';
  ctx.font = 'bold 15px Georgia, serif';
  ctx.fillText(crashed ? '✉  RETURN TO SENDER  ✉' : '✉  ALL MAIL DELIVERED  ✉', W / 2, y + 50);
  ctx.fillStyle = '#2c2620';
  ctx.font = 'bold 46px Georgia, serif';
  ctx.fillText(crashed ? 'Postie is down' : 'The day is done', W / 2, y + 104);
  ctx.fillStyle = '#5a4a38';
  ctx.font = 'italic 18px Georgia, serif';
  ctx.fillText(game.verdictText || '', W / 2, y + 140);
  if (!crashed && game.finalGrade) {
    ctx.beginPath(); ctx.arc(W / 2, y + 222, 52, 0, Math.PI * 2);
    ctx.fillStyle = '#b03a2c'; ctx.fill();
    ctx.strokeStyle = '#f0dcb2'; ctx.lineWidth = 4; ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 58px Georgia, serif';
    ctx.fillText(game.finalGrade.letter, W / 2, y + 242);
    ctx.fillStyle = '#2c2620';
    ctx.font = 'bold 21px Georgia, serif';
    ctx.fillText(game.finalGrade.title, W / 2, y + 312);
    ctx.font = '17px Georgia, serif';
    ctx.fillStyle = '#5a4a38';
    ctx.fillText(`Score ${game.score.toLocaleString('en-US')} · fuel left ${Math.round(game.flight.fuel)}% · damage ${Math.round(game.flight.damage)}%`, W / 2, y + 344);
  } else {
    ctx.fillStyle = '#2c2620';
    ctx.font = '19px Georgia, serif';
    ctx.fillText(`Mail score ${game.score.toLocaleString('en-US')} on ${game.mission?.title ?? ''}`, W / 2, y + 196);
  }
  ctx.fillStyle = '#b03a2c';
  roundRect(ctx, W / 2 - 190, y + (crashed ? 268 : 378), 380, 54, 14); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 22px Georgia, serif';
  ctx.fillText(crashed ? 'ENTER — FLY THE LEG AGAIN' : 'ENTER — FLY TOMORROW', W / 2, y + (crashed ? 302 : 412));
  ctx.restore();
}

export function drawPauseCard(ctx, W, H) {
  const { y } = card(ctx, W, H, 420, 220);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#2c2620';
  ctx.font = 'bold 40px Georgia, serif';
  ctx.fillText('Holding pattern', W / 2, y + 84);
  ctx.fillStyle = '#5a4a38';
  ctx.font = '17px Georgia, serif';
  ctx.fillText('P to resume · R restart leg · H help', W / 2, y + 130);
  ctx.restore();
}
