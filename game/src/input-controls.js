// Keyboard + mouse: arrows/WASD pitch and bank, mouse position steers,
// wheel trims, SPACE dumps the spoilers, C swaps chase/cockpit.
export function makeInput(canvas, hooks) {
  const keys = new Set();
  const input = {
    pitchUp: false, pitchDown: false, bankLeft: false, bankRight: false,
    spoiler: false, mousePitch: null, mouseBank: 0, trim: 0,
  };
  let mouseActive = false, mouseX = 0.5, mouseY = 0.5, wheelTrim = 0;
  addEventListener("keydown", e => {
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.code)) e.preventDefault();
    keys.add(e.code);
    if (e.code === "KeyC") hooks.onCamera();
    if (e.code === "KeyH") hooks.onHelp();
    if (e.code === "KeyP" || e.code === "Escape") hooks.onPause();
    if (e.code === "KeyR") hooks.onRestart();
    if (e.code === "Enter") hooks.onConfirm();
    if (e.code === "KeyM") hooks.onMute();
  });
  addEventListener("keyup", e => keys.delete(e.code));
  canvas.addEventListener("pointermove", e => {
    mouseActive = true;
    mouseX = e.clientX / innerWidth; mouseY = e.clientY / innerHeight;
  });
  canvas.addEventListener("pointerdown", e => { mouseActive = true; hooks.onConfirm(); });
  addEventListener("wheel", e => { wheelTrim = Math.max(-1, Math.min(1, wheelTrim - Math.sign(e.deltaY) * 0.25)); }, { passive: true });
  // touch: left/right halves bank, upper/lower pitch
  canvas.addEventListener("touchmove", e => {
    const t = e.touches[0];
    mouseActive = true; mouseX = t.clientX / innerWidth; mouseY = t.clientY / innerHeight;
    e.preventDefault();
  }, { passive: false });

  return function readInput() {
    input.pitchUp = keys.has("ArrowUp") || keys.has("KeyW");
    input.pitchDown = keys.has("ArrowDown") || keys.has("KeyS");
    input.bankLeft = keys.has("ArrowLeft") || keys.has("KeyA");
    input.bankRight = keys.has("ArrowRight") || keys.has("KeyD");
    input.spoiler = keys.has("Space") || keys.has("ShiftLeft");
    const keySteering = input.pitchUp || input.pitchDown || input.bankLeft || input.bankRight;
    if (mouseActive && !keySteering) {
      input.mouseBank = Math.max(-1, Math.min(1, (mouseX - 0.5) * 2.4));
      input.mousePitch = Math.max(-1, Math.min(1, (0.52 - mouseY) * 2.2));
      if (Math.abs(input.mouseBank) < 0.06) input.mouseBank = 0;
      if (Math.abs(input.mousePitch) < 0.06) input.mousePitch = 0;
    } else { input.mouseBank = 0; input.mousePitch = null; }
    input.trim = wheelTrim;
    return input;
  };
}
