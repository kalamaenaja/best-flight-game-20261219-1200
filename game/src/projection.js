// Chase-camera projection: world metres -> screen pixels.
// The camera trails behind and above the glider, looking along the route
// with a yaw lean from the heading, so banking swings the valley.
export function makeCamera(f, W, H) {
  const dev = (f.heading - 90) * Math.PI / 180;
  return {
    W, H, horizon: H * (0.315 + f.pitch * 0.34),
    cx: W / 2 - Math.sin(dev) * W * 0.55 - f.bank * 26,
    focal: H * 1.08, x: f.x, z: f.z - 46, alt: f.alt + 13, dev,
  };
}
export function project(cam, x, alt, z) {
  const dz = z - cam.z;
  if (dz < 6) return null;
  const s = cam.focal / dz;
  return {
    x: cam.cx + (x - cam.x - Math.sin(cam.dev) * dz * 0.35) * s,
    y: cam.horizon + (cam.alt - alt) * s,
    s, dz,
  };
}
export function poly(ctx, pts, fill) {
  if (pts.length < 3 || pts.some(p => !p)) return;
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath(); ctx.fill();
}
export function lerpColor(a, b, t) {
  const pa = [parseInt(a.slice(1, 3), 16), parseInt(a.slice(3, 5), 16), parseInt(a.slice(5, 7), 16)];
  const pb = [parseInt(b.slice(1, 3), 16), parseInt(b.slice(3, 5), 16), parseInt(b.slice(5, 7), 16)];
  const c = pa.map((v, i) => Math.round(v + (pb[i] - v) * Math.max(0, Math.min(1, t))));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
}
// Light of day: dawn gold -> morning blue -> afternoon -> dusk ember.
export function skyPalette(dayT) {
  const stops = [
    { t: 0.0, top: "#2c4a7c", mid: "#7fa8c9", low: "#f6c177", sun: "#ffd9a0", fog: "rgba(246,193,119,0.20)", light: 0.82 },
    { t: 0.35, top: "#2f6fb4", mid: "#79b5dd", low: "#dceef2", sun: "#fff3cf", fog: "rgba(190,220,235,0.14)", light: 1.0 },
    { t: 0.7, top: "#3565a8", mid: "#8fb8d8", low: "#f2d8ae", sun: "#ffe6b0", fog: "rgba(242,216,174,0.16)", light: 0.94 },
    { t: 1.0, top: "#27355e", mid: "#7a5f8e", low: "#f08a4b", sun: "#ff9a52", fog: "rgba(240,138,75,0.22)", light: 0.72 },
  ];
  let a = stops[0], b = stops[stops.length - 1];
  for (let i = 0; i < stops.length - 1; i++) {
    if (dayT >= stops[i].t && dayT <= stops[i + 1].t) { a = stops[i]; b = stops[i + 1]; break; }
  }
  const t = (dayT - a.t) / Math.max(0.001, b.t - a.t);
  return {
    top: lerpColor(a.top, b.top, t), mid: lerpColor(a.mid, b.mid, t),
    low: lerpColor(a.low, b.low, t), sun: lerpColor(a.sun, b.sun, t),
    fog: b.fog, light: a.light + (b.light - a.light) * t,
  };
}
