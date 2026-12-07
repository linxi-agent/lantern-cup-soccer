// Keyboard and mouse input: held keys, pressed edges, aim direction, menu clicks.

const KEY_BINDINGS = {
  up: ['KeyW', 'ArrowUp'],
  down: ['KeyS', 'ArrowDown'],
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
  sprint: ['ShiftLeft', 'ShiftRight'],
  pass: ['KeyJ'],
  through: ['KeyU'],
  shoot: ['KeyK'],
  switchPlayer: ['KeyL', 'Space'],
  tackle: ['KeyE'],
  pause: ['KeyP', 'Escape'],
  mute: ['KeyM'],
  confirm: ['Enter'],
  restart: ['KeyR'],
  menuLeft: ['ArrowLeft', 'KeyA'],
  menuRight: ['ArrowRight', 'KeyD'],
  menuUp: ['ArrowUp', 'KeyW'],
  menuDown: ['ArrowDown', 'KeyS'],
};

export function createInputState(canvas) {
  const held = new Set();
  const pressedEdges = new Set();
  const state = {
    moveX: 0, moveY: 0,
    mouseX: 640, mouseY: 360, mouseSeenAt: -10, mouseDownLeft: false, mouseDownRight: false,
    time: 0, gestureSeen: false,
    clicked: false, clickX: 0, clickY: 0,
  };

  function isHeld(action) {
    return KEY_BINDINGS[action].some((code) => held.has(code));
  }
  function wasPressed(action) {
    return KEY_BINDINGS[action].some((code) => pressedEdges.has(code));
  }

  window.addEventListener('keydown', (event) => {
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.code)) event.preventDefault();
    if (!held.has(event.code)) pressedEdges.add(event.code);
    held.add(event.code);
    state.gestureSeen = true;
  });
  window.addEventListener('keyup', (event) => held.delete(event.code));
  window.addEventListener('blur', () => held.clear());

  function toCanvasPoint(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) * (canvas.width / rect.width),
      y: (event.clientY - rect.top) * (canvas.height / rect.height),
    };
  }
  canvas.addEventListener('mousemove', (event) => {
    const point = toCanvasPoint(event);
    state.mouseX = point.x;
    state.mouseY = point.y;
    state.mouseSeenAt = state.time;
  });
  canvas.addEventListener('mousedown', (event) => {
    const point = toCanvasPoint(event);
    state.mouseX = point.x;
    state.mouseY = point.y;
    state.mouseSeenAt = state.time;
    state.gestureSeen = true;
    if (event.button === 0) { state.mouseDownLeft = true; state.clicked = true; state.clickX = point.x; state.clickY = point.y; }
    if (event.button === 2) state.mouseDownRight = true;
  });
  window.addEventListener('mouseup', (event) => {
    if (event.button === 0) state.mouseDownLeft = false;
    if (event.button === 2) state.mouseDownRight = false;
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  function refreshInput(dt) {
    state.time += dt;
    state.moveX = (isHeld('right') ? 1 : 0) - (isHeld('left') ? 1 : 0);
    state.moveY = (isHeld('down') ? 1 : 0) - (isHeld('up') ? 1 : 0);
    const length = Math.sqrt(state.moveX * state.moveX + state.moveY * state.moveY);
    if (length > 1) { state.moveX /= length; state.moveY /= length; }
  }
  function clearPressedEdges() {
    pressedEdges.clear();
    state.clicked = false;
  }
  function aimDirectionFrom(fromX, fromY, facingX, facingY) {
    if (state.time - state.mouseSeenAt < 2.5) {
      const dx = state.mouseX - fromX;
      const dy = state.mouseY - fromY;
      const length = Math.sqrt(dx * dx + dy * dy);
      if (length > 24) return { x: dx / length, y: dy / length };
    }
    if (state.moveX !== 0 || state.moveY !== 0) return { x: state.moveX, y: state.moveY };
    return { x: facingX, y: facingY };
  }

  return { state, isHeld, wasPressed, refreshInput, clearPressedEdges, aimDirectionFrom };
}
