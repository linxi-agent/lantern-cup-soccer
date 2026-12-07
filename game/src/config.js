// Lantern Cup tuning constants: pitch geometry, team kits, difficulty presets.

export const VIEW_WIDTH = 1280;
export const VIEW_HEIGHT = 720;
export const HUD_HEIGHT = 56;

export const PITCH_LEFT = 92;
export const PITCH_RIGHT = 1188;
export const PITCH_TOP = 116;
export const PITCH_BOTTOM = 652;
export const PITCH_WIDTH = PITCH_RIGHT - PITCH_LEFT;
export const PITCH_HEIGHT = PITCH_BOTTOM - PITCH_TOP;
export const PITCH_CENTER_X = (PITCH_LEFT + PITCH_RIGHT) / 2;
export const PITCH_CENTER_Y = (PITCH_TOP + PITCH_BOTTOM) / 2;

export const GOAL_MOUTH_HALF = 56;
export const GOAL_DEPTH = 26;
export const GOAL_BAR_HEIGHT = 36;
export const PENALTY_BOX_DEPTH = 150;
export const PENALTY_BOX_HALF = 152;
export const SIX_YARD_DEPTH = 58;
export const SIX_YARD_HALF = 84;
export const PENALTY_SPOT_DEPTH = 102;
export const CENTER_CIRCLE_RADIUS = 76;

export const PLAYER_RADIUS = 13;
export const BALL_RADIUS = 8;
export const POST_RADIUS = 4;

export const TEAMS = [
  {
    id: 0, name: 'Lanterns', short: 'LAN',
    shirt: '#17b8a6', shirtDark: '#0c7a6e', shorts: '#f4f1e6', socks: '#0c7a6e',
    keeperShirt: '#e5488c', keeperShorts: '#2b2135',
  },
  {
    id: 1, name: 'Harbor', short: 'HAR',
    shirt: '#f2a81d', shirtDark: '#b97a08', shorts: '#22304d', socks: '#22304d',
    keeperShirt: '#c8ccd4', keeperShorts: '#333a45',
  },
];

// Formation anchors in an "attacking right" frame: x is depth from own goal (0..1), y across (0..1).
export const FORMATION = [
  { role: 'GK', x: 0.035, y: 0.50 },
  { role: 'DF', x: 0.19, y: 0.30 },
  { role: 'DF', x: 0.19, y: 0.70 },
  { role: 'MF', x: 0.43, y: 0.27 },
  { role: 'MF', x: 0.43, y: 0.73 },
  { role: 'FW', x: 0.63, y: 0.37 },
  { role: 'FW', x: 0.63, y: 0.63 },
];

export const DIFFICULTIES = [
  {
    name: 'Amateur', aiSpeed: 0.88, aiReaction: 0.42, passError: 0.16,
    shotError: 0.22, pressRange: 150, keeperReach: 0.82, keeperReaction: 0.30,
  },
  {
    name: 'Pro', aiSpeed: 0.97, aiReaction: 0.28, passError: 0.09,
    shotError: 0.13, pressRange: 210, keeperReach: 1.0, keeperReaction: 0.20,
  },
  {
    name: 'Legend', aiSpeed: 1.05, aiReaction: 0.17, passError: 0.045,
    shotError: 0.07, pressRange: 280, keeperReach: 1.14, keeperReaction: 0.12,
  },
];

export const MATCH_LENGTHS = [
  { label: '2 min', realSeconds: 120 },
  { label: '4 min', realSeconds: 240 },
  { label: '6 min', realSeconds: 360 },
];

export const BASE_SPEED = 208;
export const SPRINT_SPEED = 292;
export const BALL_FRICTION = 150;
export const BALL_GRAVITY = 920;

export function clampValue(value, low, high) {
  return value < low ? low : value > high ? high : value;
}

export function distanceBetween(ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  return Math.sqrt(dx * dx + dy * dy);
}

export function normalizeVector(x, y) {
  const length = Math.sqrt(x * x + y * y);
  if (length < 0.0001) return { x: 0, y: 0, length: 0 };
  return { x: x / length, y: y / length, length };
}
