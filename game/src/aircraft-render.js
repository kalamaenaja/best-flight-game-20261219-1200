// The glider itself, built not iconed: long flexing wings with winglets,
// a bubble canopy with the pilot inside, spoiler panels that rise when you
// dump energy, a T-tail, registration on the wing, and its shadow racing
// over the fields below. Cockpit view swaps in the nose and panel.
import { project } from "./projection.js";
import { groundHeight } from "./world-data.js";

export function drawGliderShadow(ctx, cam, f) {
  const g = groundHeight(f.x, f.z + 60);
  const p = project(cam, f.x + 26, g + 1, f.z + 86);
  if (!p) return;
  const h = Math.max(0, f.alt - g);
  const a = Math.max(0.05, 0.42 - h / 1600);
  const w = Math.min(250, Math.max(14, 120 * p.s * (1 + h / 1400)));
  ctx.fillStyle = `rgba(20,34,26,${a})`;
  ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(-f.bank * 0.5);
  ctx.beginPath(); ctx.ellipse(0, 0, w, w * 0.13, 0, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.ellipse(0, w * 0.05, w * 0.1, w * 0.34, 0, 0, 7); ctx.fill();
  ctx.restore();
}

export function drawGlider(ctx, cam, f) {
  if (f.camera === "cockpit") return drawCockpit(ctx, cam, f);
  const W = cam.W, H = cam.H;
  const cx = W / 2 + Math.sin(f.t * 1.7) * 2;
  const cy = H * 0.585 - f.pitch * 92 + Math.sin(f.t * 2.3) * 2.5;
  const span = Math.min(W * 0.72, 920);
  const flex = Math.max(0, f.lift) * 7 + Math.abs(f.bank) * 16 + (f.stalled ? Math.sin(f.t * 11) * 7 : 0);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(f.bank * 0.62);
  ctx.scale(1, 1 - Math.abs(f.pitch) * 0.22);

  const wingY = side => -flex - Math.abs(side) * 4;
  // wings: tapered, swept slightly, red tips, panel lines, ailerons
  for (const side of [-1, 1]) {
    const tipX = side * span / 2, tipY = wingY(side) - 12;
    const grad = ctx.createLinearGradient(0, 0, tipX, 0);
    grad.addColorStop(0, "#f4f6f8"); grad.addColorStop(0.75, "#dfe6ec"); grad.addColorStop(1, "#c3ced8");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(side * 26, -13);
    ctx.quadraticCurveTo(side * span * 0.3, -20 - flex * 0.5, tipX, tipY - 4);
    ctx.lineTo(tipX - side * 6, tipY + 13);                       // winglet base
    ctx.quadraticCurveTo(side * span * 0.3, 15 - flex * 0.4, side * 30, 17);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "rgba(90,105,120,0.55)"; ctx.lineWidth = 1.4; ctx.stroke();
    // red tip band + winglet
    ctx.fillStyle = "#d8402e";
    ctx.beginPath();
    ctx.moveTo(side * span * 0.415, -17 - flex * 0.82);
    ctx.quadraticCurveTo(side * span * 0.47, tipY - 3, tipX, tipY - 4);
    ctx.lineTo(tipX - side * 6, tipY + 13);
    ctx.quadraticCurveTo(side * span * 0.45, 8 - flex * 0.7, side * span * 0.415, 10 - flex * 0.75);
    ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(tipX - side * 4, tipY + 8); ctx.lineTo(tipX + side * 3, tipY - 34);
    ctx.lineTo(tipX - side * 13, tipY - 30); ctx.lineTo(tipX - side * 15, tipY + 10);
    ctx.closePath(); ctx.fill();
    // panel lines + aileron hinge
    ctx.strokeStyle = "rgba(110,125,140,0.4)"; ctx.lineWidth = 1;
    for (const u of [0.18, 0.34, 0.55, 0.72]) {
      ctx.beginPath();
      ctx.moveTo(side * span * u, -14 - flex * u);
      ctx.lineTo(side * span * u, 14 - flex * u * 0.8);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(side * span * 0.3, 9 - flex * 0.35);
    ctx.quadraticCurveTo(side * span * 0.4, 7 - flex * 0.7, side * span * 0.47, tipY + 9);
    ctx.stroke();
    // spoiler panel rises when dumping energy
    if (f.spoiler > 0.05) {
      const sx = side * span * 0.21, sy = -8 - flex * 0.2;
      ctx.fillStyle = "#8fa2b2";
      ctx.beginPath();
      ctx.moveTo(sx - side * 34, sy); ctx.lineTo(sx + side * 34, sy - 2);
      ctx.lineTo(sx + side * 30, sy - 4 - f.spoiler * 17); ctx.lineTo(sx - side * 30, sy - 2 - f.spoiler * 17);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = "rgba(60,75,90,0.7)"; ctx.stroke();
    }
    // registration on the right wing
    if (side === 1) {
      ctx.save();
      ctx.translate(span * 0.27, 3 - flex * 0.35); ctx.rotate(-0.035);
      ctx.fillStyle = "rgba(40,58,78,0.85)";
      ctx.font = "800 21px system-ui"; ctx.textAlign = "center";
      ctx.fillText("PK-THR", 0, 0);
      ctx.restore();
    }
  }

  // fuselage: slim teardrop, tail boom to the T-tail
  const body = ctx.createLinearGradient(0, -26, 0, 30);
  body.addColorStop(0, "#ffffff"); body.addColorStop(0.55, "#e6edf2"); body.addColorStop(1, "#aebfcc");
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(0, -64);                                        // nose, away from camera
  ctx.bezierCurveTo(27, -52, 31, -16, 26, 12);
  ctx.bezierCurveTo(21, 34, 11, 52, 5, 92);                  // tail boom
  ctx.lineTo(-5, 92);
  ctx.bezierCurveTo(-11, 52, -21, 34, -26, 12);
  ctx.bezierCurveTo(-31, -16, -27, -52, 0, -64);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "rgba(90,105,120,0.5)"; ctx.lineWidth = 1.4; ctx.stroke();
  // red cheatline
  ctx.strokeStyle = "#d8402e"; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(-24, 16); ctx.quadraticCurveTo(0, 26, 24, 16); ctx.stroke();
  // tailplane + fin
  ctx.fillStyle = "#eef3f7";
  ctx.beginPath();
  ctx.moveTo(-86, 96); ctx.quadraticCurveTo(0, 84, 86, 96); ctx.lineTo(80, 108);
  ctx.quadraticCurveTo(0, 98, -80, 108); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = "#d8402e";
  ctx.beginPath(); ctx.moveTo(-86, 96); ctx.lineTo(-66, 92); ctx.lineTo(-62, 104); ctx.lineTo(-80, 108); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(86, 96); ctx.lineTo(66, 92); ctx.lineTo(62, 104); ctx.lineTo(80, 108); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#e6edf2";
  ctx.beginPath(); ctx.moveTo(-4, 66); ctx.lineTo(0, 30); ctx.lineTo(6, 66); ctx.lineTo(5, 94); ctx.lineTo(-5, 94); ctx.closePath(); ctx.fill(); ctx.stroke();

  // bubble canopy with the pilot: helmet, shoulders, sun glint
  const can = ctx.createLinearGradient(-20, -58, 22, -6);
  can.addColorStop(0, "rgba(190,225,245,0.95)"); can.addColorStop(0.5, "rgba(90,140,180,0.92)"); can.addColorStop(1, "rgba(46,80,112,0.95)");
  ctx.fillStyle = can;
  ctx.beginPath(); ctx.ellipse(0, -30, 19, 30, 0, 0, 7); ctx.fill();
  ctx.fillStyle = "#f2f2f2"; // helmet
  ctx.beginPath(); ctx.arc(0, -38, 9.5, 0, 7); ctx.fill();
  ctx.fillStyle = "#d8402e"; ctx.fillRect(-9.5, -42, 19, 4.5);
  ctx.fillStyle = "#2c4a66"; // shoulders / harness
  ctx.beginPath(); ctx.ellipse(0, -17, 12, 9, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.85)"; ctx.lineWidth = 2.4; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(-12, -52); ctx.quadraticCurveTo(-16, -34, -12, -18); ctx.stroke();
  ctx.strokeStyle = "rgba(70,90,110,0.8)"; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.ellipse(0, -30, 19, 30, 0, 0, 7); ctx.stroke();
  // yaw string on the canopy: the glider pilot's oldest instrument,
  // streaming sideways when the turn is uncoordinated
  const slip = f.bank * 16 + Math.sin(f.t * 13) * (f.stalled ? 5 : 1.2);
  ctx.strokeStyle = "#e83c2e"; ctx.lineWidth = 2.2; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(0, -58);
  ctx.quadraticCurveTo(slip * 0.4, -44, slip, -30 + Math.abs(slip) * 0.25);
  ctx.stroke();
  ctx.fillStyle = "#e83c2e"; ctx.beginPath(); ctx.arc(0, -58, 2.6, 0, 7); ctx.fill();
  ctx.restore();
}

function drawCockpit(ctx, cam, f) {
  const W = cam.W, H = cam.H;
  ctx.save();
  ctx.translate(W / 2, H * 0.56);
  ctx.rotate(f.bank * 0.35);
  // nose
  const nose = ctx.createLinearGradient(0, -40, 0, 150);
  nose.addColorStop(0, "#f6f8fa"); nose.addColorStop(1, "#b9c7d2");
  ctx.fillStyle = nose;
  ctx.beginPath(); ctx.moveTo(0, -58); ctx.quadraticCurveTo(40, 6, 52, 130);
  ctx.lineTo(-52, 130); ctx.quadraticCurveTo(-40, 6, 0, -58); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "#d8402e"; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(0, -54); ctx.lineTo(0, 6); ctx.stroke();
  ctx.strokeStyle = "rgba(90,105,120,0.6)"; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(-34, 62); ctx.quadraticCurveTo(0, 76, 34, 62); ctx.stroke();
  // canopy frame
  ctx.strokeStyle = "rgba(30,40,52,0.92)"; ctx.lineWidth = 17;
  ctx.beginPath(); ctx.ellipse(0, 30, W * 0.46, H * 0.52, 0, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
  ctx.lineWidth = 10;
  ctx.beginPath(); ctx.moveTo(0, -H * 0.46); ctx.lineTo(0, -H * 0.30); ctx.stroke();
  ctx.restore();
  // glareshield + lit panel with working needles
  const py = H - 118;
  ctx.fillStyle = "#141a22";
  ctx.beginPath(); ctx.roundRect(W / 2 - 330, py, 660, 128, 18); ctx.fill();
  ctx.fillStyle = "#1d2632"; ctx.fillRect(W / 2 - 330, py, 660, 12);
  const dial = (x, label, frac, col) => {
    ctx.fillStyle = "#0b0f14"; ctx.beginPath(); ctx.arc(x, py + 58, 40, 0, 7); ctx.fill();
    ctx.strokeStyle = "#5a6c7e"; ctx.lineWidth = 2; ctx.stroke();
    for (let i = 0; i <= 10; i++) {
      const a = Math.PI * 0.75 + i / 10 * Math.PI * 1.5;
      ctx.strokeStyle = i > 8 ? "#e86a5a" : "#cfe0ee"; ctx.lineWidth = i % 5 ? 1.4 : 2.6;
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(a) * 31, py + 58 + Math.sin(a) * 31);
      ctx.lineTo(x + Math.cos(a) * 37, py + 58 + Math.sin(a) * 37);
      ctx.stroke();
    }
    const a = Math.PI * 0.75 + Math.max(0, Math.min(1, frac)) * Math.PI * 1.5;
    ctx.strokeStyle = col; ctx.lineWidth = 3.4; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(x, py + 58); ctx.lineTo(x + Math.cos(a) * 29, py + 58 + Math.sin(a) * 29); ctx.stroke();
    ctx.fillStyle = "#9fc4e0"; ctx.font = "700 11px system-ui"; ctx.textAlign = "center";
    ctx.fillText(label, x, py + 112);
  };
  dial(W / 2 - 240, "AIRSPEED km/h", f.speed * 3.6 / 240, "#ffd23c");
  dial(W / 2 - 80, "ALTITUDE m", (f.alt % 1000) / 1000, "#7ee2a8");
  dial(W / 2 + 80, "VARIO m/s", (f.vario + 5) / 10, f.vario > 0 ? "#7ee2a8" : "#e86a5a");
  dial(W / 2 + 240, "ENERGY m", Math.min(1, (f.alt + f.speed * f.speed / 19.6) / 900), "#6ec6ff");
}
