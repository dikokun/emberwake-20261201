// Emberwake — keyboard and mouse state. The loop polls `keys` each step and
// consumes one-shot presses through `pressed`, so a held key never re-fires
// an action the player only tapped.

export const input = {
  keys: new Set(),
  pressed: new Set(),
  mouseX: 0,
  mouseY: 0,
  mouseDown: false,
  clicked: false,
};

export function bindInput(canvas) {
  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    input.keys.add(event.code);
    input.pressed.add(event.code);
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
  });
  window.addEventListener('keyup', (event) => {
    input.keys.delete(event.code);
  });
  canvas.addEventListener('mousemove', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = (event.clientX - rect.left) * (canvas.width / rect.width);
    input.mouseY = (event.clientY - rect.top) * (canvas.height / rect.height);
  });
  canvas.addEventListener('mousedown', (event) => {
    if (event.button === 0) {
      input.mouseDown = true;
      input.clicked = true;
    }
  });
  window.addEventListener('mouseup', (event) => {
    if (event.button === 0) input.mouseDown = false;
  });
}

/** Called by the loop at the end of every rendered frame. */
export function endFrame() {
  input.pressed.clear();
  input.clicked = false;
}

/**
 * One-shot inputs belong to exactly one step: the first step of a frame
 * consumes them, so a toggle can never fire twice because a slow frame ran
 * several steps before the next draw.
 */
export function consumeOneShots() {
  input.pressed.clear();
  input.clicked = false;
}

export function wasPressed(code) {
  return input.pressed.has(code);
}

export function isDown(code) {
  return input.keys.has(code);
}
