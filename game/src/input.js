// Keyboard and mouse state: held keys, pressed edges, pointer aim and action bindings.
import { VIEW_WIDTH, VIEW_HEIGHT, normalizeVector } from './config.js';

const ACTION_KEYS = {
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
};

export function createInputState(canvas) {
  const held = new Set();
  const pressedEdges = new Set();
  const state = {
    mouseX: VIEW_WIDTH / 2,
    mouseY: VIEW_HEIGHT / 2,
    mouseMovedAt: -10,
    mouseLeftHeld: false,
    mouseRightHeld: false,
    mouseLeftPressed: false,
    mouseRightPressed: false,
    time: 0,
  };

  window.addEventListener('keydown', (event) => {
    if (event.code === 'Space' || event.code.startsWith('Arrow')) event.preventDefault();
    if (!held.has(event.code)) pressedEdges.add(event.code);
    held.add(event.code);
  });
  window.addEventListener('keyup', (event) => {
    held.delete(event.code);
  });
  window.addEventListener('blur', () => {
    held.clear();
    state.mouseLeftHeld = false;
    state.mouseRightHeld = false;
  });

  function pointerToCanvas(event) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = VIEW_WIDTH / rect.width;
    const scaleY = VIEW_HEIGHT / rect.height;
    return {
      x: (event.clientX - rect.left) * scaleX,
      y: (event.clientY - rect.top) * scaleY,
    };
  }

  canvas.addEventListener('mousemove', (event) => {
    const point = pointerToCanvas(event);
    state.mouseX = point.x;
    state.mouseY = point.y;
    state.mouseMovedAt = state.time;
  });
  canvas.addEventListener('mousedown', (event) => {
    const point = pointerToCanvas(event);
    state.mouseX = point.x;
    state.mouseY = point.y;
    state.mouseMovedAt = state.time;
    if (event.button === 0) {
      state.mouseLeftHeld = true;
      state.mouseLeftPressed = true;
    }
    if (event.button === 2) {
      state.mouseRightHeld = true;
      state.mouseRightPressed = true;
    }
  });
  window.addEventListener('mouseup', (event) => {
    if (event.button === 0) state.mouseLeftHeld = false;
    if (event.button === 2) state.mouseRightHeld = false;
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  function isActionHeld(action) {
    if (action === 'pass' && state.mouseLeftHeld) return true;
    if (action === 'shoot' && state.mouseRightHeld) return true;
    return ACTION_KEYS[action].some((code) => held.has(code));
  }

  function wasActionPressed(action) {
    if (action === 'pass' && state.mouseLeftPressed) return true;
    if (action === 'shoot' && state.mouseRightPressed) return true;
    return ACTION_KEYS[action].some((code) => pressedEdges.has(code));
  }

  function readMoveVector() {
    let x = 0;
    let y = 0;
    if (isActionHeld('left')) x -= 1;
    if (isActionHeld('right')) x += 1;
    if (isActionHeld('up')) y -= 1;
    if (isActionHeld('down')) y += 1;
    if (x === 0 && y === 0) return { x: 0, y: 0, active: false };
    const unit = normalizeVector(x, y);
    return { x: unit.x, y: unit.y, active: true };
  }

  function aimDirectionFor(player) {
    const move = readMoveVector();
    if (move.active) return { x: move.x, y: move.y };
    if (state.time - state.mouseMovedAt < 2.5) {
      return normalizeVector(state.mouseX - player.x, state.mouseY - player.y);
    }
    return { x: player.facingX, y: player.facingY };
  }

  function advanceInputClock(dt) {
    state.time += dt;
  }

  function clearPressedEdges() {
    pressedEdges.clear();
    state.mouseLeftPressed = false;
    state.mouseRightPressed = false;
  }

  return { isActionHeld, wasActionPressed, readMoveVector, aimDirectionFor, advanceInputClock, clearPressedEdges, state };
}
