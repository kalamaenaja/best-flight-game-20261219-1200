// The living valley: layered sky, ridge lines, patchwork fields, a glass
// lake with boats, a small town that lights up at dusk, trees, roads,
// power lines, clouds with shadows, and birds circling in the thermals.
import { hash2, groundHeight, isLake, isTown, THERMALS, GATES, STRIP } from "./world-data.js";
import { project, poly, lerpColor, skyPalette } from "./projection.js";

const FIELD = ["#7fae4c", "#93b954", "#c9b458", "#6d9c46", "#a8bf5e", "#86a04e", "#d3c06a", "#5f8f42"];
const ROOFS = ["#a8523c", "#8c4a38", "#b56a44", "#7d5a4a", "#96503e", "#6e6e7a"];
const WALLS = ["#e8dcc4", "#dfcfae", "#f0e6d2", "#d8c4a0", "#e4d4b8"];

function drawSky(ctx, cam, f, pal) {
  const g = ctx.createLinearGradient(0, 0, 0, cam.horizon * 1.25);
  g.addColorStop(0, pal.top); g.addColorStop(0.55, pal.mid); g.addColorStop(1, pal.low);
  ctx.fillStyle = g; ctx.fillRect(0, 0, cam.W, cam.H);
  // sun travels west and sinks as the day runs out
  const sunX = cam.W * (0.72 - f.dayT * 0.34) - cam.dev * 300;
  const sunY = cam.horizon - cam.H * (0.34 - f.dayT * 0.26) + f.pitch * 90;
  const glow = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, cam.H * 0.42);
  glow.addColorStop(0, pal.sun); glow.addColorStop(0.12, "rgba(255,205,130,0.55)"); glow.addColorStop(1, "rgba(255,180,90,0)");
  ctx.fillStyle = glow; ctx.fillRect(0, 0, cam.W, cam.horizon + 60);
  ctx.fillStyle = "#fff8e6";
  ctx.beginPath(); ctx.arc(sunX, sunY, 21, 0, 7); ctx.fill();
  // high cirrus streaks
  ctx.strokeStyle = "rgba(255,255,255,0.35)"; ctx.lineWidth = 3; ctx.lineCap = "round";
  for (let i = 0; i < 9; i++) {
    const y = 26 + hash2(i, 31, f.seed) * cam.horizon * 0.5;
    const x = ((hash2(i, 47, f.seed) * cam.W * 1.4 - f.z * 0.012) % (cam.W + 300) + cam.W + 300) % (cam.W + 300) - 150;
    const len = 90 + hash2(i, 59) * 190;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + len / 2, y - 7, x + len, y + 2); ctx.stroke();
  }
  return { sunX, sunY };
}

function drawRidges(ctx, cam, f, pal) {
  // three ridge lines, nearer = darker, snow only on the farthest
  const layers = [
    { base: 0.985, amp: 92, col: lerpColor(pal.mid, "#5a7396", 0.55), snow: true, par: 0.006, seed: 11 },
    { base: 1.0, amp: 64, col: lerpColor("#49688a", "#33475e", f.dayT * 0.5), snow: false, par: 0.014, seed: 23 },
    { base: 1.015, amp: 56, col: lerpColor("#3d5c46", "#27392e", f.dayT * 0.55), snow: false, par: 0.03, seed: 37 },
  ];
  for (const L of layers) {
    ctx.fillStyle = L.col;
    ctx.beginPath(); ctx.moveTo(-40, cam.horizon + 4);
    const peaks = [];
    for (let x = -40; x <= cam.W + 40; x += 46) {
      const wx = x + f.z * L.par + cam.dev * 500;
      const n = Math.sin(wx * 0.011 + L.seed) * 0.55 + Math.sin(wx * 0.027 + L.seed * 2) * 0.3 + Math.sin(wx * 0.061) * 0.15;
      const y = cam.horizon * L.base - (n * 0.5 + 0.5) * L.amp - 6;
      peaks.push([x, y]); ctx.lineTo(x, y);
    }
    ctx.lineTo(cam.W + 40, cam.horizon + 4); ctx.closePath(); ctx.fill();
    if (L.snow) {
      ctx.fillStyle = "rgba(245,250,255,0.9)";
      for (const [x, y] of peaks) {
        if (y < cam.horizon - L.amp * 0.78) {
          ctx.beginPath(); ctx.moveTo(x - 15, y + 13); ctx.lineTo(x, y - 1); ctx.lineTo(x + 15, y + 13);
          ctx.lineTo(x + 5, y + 8); ctx.lineTo(x, y + 12); ctx.lineTo(x - 6, y + 7); ctx.closePath(); ctx.fill();
        }
      }
    }
  }
}

function fieldColor(x, z, seed) {
  if (isLake(x, z)) return null;
  if (isTown(x, z)) return hash2(Math.floor(x / 150), Math.floor(z / 150), seed) > 0.5 ? "#8a8d7a" : "#7c8069";
  const lane = Math.floor((x + 2400) / 300), row = Math.floor(z / 240);
  let c = FIELD[Math.floor(hash2(lane, row, seed) * FIELD.length)];
  if (z < 1600 && Math.abs(x) > 650) c = hash2(lane, row, seed + 3) > 0.5 ? "#9a8a68" : "#7d7a5c"; // chalk cliff country
  return c;
}

function drawGround(ctx, cam, f, pal) {
  // base earth below the horizon so near ground never shows sky through gaps
  const base = ctx.createLinearGradient(0, cam.horizon, 0, cam.H);
  const duskBase = Math.max(0, (f.dayT - 0.55) / 0.45);
  base.addColorStop(0, lerpColor("#8fae62", "#5c5a44", duskBase));
  base.addColorStop(1, lerpColor("#5f8f42", "#37402e", duskBase));
  ctx.fillStyle = base; ctx.fillRect(0, cam.horizon, cam.W, cam.H - cam.horizon);
  const zStart = Math.floor((f.z - 120) / 120) * 120;
  for (let z = zStart + 3600; z >= zStart; z -= 120) {
    for (let x = -2100; x < 2100; x += 300) {
      const cx = x + 150, cz = z + 60;
      const lake = isLake(cx, cz);
      const pts = [
        project(cam, x, groundHeight(x, z), z), project(cam, x + 300, groundHeight(x + 300, z), z),
        project(cam, x + 300, groundHeight(x + 300, z + 120), z + 120), project(cam, x, groundHeight(x, z + 120), z + 120),
      ];
      if (pts.some(p => !p)) continue;
      if (pts.every(p => p.x < -260 || p.x > cam.W + 260)) continue;
      let col = lake ? lerpColor("#2e6f9e", "#d97b4a", Math.max(0, f.dayT - 0.6) * 1.35) : fieldColor(cx, cz, f.seed);
      if (!lake && hash2(Math.floor(cx / 300), Math.floor(cz / 120), f.seed + 9) > 0.86) col = lerpColor(col, "#4e7a3e", 0.5);
      const duskShade = Math.max(0, (f.dayT - 0.55) / 0.45);
      if (duskShade > 0 && !lake) col = lerpColor(col, "#3a4034", duskShade * 0.42);
      poly(ctx, pts, col);
      if (!lake && pts[0].s > 0.32) {
        // crop rows + hedgerow edge: fields are worked land, not flat colour
        ctx.strokeStyle = "rgba(46,74,34,0.35)"; ctx.lineWidth = Math.max(0.7, pts[0].s * 1.1);
        for (let r = 1; r < 4; r++) {
          const u = r / 4;
          ctx.beginPath();
          ctx.moveTo(pts[3].x + (pts[0].x - pts[3].x) * u, pts[3].y + (pts[0].y - pts[3].y) * u);
          ctx.lineTo(pts[2].x + (pts[1].x - pts[2].x) * u, pts[2].y + (pts[1].y - pts[2].y) * u);
          ctx.stroke();
        }
        ctx.strokeStyle = "rgba(38,66,32,0.55)"; ctx.lineWidth = Math.max(1, pts[0].s * 2.4);
        ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y); ctx.lineTo(pts[1].x, pts[1].y); ctx.stroke();
      }
      if (isTown(cx, cz) && pts[0].s > 0.3) {
        // town streets grid over the blocks
        ctx.strokeStyle = "rgba(52,52,56,0.65)"; ctx.lineWidth = Math.max(1, pts[0].s * 5);
        ctx.beginPath();
        ctx.moveTo((pts[0].x + pts[1].x) / 2, (pts[0].y + pts[1].y) / 2);
        ctx.lineTo((pts[3].x + pts[2].x) / 2, (pts[3].y + pts[2].y) / 2);
        ctx.moveTo((pts[0].x + pts[3].x) / 2, (pts[0].y + pts[3].y) / 2);
        ctx.lineTo((pts[1].x + pts[2].x) / 2, (pts[1].y + pts[2].y) / 2);
        ctx.stroke();
      }
      if (lake) {
        // sun glitter path + wave flecks, drawn not textured
        ctx.strokeStyle = `rgba(255,240,210,${0.16 + f.dayT * 0.34})`; ctx.lineWidth = Math.max(1.2, pts[0].s * 3.2);
        const r = hash2(Math.floor(cx / 150), Math.floor(cz / 60), f.seed + 5);
        if (r > 0.28) {
          const mx = (pts[0].x + pts[2].x) / 2 + (r - 0.5) * 60 * pts[0].s;
          const my = (pts[0].y + pts[2].y) / 2;
          ctx.beginPath(); ctx.moveTo(mx - 26 * pts[0].s, my); ctx.lineTo(mx + 26 * pts[0].s, my); ctx.stroke();
        }
      }
    }
    drawRoadAndRiver(ctx, cam, f, z);
  }
  // distance haze over the ground
  const hz = ctx.createLinearGradient(0, cam.horizon - 30, 0, cam.H);
  hz.addColorStop(0, pal.fog); hz.addColorStop(0.45, "rgba(255,255,255,0)");
  ctx.fillStyle = hz; ctx.fillRect(0, cam.horizon - 30, cam.W, cam.H - cam.horizon + 30);
}

function drawRoadAndRiver(ctx, cam, f, z) {
  // winding road the whole way; a river that feeds the lake
  const roadX = zz => Math.sin(zz * 0.0009) * 420 - 140;
  const a = project(cam, roadX(z), groundHeight(roadX(z), z) + 1, z);
  const b = project(cam, roadX(z + 120), groundHeight(roadX(z + 120), z + 120) + 1, z + 120);
  if (a && b && !isLake(roadX(z), z)) {
    ctx.strokeStyle = "#5c5a52"; ctx.lineWidth = Math.max(1, a.s * 13); ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    ctx.strokeStyle = "rgba(245,240,220,0.75)"; ctx.lineWidth = Math.max(0.6, a.s * 1.4);
    ctx.setLineDash([Math.max(2, a.s * 14), Math.max(2, a.s * 14)]);
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); ctx.setLineDash([]);
  }
  if (z < 6400) {
    const rivX = zz => Math.sin(zz * 0.0013 + 2) * 520 + 330;
    const r1 = project(cam, rivX(z), groundHeight(rivX(z), z) + 1, z);
    const r2 = project(cam, rivX(z + 120), groundHeight(rivX(z + 120), z + 120) + 1, z + 120);
    if (r1 && r2) {
      ctx.strokeStyle = lerpColor("#4d8fb8", "#e8975a", Math.max(0, f.dayT - 0.6));
      ctx.lineWidth = Math.max(1, r1.s * 20); ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(r1.x, r1.y); ctx.lineTo(r2.x, r2.y); ctx.stroke();
    }
  }
}

function drawTree(ctx, p, h, tone, dusk) {
  const w = h * 0.34;
  ctx.fillStyle = "#5a4230";
  ctx.fillRect(p.x - w * 0.07, p.y - h * 0.3, w * 0.14, h * 0.3);
  ctx.fillStyle = lerpColor(tone, "#24382a", dusk * 0.55);
  for (let i = 0; i < 3; i++) {
    const yy = p.y - h * (0.28 + i * 0.24), ww = w * (1 - i * 0.26);
    ctx.beginPath(); ctx.moveTo(p.x - ww / 2, yy); ctx.lineTo(p.x, yy - h * 0.42); ctx.lineTo(p.x + ww / 2, yy); ctx.closePath(); ctx.fill();
  }
}
function drawRoundTree(ctx, p, h, tone, dusk, seedN) {
  ctx.fillStyle = "#5a4230"; ctx.fillRect(p.x - h * 0.035, p.y - h * 0.42, h * 0.07, h * 0.42);
  ctx.fillStyle = lerpColor(tone, "#2c442e", dusk * 0.5);
  for (let i = 0; i < 5; i++) {
    const a = hash2(seedN, i) * 6.28, r = h * (0.2 + hash2(seedN, i + 9) * 0.16);
    ctx.beginPath(); ctx.arc(p.x + Math.cos(a) * h * 0.2, p.y - h * 0.62 + Math.sin(a) * h * 0.16, r, 0, 7); ctx.fill();
  }
}

function drawHouse(ctx, cam, x, z, w, d, hgt, seedN, dusk, lit) {
  const g = groundHeight(x, z);
  const c = [project(cam, x - w / 2, g, z), project(cam, x + w / 2, g, z),
             project(cam, x + w / 2, g, z + d), project(cam, x - w / 2, g, z + d)];
  const t = [project(cam, x - w / 2, g + hgt, z), project(cam, x + w / 2, g + hgt, z),
             project(cam, x + w / 2, g + hgt, z + d), project(cam, x - w / 2, g + hgt, z + d)];
  if (c.some(p => !p) || t.some(p => !p)) return;
  const wall = WALLS[Math.floor(hash2(seedN, 3) * WALLS.length)];
  const roof = ROOFS[Math.floor(hash2(seedN, 4) * ROOFS.length)];
  poly(ctx, [c[0], c[1], t[1], t[0]], lerpColor(wall, "#4a4038", dusk * 0.45)); // front
  poly(ctx, [c[1], c[2], t[2], t[1]], lerpColor(wall, "#2e2a26", 0.25 + dusk * 0.4)); // side
  const ridge1 = project(cam, x, g + hgt * 1.45, z), ridge2 = project(cam, x, g + hgt * 1.45, z + d);
  if (ridge1 && ridge2) {
    poly(ctx, [t[0], ridge1, ridge2, t[3]], lerpColor(roof, "#33261f", dusk * 0.4));
    poly(ctx, [ridge1, t[1], t[2], ridge2], lerpColor(roof, "#1f1815", 0.2 + dusk * 0.4));
  }
  // windows: dark by day, warm lamps as dusk falls
  const s = c[0].s;
  if (s > 0.55) {
    for (let wy = 0; wy < 2; wy++) for (let wx = 0; wx < 3; wx++) {
      if (hash2(seedN, wx * 7 + wy) < 0.3) continue;
      const fx = c[0].x + (c[1].x - c[0].x) * (0.18 + wx * 0.3);
      const fy = c[0].y + (t[0].y - c[0].y) * (0.35 + wy * 0.38);
      ctx.fillStyle = lit && hash2(seedN, wx + wy * 3) > 0.35 ? "#ffd98a" : "rgba(40,52,66,0.85)";
      ctx.fillRect(fx, fy, Math.max(1.4, s * 4.4), Math.max(1.8, s * 6));
    }
  }
}

function drawObjects(ctx, cam, f) {
  const dusk = Math.max(0, (f.dayT - 0.55) / 0.45);
  const z0 = Math.floor((f.z - 100) / 160) * 160;
  for (let z = z0 + 3200; z >= z0; z -= 160) {
    for (let i = 0; i < 22; i++) {
      const r1 = hash2(z / 160, i, f.seed), r2 = hash2(z / 160, i + 40, f.seed);
      const x = -1750 + r1 * 3500, zz = z + r2 * 150;
      if (Math.abs(x - f.x) < 30 && zz - f.z < 160) continue;
      const p = project(cam, x, groundHeight(x, zz), zz);
      if (!p || p.x < -90 || p.x > cam.W + 90 || p.y > cam.H + 40) continue;
      const lake = isLake(x, zz), town = isTown(x, zz);
      if (lake) {
        if (r2 > 0.905 && p.s > 0.18) drawBoat(ctx, p, f, i + z);
        continue;
      }
      if (town) {
        if (r2 > 0.22) drawHouse(ctx, cam, x, zz, 40 + r1 * 34, 46, 24 + r2 * 34, i * 131 + z, dusk, dusk > 0.2);
        else if (p.s > 0.3) drawRoundTree(ctx, p, 30 * p.s, "#4e7d3c", dusk, i + z);
        continue;
      }
      if (r2 > 0.62) {
        const h = (26 + r1 * 22) * p.s;
        if (h > 3) (r1 > 0.45 ? drawTree : drawRoundTree)(ctx, p, h, r1 > 0.7 ? "#3f7038" : "#568544", dusk, i + z);
      } else if (r2 > 0.55 && z > 1800 && z < 6200) {
        drawHouse(ctx, cam, x, zz, 42, 52, 17, i * 57 + z, dusk, dusk > 0.3); // farm barns
      } else if (r2 > 0.5 && p.s > 0.5) {
        // hay bales in the fields
        ctx.fillStyle = lerpColor("#d9bd6e", "#6e5c34", dusk * 0.5);
        ctx.beginPath(); ctx.ellipse(p.x, p.y - 4 * p.s, 7 * p.s, 5 * p.s, 0, 0, 7); ctx.fill();
        ctx.strokeStyle = "rgba(120,95,40,0.6)"; ctx.lineWidth = Math.max(0.6, p.s);
        ctx.beginPath(); ctx.ellipse(p.x, p.y - 4 * p.s, 4 * p.s, 3 * p.s, 0, 0, 7); ctx.stroke();
      }
    }
    drawPoles(ctx, cam, f, z, dusk);
  }
  drawLandmarks(ctx, cam, f, dusk);
}

function drawPoles(ctx, cam, f, z, dusk) {
  // power line marching beside the road — wires to stay above
  const px = Math.sin(z * 0.0009) * 420 - 60;
  const p = project(cam, px, groundHeight(px, z), z);
  if (!p || p.s < 0.22 || isLake(px, z)) return;
  const h = 34 * p.s;
  ctx.strokeStyle = lerpColor("#4c4034", "#201a16", dusk * 0.5); ctx.lineWidth = Math.max(1, p.s * 1.6);
  ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x, p.y - h);
  ctx.moveTo(p.x - 9 * p.s, p.y - h * 0.92); ctx.lineTo(p.x + 9 * p.s, p.y - h * 0.92); ctx.stroke();
  const q = project(cam, Math.sin((z + 160) * 0.0009) * 420 - 60, groundHeight(px, z + 160) + 31, z + 160);
  if (q) {
    ctx.strokeStyle = "rgba(30,30,34,0.55)"; ctx.lineWidth = Math.max(0.5, p.s * 0.7);
    for (const off of [-9, 9]) {
      ctx.beginPath(); ctx.moveTo(p.x + off * p.s, p.y - h * 0.92);
      ctx.quadraticCurveTo((p.x + q.x) / 2 + off * p.s * 0.6, Math.max(p.y - h * 0.92, q.y) + 7 * p.s, q.x + off * q.s, q.y);
      ctx.stroke();
    }
  }
}

function drawBoat(ctx, p, f, seedN) {
  const s = p.s * (1.15 + (seedN % 5) * 0.14), bob = Math.sin(f.t * 1.4 + seedN) * 1.6 * s;
  const y = p.y + bob;
  ctx.fillStyle = "rgba(255,255,255,0.35)";
  ctx.beginPath(); ctx.ellipse(p.x, y + 3 * s, 30 * s, 4 * s, 0, 0, 7); ctx.fill(); // wake
  ctx.fillStyle = seedN % 3 ? "#e8e2d4" : "#b8543e";
  ctx.beginPath();
  ctx.moveTo(p.x - 17 * s, y); ctx.lineTo(p.x + 19 * s, y); ctx.lineTo(p.x + 12 * s, y + 6 * s); ctx.lineTo(p.x - 11 * s, y + 6 * s);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "#4a3c2c"; ctx.lineWidth = Math.max(1, s * 1.4);
  ctx.beginPath(); ctx.moveTo(p.x, y); ctx.lineTo(p.x, y - 30 * s); ctx.stroke();
  ctx.fillStyle = f.dayT > 0.75 ? "#f2e4c8" : "#ffffff";
  ctx.beginPath(); ctx.moveTo(p.x + 1.5 * s, y - 29 * s); ctx.lineTo(p.x + 1.5 * s, y - 3 * s); ctx.lineTo(p.x + 15 * s, y - 3 * s); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "rgba(230,235,240,0.9)";
  ctx.beginPath(); ctx.moveTo(p.x - 1.5 * s, y - 25 * s); ctx.lineTo(p.x - 1.5 * s, y - 3 * s); ctx.lineTo(p.x - 11 * s, y - 3 * s); ctx.closePath(); ctx.fill();
}

function drawLandmarks(ctx, cam, f, dusk) {
  // the chalk cliff the flight launches from: white strata face, grass lip
  for (let z = 0; z < 1500; z += 150) {
    const topA = project(cam, -520, 235, z), topB = project(cam, -520, 235, z + 150);
    const botA = project(cam, -430, 8, z), botB = project(cam, -430, 8, z + 150);
    if (!topA || !topB || !botA || !botB) continue;
    poly(ctx, [topA, topB, botB, botA], lerpColor("#e9e2d0", "#8a7a68", dusk * 0.5));
    ctx.strokeStyle = "rgba(150,138,116,0.65)"; ctx.lineWidth = Math.max(0.8, topA.s * 1.6);
    for (let sLine = 1; sLine < 4; sLine++) {
      const u = sLine / 4;
      ctx.beginPath();
      ctx.moveTo(topA.x + (botA.x - topA.x) * u, topA.y + (botA.y - topA.y) * u);
      ctx.lineTo(topB.x + (botB.x - topB.x) * u, topB.y + (botB.y - topB.y) * u);
      ctx.stroke();
    }
    ctx.strokeStyle = lerpColor("#6d9c46", "#3c4c34", dusk * 0.5);
    ctx.lineWidth = Math.max(1.4, topA.s * 5);
    ctx.beginPath(); ctx.moveTo(topA.x, topA.y); ctx.lineTo(topB.x, topB.y); ctx.stroke();
  }
  // water tower under thermal menara air
  const tower = project(cam, 180, 0, 5450);
  if (tower && tower.dz < 3400) {
    const s = tower.s, top = tower.y - 118 * s;
    ctx.strokeStyle = "#5e5648"; ctx.lineWidth = Math.max(1.2, s * 3);
    for (const off of [-16, 16]) { ctx.beginPath(); ctx.moveTo(tower.x + off * s, tower.y); ctx.lineTo(tower.x + off * 0.4 * s, top + 26 * s); ctx.stroke(); }
    ctx.beginPath(); ctx.moveTo(tower.x - 15 * s, tower.y - 40 * s); ctx.lineTo(tower.x + 15 * s, tower.y - 78 * s);
    ctx.moveTo(tower.x + 15 * s, tower.y - 40 * s); ctx.lineTo(tower.x - 15 * s, tower.y - 78 * s); ctx.stroke();
    ctx.fillStyle = lerpColor("#9db4bd", "#4c4438", dusk * 0.5);
    ctx.beginPath(); ctx.ellipse(tower.x, top + 14 * s, 30 * s, 17 * s, 0, 0, 7); ctx.fill();
    ctx.fillRect(tower.x - 30 * s, top + 12 * s, 60 * s, 18 * s);
    ctx.fillStyle = lerpColor("#7e969f", "#38302a", dusk * 0.5);
    ctx.beginPath(); ctx.moveTo(tower.x - 32 * s, top + 12 * s); ctx.lineTo(tower.x, top - 12 * s); ctx.lineTo(tower.x + 32 * s, top + 12 * s); ctx.closePath(); ctx.fill();
    if (s > 0.5) { ctx.fillStyle = "rgba(255,255,255,0.85)"; ctx.font = `700 ${Math.max(8, 13 * s)}px system-ui`; ctx.textAlign = "center"; ctx.fillText("KACA", tower.x, top + 24 * s); }
  }
  // brick chimney under thermal cerobong bata, with a smoke plume leaning in the wind
  const ch = project(cam, 390, 0, 10850);
  if (ch && ch.dz < 3200) {
    const s = ch.s;
    ctx.fillStyle = lerpColor("#9a5540", "#46302a", dusk * 0.5);
    ctx.beginPath(); ctx.moveTo(ch.x - 11 * s, ch.y); ctx.lineTo(ch.x - 7 * s, ch.y - 130 * s);
    ctx.lineTo(ch.x + 7 * s, ch.y - 130 * s); ctx.lineTo(ch.x + 11 * s, ch.y); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.75)";
    for (let i = 0; i < 6; i++) {
      const yy = ch.y - (138 + i * 22) * s, xx = ch.x + i * i * 2.4 * s + Math.sin(f.t * 0.8 + i) * 3 * s;
      ctx.globalAlpha = 0.5 - i * 0.07;
      ctx.beginPath(); ctx.arc(xx, yy, (9 + i * 5) * s, 0, 7); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  // church spire in town
  const sp = project(cam, -320, 0, 10200);
  if (sp && sp.dz < 3000) {
    const s = sp.s;
    ctx.fillStyle = lerpColor("#e6dcc6", "#574c3e", dusk * 0.5);
    ctx.fillRect(sp.x - 15 * s, sp.y - 92 * s, 30 * s, 92 * s);
    ctx.fillStyle = lerpColor("#54626e", "#2c2c34", dusk * 0.5);
    ctx.beginPath(); ctx.moveTo(sp.x - 18 * s, sp.y - 92 * s); ctx.lineTo(sp.x, sp.y - 152 * s); ctx.lineTo(sp.x + 18 * s, sp.y - 92 * s); ctx.closePath(); ctx.fill();
    ctx.fillStyle = dusk > 0.2 ? "#ffd98a" : "#3c4c5c";
    ctx.fillRect(sp.x - 5 * s, sp.y - 78 * s, 10 * s, 20 * s);
  }
}

function drawStrip(ctx, cam, f, dusk) {
  const { x, z, length, width } = STRIP;
  const corners = [
    project(cam, x - width, 1, z), project(cam, x + width, 1, z),
    project(cam, x + width, 1, z + length), project(cam, x - width, 1, z + length),
  ];
  if (corners.some(p => !p) || corners[0].dz > 4200) return;
  poly(ctx, corners, lerpColor("#a9c46a", "#5c6238", dusk * 0.5));
  // mown stripes + threshold bars + edge cones, drawn individually
  for (let i = 0; i < 8; i++) {
    const zz = z + i * (length / 8);
    const a = project(cam, x - width, 1.4, zz), b = project(cam, x + width, 1.4, zz),
          c = project(cam, x + width, 1.4, zz + length / 16), d = project(cam, x - width, 1.4, zz + length / 16);
    if (a && b && c && d) poly(ctx, [a, b, c, d], "rgba(255,255,255,0.10)");
  }
  ctx.strokeStyle = "rgba(255,255,255,0.9)"; ctx.lineWidth = Math.max(1, corners[0].s * 2);
  ctx.beginPath(); ctx.moveTo(corners[0].x, corners[0].y); ctx.lineTo(corners[3].x, corners[3].y);
  ctx.moveTo(corners[1].x, corners[1].y); ctx.lineTo(corners[2].x, corners[2].y); ctx.stroke();
  for (let i = 0; i < 5; i++) {
    const zz = z + 14 + i * 26;
    const a = project(cam, x - width + 8 + i * ((width * 2 - 16) / 4), 1.6, zz);
    const b = project(cam, x - width + 8 + i * ((width * 2 - 16) / 4), 1.6, zz + 34);
    if (a && b) { ctx.lineWidth = Math.max(1.4, a.s * 5); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
  }
  for (let i = 0; i <= 10; i++) {
    for (const side of [-1, 1]) {
      const p = project(cam, x + side * (width + 7), 1, z + i * (length / 10));
      if (!p) continue;
      ctx.fillStyle = dusk > 0.25 ? "#ffd98a" : "#e86a2e";
      ctx.beginPath(); ctx.arc(p.x, p.y - 3 * p.s, Math.min(8, Math.max(1.4, 3.4 * p.s)), 0, 7); ctx.fill();
    }
  }
  // windsock at the threshold
  const wp = project(cam, x - width - 42, 0, z + 30);
  if (wp) {
    const s = wp.s;
    ctx.strokeStyle = "#e8e8e8"; ctx.lineWidth = Math.max(1, s * 1.6);
    ctx.beginPath(); ctx.moveTo(wp.x, wp.y); ctx.lineTo(wp.x, wp.y - 30 * s); ctx.stroke();
    const flap = Math.sin(f.t * 6) * 3 * s;
    ctx.fillStyle = "#e86a2e";
    ctx.beginPath(); ctx.moveTo(wp.x, wp.y - 30 * s); ctx.lineTo(wp.x + 26 * s, wp.y - 27 * s + flap);
    ctx.lineTo(wp.x + 26 * s, wp.y - 21 * s + flap); ctx.lineTo(wp.x, wp.y - 23 * s); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#fff"; ctx.fillRect(wp.x + 8 * s, wp.y - 29.2 * s + flap * 0.4, 6 * s, 6.4 * s);
  }
}

function drawGates(ctx, cam, f) {
  for (const gate of GATES) {
    const p = project(cam, gate.x, gate.alt, gate.z);
    if (!p || p.dz > 3800) continue;
    const done = f.gatesHit.includes(gate.name);
    const r = gate.radius * p.s;
    const pulse = 1 + Math.sin(f.t * 3 + gate.z) * 0.03;
    ctx.strokeStyle = done ? "rgba(120,220,150,0.5)" : "rgba(255,170,60,0.95)";
    ctx.lineWidth = Math.max(2, p.s * 5);
    ctx.beginPath(); ctx.arc(p.x, p.y, r * pulse, 0, 7); ctx.stroke();
    ctx.strokeStyle = "rgba(255,255,255,0.85)"; ctx.lineWidth = Math.max(1, p.s * 1.6);
    ctx.setLineDash([Math.max(3, p.s * 12), Math.max(3, p.s * 9)]);
    ctx.beginPath(); ctx.arc(p.x, p.y, r * 0.86 * pulse, f.t * 0.7, f.t * 0.7 + 7); ctx.stroke(); ctx.setLineDash([]);
    // pennants around the ring
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * Math.PI * 2 + f.t * 0.25;
      const px = p.x + Math.cos(a) * r, py = p.y + Math.sin(a) * r;
      ctx.fillStyle = i % 2 ? "#e84e3c" : "#ffd23c";
      ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + Math.cos(a + 1.4) * 13 * p.s, py + Math.sin(a + 1.4) * 13 * p.s);
      ctx.lineTo(px + Math.cos(a) * 5 * p.s, py + Math.sin(a) * 5 * p.s); ctx.closePath(); ctx.fill();
    }
    if (p.dz < 2100 && !done) {
      ctx.font = `700 ${Math.max(10, Math.min(17, 15 * p.s + 6))}px system-ui`;
      ctx.textAlign = "center";
      ctx.fillStyle = "rgba(10,18,28,0.55)";
      const label = `${gate.name} · ${Math.round(p.dz)} m`;
      const w = ctx.measureText(label).width;
      const below = p.y - r - 30 < 182;
      const ly = below ? p.y + r + 10 : p.y - r - 30;
      const lx = below ? p.x - r - 70 : p.x;
      ctx.beginPath(); ctx.roundRect(lx - w / 2 - 8, ly, w + 16, 22, 6); ctx.fill();
      ctx.fillStyle = "#ffe2b0"; ctx.fillText(label, lx, ly + 15);
    }
  }
}

function drawThermals(ctx, cam, f) {
  // No icons: circling birds, rising dust and leaves, cumulus growing above.
  for (const th of THERMALS) {
    const dz = th.z - f.z;
    if (dz < -700 || dz > 3400) continue;
    const base = project(cam, th.x, groundHeight(th.x, th.z), th.z);
    if (!base) continue;
    // dust / leaves spiralling up from the landmark
    for (let i = 0; i < 26; i++) {
      const ph = (f.t * 0.055 + hash2(i, th.z)) % 1;
      const ang = ph * 9 + hash2(i, th.z + 1) * 6.28;
      const rad = th.radius * (0.25 + ph * 0.5) * (0.5 + hash2(i, th.z + 2) * 0.6);
      const p = project(cam, th.x + Math.cos(ang) * rad, 30 + ph * 620, th.z + Math.sin(ang) * rad * 0.6);
      if (!p) continue;
      ctx.fillStyle = th.mark === "smoke" ? `rgba(90,80,74,${0.5 - ph * 0.35})` : `rgba(255,244,200,${0.75 - ph * 0.5})`;
      ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(1.4, (th.mark === "smoke" ? 9 : 4.2) * p.s * (0.6 + ph)), 0, 7); ctx.fill();
    }
    // the bird kettle: each bird drawn, wings flapping, circling up
    for (let i = 0; i < 11; i++) {
      const ph = (f.t * 0.03 + i / 11) % 1;
      const ang = f.t * 0.55 + i * 2.4;
      const rad = th.radius * (0.32 + (i % 4) * 0.13);
      const bx = th.x + Math.cos(ang) * rad, bz = th.z + Math.sin(ang) * rad * 0.7;
      const balt = 240 + ph * 480 + (i % 3) * 40;
      const p = project(cam, bx, balt, bz);
      if (!p || p.s < 0.1) continue;
      const s = Math.min(19, Math.max(3.2, 13 * p.s)), flap = Math.sin(f.t * 9 + i * 1.7) * s * 0.55;
      ctx.strokeStyle = "rgba(28,32,40,0.92)"; ctx.lineWidth = Math.max(1.1, s * 0.22); ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(p.x - s, p.y - flap); ctx.quadraticCurveTo(p.x - s * 0.4, p.y + s * 0.18, p.x, p.y);
      ctx.quadraticCurveTo(p.x + s * 0.4, p.y + s * 0.18, p.x + s, p.y - flap);
      ctx.stroke();
    }
    // cumulus growing over the column
    drawCloud(ctx, cam, th.x, 1030 + Math.sin(f.t * 0.2 + th.z) * 24, th.z, 235, f, th.z);
  }
}

function drawCloud(ctx, cam, x, alt, z, size, f, seedN) {
  const p = project(cam, x, alt, z);
  if (!p || p.x < -420 || p.x > cam.W + 420) return;
  const s = p.s, dusk = Math.max(0, (f.dayT - 0.55) / 0.45);
  // shadow on the ground first
  const sh = project(cam, x + 190, groundHeight(x, z) + 2, z + 60);
  if (sh && !isLake(x, z)) {
    ctx.fillStyle = "rgba(30,50,40,0.16)";
    ctx.beginPath(); ctx.ellipse(sh.x, sh.y, size * 0.62 * sh.s, size * 0.13 * sh.s, 0, 0, 7); ctx.fill();
  }
  const puffs = 9;
  for (let i = 0; i < puffs; i++) {
    const ox = (hash2(seedN, i) - 0.5) * size * 1.25;
    const oy = (hash2(seedN, i + 20) - 0.5) * size * 0.3 - Math.abs(ox) * 0.12;
    const r = size * (0.24 + hash2(seedN, i + 40) * 0.2) * s;
    const grad = ctx.createRadialGradient(p.x + ox * s, p.y + oy * s - r * 0.35, r * 0.15, p.x + ox * s, p.y + oy * s, r);
    grad.addColorStop(0, lerpColor("#ffffff", "#f6b98a", dusk * 0.75));
    grad.addColorStop(0.72, lerpColor("#eef4f8", "#c98a72", dusk * 0.7));
    grad.addColorStop(1, "rgba(220,232,240,0)");
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.arc(p.x + ox * s, p.y + oy * s, r, 0, 7); ctx.fill();
  }
  // flat grey base
  ctx.fillStyle = lerpColor("rgba(150,168,182,0.55)", "rgba(90,70,84,0.6)", dusk);
  ctx.beginPath(); ctx.ellipse(p.x, p.y + size * 0.1 * s, size * 0.52 * s, size * 0.09 * s, 0, 0, 7); ctx.fill();
}

function drawCloudField(ctx, cam, f) {
  // scattered fair-weather cumulus, near ones big and soft, far ones small
  for (let i = 0; i < 22; i++) {
    const cz = f.z + ((hash2(i, 71, f.seed) * 5200 + i * 260 - (f.z % 5200) + 5200) % 5200) - 500;
    const cx = (hash2(i, 73, f.seed) - 0.5) * 4200 + Math.sin(f.t * 0.01 + i) * 30;
    const alt = 900 + hash2(i, 79, f.seed) * 460;
    if (cz - f.z < 760) continue;
    drawCloud(ctx, cam, cx, alt, cz, 180 + hash2(i, 83) * 200, f, i * 97 + 5);
  }
}

function drawLivingDetails(ctx, cam, f) {
  const dusk = Math.max(0, (f.dayT - 0.55) / 0.45);
  // cars on the valley road, headlights on as dusk falls
  for (let i = 0; i < 14; i++) {
    const dir = i % 2 ? 1 : -1;
    const cz = f.z - 200 + ((i * 613 + f.t * 42 * dir) % 3800 + 3800) % 3800;
    const cx = Math.sin(cz * 0.0009) * 420 - 140 + dir * 7;
    if (isLake(cx, cz)) continue;
    const p = project(cam, cx, groundHeight(cx, cz) + 2, cz);
    if (!p || p.s < 0.2 || p.x < -40 || p.x > cam.W + 40) continue;
    const w = Math.max(3, 11 * p.s), h = w * 0.42;
    ctx.fillStyle = ["#c94f42", "#e8e4da", "#4a6e96", "#e0a83c"][i % 4];
    ctx.beginPath(); ctx.roundRect(p.x - w / 2, p.y - h, w, h, h * 0.35); ctx.fill();
    ctx.fillStyle = "rgba(30,42,56,0.9)";
    ctx.beginPath(); ctx.roundRect(p.x - w * 0.28, p.y - h * 1.45, w * 0.56, h * 0.55, h * 0.3); ctx.fill();
    if (dusk > 0.2) {
      ctx.fillStyle = "rgba(255,236,170,0.95)";
      ctx.beginPath(); ctx.arc(p.x + dir * w * 0.52, p.y - h * 0.5, Math.max(1.2, w * 0.1), 0, 7); ctx.fill();
      const beam = ctx.createRadialGradient(p.x + dir * w * 0.6, p.y - h * 0.5, 1, p.x + dir * w * 2.2, p.y, w * 2);
      beam.addColorStop(0, "rgba(255,236,170,0.35)"); beam.addColorStop(1, "rgba(255,236,170,0)");
      ctx.fillStyle = beam;
      ctx.beginPath(); ctx.ellipse(p.x + dir * w * 1.5, p.y, w * 1.7, h * 0.8, 0, 0, 7); ctx.fill();
    }
  }
  // a hot-air balloon drifting over the farms, and another glider sharing a thermal
  const balloon = project(cam, -880 + Math.sin(f.t * 0.05) * 60, 660 + Math.sin(f.t * 0.3) * 14, 5200);
  if (balloon && balloon.dz < 4200) {
    const s = balloon.s, r = 46 * s;
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = ["#d8402e", "#f2e4c8", "#2e6f9e", "#f2e4c8", "#e0a83c", "#f2e4c8"][i];
      ctx.beginPath();
      ctx.moveTo(balloon.x, balloon.y - r * 1.15);
      ctx.quadraticCurveTo(balloon.x + (i - 2.5) * r * 0.42, balloon.y, balloon.x + (i - 2.5) * r * 0.16, balloon.y + r * 0.95);
      ctx.quadraticCurveTo(balloon.x + (i - 1.5) * r * 0.16, balloon.y + r * 0.95, balloon.x + (i - 1.5) * r * 0.42, balloon.y);
      ctx.quadraticCurveTo(balloon.x, balloon.y - r * 1.15, balloon.x, balloon.y - r * 1.15);
      ctx.fill();
    }
    ctx.strokeStyle = "rgba(60,48,36,0.8)"; ctx.lineWidth = Math.max(1, s);
    ctx.beginPath(); ctx.moveTo(balloon.x - r * 0.3, balloon.y + r * 0.9); ctx.lineTo(balloon.x - r * 0.16, balloon.y + r * 1.35);
    ctx.moveTo(balloon.x + r * 0.3, balloon.y + r * 0.9); ctx.lineTo(balloon.x + r * 0.16, balloon.y + r * 1.35); ctx.stroke();
    ctx.fillStyle = "#8a6844"; ctx.fillRect(balloon.x - r * 0.18, balloon.y + r * 1.35, r * 0.36, r * 0.3);
  }
  const other = project(cam, 180 + Math.cos(f.t * 0.42) * 190, 585 + Math.sin(f.t * 0.2) * 18, 5450 + Math.sin(f.t * 0.42) * 190);
  if (other && other.dz < 3800 && other.s > 0.16) {
    const w = 64 * other.s, bankA = 0.5;
    ctx.save(); ctx.translate(other.x, other.y); ctx.rotate(bankA);
    ctx.fillStyle = "#f4f6f8";
    ctx.beginPath(); ctx.moveTo(-w / 2, 0); ctx.quadraticCurveTo(0, -w * 0.1, w / 2, 0);
    ctx.lineTo(w / 2, w * 0.07); ctx.quadraticCurveTo(0, w * 0.05, -w / 2, w * 0.07); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#d8402e"; ctx.fillRect(-w / 2, -1, w * 0.1, w * 0.08); ctx.fillRect(w * 0.4, -1, w * 0.1, w * 0.08);
    ctx.fillStyle = "#e6edf2"; ctx.beginPath(); ctx.ellipse(0, w * 0.04, w * 0.07, w * 0.16, 0, 0, 7); ctx.fill();
    ctx.restore();
  }
  // market square under thermal pasar kota: striped awnings in rows
  for (let row = 0; row < 3; row++) for (let i = 0; i < 7; i++) {
    const mx = -420 + i * 62, mz = 9680 + row * 74;
    const p = project(cam, mx, groundHeight(mx, mz), mz);
    if (!p || p.s < 0.22 || p.x < -60 || p.x > cam.W + 60) continue;
    const w = 40 * p.s, h = 17 * p.s;
    ctx.fillStyle = "#e8dcc4"; ctx.fillRect(p.x - w / 2, p.y - h, w, h);
    for (let st = 0; st < 5; st++) {
      ctx.fillStyle = st % 2 ? "#f2ead8" : ["#d8402e", "#2e6f9e", "#e0a83c"][(i + row) % 3];
      ctx.beginPath();
      ctx.moveTo(p.x - w / 2 + st * w / 5, p.y - h);
      ctx.lineTo(p.x - w / 2 + (st + 0.5) * w / 5, p.y - h - 11 * p.s);
      ctx.lineTo(p.x - w / 2 + (st + 1) * w / 5, p.y - h);
      ctx.closePath(); ctx.fill();
    }
  }
  // wind turbines on the south ridge, blades turning
  for (let i = 0; i < 5; i++) {
    const tx = 1380 + i * 130, tz = 3300 + i * 720;
    const p = project(cam, tx, groundHeight(tx, tz), tz);
    if (!p || p.dz > 4200 || p.s < 0.14) continue;
    const h = 150 * p.s;
    ctx.strokeStyle = "#eef2f4"; ctx.lineWidth = Math.max(1.4, 4 * p.s); ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x, p.y - h); ctx.stroke();
    ctx.lineWidth = Math.max(1.2, 3.2 * p.s);
    for (let b = 0; b < 3; b++) {
      const a = f.t * 1.5 + i + b * 2.094;
      ctx.beginPath(); ctx.moveTo(p.x, p.y - h);
      ctx.lineTo(p.x + Math.cos(a) * h * 0.42, p.y - h + Math.sin(a) * h * 0.42); ctx.stroke();
    }
    ctx.fillStyle = "#d8402e"; ctx.beginPath(); ctx.arc(p.x, p.y - h, Math.max(1.6, 3.4 * p.s), 0, 7); ctx.fill();
  }
  // cattle grazing in the farm fields
  for (let i = 0; i < 16; i++) {
    const cz = 2100 + (i % 4) * 260 + Math.floor(i / 4) * 900;
    const cx = -760 + (i * 173) % 620 + Math.sin(f.t * 0.14 + i * 2.1) * 9;
    const p = project(cam, cx, groundHeight(cx, cz), cz);
    if (!p || p.s < 0.3 || p.x < -40 || p.x > cam.W + 40) continue;
    const w = 15 * p.s, h = 8 * p.s;
    ctx.fillStyle = i % 3 ? "#f0ead8" : "#8a5c3c";
    ctx.beginPath(); ctx.ellipse(p.x, p.y - h, w / 2, h / 2, 0, 0, 7); ctx.fill();
    if (i % 3 === 0) { ctx.fillStyle = "#5c4030"; ctx.beginPath(); ctx.ellipse(p.x - w * 0.14, p.y - h, w * 0.18, h * 0.34, 0, 0, 7); ctx.fill(); }
    ctx.fillStyle = "#4c3a2c";
    ctx.fillRect(p.x + w * 0.42, p.y - h * 1.25, w * 0.2, h * 0.55);
    ctx.strokeStyle = "rgba(60,48,36,0.8)"; ctx.lineWidth = Math.max(0.8, p.s);
    for (const lx of [-0.32, 0.3]) { ctx.beginPath(); ctx.moveTo(p.x + w * lx, p.y - h * 0.55); ctx.lineTo(p.x + w * lx, p.y); ctx.stroke(); }
  }
  // a little train crossing the valley on its embankment, carriages and all
  {
    const trainZ = 4300 + Math.sin(f.t * 0.02) * 40;
    const headX = -1900 + ((f.t * 55) % 4200);
    for (let car = 0; car < 6; car++) {
      const cx = headX - car * 95;
      const p = project(cam, cx, groundHeight(cx, trainZ) + 6, trainZ);
      if (!p || p.s < 0.16 || p.x < -90 || p.x > cam.W + 90) continue;
      const w = 82 * p.s, h = 24 * p.s;
      ctx.fillStyle = car === 0 ? "#37424e" : ["#a8523c", "#4a6e96", "#7d8a4a", "#a8523c", "#5c5a72"][car - 1];
      ctx.beginPath(); ctx.roundRect(p.x - w / 2, p.y - h, w, h, 3 * p.s); ctx.fill();
      ctx.fillStyle = dusk > 0.25 ? "#ffd98a" : "rgba(220,238,248,0.9)";
      for (let win = 0; win < 5; win++) ctx.fillRect(p.x - w / 2 + (win + 0.6) * w / 6, p.y - h * 0.78, w / 11, h * 0.34);
      ctx.fillStyle = "#22262c";
      for (const wx of [-0.34, 0.34]) { ctx.beginPath(); ctx.arc(p.x + w * wx, p.y, Math.max(1.4, 5 * p.s), 0, 7); ctx.fill(); }
      if (car === 0) {
        ctx.fillStyle = "rgba(255,255,255,0.55)";
        for (let puff = 0; puff < 4; puff++) {
          ctx.globalAlpha = 0.4 - puff * 0.09;
          ctx.beginPath(); ctx.arc(p.x + w * 0.32 - puff * 16 * p.s, p.y - h - (10 + puff * 13) * p.s, (7 + puff * 5) * p.s, 0, 7); ctx.fill();
        }
        ctx.globalAlpha = 1;
      }
    }
    // rails
    const r1 = project(cam, -2100, groundHeight(-2100, trainZ) + 2, trainZ);
    const r2 = project(cam, 2100, groundHeight(2100, trainZ) + 2, trainZ);
    if (r1 && r2) {
      ctx.strokeStyle = "rgba(70,66,60,0.8)"; ctx.lineWidth = Math.max(1, r1.s * 2);
      ctx.beginPath(); ctx.moveTo(r1.x, r1.y); ctx.lineTo(r2.x, r2.y); ctx.stroke();
    }
  }
  // street lamps in town, lit at dusk
  if (dusk > 0.15) {
    for (let z = 9400; z < 11200; z += 180) {
      for (const lx of [-520, -60, 400]) {
        const p = project(cam, lx + Math.sin(z * 0.01) * 30, groundHeight(lx, z) + 16, z);
        if (!p || p.s < 0.2) continue;
        const glow = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, 16 * p.s + 4);
        glow.addColorStop(0, "rgba(255,217,138,0.95)"); glow.addColorStop(1, "rgba(255,217,138,0)");
        ctx.fillStyle = glow;
        ctx.beginPath(); ctx.arc(p.x, p.y, 16 * p.s + 4, 0, 7); ctx.fill();
      }
    }
  }
}

export function drawWorld(ctx, cam, f) {
  const pal = skyPalette(f.dayT);
  drawSky(ctx, cam, f, pal);
  drawRidges(ctx, cam, f, pal);
  drawGround(ctx, cam, f, pal);
  const dusk = Math.max(0, (f.dayT - 0.55) / 0.45);
  drawStrip(ctx, cam, f, dusk);
  drawObjects(ctx, cam, f);
  drawLivingDetails(ctx, cam, f);
  drawThermals(ctx, cam, f);
  drawGates(ctx, cam, f);
  drawCloudField(ctx, cam, f);
  // speed streaks when diving fast: the air itself becomes visible
  if (f.speed > 42 && f.state === "flying") {
    ctx.strokeStyle = `rgba(255,255,255,${Math.min(0.5, (f.speed - 42) / 40)})`;
    ctx.lineWidth = 2; ctx.lineCap = "round";
    for (let i = 0; i < 16; i++) {
      const a = hash2(i, Math.floor(f.t * 9)) * 6.28;
      const r0 = 190 + hash2(i, 3) * 260, len = 34 + f.speed;
      const cx = cam.W / 2, cy = cam.H * 0.52;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0 * 0.62);
      ctx.lineTo(cx + Math.cos(a) * (r0 + len), cy + Math.sin(a) * (r0 + len) * 0.62);
      ctx.stroke();
    }
  }
}
