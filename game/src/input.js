// input.js — keyboard and mouse flying: arrows/WASD for pitch and roll,
// Shift/Ctrl throttle, F flaps, G gear, B brake, C camera, mouse steering.

export function createInput(canvas, hooks) {
  const keys = new Set();
  const input = {
    keys,
    mouseSteer: false, mouseX: 0, mouseY: 0,
    pitchInput: 0, rollInput: 0, throttleDelta: 0,
    poll() {
      let pitch = 0, roll = 0, throttle = 0;
      if (keys.has('ArrowUp') || keys.has('KeyW')) pitch -= 1;   // push: nose down
      if (keys.has('ArrowDown') || keys.has('KeyS')) pitch += 1; // pull: nose up
      if (keys.has('ArrowLeft') || keys.has('KeyA')) roll -= 1;
      if (keys.has('ArrowRight') || keys.has('KeyD')) roll += 1;
      if (keys.has('ShiftLeft') || keys.has('ShiftRight') || keys.has('KeyE')) throttle += 0.55;
      if (keys.has('ControlLeft') || keys.has('ControlRight') || keys.has('KeyQ')) throttle -= 0.55;
      if (input.mouseSteer) {
        roll = clamp(input.mouseX * 1.6, -1, 1);
        pitch = clamp(-input.mouseY * 1.4, -1, 1);
      }
      // Smooth toward the ask so taps feather instead of snapping.
      input.pitchInput += (pitch - input.pitchInput) * 0.35;
      input.rollInput += (roll - input.rollInput) * 0.35;
      input.throttleDelta = throttle;
      return input;
    },
  };
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (e.repeat) return;
    keys.add(e.code);
    hooks.onKey?.(e.code);
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  window.addEventListener('blur', () => keys.clear());

  canvas.addEventListener('pointerdown', (e) => {
    input.mouseSteer = true;
    updateMouse(e);
    hooks.onPointer?.();
  });
  window.addEventListener('pointerup', () => { input.mouseSteer = false; });
  canvas.addEventListener('pointermove', updateMouse);
  function updateMouse(e) {
    const r = canvas.getBoundingClientRect();
    input.mouseX = ((e.clientX - r.left) / r.width) * 2 - 1;
    input.mouseY = ((e.clientY - r.top) / r.height) * 2 - 1;
  }
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    hooks.onWheel?.(e.deltaY < 0 ? 0.08 : -0.08);
  }, { passive: false });

  return input;
}
