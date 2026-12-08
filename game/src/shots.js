// Screenshot scenes: deterministic staged moments built from the game's own state and renderer.
import {
  PITCH_LEFT, PITCH_RIGHT, PITCH_TOP, PITCH_BOTTOM, CENTER_X, CENTER_Y, PLAYERS_PER_TEAM,
} from './config.js';
import { shiftedAnchorForPlayer } from './players.js';
import { placeBallAt } from './ball.js';
import { showBanner } from './match.js';

export function parseShotParams(search) {
  const params = new URLSearchParams(search);
  return {
    shot: params.get('shot'),
    seed: Number.parseInt(params.get('seed') || '7', 10) || 7,
    test: params.get('test'),
  };
}

function playerAt(match, team, slot) {
  return match.players[team * PLAYERS_PER_TEAM + slot];
}

function placePlayer(match, team, slot, x, y, options) {
  const player = playerAt(match, team, slot);
  player.x = x;
  player.y = y;
  player.vx = (options && options.vx) || 0;
  player.vy = (options && options.vy) || 0;
  player.facingX = (options && options.facingX) || match.attackDirection[team];
  player.facingY = (options && options.facingY) || 0;
  if (options && options.stamina !== undefined) player.stamina = options.stamina;
  if (options && options.dive) {
    player.diveTimer = 0.5;
    player.diveDirectionY = options.dive;
  }
  if (options && options.jump) player.jumpTimer = options.jump;
  if (options && options.celebrate) player.celebrateTimer = options.celebrate;
  player.intentX = x;
  player.intentY = y;
  return player;
}

function placeRestAtAnchors(match, placed) {
  for (const player of match.players) {
    if (placed.has(player)) continue;
    const anchor = shiftedAnchorForPlayer(match, player);
    player.x = anchor.x;
    player.y = anchor.y;
    player.intentX = anchor.x;
    player.intentY = anchor.y;
    player.facingX = match.attackDirection[player.team];
    player.facingY = 0;
  }
}

function setSceneClock(match, half, clockSeconds, score) {
  match.half = half;
  match.clockSeconds = clockSeconds;
  match.score = score.slice();
  match.state = 'play';
  match.staged = true;
  match.time = 12.5;
  match.banner.timer = 0;
}

// Cover: a charged shot is on its way and the Harbor keeper is at full stretch.
function stageCoverSaveMoment(match) {
  match.attackDirection = [1, -1];
  setSceneClock(match, 1, 23 * 60 + 41, [1, 0]);
  const ball = match.ball;
  placeBallAt(ball, PITCH_RIGHT - 118, CENTER_Y - 16);
  ball.z = 20;
  ball.vx = 430;
  ball.vy = -70;
  ball.vz = 30;
  ball.shotInFlight = true;
  ball.lastTouchTeam = 0;
  for (let i = 10; i >= 1; i--) {
    ball.trail.push({ x: ball.x - i * 9, y: ball.y + i * 1.5, z: 20 - i });
  }
  const placed = new Set();
  const shooter = placePlayer(match, 0, 5, PITCH_RIGHT - 215, CENTER_Y + 34, { facingX: 0.9, facingY: -0.3, stamina: 74, vx: 90 });
  ball.shotBy = shooter;
  placed.add(shooter);
  shooter.aimOverride = { x: 0.94, y: -0.3 };
  match.charge = { active: true, value: 0.8, player: shooter };
  match.controlledPlayer = shooter;
  placed.add(placePlayer(match, 1, 0, PITCH_RIGHT - 16, CENTER_Y - 30, { dive: -1, facingX: -0.4, facingY: -0.8 }));
  placed.add(placePlayer(match, 1, 1, PITCH_RIGHT - 242, CENTER_Y + 54, { facingX: 0.8, facingY: -0.4, vx: 60 }));
  placed.add(placePlayer(match, 1, 2, PITCH_RIGHT - 72, CENTER_Y + 58, { facingX: -0.7, facingY: 0.3 }));
  placed.add(placePlayer(match, 0, 6, PITCH_RIGHT - 300, CENTER_Y - 95, { facingX: 0.9, facingY: 0.25, vx: 150, stamina: 82 }));
  placed.add(placePlayer(match, 0, 4, CENTER_X + 150, CENTER_Y + 120, { stamina: 88 }));
  placed.add(placePlayer(match, 1, 4, CENTER_X + 210, CENTER_Y - 60, {}));
  placeRestAtAnchors(match, placed);
  match.crowdExcitement = 0.85;
  match.commentary = { text: "23' Jude lets fly — Bram at full stretch!", timer: 99 };
  match.stats[0].shots = 4;
  match.stats[0].onTarget = 2;
  match.stats[1].shots = 2;
  match.recentPossession = [16, 9];
}

// Play: a second-half corner is in the air and both boxes are jumping for it.
function stageCornerHeaderContest(match) {
  match.attackDirection = [-1, 1];
  setSceneClock(match, 2, 67 * 60 + 24, [2, 1]);
  const ball = match.ball;
  placeBallAt(ball, PITCH_LEFT + 150, CENTER_Y - 58);
  ball.z = 44;
  ball.vx = -190;
  ball.vy = 62;
  ball.vz = -38;
  ball.lastTouchTeam = 0;
  for (let i = 9; i >= 1; i--) {
    ball.trail.push({ x: ball.x + i * 11, y: ball.y - i * 4, z: 44 + i * 2 });
  }
  const placed = new Set();
  const taker = placePlayer(match, 0, 3, PITCH_LEFT + 26, PITCH_TOP + 30, { facingX: 0.7, facingY: 0.7 });
  ball.passFrom = taker;
  placed.add(taker);
  placed.add(placePlayer(match, 0, 5, PITCH_LEFT + 86, CENTER_Y - 24, { jump: 0.8, facingX: -0.9, stamina: 71 }));
  placed.add(placePlayer(match, 0, 6, PITCH_LEFT + 106, CENTER_Y + 30, { jump: 0.6, facingX: -0.9, stamina: 66 }));
  placed.add(placePlayer(match, 1, 1, PITCH_LEFT + 78, CENTER_Y - 6, { jump: 0.85, facingX: 0.8 }));
  placed.add(placePlayer(match, 1, 2, PITCH_LEFT + 114, CENTER_Y + 10, { jump: 0.5, facingX: 0.8 }));
  placed.add(placePlayer(match, 1, 0, PITCH_LEFT + 28, CENTER_Y + 18, { facingX: 0.9, facingY: -0.2 }));
  const controlled = placePlayer(match, 0, 4, PITCH_LEFT + 244, CENTER_Y + 92, { stamina: 62, facingX: -0.8 });
  placed.add(controlled);
  match.controlledPlayer = controlled;
  placed.add(placePlayer(match, 1, 5, CENTER_X - 40, CENTER_Y - 130, {}));
  placeRestAtAnchors(match, placed);
  match.crowdExcitement = 0.7;
  match.commentary = { text: "67' Corner swung in — heads up in the box!", timer: 99 };
  match.stats[0].corners = 4;
  match.stats[0].shots = 8;
  match.stats[1].shots = 5;
  match.recentPossession = [15, 11];
}

// Goal: the ball is in the net, the scorer runs to the corner flag and the crowd erupts.
function stageGoalCelebration(match) {
  match.attackDirection = [-1, 1];
  setSceneClock(match, 2, 78 * 60 + 10, [3, 1]);
  const ball = match.ball;
  placeBallAt(ball, PITCH_LEFT - 12, CENTER_Y + 16);
  ball.z = 5;
  ball.lastTouchTeam = 0;
  match.netBulge = 1;
  match.netSide = 0;
  const placed = new Set();
  const scorer = placePlayer(match, 0, 5, PITCH_LEFT + 52, PITCH_BOTTOM - 34, { celebrate: 2.9, facingX: -0.6, facingY: 0.6, stamina: 68 });
  scorer.goals = 2;
  ball.shotBy = scorer;
  match.lastScorer = scorer;
  placed.add(scorer);
  placed.add(placePlayer(match, 0, 6, PITCH_LEFT + 96, PITCH_BOTTOM - 58, { celebrate: 2.2, vx: -80 }));
  placed.add(placePlayer(match, 0, 4, PITCH_LEFT + 130, PITCH_BOTTOM - 90, { celebrate: 2.2, vx: -60 }));
  placed.add(placePlayer(match, 1, 0, PITCH_LEFT + 22, CENTER_Y + 30, { facingX: 0.6, facingY: 0.4 }));
  placed.add(placePlayer(match, 1, 1, PITCH_LEFT + 90, CENTER_Y - 40, {}));
  match.controlledPlayer = scorer;
  placeRestAtAnchors(match, placed);
  match.crowdExcitement = 1;
  showBanner(match, 'GOAL!', 'Lanterns — 3–1', 99);
  match.commentary = { text: "78' Jude scores for LAN!", timer: 99 };
  const colors = ['#17b8a6', '#f2a81d', '#f5f0e6', '#e879f9', '#7dd3fc'];
  for (let i = 0; i < 80; i++) {
    match.confetti.push({
      x: match.rng.between(PITCH_LEFT, PITCH_RIGHT),
      y: match.rng.between(PITCH_TOP - 20, PITCH_TOP + 130),
      vx: match.rng.between(-20, 20),
      vy: match.rng.between(24, 60),
      life: match.rng.between(1.8, 3),
      color: colors[i % colors.length],
      size: match.rng.between(3, 5.5),
      spin: match.rng.between(0, 6.28),
    });
  }
  match.stats[0].shots = 10;
  match.stats[0].onTarget = 6;
  match.stats[1].shots = 6;
  match.recentPossession = [17, 8];
}

// End: the full-time screen over the pitch, with the complete stat line.
function stageFullTimeScreen(match) {
  match.attackDirection = [-1, 1];
  setSceneClock(match, 2, 5400, [3, 1]);
  match.state = 'fulltime';
  placeBallAt(match.ball, CENTER_X, CENTER_Y);
  const placed = new Set();
  placeRestAtAnchors(match, placed);
  match.stats[0] = { shots: 11, onTarget: 6, possessionSeconds: 54, passes: 38, tackles: 9, corners: 5 };
  match.stats[1] = { shots: 6, onTarget: 2, possessionSeconds: 46, passes: 29, tackles: 7, corners: 2 };
  match.playerOfMatch = 'Jude (LAN) — 2 goals';
  match.crowdExcitement = 0.9;
  match.banner.timer = 0;
  match.commentary.timer = 0;
}

export function stageShotScene(match, shotName) {
  if (shotName === 'cover') stageCoverSaveMoment(match);
  else if (shotName === 'play') stageCornerHeaderContest(match);
  else if (shotName === 'goal') stageGoalCelebration(match);
  else if (shotName === 'end') stageFullTimeScreen(match);
  for (const player of match.players) {
    player.runPhase = player.slot * 1.3 + player.team * 0.6;
  }
  return match;
}
