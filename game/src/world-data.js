// THERMAL route data: four named legs from a dawn cliff to a grass strip at dusk.
// Every thermal is a real place in the world, named for the landmark under it;
// birds, dust and a growing cumulus mark it in the sky, never an icon.
export const ROUTE_LENGTH = 12400;
export const STRIP = { x: 120, z: 12100, heading: 8, length: 620, width: 46 };

export const LEGS = [
  { name: "Leg 1 — Tebing Fajar", short: "Tebing Fajar", z0: 0, z1: 3000, goal: "Leave the cliff, trade height for speed, clear the first ring" },
  { name: "Leg 2 — Lembah Ladang", short: "Lembah Ladang", z0: 3000, z1: 6100, goal: "Work the farm thermals and stay above the wires" },
  { name: "Leg 3 — Danau Kaca", short: "Danau Kaca", z0: 6100, z1: 9100, goal: "Cross the glass lake before the light goes" },
  { name: "Leg 4 — Kota Kecil, Strip Rumput", short: "Kota Kecil", z0: 9100, z1: 12400, goal: "Ride the town lift, then land on the grass strip" },
];

// x, z in metres along the route; strength is peak lift in m/s, radius in metres.
export const THERMALS = [
  { name: "thermal tebing kapur", x: -260, z: 1150, radius: 340, strength: 4.9, mark: "cliff" },
  { name: "thermal ladang bakar", x: 330, z: 2650, radius: 380, strength: 5.9, mark: "smoke" },
  { name: "thermal atap seng", x: -430, z: 4050, radius: 360, strength: 5.5, mark: "barns" },
  { name: "thermal menara air", x: 180, z: 5450, radius: 430, strength: 6.9, mark: "tower" },
  { name: "thermal tepian danau", x: -520, z: 7050, radius: 400, strength: 4.6, mark: "shore" },
  { name: "thermal perahu nelayan", x: 460, z: 8350, radius: 370, strength: 5.2, mark: "boats" },
  { name: "thermal pasar kota", x: -210, z: 9750, radius: 460, strength: 7.2, mark: "market" },
  { name: "thermal cerobong bata", x: 390, z: 10850, radius: 380, strength: 6.2, mark: "chimney" },
];

// Target rings the pilot must thread; each belongs to a leg and is scored.
export const GATES = [
  { name: "Ring Tebing", x: -120, z: 1500, alt: 385, radius: 95, leg: 0 },
  { name: "Ring Ladang", x: 260, z: 3600, alt: 355, radius: 90, leg: 1 },
  { name: "Ring Menara Air", x: 180, z: 5650, alt: 455, radius: 95, leg: 1 },
  { name: "Ring Danau Kaca", x: -80, z: 7600, alt: 405, radius: 100, leg: 2 },
  { name: "Ring Pasar", x: -210, z: 9950, alt: 420, radius: 95, leg: 3 },
  { name: "Final Approach", x: 120, z: 11650, alt: 210, radius: 110, leg: 3 },
];

export function legAt(z) {
  for (let i = LEGS.length - 1; i >= 0; i--) if (z >= LEGS[i].z0) return i;
  return 0;
}

// Deterministic hash so the same seed always grows the same valley.
export function hash2(a, b, seed = 7) {
  let h = (Math.imul(a | 0, 0x9e3779b1) ^ Math.imul(b | 0, 0x85ebca6b) ^ Math.imul(seed | 0, 0xc2b2ae35)) | 0;
  h = Math.imul(h ^ (h >>> 16), 0x21f0aaad);
  h = Math.imul(h ^ (h >>> 15), 0x735a2d97);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967295;
}

export function groundHeight(x, z) {
  // Valley floor near the route, rising hills and a cliff shoulder at the start.
  const side = Math.max(0, Math.abs(x) - 900) / 900;
  let h = side * side * 260;
  h += Math.max(0, 1400 - z) / 1400 * 150 * Math.min(1, Math.abs(x) / 700 + 0.25);
  h += Math.sin(z * 0.0016 + x * 0.0007) * 14;
  if (z > 6100 && z < 9100 && Math.abs(x) < 1050) h = Math.min(h, 2); // the lake basin
  return h;
}

export function isLake(x, z) {
  return z > 6250 && z < 8950 && Math.abs(x - Math.sin(z * 0.0008) * 180) < 980;
}
export function isTown(x, z) {
  return z > 9300 && z < 11200 && Math.abs(x + 60) < 820;
}
