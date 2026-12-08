// NUSANTARA STRIKERS — keyboard and mouse input. The game reads movement every
// frame and consumes one-shot actions (pass, tackle, confirm, pause, mute) once.
export const ACTION_PASS = 1;
export const ACTION_TACKLE = 2;
export const ACTION_CONFIRM = 4;
export const ACTION_PAUSE = 8;
export const ACTION_MUTE = 16;
export const ACTION_BACK = 32;

export function createInput(canvas) {
  const keys = new Set();
  let actions = 0;
  let mouseX = 640;
  let mouseY = 360;
  let mouseDown = false;
  let mouseClicked = false;
  let shootHeld = false;
  let shootPressed = false;
  let shootReleased = false;

  function onKeyDown(e) {
    if (e.repeat) {
      if (e.code === 'Space') e.preventDefault();
      return;
    }
    keys.add(e.code);
    if (e.code === 'Space') { shootHeld = true; shootPressed = true; e.preventDefault(); }
    if (e.code === 'KeyZ' || e.code === 'KeyK') actions |= ACTION_PASS;
    if (e.code === 'KeyX' || e.code === 'KeyJ') actions |= ACTION_TACKLE;
    if (e.code === 'Enter') actions |= ACTION_CONFIRM;
    if (e.code === 'KeyP' || e.code === 'Escape') actions |= ACTION_PAUSE;
    if (e.code === 'KeyM') actions |= ACTION_MUTE;
    if (e.code === 'Backspace') actions |= ACTION_BACK;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
  }
  function onKeyUp(e) {
    keys.delete(e.code);
    if (e.code === 'Space') { shootHeld = false; shootReleased = true; }
  }
  function onMouseMove(e) {
    const r = canvas.getBoundingClientRect();
    mouseX = ((e.clientX - r.left) / r.width) * 1280;
    mouseY = ((e.clientY - r.top) / r.height) * 720;
  }
  function onMouseDown(e) {
    onMouseMove(e);
    mouseDown = true;
    mouseClicked = true;
  }
  function onMouseUp() { mouseDown = false; }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);

  return {
    /** Movement vector from WASD / arrows, normalised. */
    moveVector() {
      let x = 0;
      let y = 0;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) x -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) x += 1;
      if (keys.has('KeyW') || keys.has('ArrowUp')) y -= 1;
      if (keys.has('KeyS') || keys.has('ArrowDown')) y += 1;
      if (x !== 0 && y !== 0) { x *= Math.SQRT1_2; y *= Math.SQRT1_2; }
      return { x, y };
    },
    sprinting() { return keys.has('ShiftLeft') || keys.has('ShiftRight'); },
    mouse() { return { x: mouseX, y: mouseY, down: mouseDown }; },
    takeMouseClick() {
      const c = mouseClicked;
      mouseClicked = false;
      return c;
    },
    shootState() {
      const s = { held: shootHeld, pressed: shootPressed, released: shootReleased };
      shootPressed = false;
      shootReleased = false;
      return s;
    },
    takeActions() {
      const a = actions;
      actions = 0;
      return a;
    },
  };
}
