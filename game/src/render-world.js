// render-world.js — the software-3D heart: a chase camera with perspective
// projection, the heightfield island mesh painted far-to-near with fog, and
// every solid thing in the archipelago — pine forests, the lit harbour town,
// runway strips with edge lights, glowing mail rings, lighthouse and boats.

import { terrainHeight, terrainColour, css, mix, RUNWAYS, runwayEnds } from './terrain.js';
import { RINGS } from './missions.js';

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a) => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

// Chase camera: behind and above Postie, looking past her to the horizon.
// In cockpit view the eye sits at the pilot's head.
export function makeCamera(flight, W, H, view, camPitch) {
  const fx = Math.sin(flight.heading), fz = -Math.cos(flight.heading);
  const back = view === 'cockpit' ? 2.5 : 44;
  const up = view === 'cockpit' ? 2.2 : 11;
  const cam = [flight.x - fx * back, flight.alt + up, flight.z - fz * back];
  const lookPitch = view === 'cockpit' ? flight.pitch * 0.85 : camPitch;
  const look = [
    flight.x + fx * Math.cos(lookPitch) * 300,
    flight.alt + Math.sin(lookPitch) * 300 - (view === 'cockpit' ? 4 : 36),
    flight.z + fz * Math.cos(lookPitch) * 300,
  ];
  const forward = norm(sub(look, cam));
  const right = norm(cross(forward, [0, 1, 0]));
  const upVec = cross(right, forward);
  const focal = H * 1.04;
  // Screen y of a level ray: where the true horizon sits.
  const horizonY = H / 2 - (dot([fx, 0, fz], upVec) / Math.max(0.2, dot([fx, 0, fz], forward))) * focal;
  return { cam, forward, right, up: upVec, focal, W, H, horizonY, fx, fz };
}

export function project(camera, x, alt, z) {
  const d = [x - camera.cam[0], alt - camera.cam[1], z - camera.cam[2]];
  const cz = dot(d, camera.forward);
  if (cz < 3) return null;
  return {
    x: camera.W / 2 + (dot(d, camera.right) / cz) * camera.focal,
    y: camera.H / 2 - (dot(d, camera.up) / cz) * camera.focal,
    depth: cz,
    scale: camera.focal / cz,
  };
}

function poly(ctx, points, fill) {
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i++) ctx.lineTo(points[i].x, points[i].y);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = fill;
  ctx.lineWidth = 1;
  ctx.stroke();
}

// The island mesh: a heading-aligned grid, dense near the plane, stretching
// to the horizon, each facet coloured by height/slope/fields and fogged.
export function drawTerrainMesh(ctx, camera, flight, palette) {
  const ROWS = 80, COLS = 62;
  const rx = Math.cos(flight.heading), rz = Math.sin(flight.heading);
  const grid = [];
  for (let j = 0; j <= ROWS; j++) {
    const t = j / ROWS;
    const dist = -320 + Math.pow(t, 1.72) * 9200;
    const halfWidth = 420 + Math.max(0, dist) * 1.28;
    const row = [];
    for (let i = 0; i <= COLS; i++) {
      const lat = (i / COLS * 2 - 1) * halfWidth;
      const x = flight.x + camera.fx * dist + rx * lat;
      const z = flight.z + camera.fz * dist + rz * lat;
      const h = terrainHeight(x, z);
      row.push({ x, z, h, dist, p: project(camera, x, Math.max(h, 0), z) });
    }
    grid.push(row);
  }
  for (let j = ROWS - 1; j >= 0; j--) {
    for (let i = 0; i < COLS; i++) {
      const a = grid[j][i], b = grid[j][i + 1], c = grid[j + 1][i + 1], d = grid[j + 1][i];
      if (!a.p || !b.p || !c.p || !d.p) continue;
      const hAvg = (a.h + b.h + c.h + d.h) / 4;
      const slope = Math.abs(c.h - a.h) / Math.max(90, c.dist - a.dist) * 2.4;
      let colour = terrainColour(hAvg, slope, (a.x + c.x) / 2, (a.z + c.z) / 2, palette);
      const fogF = 1 - Math.exp(-Math.max(0, a.dist) / 3000);
      colour = mix(colour, palette.fog, fogF * 0.9);
      const light = hAvg < 0.4 ? palette.light : palette.light * (0.94 + Math.min(0.14, slope * 0.05));
      poly(ctx, [a.p, b.p, c.p, d.p], css([colour[0] * light, colour[1] * light, colour[2] * light]));
    }
  }
}

// --- solid scenery, depth-sorted -------------------------------------------
export function drawScenery(ctx, camera, flight, palette, scenery, clouds, time, activeRingId) {
  const items = [];
  const push = (x, alt, z, maxDepth, draw) => {
    const p = project(camera, x, alt, z);
    if (p && p.depth < maxDepth && p.x > -260 && p.x < camera.W + 260 && p.y > -320 && p.y < camera.H + 200) {
      items.push({ depth: p.depth, p, draw });
    }
  };

  for (const rw of RUNWAYS) push(rw.x, rw.elev, rw.z, 7000, (p) => drawRunway(ctx, camera, rw, palette, time));
  for (const ringDef of RINGS) {
    push(ringDef.x, ringDef.alt, ringDef.z, 8000,
      (p) => drawMailRing(ctx, camera, ringDef, palette, time, ringDef.id === activeRingId));
  }
  for (const tree of scenery.trees) push(tree.x, tree.h, tree.z, 3400, (p) => drawPine(ctx, p, tree, palette));
  for (const house of scenery.houses) push(house.x, house.h, house.z, 4600, (p) => drawHouse(ctx, camera, house, palette));
  for (const boat of scenery.boats) push(boat.x, 0, boat.z, 4200, (p) => drawBoat(ctx, camera, boat, palette));
  const lh = scenery.lighthouse;
  push(lh.x, lh.h, lh.z, 8000, (p) => drawLighthouse(ctx, camera, lh, palette, time));
  for (const cloud of clouds) push(cloud.x, cloud.alt, cloud.z, 12000, (p) => drawCloud(ctx, p, cloud, palette));

  items.sort((a, b) => b.depth - a.depth);
  for (const item of items) item.draw(item.p);
}

function drawPine(ctx, p, tree, palette) {
  const s = tree.s * p.scale;
  if (s < 2.2) return;
  const trunk = css(mix([92, 64, 44], palette.fog, Math.min(0.7, p.depth / 4200)));
  const green = mix(mix([30, 84, 48], [58, 122, 60], tree.tint), palette.fog, Math.min(0.75, p.depth / 4000));
  ctx.fillStyle = trunk;
  ctx.fillRect(p.x - s * 0.05, p.y - s * 0.28, s * 0.1, s * 0.3);
  ctx.fillStyle = css(green);
  for (let tier = 0; tier < 3; tier++) {
    const w = s * (0.62 - tier * 0.16), baseY = p.y - s * (0.22 + tier * 0.3);
    ctx.beginPath();
    ctx.moveTo(p.x - w / 2, baseY);
    ctx.lineTo(p.x + w / 2, baseY);
    ctx.lineTo(p.x, baseY - s * 0.52);
    ctx.closePath();
    ctx.fill();
  }
}

function drawHouse(ctx, camera, house, palette) {
  const c = Math.cos(house.rot), s = Math.sin(house.rot);
  const corner = (lx, lz, up) => project(camera,
    house.x + lx * c - lz * s, house.h + up, house.z + lx * s + lz * c);
  const hw = house.w / 2, hd = house.d / 2, tall = house.tall;
  const base = [corner(-hw, -hd, 0), corner(hw, -hd, 0), corner(hw, hd, 0), corner(-hw, hd, 0)];
  const top = [corner(-hw, -hd, tall), corner(hw, -hd, tall), corner(hw, hd, tall), corner(-hw, hd, tall)];
  if (base.some((p) => !p) || top.some((p) => !p)) return;
  const wallBase = mix([236, 214, 182], [196, 150, 128], house.hue);
  const fogF = Math.min(0.8, base[0].depth / 4600);
  const wall = (shade) => css(mix(wallBase.map((v) => v * shade * palette.light), palette.fog, fogF));
  const roof = css(mix(mix([154, 62, 48], [110, 74, 88], house.hue).map((v) => v * palette.light), palette.fog, fogF));
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    poly(ctx, [base[i], base[j], top[j], top[i]], wall(i % 2 ? 0.82 : 1));
  }
  // Pitched roof: ridge along the long axis.
  const ridgeA = corner(-hw * 0.92, 0, tall + house.d * 0.34);
  const ridgeB = corner(hw * 0.92, 0, tall + house.d * 0.34);
  if (ridgeA && ridgeB) {
    poly(ctx, [top[0], top[1], ridgeB, ridgeA], roof);
    poly(ctx, [top[2], top[3], ridgeA, ridgeB], roof);
    poly(ctx, [top[1], top[2], ridgeB], roof);
    poly(ctx, [top[3], top[0], ridgeA], roof);
  }
  // Lit windows when the lamps come on.
  if (palette.lamps > 0.25 && base[0].depth < 3200) {
    ctx.fillStyle = `rgba(255,196,96,${0.35 + palette.lamps * 0.6})`;
    const rows = Math.max(1, Math.floor(tall / 9));
    for (let side = 0; side < 4; side++) {
      const j = (side + 1) % 4;
      for (let r = 0; r < rows; r++) {
        for (let k = 0; k < 3; k++) {
          if ((side * 7 + r * 3 + k + Math.floor(house.hue * 10)) % 3 === 0) continue;
          const fx = 0.22 + k * 0.28, fy = 0.3 + r * (0.55 / rows);
          const x = base[side].x + (base[j].x - base[side].x) * fx;
          const yBase = base[side].y + (base[j].y - base[side].y) * fx;
          const yTop = top[side].y + (top[j].y - top[side].y) * fx;
          const y = yBase + (yTop - yBase) * fy;
          const w = Math.max(1.4, base[0].scale * 2.2);
          ctx.fillRect(x - w / 2, y - w / 2, w, w * 1.25);
        }
      }
    }
  }
}

function drawRunway(ctx, camera, rw, palette, time) {
  const e = runwayEnds(rw);
  const px = e.dz, pz = -e.dx; // perpendicular in plan view
  const hw = rw.width / 2;
  const corner = (along, lat, lift = 0.6) => project(camera,
    e.ax + e.dx * along + px * lat, rw.elev + lift, e.az + e.dz * along + pz * lat);
  const quad = [corner(0, -hw), corner(rw.length, -hw), corner(rw.length, hw), corner(0, hw)];
  if (quad.some((p) => !p)) return;
  poly(ctx, quad, css(mix([52, 54, 62].map((v) => v * (0.6 + palette.light * 0.5)), palette.fog, Math.min(0.7, quad[0].depth / 6000))));
  // Threshold piano keys + centreline dashes.
  ctx.fillStyle = `rgba(245,246,240,${0.55 + palette.light * 0.4})`;
  for (const end of [14, rw.length - 34]) {
    for (let k = -2; k <= 2; k++) {
      const bar = [corner(end, k * 6 - 1.8, 0.8), corner(end + 20, k * 6 - 1.8, 0.8),
        corner(end + 20, k * 6 + 1.8, 0.8), corner(end, k * 6 + 1.8, 0.8)];
      if (bar.every(Boolean)) poly(ctx, bar, ctx.fillStyle);
    }
  }
  for (let along = 60; along < rw.length - 50; along += 52) {
    const dash = [corner(along, -1.1, 0.8), corner(along + 26, -1.1, 0.8),
      corner(along + 26, 1.1, 0.8), corner(along, 1.1, 0.8)];
    if (dash.every(Boolean)) poly(ctx, dash, ctx.fillStyle);
  }
  // Edge lights: amber jewels that take over as daylight dies.
  const lampAlpha = 0.25 + palette.lamps * 0.75;
  for (let along = 0; along <= rw.length; along += 46) {
    for (const lat of [-hw - 3, hw + 3]) {
      const p = corner(along, lat, 1.2);
      if (!p) continue;
      const r = Math.max(1.3, Math.min(5, p.scale * 1.5));
      const glow = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r * 4);
      glow.addColorStop(0, `rgba(255,214,120,${lampAlpha})`);
      glow.addColorStop(1, 'rgba(255,214,120,0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(p.x, p.y, r * 4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = `rgba(255,236,180,${lampAlpha})`;
      ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fill();
    }
  }
  // Green threshold bar at each end.
  for (const along of [2, rw.length - 2]) {
    for (let lat = -hw; lat <= hw; lat += 7) {
      const p = corner(along, lat, 1.2);
      if (!p) continue;
      ctx.fillStyle = `rgba(90,255,160,${lampAlpha})`;
      ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(1.3, Math.min(4, p.scale * 1.3)), 0, Math.PI * 2); ctx.fill();
    }
  }
}

function drawMailRing(ctx, camera, ringDef, palette, time, isActive) {
  const a = (ringDef.heading * Math.PI) / 180;
  const nx = Math.sin(a), nz = -Math.cos(a);       // ring normal
  const ux = Math.cos(a), uz = Math.sin(a);        // ring horizontal axis
  const pulse = 1 + Math.sin(time * 3.2) * 0.03;
  const points = [];
  for (let i = 0; i <= 36; i++) {
    const t = (i / 36) * Math.PI * 2;
    const lx = Math.cos(t) * ringDef.radius * pulse;
    const ly = Math.sin(t) * ringDef.radius * pulse;
    const p = project(camera, ringDef.x + ux * lx, ringDef.alt + ly, ringDef.z + uz * lx);
    if (!p) return;
    points.push(p);
  }
  const centre = project(camera, ringDef.x, ringDef.alt, ringDef.z);
  // Beacon pillar so the next gate reads from miles away.
  if (isActive && centre) {
    const groundP = project(camera, ringDef.x, 0, ringDef.z);
    if (groundP) {
      const grad = ctx.createLinearGradient(0, centre.y, 0, groundP.y);
      grad.addColorStop(0, 'rgba(255,205,84,0.30)');
      grad.addColorStop(1, 'rgba(255,205,84,0)');
      ctx.fillStyle = grad;
      const w = Math.max(3, centre.scale * 7);
      ctx.fillRect(centre.x - w / 2, centre.y, w, groundP.y - centre.y);
    }
  }
  const colour = isActive ? '255,205,84' : '96,224,214';
  const alpha = isActive ? 0.98 : 0.17;
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.shadowColor = `rgba(${colour},0.9)`;
  ctx.shadowBlur = isActive ? 22 : 8;
  ctx.strokeStyle = `rgba(${colour},${alpha})`;
  ctx.lineWidth = Math.max(3.2, Math.min(13, (centre?.scale ?? 1) * 4.2));
  ctx.beginPath();
  points.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = `rgba(255,255,255,${alpha * 0.85})`;
  ctx.lineWidth = Math.max(1, Math.min(4, (centre?.scale ?? 1) * 1.2));
  ctx.stroke();
  // Chevrons pointing through the gate.
  if (isActive && centre) {
    const s = Math.max(8, Math.min(38, centre.scale * 15));
    ctx.strokeStyle = `rgba(${colour},0.95)`;
    ctx.lineWidth = Math.max(2, s * 0.16);
    for (const off of [-1.15, 1.15]) {
      const bob = Math.sin(time * 4 + off) * s * 0.12;
      ctx.beginPath();
      ctx.moveTo(centre.x - s * 0.55, centre.y + off * s + bob - s * 0.4);
      ctx.lineTo(centre.x, centre.y + off * s + bob + s * 0.25);
      ctx.lineTo(centre.x + s * 0.55, centre.y + off * s + bob - s * 0.4);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawLighthouse(ctx, camera, lh, palette, time) {
  const base = project(camera, lh.x, lh.h, lh.z);
  const top = project(camera, lh.x, lh.h + 64, lh.z);
  if (!base || !top) return;
  const wBase = Math.max(3, base.scale * 11), wTop = Math.max(2, top.scale * 6.5);
  const bands = 5;
  for (let i = 0; i < bands; i++) {
    const y0 = base.y + (top.y - base.y) * (i / bands);
    const y1 = base.y + (top.y - base.y) * ((i + 1) / bands);
    const w0 = wBase + (wTop - wBase) * (i / bands);
    const w1 = wBase + (wTop - wBase) * ((i + 1) / bands);
    ctx.fillStyle = css(mix(i % 2 ? [196, 52, 44] : [244, 238, 226], palette.fog, Math.min(0.6, base.depth / 7000)));
    ctx.beginPath();
    ctx.moveTo(base.x - w0 / 2, y0); ctx.lineTo(base.x + w0 / 2, y0);
    ctx.lineTo(base.x + w1 / 2, y1); ctx.lineTo(base.x - w1 / 2, y1);
    ctx.closePath(); ctx.fill();
  }
  // Lamp room + rotating beam at dusk and night.
  const lampY = top.y - Math.max(3, top.scale * 5);
  if (palette.lamps > 0.3) {
    const beamAngle = time * 0.7;
    const reach = Math.max(60, top.scale * 420);
    const grad = ctx.createRadialGradient(top.x, lampY, 0, top.x, lampY, reach);
    grad.addColorStop(0, `rgba(255,240,180,${0.5 * palette.lamps})`);
    grad.addColorStop(1, 'rgba(255,240,180,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(top.x, lampY);
    ctx.arc(top.x, lampY, reach, beamAngle - 0.09, beamAngle + 0.09);
    ctx.closePath(); ctx.fill();
    const glow = ctx.createRadialGradient(top.x, lampY, 0, top.x, lampY, Math.max(14, top.scale * 26));
    glow.addColorStop(0, `rgba(255,246,200,${palette.lamps})`);
    glow.addColorStop(1, 'rgba(255,246,200,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(top.x, lampY, Math.max(14, top.scale * 26), 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = '#2c2f3a';
  ctx.fillRect(top.x - wTop * 0.42, lampY - Math.max(2, top.scale * 3), wTop * 0.84, Math.max(3, top.scale * 6));
}

function drawBoat(ctx, camera, boat, palette) {
  const p = project(camera, boat.x, 0, boat.z);
  if (!p) return;
  const s = boat.s * p.scale;
  if (s < 3) return;
  ctx.fillStyle = css(mix([70, 48, 40], palette.fog, Math.min(0.7, p.depth / 5000)));
  ctx.beginPath();
  ctx.moveTo(p.x - s * 0.6, p.y);
  ctx.lineTo(p.x + s * 0.6, p.y);
  ctx.lineTo(p.x + s * 0.4, p.y + s * 0.22);
  ctx.lineTo(p.x - s * 0.4, p.y + s * 0.22);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = css(mix([248, 244, 232], palette.fog, Math.min(0.7, p.depth / 5000)));
  ctx.beginPath();
  ctx.moveTo(p.x, p.y - s * 1.15);
  ctx.lineTo(p.x, p.y - s * 0.05);
  ctx.lineTo(p.x + s * 0.52, p.y - s * 0.05);
  ctx.closePath(); ctx.fill();
}

function drawCloud(ctx, p, cloud, palette) {
  const r = cloud.r * p.scale;
  if (r < 6) return;
  const fogF = Math.min(0.85, p.depth / 11000);
  const body = mix(mix([255, 252, 248], palette.horizon, 0.3), palette.fog, fogF);
  ctx.save();
  for (let i = 0; i < cloud.puffs; i++) {
    const ox = Math.sin(cloud.seed + i * 2.4) * r * 0.75;
    const oy = Math.cos(cloud.seed * 1.3 + i * 1.9) * r * 0.16;
    const pr = r * (0.42 + 0.3 * Math.abs(Math.sin(cloud.seed + i)));
    const grad = ctx.createRadialGradient(p.x + ox, p.y + oy - pr * 0.3, 0, p.x + ox, p.y + oy, pr);
    grad.addColorStop(0, css(body, 0.62));
    grad.addColorStop(0.75, css(body, 0.34));
    grad.addColorStop(1, css(body, 0));
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.arc(p.x + ox, p.y + oy, pr, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}
