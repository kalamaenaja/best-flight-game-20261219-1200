// Start briefing, help card, and the flight-log end screen that names every
// leg, ring and thermal the pilot actually used. Also the deterministic
// screenshot scenes: each one stages a real moment of the same simulation.
import { LEGS, THERMALS } from "./world-data.js";

function panel(ctx, x, y, w, h, alpha = 0.82) {
  ctx.fillStyle = `rgba(8,16,26,${alpha})`;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 16); ctx.fill();
  ctx.strokeStyle = "rgba(255,210,60,0.45)"; ctx.lineWidth = 1.6; ctx.stroke();
}
function text(ctx, s, x, y, size, col = "#eaf4fc", weight = 700, align = "left") {
  ctx.fillStyle = col; ctx.font = `${weight} ${size}px system-ui`; ctx.textAlign = align;
  ctx.fillText(s, x, y);
}

export function drawStart(ctx, f, W, H) {
  panel(ctx, W / 2 - 430, 92, 860, 470, 0.78);
  text(ctx, "THERMAL", W / 2, 168, 74, "#ffffff", 900, "center");
  text(ctx, "You have no engine. Altitude is money.", W / 2, 206, 25, "#ffd23c", 800, "center");
  const lines = [
    "Dawn on the chalk cliff. A grass strip beyond the lake town, before dusk.",
    "Dive to buy speed. Climb and you spend it — too slow and the wing stalls,",
    "the nose drops, and you pay height to fly again. That is the whole law.",
    "",
    "Thermals are not marked. Read the sky like a glider pilot:",
    "birds circling up · dust and leaves rising · cumulus growing overhead.",
    "Circle in the lift, thread the rings, mind the wires and the airframe.",
  ];
  lines.forEach((l, i) => text(ctx, l, W / 2, 248 + i * 27, 18.5, "#dcecf8", 600, "center"));
  // the four legs, named, as the mission card
  LEGS.forEach((leg, i) => {
    const x = W / 2 - 396 + i * 202;
    ctx.fillStyle = "rgba(255,255,255,0.07)";
    ctx.beginPath(); ctx.roundRect(x, 452, 188, 62, 10); ctx.fill();
    text(ctx, leg.name.split(" — ")[0], x + 94, 478, 13, "#9fc4e0", 800, "center");
    text(ctx, leg.short, x + 94, 500, 16.5, "#ffe2b0", 900, "center");
  });
  const pulse = 0.75 + Math.sin(f.t * 4) * 0.25;
  ctx.globalAlpha = pulse;
  text(ctx, "PRESS ENTER OR CLICK TO LAUNCH OFF THE CLIFF", W / 2, 552, 20, "#7ee2a8", 900, "center");
  ctx.globalAlpha = 1;
}

export function drawHelp(ctx, W, H) {
  panel(ctx, W / 2 - 360, 120, 720, 430, 0.9);
  text(ctx, "HOW TO FLY A GLIDER WITH NO ENGINE", W / 2, 172, 24, "#ffffff", 900, "center");
  const rows = [
    ["← →  or  A D", "bank — turning costs height, steep turns cost more"],
    ["↑ ↓  or  W S", "pitch — down buys speed, up spends it"],
    ["Mouse", "steer: move to bank and pitch, centre to fly straight"],
    ["SPACE", "spoilers — your brake: dump energy on purpose for landing"],
    ["Wheel", "trim — your throttle hand: set hands-off speed"],
    ["C", "chase / cockpit view"],
    ["R · P · M", "restart · pause · mute"],
    ["", ""],
    ["Stall", "below 68 km/h the nose drops; dive to recover"],
    ["Lift", "circle where the birds circle; vario beeps in lift"],
    ["Landing", "slow, gentle sink, on the mown strip, into the windsock"],
  ];
  rows.forEach(([k, v], i) => {
    text(ctx, k, W / 2 - 320, 214 + i * 30, 17, "#ffd23c", 900);
    text(ctx, v, W / 2 - 130, 214 + i * 30, 17, "#dcecf8", 600);
  });
  text(ctx, "H to close", W / 2, 532, 15, "#9fc4e0", 700, "center");
}

export function drawEnd(ctx, f, W, H) {
  const won = f.state === "finished";
  panel(ctx, 54, 120, 560, 500, 0.86);
  text(ctx, won ? "✈ LANDED BEFORE DUSK" : f.state === "crashed" ? "✈ THE VALLEY WINS" : "✈ FLIGHT OVER",
    84, 172, 31, won ? "#7ee2a8" : "#ffb0a0", 900);
  if (f.landing) {
    text(ctx, f.landing.grade, 84, 206, 21, "#ffe2b0", 900);
    text(ctx, f.landing.detail, 84, 232, 15.5, "#cfe6f6", 600);
  }
  const mins = Math.floor(f.t / 60), secs = Math.round(f.t % 60);
  const stats = [
    `Score ${f.score} · flight ${mins}:${String(secs).padStart(2, "0")} · ${(f.distance / 1000).toFixed(1)} km flown`,
    `Highest ${Math.round(f.maxAlt)} m · rings ${f.gatesHit.length}/6 · airframe ${Math.round(100 - f.damage)}%`,
  ];
  stats.forEach((s, i) => text(ctx, s, 84, 264 + i * 24, 15.5, "#ffffff", 700));
  text(ctx, "FLIGHT LOG", 84, 330, 14, "#9fc4e0", 900);
  const entries = f.log.length ? f.log : ["Launched off Tebing Fajar"];
  entries.slice(-9).forEach((entry, i) => {
    text(ctx, "·", 92, 358 + i * 25, 16, "#ffd23c", 900);
    text(ctx, entry, 112, 358 + i * 25, 16, "#dcecf8", 600);
  });
  const pulse = 0.75 + Math.sin(f.t * 4) * 0.25;
  ctx.globalAlpha = pulse;
  text(ctx, "PRESS R OR ENTER TO FLY AGAIN", 84, 596, 18, "#7ee2a8", 900);
  ctx.globalAlpha = 1;
}

// Deterministic scenes for screenshots: real simulation states, staged at
// the four moments that prove the game — stall, thermal, dusk, landing.
export function stageShot(f, shot) {
  f.state = "flying"; f.messageT = 0;
  if (shot === "stall") {
    Object.assign(f, { x: -300, z: 640, alt: 392, speed: 17.5, pitch: -0.46, bank: 0.3, heading: 98,
      vario: -6.4, stalled: true, dayT: 0.1, leg: 0, score: 120, t: 42 });
    f.log = ["Leg 1 — Tebing Fajar", "Stall recovered by diving"];
    f.message = "STALL — nose down, pay altitude for speed"; f.messageT = 9;
  } else if (shot === "thermal") {
    Object.assign(f, { x: -290, z: 9200, alt: 392, speed: 29, pitch: 0.1, bank: 0.55, heading: 102,
      vario: 3.9, lift: 4.6, dayT: 0.74, leg: 3, score: 1840, t: 412 });
    f.maxAlt = 690;
    f.thermal = THERMALS[6];
    f.gatesHit = ["Ring Tebing", "Ring Ladang", "Ring Menara Air", "Ring Danau Kaca"];
    f.thermalsUsed = ["thermal ladang bakar", "thermal menara air", "thermal pasar kota"];
    f.log = ["Leg 3 — Danau Kaca", "Climbed in thermal menara air (+4.2 m/s)", "Leg 4 — Kota Kecil, Strip Rumput", "Climbed in thermal pasar kota (+4.6 m/s)"];
    f.message = "Lift! thermal pasar kota — circle in the birds"; f.messageT = 9;
  } else if (shot === "dusk") {
    Object.assign(f, { x: -160, z: 6780, alt: 352, speed: 34, pitch: -0.08, bank: -0.34, heading: 87,
      vario: -1.1, dayT: 0.95, leg: 2, score: 1420, t: 338 });
    f.gatesHit = ["Ring Tebing", "Ring Ladang", "Ring Menara Air"];
    f.thermalsUsed = ["thermal ladang bakar", "thermal menara air", "thermal tepian danau"];
    f.log = ["Leg 3 — Danau Kaca", "Climbed in thermal tepian danau (+3.0 m/s)"];
    f.message = "Leg 3 — Danau Kaca · cross before the light goes"; f.messageT = 9;
  } else if (shot === "landing") {
    Object.assign(f, { x: 118, z: 11915, alt: 36, speed: 23, pitch: -0.04, bank: 0.03, heading: 90, spoiler: 0.85,
      vario: -0.4, dayT: 0.97, leg: 3, score: 3260, t: 521, state: "finished", damage: 6, maxAlt: 812, distance: 13900 });
    f.gatesHit = ["Ring Tebing", "Ring Ladang", "Ring Menara Air", "Ring Danau Kaca", "Ring Pasar", "Final Approach"];
    f.thermalsUsed = ["thermal ladang bakar", "thermal menara air", "thermal tepian danau", "thermal pasar kota"];
    f.landing = { grade: "Greaser on the grass strip", detail: "Touchdown 74 km/h, sink 1.4 m/s, on the strip." };
    f.log = ["Leg 2 — Lembah Ladang", "Climbed in thermal ladang bakar (+3.8 m/s)", "Threaded Ring Menara Air",
      "Leg 3 — Danau Kaca", "Climbed in thermal tepian danau (+3.0 m/s)", "Leg 4 — Kota Kecil, Strip Rumput",
      "Climbed in thermal pasar kota (+4.6 m/s)", "Threaded Final Approach", "Greaser on the grass strip"];
  } else if (shot === "cockpit") {
    Object.assign(f, { x: 120, z: 11480, alt: 238, speed: 30, pitch: -0.12, bank: 0.12, heading: 91,
      vario: -2.0, dayT: 0.9, leg: 3, score: 2360, t: 470, camera: "cockpit", spoiler: 0.7 });
    f.message = "Final approach — spoilers out, strip ahead"; f.messageT = 9;
  }
  return f;
}
