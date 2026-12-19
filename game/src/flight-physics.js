// Glider energy physics. There is no throttle and no fuel: altitude is the
// only money. Diving buys speed, climbing spends it, a stall drops the nose
// and the pilot pays height to get flying speed back. Thermals are income.
import { THERMALS, GATES, LEGS, STRIP, legAt, groundHeight } from "./world-data.js";

export const STALL_SPEED = 19;      // m/s, below this the wing lets go
export const BEST_GLIDE = 27;       // m/s, flattest glide
export const VNE = 62;              // m/s, never exceed: airframe stress

export function newFlight(seed = 7) {
  return {
    seed, t: 0, state: "ready", // ready | flying | landed | crashed | finished
    x: -40, z: 0, alt: 560, speed: 31, pitch: -0.06, bank: 0, heading: 84,
    vario: -1.2, lift: 0, thermal: null, stalled: false, stallTime: 0,
    spoiler: 0, trim: 0, damage: 0, stress: 0, score: 0,
    leg: 0, gatesHit: [], thermalsUsed: [], log: [], message: "", messageT: 0,
    maxAlt: 560, minSpeed: 31, distance: 0, landing: null, camera: "chase",
    dayT: 0.08, // 0 dawn -> 1 dusk across the flight
  };
}

export function thermalLiftAt(x, z, alt) {
  let best = 0, which = null;
  for (const th of THERMALS) {
    const dx = x - th.x, dz = z - th.z;
    const d = Math.hypot(dx, dz);
    if (d < th.radius) {
      const core = Math.cos((d / th.radius) * Math.PI * 0.5);
      const fade = alt > 950 ? Math.max(0.25, 1 - (alt - 950) / 700) : 1;
      const lift = th.strength * core * core * fade;
      if (lift > best) { best = lift; which = th; }
    }
  }
  return { lift: best, thermal: which };
}

function say(f, text) { f.message = text; f.messageT = 4.2; }
function log(f, text) { if (!f.log.includes(text)) f.log.push(text); }

export function stepFlight(f, input, dt) {
  if (f.state !== "flying") return f;
  dt = Math.min(dt, 0.05);
  f.t += dt;
  f.dayT = Math.min(1, 0.08 + f.z / 12400 * 0.92);

  // --- controls: pitch and bank answer at every speed, mushier when slow
  const authority = Math.min(1.15, Math.max(0.35, f.speed / BEST_GLIDE));
  const pitchRate = 0.85 * authority * (f.stalled ? 0.22 : 1); // controls go mushy in the stall
  if (input.pitchUp) f.pitch += pitchRate * dt;
  if (input.pitchDown) f.pitch -= pitchRate * dt;
  if (input.mousePitch !== null && input.mousePitch !== undefined) {
    f.pitch += ((input.mousePitch * 0.42) - f.pitch) * Math.min(1, dt * 3.2);
  }
  f.pitch = Math.max(-0.62, Math.min(0.5, f.pitch));
  const bankTarget = (input.bankLeft ? -0.85 : 0) + (input.bankRight ? 0.85 : 0)
    + (input.mouseBank ? input.mouseBank * 0.9 : 0);
  f.bank += (Math.max(-1, Math.min(1, bankTarget)) - f.bank) * Math.min(1, dt * 3.6);

  // spoiler (air brake) is the glider's throttle-in-reverse: dump energy on purpose
  f.spoiler += ((input.spoiler ? 1 : 0) - f.spoiler) * Math.min(1, dt * 5);
  f.trim = Math.max(-1, Math.min(1, f.trim + (input.trim || 0) * dt));

  // --- stall: the wing lets go, nose drops whether you ask or not
  const wasStalled = f.stalled;
  f.stalled = f.speed < STALL_SPEED;
  if (f.stalled) {
    f.stallTime += dt;
    f.pitch += (-0.55 - f.pitch) * Math.min(1, dt * 4.2); // nose falls, stick or no stick
    f.bank += Math.sin(f.t * 7) * 0.35 * dt;              // wing rock
    if (!wasStalled) { say(f, "STALL — nose down, pay altitude for speed"); log(f, "Stall recovered by diving"); }
  } else if (wasStalled) {
    say(f, "Flying again — speed is back");
  }

  // --- energy: gravity along the flight path trades height for speed
  const g = 9.81;
  const drag = 0.008 * f.speed * f.speed / BEST_GLIDE + f.spoiler * 0.55 + Math.abs(f.bank) * 0.18;
  const accel = -0.72 * g * Math.sin(f.pitch) - drag + f.trim * 0.4;
  f.speed = Math.max(9, Math.min(78, f.speed + accel * dt));

  // sink polar: best at BEST_GLIDE, worse slow, worse fast, worse banked/spoiled
  const polar = 0.5 + Math.pow((f.speed - BEST_GLIDE) / 17, 2) * 1.2
    + Math.abs(f.bank) * 0.3 + f.spoiler * 2.4 + (f.stalled ? 2.0 : 0);
  const { lift, thermal } = thermalLiftAt(f.x, f.z, f.alt);
  f.lift = lift; f.thermal = lift > 0.7 ? thermal : null;
  f.vario = Math.sin(f.pitch) * f.speed - polar + lift;

  // heading turns with bank; the route runs roughly east (heading ~090)
  const turnRate = (g * Math.tan(f.bank * 0.9)) / Math.max(16, f.speed);
  f.heading = (f.heading + turnRate * 57.3 * dt + 360) % 360;
  const dev = (f.heading - 90) * Math.PI / 180; // deviation from route axis
  const vx = Math.sin(dev) * f.speed, vz = Math.cos(dev) * f.speed;
  f.x += vx * dt; f.z += vz * dt; f.alt += f.vario * dt;
  f.distance += f.speed * dt;
  f.maxAlt = Math.max(f.maxAlt, f.alt);
  f.minSpeed = Math.min(f.minSpeed, f.speed);

  if (f.thermal && !f.thermalsUsed.includes(f.thermal.name)) {
    f.thermalsUsed.push(f.thermal.name);
    log(f, `Climbed in ${f.thermal.name} (+${f.lift.toFixed(1)} m/s)`);
    say(f, `Lift! ${f.thermal.name} — circle in the birds`);
    f.score += 120;
  }

  // airframe stress past VNE or in a hard stall: damage is a decision, not a surprise
  f.stress = Math.max(0, (f.speed - VNE) / 16) + (f.stalled && f.stallTime > 4 ? 0.15 : 0);
  if (f.stress > 0) {
    f.damage = Math.min(100, f.damage + f.stress * dt * 9);
    if (f.damage > 55 && f.damage - f.stress * dt * 9 <= 55) say(f, "Airframe groaning — ease the dive");
  }

  // legs + gates
  const leg = legAt(f.z);
  if (leg !== f.leg) {
    f.leg = leg;
    say(f, `${LEGS[leg].name} — ${LEGS[leg].goal}`);
    log(f, LEGS[leg].name);
    f.score += 200;
  }
  for (const gate of GATES) {
    if (f.gatesHit.includes(gate.name)) continue;
    if (Math.abs(f.z - gate.z) < 26 && Math.hypot(f.x - gate.x, f.alt - gate.alt) < gate.radius) {
      f.gatesHit.push(gate.name);
      f.score += 350;
      say(f, `${gate.name} threaded clean (+350)`);
      log(f, `Threaded ${gate.name}`);
    }
  }

  // --- ground contact: landing, outlanding, or crash, read as what happened
  const ground = groundHeight(f.x, f.z);
  if (f.alt <= ground + 2) {
    const onStrip = Math.abs(f.x - STRIP.x) < STRIP.width && f.z > STRIP.z - 80 && f.z < STRIP.z + STRIP.length;
    const sink = -f.vario;
    f.alt = ground + 2;
    if (f.damage >= 100) { f.state = "crashed"; f.landing = { grade: "Airframe failed", detail: "Stress damage finally let go." }; }
    else if (sink > 7 || f.speed > 52 || f.stalled) {
      f.state = "crashed";
      f.landing = { grade: "Hard arrival", detail: `Touched at ${Math.round(f.speed * 3.6)} km/h sinking ${sink.toFixed(1)} m/s.` };
    } else {
      f.state = onStrip ? "finished" : "landed";
      const soft = sink < 2.2 && f.speed < 34;
      f.landing = {
        grade: onStrip ? (soft ? "Greaser on the grass strip" : "Down on the strip") : "Outlanding in a field",
        detail: `Touchdown ${Math.round(f.speed * 3.6)} km/h, sink ${sink.toFixed(1)} m/s, ${onStrip ? "on the strip" : "short of the strip"}.`,
      };
      f.score += onStrip ? (soft ? 900 : 600) : 150;
      log(f, f.landing.grade);
    }
    if (f.messageT <= 0) say(f, f.landing.grade);
  }
  if (f.z > 13200 && f.state === "flying") { f.state = "landed"; f.landing = { grade: "Flew past the strip", detail: "The valley ends; you put it down beyond town." }; }
  f.messageT = Math.max(0, f.messageT - dt);
  return f;
}

// Autopilot: flies the route like a careful pilot — seeks lift when low,
// circles in thermals, threads gates, lands on the strip. Used for the
// demo mode and the scripted full playthrough check.
export function autopilotInput(f) {
  const input = { pitchUp: false, pitchDown: false, bankLeft: false, bankRight: false, spoiler: false, mousePitch: null, mouseBank: 0, trim: 0 };
  const gate = GATES.find(g => !f.gatesHit.includes(g.name) && g.z > f.z - 60);
  let targetX = gate ? gate.x : STRIP.x;
  let targetAlt = gate ? gate.alt : 120;
  const low = f.alt < 425 && f.z < 11200;
  const near = THERMALS.filter(t => t.z > f.z - 700 && t.z < f.z + 2200)
    .sort((a, b) => Math.hypot(a.x - f.x, a.z - f.z) - Math.hypot(b.x - f.x, b.z - f.z))[0];
  const inCore = near && Math.hypot(near.x - f.x, near.z - f.z) < near.radius * 0.85;
  f._doneThermals = f._doneThermals || [];
  if (near && f.alt >= 520 && f.lift > 0.7 && !f._doneThermals.includes(near.name)) f._doneThermals.push(near.name);
  if (near && !f._doneThermals.includes(near.name) && (f.lift > 0.7 || (low && inCore)) && f.alt < 520 && f.z < 10300) {
    // circle in the thermal: steer around an orbit point inside the core,
    // the way a pilot centres the lift by feel
    const dev0 = (f.heading - 90) * Math.PI / 180;
    const ang = f.t * 0.38;
    const tx = near.x + Math.cos(ang) * near.radius * 0.3;
    const tz = near.z + Math.sin(ang) * near.radius * 0.3;
    let rel = Math.atan2(tx - f.x, tz - f.z) - dev0;
    while (rel > Math.PI) rel -= Math.PI * 2;
    while (rel < -Math.PI) rel += Math.PI * 2;
    input.mouseBank = Math.max(-0.85, Math.min(0.85, rel * 2.1));
    input.mousePitch = f.speed < 25 ? -0.38 : -0.1; // hold speed, let the lift do the climbing
    return input;
  }
  if (low && near && f.z < 10300 && Math.hypot(near.x - f.x, near.z - f.z) < 1900) { targetX = near.x; targetAlt = 640; }
  if (f.z > 10400) { targetX = STRIP.x; targetAlt = Math.max(4, (12450 - f.z) * 0.17); }
  const dev = (f.heading - 90) * Math.PI / 180;
  const wantDev = Math.atan2(targetX - f.x, 620);
  input.mouseBank = Math.max(-0.85, Math.min(0.85, (wantDev - dev) * 2.4));
  const altErr = targetAlt - f.alt;
  let wantPitch = Math.max(-0.32, Math.min(0.2, altErr * 0.0022));
  if (f.speed < 25) wantPitch = Math.min(wantPitch, -0.06 - (25 - f.speed) * 0.02); // speed first, never stall
  if (f.speed > 46) wantPitch = Math.max(wantPitch, 0.05);
  if (altErr < -50 && f.speed < 36 && f.z < 11200) wantPitch = Math.min(wantPitch, -0.15); // MacCready: spend height on speed
  if (f.z > 10800 && f.alt > targetAlt + 25) input.spoiler = true; // dump height early on final
  if (f.z > 11400) input.spoiler = true;
  if (f.z > 10400) wantPitch = Math.max(-0.2, Math.min(0.1, (targetAlt - f.alt) * 0.0035));
  if (f.z > 11400 && f.speed > 29) wantPitch = 0.09; // flare the speed off
  input.mousePitch = wantPitch / 0.42;
  return input;
}

export function energyHeight(f) {
  // total energy as metres of altitude: height in the bank + speed in hand
  return f.alt + (f.speed * f.speed) / (2 * 9.81);
}
