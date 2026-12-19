// cockpit.js — the instrument panel: six lit gauges in a leather-and-brass
// panel (airspeed, attitude, altimeter, compass strip, vertical speed,
// fuel), throttle quadrant, gear/flap lamps and a damage tell-tale.

import { headingDegrees, speedKnots, altitudeFeet } from './flight-model.js';
import { compassName } from './weather.js';

export const PANEL_HEIGHT = 148;

export function drawInstrumentPanel(ctx, W, H, flight, time) {
  const top = H - PANEL_HEIGHT;
  ctx.save();
  // Panel body with a padded glare shield.
  const body = ctx.createLinearGradient(0, top, 0, H);
  body.addColorStop(0, '#4a3b30');
  body.addColorStop(0.12, '#372b23');
  body.addColorStop(1, '#241b15');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(0, H);
  ctx.lineTo(0, top + 26);
  ctx.quadraticCurveTo(W * 0.5, top - 14, W, top + 26);
  ctx.lineTo(W, H);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(255,205,140,0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, top + 26);
  ctx.quadraticCurveTo(W * 0.5, top - 14, W, top + 26);
  ctx.stroke();
  // Brass rivets.
  ctx.fillStyle = '#c9a45c';
  for (let x = 26; x < W; x += 64) {
    ctx.beginPath(); ctx.arc(x, H - 12, 2.6, 0, Math.PI * 2); ctx.fill();
  }

  const cy = top + 82;
  const gaugeR = 46;
  const slots = [0.155, 0.295, 0.435, 0.575, 0.715];
  drawAirspeedGauge(ctx, W * slots[0], cy, gaugeR, speedKnots(flight));
  drawAttitudeGauge(ctx, W * slots[1], cy, gaugeR, flight);
  drawAltimeterGauge(ctx, W * slots[2], cy, gaugeR, altitudeFeet(flight));
  drawVerticalSpeedGauge(ctx, W * slots[3], cy, gaugeR, flight.vs * 196.85);
  drawFuelGauge(ctx, W * slots[4], cy, gaugeR, flight.fuel, time);
  drawCompassStrip(ctx, W * 0.5, top + 24, Math.min(430, W * 0.4), headingDegrees(flight));
  drawThrottleQuadrant(ctx, W * 0.845, top + 34, PANEL_HEIGHT - 48, flight);
  drawStatusLamps(ctx, W * 0.045, top + 38, flight, time);
  ctx.restore();
}

function gaugeFace(ctx, x, y, r, label) {
  const rim = ctx.createRadialGradient(x - r * 0.4, y - r * 0.4, r * 0.2, x, y, r * 1.12);
  rim.addColorStop(0, '#e8c98a');
  rim.addColorStop(0.8, '#9a7a44');
  rim.addColorStop(1, '#5e4a28');
  ctx.beginPath(); ctx.arc(x, y, r * 1.1, 0, Math.PI * 2);
  ctx.fillStyle = rim; ctx.fill();
  const face = ctx.createRadialGradient(x, y - r * 0.3, r * 0.1, x, y, r);
  face.addColorStop(0, '#2e3444');
  face.addColorStop(1, '#141926');
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = face; ctx.fill();
  ctx.fillStyle = 'rgba(255,220,160,0.92)';
  ctx.font = `bold ${Math.max(9, r * 0.21)}px Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.fillText(label, x, y + r * 0.62);
}

function needle(ctx, x, y, r, angle, colour = '#ffd98a') {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.moveTo(-r * 0.07, r * 0.18);
  ctx.lineTo(0, -r * 0.82);
  ctx.lineTo(r * 0.07, r * 0.18);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.beginPath(); ctx.arc(x, y, r * 0.11, 0, Math.PI * 2);
  ctx.fillStyle = '#e8c98a'; ctx.fill();
}

function dialTicks(ctx, x, y, r, count, sweep, startAngle, labels) {
  ctx.fillStyle = 'rgba(240,235,220,0.95)';
  ctx.strokeStyle = 'rgba(240,235,220,0.9)';
  ctx.font = `bold ${r * 0.24}px Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let i = 0; i <= count; i++) {
    const a = startAngle + (i / count) * sweep;
    const major = i % (count >= 10 ? 2 : 1) === 0;
    ctx.lineWidth = major ? 2.4 : 1.2;
    ctx.beginPath();
    ctx.moveTo(x + Math.sin(a) * r * 0.8, y - Math.cos(a) * r * 0.8);
    ctx.lineTo(x + Math.sin(a) * r * (major ? 0.94 : 0.89), y - Math.cos(a) * r * (major ? 0.94 : 0.89));
    ctx.stroke();
    if (labels && labels[i] !== undefined) {
      ctx.fillText(labels[i], x + Math.sin(a) * r * 0.63, y - Math.cos(a) * r * 0.63);
    }
  }
  ctx.textBaseline = 'alphabetic';
}

const START = -Math.PI * 0.75, SWEEP = Math.PI * 1.5;

function drawAirspeedGauge(ctx, x, y, r, knots) {
  gaugeFace(ctx, x, y, r, 'KNOTS');
  // Green arc 50-140, red line at 165.
  ctx.lineWidth = r * 0.09;
  ctx.strokeStyle = '#57c46a';
  ctx.beginPath(); ctx.arc(x, y, r * 0.87, -Math.PI / 2 + START + SWEEP * (50 / 180), -Math.PI / 2 + START + SWEEP * (140 / 180)); ctx.stroke();
  ctx.strokeStyle = '#e04a3a';
  ctx.beginPath(); ctx.arc(x, y, r * 0.87, -Math.PI / 2 + START + SWEEP * (163 / 180), -Math.PI / 2 + START + SWEEP * (172 / 180)); ctx.stroke();
  dialTicks(ctx, x, y, r, 18, SWEEP, START, { 0: '0', 4: '40', 8: '80', 12: '120', 16: '160' });
  needle(ctx, x, y, r, START + SWEEP * Math.min(1, knots / 180));
}

function drawAttitudeGauge(ctx, x, y, r, flight) {
  gaugeFace(ctx, x, y, r, 'HORIZON');
  ctx.save();
  ctx.beginPath(); ctx.arc(x, y, r * 0.96, 0, Math.PI * 2); ctx.clip();
  ctx.translate(x, y);
  ctx.rotate(-flight.roll);
  const pitchPx = flight.pitch * r * 1.5;
  ctx.fillStyle = '#5d9ec9';
  ctx.fillRect(-r * 1.4, -r * 1.4 + pitchPx, r * 2.8, r * 1.4);
  ctx.fillStyle = '#8a5f3a';
  ctx.fillRect(-r * 1.4, pitchPx, r * 2.8, r * 1.4);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(-r * 1.4, pitchPx - 1.2, r * 2.8, 2.4);
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  for (const off of [-0.45, 0.45]) ctx.fillRect(-r * 0.3, pitchPx + off * r, r * 0.6, 2);
  ctx.restore();
  // Fixed aircraft symbol.
  ctx.strokeStyle = '#ffd23c';
  ctx.lineWidth = 3.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x - r * 0.62, y); ctx.lineTo(x - r * 0.2, y); ctx.lineTo(x - r * 0.2, y + r * 0.14);
  ctx.moveTo(x + r * 0.62, y); ctx.lineTo(x + r * 0.2, y); ctx.lineTo(x + r * 0.2, y + r * 0.14);
  ctx.stroke();
  ctx.fillStyle = '#ffd23c';
  ctx.beginPath(); ctx.arc(x, y, 3.2, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,220,160,0.92)';
  ctx.font = `bold ${Math.max(9, r * 0.21)}px Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.fillText('HORIZON', x, y + r * 0.62);
}

function drawAltimeterGauge(ctx, x, y, r, feet) {
  gaugeFace(ctx, x, y, r, 'ALT · FT');
  dialTicks(ctx, x, y, r, 10, Math.PI * 2, 0, { 0: '0', 1: '1', 2: '2', 3: '3', 4: '4', 5: '5', 6: '6', 7: '7', 8: '8', 9: '9' });
  // Thousands drum window.
  ctx.fillStyle = '#0d1018';
  ctx.fillRect(x + r * 0.18, y - r * 0.16, r * 0.52, r * 0.32);
  ctx.strokeStyle = '#c9a45c'; ctx.lineWidth = 1.4;
  ctx.strokeRect(x + r * 0.18, y - r * 0.16, r * 0.52, r * 0.32);
  ctx.fillStyle = '#ffe9b8';
  ctx.font = `bold ${r * 0.3}px Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.fillText(String(Math.floor(Math.max(0, feet) / 1000)), x + r * 0.44, y + r * 0.1);
  needle(ctx, x, y, r, ((feet % 1000) / 1000) * Math.PI * 2);
}

function drawVerticalSpeedGauge(ctx, x, y, r, fpm) {
  gaugeFace(ctx, x, y, r, 'CLIMB');
  dialTicks(ctx, x, y, r, 8, SWEEP, START, { 0: '2', 2: '1', 4: '0', 6: '1', 8: '2' });
  ctx.fillStyle = 'rgba(140,220,150,0.9)';
  ctx.font = `bold ${r * 0.2}px Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.fillText('UP', x, y - r * 0.42);
  ctx.fillStyle = 'rgba(240,150,130,0.9)';
  ctx.fillText('DN', x, y + r * 0.4);
  const clamped = Math.max(-2000, Math.min(2000, fpm));
  needle(ctx, x, y, r, START + SWEEP * ((clamped + 2000) / 4000));
}

function drawFuelGauge(ctx, x, y, r, fuel, time) {
  gaugeFace(ctx, x, y, r, 'FUEL');
  ctx.lineWidth = r * 0.1;
  ctx.strokeStyle = '#e04a3a';
  ctx.beginPath(); ctx.arc(x, y, r * 0.87, -Math.PI / 2 + START, -Math.PI / 2 + START + SWEEP * 0.18); ctx.stroke();
  dialTicks(ctx, x, y, r, 4, SWEEP, START, { 0: 'E', 2: '½', 4: 'F' });
  const low = fuel < 18 && Math.sin(time * 6) > 0;
  needle(ctx, x, y, r, START + SWEEP * (fuel / 100), low ? '#ff5a44' : '#ffd98a');
}

function drawCompassStrip(ctx, cx, y, width, headingDeg) {
  const h = 30;
  ctx.fillStyle = '#141926';
  ctx.strokeStyle = '#c9a45c';
  ctx.lineWidth = 1.6;
  roundRect(ctx, cx - width / 2, y - h / 2, width, h, 7);
  ctx.fill(); ctx.stroke();
  ctx.save();
  roundRect(ctx, cx - width / 2, y - h / 2, width, h, 7);
  ctx.clip();
  ctx.textAlign = 'center';
  for (let d = -60; d <= 60; d += 5) {
    const deg = Math.round((headingDeg + d) / 5) * 5;
    const off = ((deg - headingDeg + 540) % 360) - 180;
    const x = cx + off * (width / 130);
    const norm = ((deg % 360) + 360) % 360;
    ctx.strokeStyle = 'rgba(240,235,220,0.85)';
    ctx.lineWidth = norm % 30 === 0 ? 2.2 : 1.1;
    ctx.beginPath();
    ctx.moveTo(x, y + h / 2);
    ctx.lineTo(x, y + h / 2 - (norm % 30 === 0 ? 11 : 6));
    ctx.stroke();
    if (norm % 30 === 0) {
      ctx.fillStyle = norm % 90 === 0 ? '#ffd98a' : 'rgba(240,235,220,0.95)';
      ctx.font = `bold ${norm % 90 === 0 ? 15 : 12}px Georgia, serif`;
      ctx.fillText(norm % 90 === 0 ? compassName(norm) : String(norm / 10), x, y - 1);
    }
  }
  ctx.restore();
  // Lubber line + digital heading.
  ctx.fillStyle = '#ffd23c';
  ctx.beginPath();
  ctx.moveTo(cx - 6, y - h / 2 - 2);
  ctx.lineTo(cx + 6, y - h / 2 - 2);
  ctx.lineTo(cx, y - h / 2 + 7);
  ctx.closePath(); ctx.fill();
}

function drawThrottleQuadrant(ctx, x, top, height, flight) {
  ctx.fillStyle = '#1c1410';
  roundRect(ctx, x, top, 54, height, 9);
  ctx.fill();
  ctx.strokeStyle = '#8a6c3c'; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.fillStyle = 'rgba(255,220,160,0.92)';
  ctx.font = 'bold 10px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('THROTTLE', x + 27, top + 14);
  const slotTop = top + 24, slotBottom = top + height - 16;
  ctx.fillStyle = '#0d0a08';
  roundRect(ctx, x + 22, slotTop, 10, slotBottom - slotTop, 5);
  ctx.fill();
  // Gate ticks.
  ctx.fillStyle = 'rgba(240,225,190,0.8)';
  for (let i = 0; i <= 4; i++) {
    const y = slotBottom - (i / 4) * (slotBottom - slotTop);
    ctx.fillRect(x + 12, y - 1, 8, 2);
    ctx.fillRect(x + 34, y - 1, 8, 2);
  }
  const leverY = slotBottom - flight.throttle * (slotBottom - slotTop);
  ctx.strokeStyle = '#c9a45c'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x + 27, slotBottom); ctx.lineTo(x + 27, leverY); ctx.stroke();
  const knob = ctx.createRadialGradient(x + 23, leverY - 4, 2, x + 27, leverY, 13);
  knob.addColorStop(0, '#e86a52');
  knob.addColorStop(1, '#9c2a20');
  ctx.beginPath(); ctx.arc(x + 27, leverY, 11.5, 0, Math.PI * 2);
  ctx.fillStyle = knob; ctx.fill();
  ctx.fillStyle = '#ffe9b8';
  ctx.font = 'bold 11px Georgia, serif';
  ctx.fillText(`${Math.round(flight.throttle * 100)}%`, x + 27, top + height - 2);
}

function drawStatusLamps(ctx, x, y, flight, time) {
  const lamps = [
    ['GEAR', flight.gearDown ? '#57e07a' : '#3a3f4a'],
    ['FLAPS', flight.flaps ? '#ffd23c' : '#3a3f4a'],
    ['STALL', flight.stalled && Math.sin(time * 9) > -0.2 ? '#ff4a3c' : '#3a3f4a'],
  ];
  ctx.textAlign = 'left';
  lamps.forEach(([label, colour], i) => {
    const ly = y + i * 27;
    const glow = ctx.createRadialGradient(x + 8, ly, 0, x + 8, ly, 15);
    glow.addColorStop(0, colour);
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(x + 8, ly, 15, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(x + 8, ly, 6.5, 0, Math.PI * 2);
    ctx.fillStyle = colour; ctx.fill();
    ctx.strokeStyle = '#c9a45c'; ctx.lineWidth = 1.4; ctx.stroke();
    ctx.fillStyle = 'rgba(255,232,190,0.95)';
    ctx.font = 'bold 11px Georgia, serif';
    ctx.fillText(label, x + 22, ly + 4);
  });
  // Damage tell-tale bar.
  const dy = y + 88;
  ctx.fillStyle = 'rgba(255,232,190,0.95)';
  ctx.font = 'bold 11px Georgia, serif';
  ctx.fillText('AIRFRAME', x, dy - 6);
  ctx.fillStyle = '#141926';
  roundRect(ctx, x, dy, 92, 10, 5); ctx.fill();
  const health = 1 - flight.damage / 100;
  ctx.fillStyle = health > 0.55 ? '#57c46a' : health > 0.28 ? '#ffd23c' : '#ff4a3c';
  if (health > 0.02) { roundRect(ctx, x + 1.5, dy + 1.5, 89 * health, 7, 3.5); ctx.fill(); }
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}
