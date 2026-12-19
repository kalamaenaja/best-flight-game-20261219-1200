// Instruments that look flown: speed tape, altitude tape, variometer,
// compass ribbon, energy-as-fuel gauge, airframe stress, and a route
// profile strip where every leg and thermal is drawn in place.
import { LEGS, THERMALS, GATES, ROUTE_LENGTH, STRIP } from "./world-data.js";
import { STALL_SPEED, VNE, energyHeight } from "./flight-physics.js";

function panel(ctx, x, y, w, h, alpha = 0.62) {
  ctx.fillStyle = `rgba(10,18,28,${alpha})`;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 12); ctx.fill();
  ctx.strokeStyle = "rgba(150,200,235,0.35)"; ctx.lineWidth = 1.2; ctx.stroke();
}
function text(ctx, s, x, y, size, col = "#eaf4fc", weight = 700, align = "left") {
  ctx.fillStyle = col; ctx.font = `${weight} ${size}px system-ui`; ctx.textAlign = align;
  ctx.fillText(s, x, y);
}

function tape(ctx, x, y, h, value, step, label, unit, dangerLow, dangerHigh) {
  panel(ctx, x, y, 86, h);
  const cy = y + h / 2;
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x + 3, y + 3, 80, h - 6, 9); ctx.clip();
  const first = Math.floor((value - step * 4) / step) * step;
  for (let v = first; v < value + step * 4.5; v += step) {
    const yy = cy + (value - v) * (h / (step * 7));
    if (yy < y + 8 || yy > y + h - 8) continue;
    const danger = (dangerLow !== null && v <= dangerLow) || (dangerHigh !== null && v >= dangerHigh);
    ctx.strokeStyle = danger ? "#e86a5a" : "rgba(190,220,245,0.8)"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x + 10, yy); ctx.lineTo(x + 26, yy); ctx.stroke();
    text(ctx, String(Math.round(v)), x + 76, yy + 5, 15, danger ? "#ffb0a0" : "#cfe6f6", 700, "right");
  }
  ctx.restore();
  ctx.fillStyle = "#ffd23c";
  ctx.beginPath(); ctx.moveTo(x + 86, cy); ctx.lineTo(x + 72, cy - 9); ctx.lineTo(x + 72, cy + 9); ctx.closePath(); ctx.fill();
  panel(ctx, x - 2, cy - 21, 90, 42, 0.88);
  text(ctx, String(Math.round(value)), x + 44, cy + 8, 27, "#ffffff", 900, "center");
  panel(ctx, x + 3, y - 26, 80, 20, 0.72);
  text(ctx, label, x + 43, y - 12, 12, "#cfe6f6", 800, "center");
  panel(ctx, x - 4, y + h + 4, 94, 19, 0.66);
  text(ctx, unit, x + 43, y + h + 18, 11, "#cfe6f6", 700, "center");
}

function compass(ctx, f, W) {
  const w = 360, x = W / 2 - w / 2, y = 16;
  panel(ctx, x, y, w, 40, 0.55);
  ctx.save(); ctx.beginPath(); ctx.roundRect(x + 4, y + 4, w - 8, 32, 8); ctx.clip();
  const names = { 0: "N", 45: "NE", 90: "E", 135: "SE", 180: "S", 225: "SW", 270: "W", 315: "NW" };
  for (let d = -70; d <= 70; d += 5) {
    const hd = ((Math.round(f.heading / 5) * 5 + d) % 360 + 360) % 360;
    const xx = W / 2 + (d - (f.heading % 5)) * 2.6;
    ctx.strokeStyle = "rgba(200,228,250,0.85)"; ctx.lineWidth = hd % 45 === 0 ? 2.6 : 1.3;
    ctx.beginPath(); ctx.moveTo(xx, y + 8); ctx.lineTo(xx, y + (hd % 45 === 0 ? 20 : 15)); ctx.stroke();
    if (names[hd]) text(ctx, names[hd], xx, y + 35, 15, hd === 90 ? "#ffd23c" : "#eaf4fc", 900, "center");
    else if (hd % 30 === 0) text(ctx, String(hd / 10).padStart(2, "0"), xx, y + 35, 12, "#9fc4e0", 700, "center");
  }
  ctx.restore();
  ctx.fillStyle = "#ffd23c";
  ctx.beginPath(); ctx.moveTo(W / 2, y + 2); ctx.lineTo(W / 2 - 7, y - 8); ctx.lineTo(W / 2 + 7, y - 8); ctx.closePath(); ctx.fill();
  panel(ctx, W / 2 - 52, y + 44, 104, 24, 0.72);
  text(ctx, `HDG ${String(Math.round(f.heading)).padStart(3, "0")}°`, W / 2, y + 61, 14, "#ffe2b0", 900, "center");
}

function vario(ctx, f, x, y) {
  panel(ctx, x, y, 104, 150);
  text(ctx, "VARIO", x + 52, y + 20, 12, "#9fc4e0", 800, "center");
  const cx = x + 52, cy = y + 82, r = 40;
  ctx.strokeStyle = "rgba(160,200,230,0.5)"; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.arc(cx, cy, r, Math.PI * 0.75, Math.PI * 2.25); ctx.stroke();
  ctx.strokeStyle = "#7ee2a8";
  ctx.beginPath(); ctx.arc(cx, cy, r, Math.PI * 1.5, Math.PI * 2.25); ctx.stroke();
  ctx.strokeStyle = "#e86a5a";
  ctx.beginPath(); ctx.arc(cx, cy, r, Math.PI * 0.75, Math.PI * 1.5); ctx.stroke();
  const frac = Math.max(-1, Math.min(1, f.vario / 5));
  const a = Math.PI * 1.5 + frac * Math.PI * 0.75;
  ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 3.6; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a) * (r - 5), cy + Math.sin(a) * (r - 5)); ctx.stroke();
  ctx.fillStyle = "#ffd23c"; ctx.beginPath(); ctx.arc(cx, cy, 5, 0, 7); ctx.fill();
  text(ctx, `${f.vario >= 0 ? "+" : ""}${f.vario.toFixed(1)} m/s`, cx, y + 142, 16, f.vario >= 0 ? "#7ee2a8" : "#ffb0a0", 900, "center");
}

function routeProfile(ctx, f, W, H) {
  const w = 560, h = 86, x = W - w - 18, y = H - h - 16;
  panel(ctx, x, y, w, h, 0.66);
  text(ctx, "ROUTE — cliff to grass strip before dusk", x + 14, y + 20, 12, "#9fc4e0", 800);
  const px = z => x + 16 + (z / ROUTE_LENGTH) * (w - 32);
  const py = alt => y + h - 14 - Math.min(1, alt / 900) * (h - 40);
  // leg bands, each named in place
  const legCols = ["rgba(246,193,119,0.20)", "rgba(126,226,168,0.16)", "rgba(110,198,255,0.20)", "rgba(240,138,75,0.22)"];
  LEGS.forEach((leg, i) => {
    ctx.fillStyle = legCols[i];
    ctx.fillRect(px(leg.z0), y + 26, px(leg.z1) - px(leg.z0), h - 40);
    text(ctx, leg.short, (px(leg.z0) + px(leg.z1)) / 2, y + h - 3, 10.5, i === f.leg ? "#ffe2b0" : "#8fb2cc", i === f.leg ? 900 : 600, "center");
  });
  // terrain silhouette + lake + strip
  ctx.fillStyle = "rgba(90,140,90,0.8)";
  ctx.beginPath(); ctx.moveTo(px(0), py(170));
  for (let z = 0; z <= ROUTE_LENGTH; z += 400) {
    const alt = z > 6100 && z < 9100 ? 8 : 60 + Math.abs(Math.sin(z * 0.0011)) * 150;
    ctx.lineTo(px(z), py(alt));
  }
  ctx.lineTo(px(ROUTE_LENGTH), y + h - 14); ctx.lineTo(px(0), y + h - 14); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#ffd23c"; ctx.fillRect(px(STRIP.z) - 2, py(30), 16, 4);
  // thermals as rising spirals, gates as rings, glider as a marker
  for (const th of THERMALS) {
    const used = f.thermalsUsed.includes(th.name);
    ctx.strokeStyle = used ? "#7ee2a8" : "rgba(255,210,60,0.85)"; ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let i = 0; i <= 12; i++) {
      const yy = py(60 + i * 52), xx = px(th.z) + Math.sin(i * 1.15) * 4.5;
      i ? ctx.lineTo(xx, yy) : ctx.moveTo(xx, yy);
    }
    ctx.stroke();
  }
  for (const g of GATES) {
    ctx.strokeStyle = f.gatesHit.includes(g.name) ? "#7ee2a8" : "#ffaa3c"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(px(g.z), py(g.alt), 5, 0, 7); ctx.stroke();
  }
  const gx = px(Math.min(f.z, ROUTE_LENGTH)), gy = py(f.alt);
  ctx.fillStyle = "#ffffff";
  ctx.beginPath(); ctx.moveTo(gx + 8, gy); ctx.lineTo(gx - 6, gy - 5); ctx.lineTo(gx - 3, gy); ctx.lineTo(gx - 6, gy + 5); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.5)"; ctx.setLineDash([3, 4]);
  ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(gx, y + h - 14); ctx.stroke(); ctx.setLineDash([]);
}

export function drawHud(ctx, f, W, H) {
  // top-left: title + leg + goal
  panel(ctx, 16, 14, 430, 86, 0.6);
  text(ctx, "THERMAL — no engine. Altitude is money.", 30, 40, 19, "#ffffff", 900);
  text(ctx, LEGS[f.leg].name, 30, 63, 16, "#ffd23c", 900);
  text(ctx, LEGS[f.leg].goal, 30, 84, 13, "#cfe6f6", 600);
  // top-right: score, clock to dusk, damage
  panel(ctx, W - 284, 14, 268, 86, 0.6);
  text(ctx, `SCORE ${f.score}`, W - 30, 42, 22, "#ffffff", 900, "right");
  const mins = Math.max(0, Math.round((1 - f.dayT) * 95));
  text(ctx, `☀ dusk in ${mins} min · rings ${f.gatesHit.length}/6`, W - 30, 65, 14, "#ffe2b0", 700, "right");
  text(ctx, "AIRFRAME", W - 266, 88, 11, "#9fc4e0", 800);
  ctx.fillStyle = "rgba(255,255,255,0.16)"; ctx.beginPath(); ctx.roundRect(W - 192, 78, 162, 10, 5); ctx.fill();
  ctx.fillStyle = f.damage > 55 ? "#e86a5a" : "#7ee2a8";
  ctx.beginPath(); ctx.roundRect(W - 192, 78, 162 * (1 - f.damage / 100), 10, 5); ctx.fill();

  compass(ctx, f, W);
  // next-ring pointer: bearing arrow + distance, so the route is always findable
  const nextGate = GATES.find(g => !f.gatesHit.includes(g.name) && g.z > f.z - 80);
  if (nextGate && f.state === "flying") {
    const gx = W / 2 + 188, gy = 16;
    panel(ctx, gx, gy, 168, 40, 0.6);
    const dev = (f.heading - 90) * Math.PI / 180;
    let rel = Math.atan2(nextGate.x - f.x, nextGate.z - f.z) - dev;
    const dist = Math.round(Math.hypot(nextGate.x - f.x, nextGate.z - f.z));
    ctx.save(); ctx.translate(gx + 24, gy + 20); ctx.rotate(rel);
    ctx.fillStyle = "#ffaa3c";
    ctx.beginPath(); ctx.moveTo(0, -13); ctx.lineTo(8, 9); ctx.lineTo(0, 4); ctx.lineTo(-8, 9); ctx.closePath(); ctx.fill();
    ctx.restore();
    text(ctx, nextGate.name, gx + 44, gy + 19, 13.5, "#ffe2b0", 900);
    text(ctx, `${dist} m · ${nextGate.alt} m`, gx + 44, gy + 35, 12, "#9fc4e0", 700);
  }
  const ended = f.state === "finished" || f.state === "crashed" || f.state === "landed";
  if (!ended) {
    tape(ctx, 20, 150, 300, f.speed * 3.6, 20, "SPEED", "km/h · stall 68", STALL_SPEED * 3.6, VNE * 3.6);
    tape(ctx, W - 106, 150, 300, f.alt, 100, "ALTITUDE", "metres", 60, null);
    vario(ctx, f, W - 122, 492);
  }

  // bottom-left: energy is the fuel gauge; spoiler is the brake
  if (ended || f.camera === "cockpit") return;
  const ey = H - 132;
  panel(ctx, 16, ey, 330, 116, 0.66);
  text(ctx, "ENERGY BANK (your fuel)", 30, ey + 24, 12, "#9fc4e0", 800);
  const energy = energyHeight(f);
  ctx.fillStyle = "rgba(255,255,255,0.15)"; ctx.beginPath(); ctx.roundRect(30, ey + 32, 300, 16, 8); ctx.fill();
  const grad = ctx.createLinearGradient(30, 0, 330, 0);
  grad.addColorStop(0, "#e86a5a"); grad.addColorStop(0.45, "#ffd23c"); grad.addColorStop(1, "#7ee2a8");
  ctx.fillStyle = grad;
  ctx.beginPath(); ctx.roundRect(30, ey + 32, 300 * Math.min(1, energy / 950), 16, 8); ctx.fill();
  text(ctx, `${Math.round(energy)} m of height+speed`, 30, ey + 68, 15, "#ffffff", 800);
  text(ctx, f.thermal ? `▲ ${f.thermal.name} +${f.lift.toFixed(1)} m/s — circle!`
    : f.stalled ? "▼ STALLED — nose down, buy speed back"
    : "find lift: birds · dust · growing cumulus", 30, ey + 90, 13.5,
    f.thermal ? "#7ee2a8" : f.stalled ? "#ffb0a0" : "#cfe6f6", 800);
  if (f.spoiler > 0.05) text(ctx, `SPOILER ${Math.round(f.spoiler * 100)}%`, 330, ey + 68, 13, "#ffd23c", 900, "right");

  routeProfile(ctx, f, W, H);

  // centre message + stall warning
  if (f.stalled && f.state === "flying") {
    if (true) { // stall banner stays lit while stalled: it must read at a glance
      panel(ctx, W / 2 - 190, 128, 380, 46, 0.78);
      text(ctx, "⚠ STALL — PUSH THE NOSE DOWN", W / 2, 158, 20, "#ffb0a0", 900, "center");
    }
  } else if (f.messageT > 0 && f.message) {
    ctx.font = "800 18px system-ui";
    const w = Math.min(W - 80, ctx.measureText(f.message).width + 44);
    panel(ctx, W / 2 - w / 2, 128, w, 44, 0.72);
    text(ctx, f.message, W / 2, 157, 18, "#ffe2b0", 800, "center");
  }
  panel(ctx, 356, H - 34, 356, 24, 0.55);
  text(ctx, "←→ bank · ↑↓ pitch · SPACE spoiler · C cockpit · H help", 534, H - 17, 12, "rgba(230,244,252,0.9)", 600, "center");
}
