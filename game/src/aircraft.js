// aircraft.js — Postie, the little red-and-cream mail plane, drawn as a
// built machine: tapered fuselage, striped wings with ailerons and flaps,
// tail feathers, canopy glass, spinning prop blur, nav lights, gear legs
// and a mail-sack roundel. She banks, pitches and buffets with the flight.

const CREAM = '#f6ead2';
const RED = '#c63a2e';
const RED_DARK = '#9c2a20';
const INK = '#33302e';

// Rear three-quarter chase view. (x, y) is the centre of the airframe,
// size is the wingspan in pixels.
export function drawPostieChase(ctx, x, y, size, flight, time, controls) {
  const s = size / 340;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(flight.roll * 0.92);
  const pitchShift = -flight.pitch * 46 * s;
  ctx.translate(0, pitchShift);
  if (flight.stalled) ctx.translate(Math.sin(time * 47) * 2.2 * s, Math.cos(time * 39) * 1.8 * s);
  ctx.scale(s, s);
  ctx.lineJoin = 'round';

  const flapDrop = flight.flaps ? 13 : 0;
  const aileron = controls.rollInput * 9;

  // Main wing (behind fuselage): slight dihedral, red tips, cream centre.
  wing(ctx, -168, 26, 168, 26, -148, -6, 148, -6, flapDrop, aileron, flight);
  // Tailplane.
  tailplane(ctx, flight, controls);
  // Fuselage: from prop hub (far, high) swelling to the tail (near, low).
  fuselage(ctx, flight, time);
  // Vertical fin with rudder.
  fin(ctx, flight, controls);
  // Canopy glass with a dawn glint.
  canopy(ctx, flight);
  // Gear legs and wheels.
  if (flight.gearDown) gear(ctx, flight);
  // Nav lights: red left, green right, white tail — blinking strobe.
  navLight(ctx, -166, 22, '#ff4a3c', 0.9);
  navLight(ctx, 166, 22, '#3cff7a', 0.9);
  if (Math.sin(time * 5.2) > 0.86) navLight(ctx, 0, 96, '#ffffff', 1);
  // Exhaust puffs at high throttle.
  if (flight.throttle > 0.55 && flight.engineOn) {
    ctx.fillStyle = 'rgba(240,238,235,0.35)';
    for (let i = 0; i < 4; i++) {
      const t = ((time * 2.4 + i * 0.25) % 1);
      ctx.beginPath();
      ctx.arc(16 + t * 26, -52 + t * 58, 3 + t * 9, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function wing(ctx, lx, ly, rx, ry, ltx, lty, rtx, rty, flapDrop, aileron, flight) {
  // Left and right panels with aileron/flap hinge lines.
  for (const side of [-1, 1]) {
    const tipX = side * 168, rootX = side * 20;
    const grad = ctx.createLinearGradient(0, -14, 0, 40);
    grad.addColorStop(0, '#fff6e0');
    grad.addColorStop(0.55, CREAM);
    grad.addColorStop(1, '#d9c8a4');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(rootX, -8);
    ctx.lineTo(side * 150, -12);
    ctx.quadraticCurveTo(tipX, -4, tipX - side * 4, 12);
    ctx.lineTo(side * 132, 30 + (side < 0 ? -aileron : aileron) * 0.4);
    ctx.lineTo(rootX, 30);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(90,70,50,0.35)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    // Red tip band + stripe.
    ctx.fillStyle = RED;
    ctx.beginPath();
    ctx.moveTo(side * 132, -11);
    ctx.lineTo(side * 150, -12);
    ctx.quadraticCurveTo(tipX, -4, tipX - side * 4, 12);
    ctx.lineTo(side * 132, 30 + (side < 0 ? -aileron : aileron) * 0.4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = RED_DARK;
    ctx.fillRect(side > 0 ? 58 : -70, -6, 12, 34);
    // Aileron (outer) and flap (inner) surfaces, deflected live.
    ctx.fillStyle = '#e8d9b8';
    ctx.beginPath();
    ctx.moveTo(side * 92, 24);
    ctx.lineTo(side * 132, 30 + (side < 0 ? -aileron : aileron) * 0.4);
    ctx.lineTo(side * 132, 38 + (side < 0 ? -aileron : aileron));
    ctx.lineTo(side * 92, 33);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(side * 24, 28);
    ctx.lineTo(side * 88, 26);
    ctx.lineTo(side * 88, 34 + flapDrop);
    ctx.lineTo(side * 24, 36 + flapDrop);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    // Wing strut down to the fuselage.
    ctx.strokeStyle = RED_DARK;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(side * 86, 16);
    ctx.lineTo(side * 17, 58);
    ctx.stroke();
  }
  // Roundel: cream disc, red ring, tiny envelope.
  for (const side of [-1, 1]) {
    ctx.beginPath(); ctx.arc(side * 104, 8, 17, 0, Math.PI * 2);
    ctx.fillStyle = '#fdf8ec'; ctx.fill();
    ctx.lineWidth = 4; ctx.strokeStyle = RED; ctx.stroke();
    ctx.fillStyle = RED;
    ctx.fillRect(side * 104 - 8, 3, 16, 10);
    ctx.strokeStyle = '#fdf8ec'; ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(side * 104 - 8, 3); ctx.lineTo(side * 104, 9); ctx.lineTo(side * 104 + 8, 3);
    ctx.stroke();
  }
}

function tailplane(ctx, flight, controls) {
  const elevator = controls.pitchInput * 7;
  for (const side of [-1, 1]) {
    ctx.fillStyle = CREAM;
    ctx.beginPath();
    ctx.moveTo(side * 8, 74);
    ctx.lineTo(side * 74, 70);
    ctx.quadraticCurveTo(side * 84, 76, side * 78, 88 + elevator * 0.4);
    ctx.lineTo(side * 10, 92);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(90,70,50,0.35)'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = RED;
    ctx.beginPath();
    ctx.moveTo(side * 58, 71);
    ctx.lineTo(side * 74, 70);
    ctx.quadraticCurveTo(side * 84, 76, side * 78, 88 + elevator * 0.4);
    ctx.lineTo(side * 58, 89);
    ctx.closePath(); ctx.fill();
  }
}

function fuselage(ctx, flight, time) {
  // Prop blur disc at the far end.
  const blur = ctx.createRadialGradient(0, -78, 4, 0, -78, 62);
  blur.addColorStop(0, 'rgba(60,52,48,0.10)');
  blur.addColorStop(0.8, 'rgba(60,52,48,0.22)');
  blur.addColorStop(1, 'rgba(60,52,48,0.05)');
  ctx.fillStyle = blur;
  ctx.beginPath(); ctx.ellipse(0, -78, 64, 58, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(50,44,40,0.32)';
  ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.ellipse(0, -78, 63, 57, 0, 0, Math.PI * 2); ctx.stroke();
  // Two blade ghosts.
  const bladeAngle = time * (6 + flight.throttle * 40);
  ctx.strokeStyle = 'rgba(46,40,36,0.55)';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  for (const off of [0, Math.PI]) {
    ctx.beginPath();
    ctx.moveTo(Math.cos(bladeAngle + off) * 12, -78 + Math.sin(bladeAngle + off) * 11);
    ctx.lineTo(Math.cos(bladeAngle + off) * 58, -78 + Math.sin(bladeAngle + off) * 52);
    ctx.stroke();
  }
  // Body: nose cowl to tail cone.
  const body = ctx.createLinearGradient(-30, 0, 30, 0);
  body.addColorStop(0, '#d8c49c');
  body.addColorStop(0.32, CREAM);
  body.addColorStop(0.52, '#fff8e6');
  body.addColorStop(0.78, CREAM);
  body.addColorStop(1, '#cbb488');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(-13, -82);
  ctx.quadraticCurveTo(-26, -58, -27, -18);
  ctx.quadraticCurveTo(-28, 34, -17, 72);
  ctx.quadraticCurveTo(-10, 94, 0, 97);
  ctx.quadraticCurveTo(10, 94, 17, 72);
  ctx.quadraticCurveTo(28, 34, 27, -18);
  ctx.quadraticCurveTo(26, -58, 13, -82);
  ctx.quadraticCurveTo(0, -90, -13, -82);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(90,70,50,0.4)'; ctx.lineWidth = 1.8; ctx.stroke();
  // Red cheatline sweeping to the tail.
  ctx.fillStyle = RED;
  ctx.beginPath();
  ctx.moveTo(-26, 6);
  ctx.quadraticCurveTo(0, 20, 26, 6);
  ctx.lineTo(24, 24);
  ctx.quadraticCurveTo(0, 38, -24, 24);
  ctx.closePath(); ctx.fill();
  // Spinner.
  ctx.beginPath(); ctx.arc(0, -80, 9, 0, Math.PI * 2);
  ctx.fillStyle = RED; ctx.fill();
  ctx.beginPath(); ctx.arc(-3, -83, 3.4, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.fill();
  // Registration on the rear fuselage.
  ctx.fillStyle = INK;
  ctx.font = 'bold 13px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('DP·7', 0, 62);
}

function fin(ctx, flight, controls) {
  const rudder = controls.rollInput * 5;
  ctx.fillStyle = RED;
  ctx.beginPath();
  ctx.moveTo(-4, 44);
  ctx.quadraticCurveTo(-5, 78, -3, 96);
  ctx.lineTo(9 + rudder, 96);
  ctx.quadraticCurveTo(13, 66, 7, 42);
  ctx.quadraticCurveTo(1, 36, -4, 44);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = RED_DARK; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.fillStyle = '#fdf8ec';
  ctx.font = 'bold 15px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('7', 2 + rudder * 0.4, 76);
}

function canopy(ctx, flight) {
  const glass = ctx.createLinearGradient(-16, -52, 16, -6);
  glass.addColorStop(0, '#bfe3f2');
  glass.addColorStop(0.45, '#5f93b4');
  glass.addColorStop(1, '#2e5878');
  ctx.fillStyle = glass;
  ctx.beginPath();
  ctx.moveTo(-16, -6);
  ctx.quadraticCurveTo(-18, -44, 0, -50);
  ctx.quadraticCurveTo(18, -44, 16, -6);
  ctx.quadraticCurveTo(0, 2, -16, -6);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = RED_DARK; ctx.lineWidth = 2.4; ctx.stroke();
  // Frame bars + glint.
  ctx.strokeStyle = 'rgba(40,50,66,0.65)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(0, -50); ctx.lineTo(0, -2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-17, -26); ctx.quadraticCurveTo(0, -20, 17, -26); ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.beginPath(); ctx.ellipse(-7, -36, 4.5, 9, 0.35, 0, Math.PI * 2); ctx.fill();
  // Pilot's helmet, just visible.
  ctx.beginPath(); ctx.arc(0, -24, 6.4, 0, Math.PI * 2);
  ctx.fillStyle = '#7a4a2c'; ctx.fill();
  ctx.beginPath(); ctx.arc(0, -26, 6.4, Math.PI, Math.PI * 2);
  ctx.fillStyle = '#a86a3e'; ctx.fill();
}

function gear(ctx, flight) {
  ctx.strokeStyle = '#4a4642';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 14, 34);
    ctx.lineTo(side * 34, 72);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(side * 20, 52);
    ctx.lineTo(side * 34, 72);
    ctx.stroke();
    // Wheel with cream hub and red spat stripe.
    ctx.beginPath(); ctx.ellipse(side * 36, 80, 10, 13, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#26242a'; ctx.fill();
    ctx.beginPath(); ctx.ellipse(side * 36, 80, 4.6, 6, 0, 0, Math.PI * 2);
    ctx.fillStyle = CREAM; ctx.fill();
    ctx.fillStyle = RED;
    ctx.fillRect(side * 36 - 10, 66, 20, 5);
  }
  // Tail wheel.
  ctx.beginPath(); ctx.arc(0, 102, 5, 0, Math.PI * 2);
  ctx.fillStyle = '#26242a'; ctx.fill();
}

function navLight(ctx, x, y, colour, strength) {
  const glow = ctx.createRadialGradient(x, y, 0, x, y, 17);
  glow.addColorStop(0, colour);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.globalAlpha = strength;
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(x, y, 17, 0, Math.PI * 2); ctx.fill();
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(x, y, 2.6, 0, Math.PI * 2); ctx.fill();
}

// Cockpit view: nose cowl, prop arc and canopy frame around the world.
export function drawCockpitFrame(ctx, W, H, flight, time) {
  const cx = W / 2, baseY = H * 0.86;
  ctx.save();
  // Prop arc.
  ctx.strokeStyle = 'rgba(50,44,40,0.07)';
  ctx.lineWidth = H * 0.03;
  ctx.beginPath(); ctx.arc(cx, H * 0.62, H * 0.27, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = 'rgba(50,44,40,0.18)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(cx, H * 0.62, H * 0.295, 0, Math.PI * 2); ctx.stroke();
  // Nose cowl.
  const cowl = ctx.createLinearGradient(cx - 150, 0, cx + 150, 0);
  cowl.addColorStop(0, '#b89a6c');
  cowl.addColorStop(0.5, '#f2e2c0');
  cowl.addColorStop(1, '#b89a6c');
  ctx.fillStyle = cowl;
  ctx.beginPath();
  ctx.moveTo(cx - 112, baseY + 60);
  ctx.quadraticCurveTo(cx - 82, H * 0.715, cx - 28, H * 0.67);
  ctx.quadraticCurveTo(cx, H * 0.65, cx + 28, H * 0.67);
  ctx.quadraticCurveTo(cx + 82, H * 0.715, cx + 112, baseY + 60);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = RED;
  ctx.beginPath();
  ctx.moveTo(cx - 96, H * 0.745);
  ctx.quadraticCurveTo(cx, H * 0.7, cx + 96, H * 0.745);
  ctx.lineTo(cx + 104, H * 0.79);
  ctx.quadraticCurveTo(cx, H * 0.745, cx - 104, H * 0.79);
  ctx.closePath(); ctx.fill();
  // Canopy pillars.
  ctx.fillStyle = '#3a342e';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(cx + side * W * 0.5, H);
    ctx.lineTo(cx + side * W * 0.5, 0);
    ctx.lineTo(cx + side * W * 0.462, 0);
    ctx.quadraticCurveTo(cx + side * W * 0.44, H * 0.55, cx + side * W * 0.415, H);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillRect(0, 0, W, 16);
  ctx.restore();
}
