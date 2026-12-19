// render-sky.js — gradient sky, low sun or moon with glow, first stars,
// drifting birds, and the sea sheet that meets the horizon.

import { css, mix } from './terrain.js';
import { sunDirection } from './weather.js';

export function drawSky(ctx, W, H, palette, dayT, headingDeg, horizonY, focal, time) {
  const grad = ctx.createLinearGradient(0, 0, 0, Math.max(horizonY, H * 0.4));
  grad.addColorStop(0, css(palette.skyTop));
  grad.addColorStop(0.55, css(palette.skyMid));
  grad.addColorStop(1, css(palette.horizon));
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Sea sheet below the horizon (terrain mesh paints the near water over it).
  const sea = ctx.createLinearGradient(0, horizonY, 0, H);
  sea.addColorStop(0, css(mix(palette.seaShallow, palette.fog, 0.88)));
  sea.addColorStop(0.25, css(palette.seaShallow));
  sea.addColorStop(1, css(palette.seaDeep));
  ctx.fillStyle = sea;
  ctx.fillRect(0, horizonY, W, H - horizonY);

  drawStars(ctx, W, H, dayT, headingDeg, time);
  drawSunOrMoon(ctx, W, H, palette, dayT, headingDeg, horizonY, focal);
  drawBirds(ctx, W, H, time, palette);
}

function drawStars(ctx, W, H, dayT, headingDeg, time) {
  const alpha = Math.max(0, (dayT - 0.72) / 0.28);
  if (alpha <= 0) return;
  ctx.save();
  for (let i = 0; i < 220; i++) {
    const seed = Math.sin(i * 127.1) * 43758.5453;
    const fx = (seed - Math.floor(seed) + headingDeg / 720) % 1;
    const fy = Math.abs(Math.sin(i * 311.7)) * 0.55;
    const twinkle = 0.55 + 0.45 * Math.sin(time * 2 + i * 1.7);
    ctx.fillStyle = `rgba(235,242,255,${(alpha * twinkle * 0.9).toFixed(3)})`;
    const r = i % 17 === 0 ? 1.8 : 1.05;
    ctx.beginPath();
    ctx.arc(fx * W, fy * H, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawSunOrMoon(ctx, W, H, palette, dayT, headingDeg, horizonY, focal) {
  const sun = sunDirection(dayT);
  let rel = ((sun.azimuth - headingDeg + 540) % 360) - 180;
  if (Math.abs(rel) > 78) return;
  const x = W / 2 + Math.tan((rel * Math.PI) / 180) * focal;
  const y = horizonY - sun.elevation * focal * 0.72;
  const radius = sun.isMoon ? 26 : 34;

  const glow = ctx.createRadialGradient(x, y, 0, x, y, radius * (sun.isMoon ? 4 : 7));
  glow.addColorStop(0, css(palette.sun, sun.isMoon ? 0.35 : 0.75));
  glow.addColorStop(0.35, css(palette.horizon, sun.isMoon ? 0.12 : 0.38));
  glow.addColorStop(1, css(palette.horizon, 0));
  ctx.fillStyle = glow;
  ctx.fillRect(x - radius * 7, y - radius * 7, radius * 14, radius * 14);

  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fillStyle = css(palette.sun);
  ctx.fill();
  if (sun.isMoon) { // crescent shadow + a couple of maria
    ctx.beginPath();
    ctx.arc(x + radius * 0.42, y - radius * 0.18, radius * 0.86, 0, Math.PI * 2);
    ctx.fillStyle = css(palette.skyTop, 0.92);
    ctx.fill();
  }
  // Sun glitter path on the water beneath it.
  if (!sun.isMoon && y < horizonY + 30) {
    const glitter = ctx.createLinearGradient(0, horizonY, 0, H);
    glitter.addColorStop(0, css(palette.sun, 0.22));
    glitter.addColorStop(1, css(palette.sun, 0));
    ctx.fillStyle = glitter;
    ctx.beginPath();
    ctx.moveTo(x - 26, horizonY);
    ctx.lineTo(x + 26, horizonY);
    ctx.lineTo(x + W * 0.09, H);
    ctx.lineTo(x - W * 0.09, H);
    ctx.closePath();
    ctx.fill();
  }
}

function drawBirds(ctx, W, H, time, palette) {
  ctx.save();
  ctx.strokeStyle = css(mix(palette.skyTop, [10, 14, 26], 0.6), 0.75);
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  for (let flock = 0; flock < 2; flock++) {
    const baseX = ((time * (14 + flock * 5) + flock * 520) % (W + 300)) - 150;
    const baseY = H * (0.16 + flock * 0.1) + Math.sin(time * 0.7 + flock) * 12;
    for (let i = 0; i < 7; i++) {
      const bx = baseX + (i % 4) * 34 - Math.floor(i / 4) * 18;
      const by = baseY + Math.abs(i - 3) * 9;
      const flap = Math.sin(time * 7 + i * 1.3) * 5;
      ctx.beginPath();
      ctx.moveTo(bx - 9, by + flap);
      ctx.quadraticCurveTo(bx - 3, by - 3, bx, by);
      ctx.quadraticCurveTo(bx + 3, by - 3, bx + 9, by + flap);
      ctx.stroke();
    }
  }
  ctx.restore();
}
