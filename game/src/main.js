// THERMAL — a glider flight game with no engine: altitude is money.
// Main loop: fixed-step energy physics, chase/cockpit rendering of the
// living valley, instruments, sound from physics, demo autopilot.
import { newFlight, stepFlight, autopilotInput } from "./flight-physics.js";
import { makeCamera } from "./projection.js";
import { drawWorld } from "./terrain-render.js";
import { drawGlider, drawGliderShadow } from "./aircraft-render.js";
import { drawHud } from "./hud-instruments.js";
import { drawStart, drawHelp, drawEnd, stageShot } from "./screens-and-shots.js";
import { makeInput } from "./input-controls.js";
import { WindAudio } from "./audio-wind.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const status = document.getElementById("status");
const params = new URLSearchParams(location.search);
const seed = Number(params.get("seed") || 7);
const shot = params.get("shot");
const autopilot = params.has("auto");
const W = 1280, H = 720;
canvas.width = W; canvas.height = H;

let flight = newFlight(seed);
let help = false, paused = false, landedSoundPlayed = false;
const audio = new WindAudio();

function restart() {
  flight = newFlight(seed);
  flight.state = "flying";
  flight.log = ["Launched off Tebing Fajar at dawn"];
  flight.message = "Leg 1 — Tebing Fajar · dive for speed, then hunt lift";
  flight.messageT = 5;
  paused = false; landedSoundPlayed = false;
  status.textContent = "Flying. Leg 1, Tebing Fajar.";
}
function confirm() {
  audio.start();
  if (flight.state === "ready") restart();
  else if (flight.state !== "flying") restart();
}
const readInput = makeInput(canvas, {
  onCamera: () => { flight.camera = flight.camera === "chase" ? "cockpit" : "chase"; },
  onHelp: () => { help = !help; },
  onPause: () => { if (flight.state === "flying") paused = !paused; },
  onRestart: () => { audio.start(); restart(); },
  onConfirm: confirm,
  onMute: () => { audio.muted = !audio.muted; },
});

if (shot) {
  stageShot(flight, shot);
} else if (autopilot || params.has("test")) {
  restart();
}

// Scripted full playthrough: the autopilot flies the whole route at fixed
// steps and reports where it ends up. Used to prove the game is winnable.
if (params.has("test")) {
  let steps = 0;
  while (flight.state === "flying" && steps < 60 * 1500) {
    stepFlight(flight, autopilotInput(flight), 1 / 60);
    steps++;
  }
  window.__thermalTest = {
    state: flight.state, score: flight.score, z: Math.round(flight.z),
    gates: flight.gatesHit, thermals: flight.thermalsUsed,
    landing: flight.landing, seconds: Math.round(flight.t), damage: Math.round(flight.damage),
  };
  status.textContent = `Playthrough: ${flight.state}, score ${flight.score}, ${flight.gatesHit.length} rings, ${flight.landing ? flight.landing.grade : "no landing"}`;
  document.title = `THERMAL test ${flight.state} ${flight.score}`;
}
window.__thermal = () => ({
  state: flight.state, x: flight.x, z: flight.z, alt: flight.alt,
  speed: flight.speed, score: flight.score, leg: flight.leg,
});

let last = performance.now(), acc = 0;
function frame(now) {
  requestAnimationFrame(frame);
  let dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (shot) {
    flight.t += dt; // birds flap, dust rises, water glitters — the scene lives
  } else if (!paused) {
    acc += dt;
    const input = autopilot ? null : readInput();
    while (acc >= 1 / 60) {
      const inp = autopilot ? autopilotInput(flight) : input;
      stepFlight(flight, inp, 1 / 60);
      acc -= 1 / 60;
    }
    if (flight.state !== "flying" && flight.state !== "ready" && !landedSoundPlayed) {
      landedSoundPlayed = true;
      audio.touchdown(flight.state === "crashed");
      status.textContent = flight.landing ? flight.landing.grade : flight.state;
    }
    audio.update(flight, dt);
  }

  const cam = makeCamera(flight, W, H);
  drawWorld(ctx, cam, flight);
  drawGliderShadow(ctx, cam, flight);
  drawGlider(ctx, cam, flight);
  drawHud(ctx, flight, W, H);
  if (flight.state === "ready" && !shot) drawStart(ctx, flight, W, H);
  if (flight.state !== "flying" && flight.state !== "ready") drawEnd(ctx, flight, W, H);
  if (help) drawHelp(ctx, W, H);
  if (paused) {
    ctx.fillStyle = "rgba(8,16,26,0.55)"; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = "#ffffff"; ctx.font = "900 44px system-ui"; ctx.textAlign = "center";
    ctx.fillText("PAUSED — P to fly on", W / 2, H / 2);
  }
}
requestAnimationFrame(frame);
