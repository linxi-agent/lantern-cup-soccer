// Lantern Cup constants: pitch geometry, team colours, difficulty presets and small maths helpers.
export const VIEW_WIDTH = 1280;
export const VIEW_HEIGHT = 720;
export const HUD_HEIGHT = 58;

export const PITCH_LEFT = 104;
export const PITCH_RIGHT = 1176;
export const PITCH_TOP = 118;
export const PITCH_BOTTOM = 662;
export const PITCH_WIDTH = PITCH_RIGHT - PITCH_LEFT;
export const PITCH_HEIGHT = PITCH_BOTTOM - PITCH_TOP;
export const CENTER_X = (PITCH_LEFT + PITCH_RIGHT) / 2;
export const CENTER_Y = (PITCH_TOP + PITCH_BOTTOM) / 2;

export const GOAL_HALF_HEIGHT = 62;
export const GOAL_DEPTH = 22;
export const CROSSBAR_HEIGHT = 36;
export const BOX_WIDTH = 152;
export const BOX_HEIGHT = 310;
export const SMALL_BOX_WIDTH = 60;
export const SMALL_BOX_HEIGHT = 178;
export const PENALTY_SPOT_DISTANCE = 106;
export const CENTER_CIRCLE_RADIUS = 72;
export const CORNER_ARC_RADIUS = 13;

export const TEAM_LANTERNS = 0;
export const TEAM_HARBOR = 1;
export const PLAYERS_PER_TEAM = 7;

export const TEAMS = [
  {
    code: 'LAN',
    name: 'Lanterns',
    shirt: '#17b8a6',
    shirtDark: '#0d8a7c',
    shorts: '#0b3f3a',
    socks: '#e8f6f3',
    keeperShirt: '#f5c518',
  },
  {
    code: 'HAR',
    name: 'Harbor',
    shirt: '#f2a81d',
    shirtDark: '#c47f0e',
    shorts: '#4a2c07',
    socks: '#fdf3e0',
    keeperShirt: '#e879f9',
  },
];

// Shirt numbers and short names, in slot order: keeper, two defenders, two midfielders, two forwards.
export const SQUADS = [
  [
    { number: 1, name: 'Milo' },
    { number: 4, name: 'Tomas' },
    { number: 5, name: 'Rian' },
    { number: 8, name: 'Felix' },
    { number: 10, name: 'Omar' },
    { number: 9, name: 'Jude' },
    { number: 11, name: 'Silas' },
  ],
  [
    { number: 1, name: 'Bram' },
    { number: 3, name: 'Otto' },
    { number: 6, name: 'Nico' },
    { number: 7, name: 'Hugo' },
    { number: 10, name: 'Emil' },
    { number: 9, name: 'Pavel' },
    { number: 11, name: 'Rune' },
  ],
];

export const SLOT_ROLES = ['GK', 'DF', 'DF', 'MF', 'MF', 'FW', 'FW'];

// Formation anchors as fractions: x runs from the team's own goal (0) to the goal it attacks (1).
export const FORMATION_ANCHORS = [
  { x: 0.03, y: 0.50 },
  { x: 0.20, y: 0.30 },
  { x: 0.20, y: 0.70 },
  { x: 0.42, y: 0.34 },
  { x: 0.42, y: 0.66 },
  { x: 0.66, y: 0.38 },
  { x: 0.66, y: 0.62 },
];

export const DIFFICULTIES = [
  { name: 'Amateur', opponentSpeed: 0.86, reaction: 0.78, passError: 0.17, shotError: 30, pressStrength: 0.68, keeperReach: 46, keeperSave: 0.52 },
  { name: 'Pro', opponentSpeed: 0.96, reaction: 0.92, passError: 0.10, shotError: 20, pressStrength: 0.85, keeperReach: 54, keeperSave: 0.64 },
  { name: 'Legend', opponentSpeed: 1.04, reaction: 1.05, passError: 0.05, shotError: 12, pressStrength: 1.0, keeperReach: 62, keeperSave: 0.74 },
];

export const MATCH_LENGTHS = [2, 4, 6];

export const PLAYER_BASE_SPEED = 196;
export const PLAYER_SPRINT_SPEED = 268;
export const KEEPER_BASE_SPEED = 210;
export const BALL_GRAVITY = 540;
export const FIXED_STEP = 1 / 60;

export function clampValue(value, low, high) {
  return value < low ? low : value > high ? high : value;
}

export function lerpValue(from, to, t) {
  return from + (to - from) * t;
}

export function distanceBetween(x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  return Math.sqrt(dx * dx + dy * dy);
}

export function normalizeVector(x, y) {
  const length = Math.sqrt(x * x + y * y);
  if (length < 0.0001) return { x: 1, y: 0 };
  return { x: x / length, y: y / length };
}

export function angleBetweenVectors(ax, ay, bx, by) {
  const a = normalizeVector(ax, ay);
  const b = normalizeVector(bx, by);
  const dot = clampValue(a.x * b.x + a.y * b.y, -1, 1);
  return Math.acos(dot);
}

export function attackingGoalX(attackDirection) {
  return attackDirection > 0 ? PITCH_RIGHT : PITCH_LEFT;
}

export function defendingGoalX(attackDirection) {
  return attackDirection > 0 ? PITCH_LEFT : PITCH_RIGHT;
}
