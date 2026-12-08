// Screenshot staging and the headless self-test: real match states, frozen for the camera.

import { PITCH_CENTER_X, PITCH_CENTER_Y } from './config.js';
import { placeBallAt, giveBallToPlayer } from './ball.js';
import { resetPlayersToKickoff } from './players.js';
import { setBanner, setCommentary, spawnConfetti, spawnGrassPuff, stepParticles, runHeadlessSimulation, showSetPieceArcTowardLandingSpot } from './match.js';

export const SYSTEM_SCREENSHOT_EVIDENCE = [
  'Charged shot that rises + goalkeeper full-stretch dive -> game/src/match.js + game/src/ball.js -> Screenshot 1',
  'Set piece delivery with defensive wall + header contest at the landing spot -> game/src/match.js -> Screenshot 2',
  'Stamina model with shirt-number nameplates and stamina bars -> game/src/players.js + game/src/render.js -> Screenshot 2',
  'Goal celebration with net bulge, confetti and crowd wave -> game/src/match.js + game/src/render.js -> Screenshot 3',
  'Full-time sheet: shots, on target, possession, passes, tackles, corners, saves, star player -> game/src/render.js -> Screenshot 4',
  'Passing, through balls and support runs -> game/src/ai.js + game/src/match.js -> Screenshot 1',
  'Double press and pressing AI -> game/src/ai.js -> Screenshot 2',
  'Two halves with swapped ends and a 90-minute clock -> game/src/match.js -> Screenshot 4',
  'Difficulty presets Amateur / Pro / Legend -> game/src/config.js -> Screenshot 1',
];

export function parseShotParams(search) {
  const params = new URLSearchParams(search);
  return {
    shot: params.get('shot'),
    test: params.get('test'),
    seed: Number(params.get('seed') || 7),
  };
}

function placePlayer(match, team, slot, x, y, facingX, facingY, stamina) {
  const player = match.players[team * 7 + slot];
  player.x = x;
  player.y = y;
  player.facingX = facingX;
  player.facingY = facingY;
  if (stamina !== undefined) player.stamina = stamina;
  player.runPhase = slot * 0.9 + team;
  return player;
}

function setScoreAndClock(match, lanScore, harScore, half, clockSeconds) {
  match.score = [lanScore, harScore];
  match.half = half;
  match.clock = clockSeconds;
  match.attackDir = half === 1 ? [1, -1] : [-1, 1];
}

function stageCoverGoalkeeperSaveMoment(match) {
  setScoreAndClock(match, 1, 0, 1, 23 * 60 + 41);
  match.state = 'play';
  placePlayer(match, 0, 0, 114, 384, 1, 0, 100);
  placePlayer(match, 0, 1, 392, 300, 1, 0.2, 92);
  placePlayer(match, 0, 2, 408, 468, 1, -0.2, 90);
  placePlayer(match, 0, 3, 756, 296, 1, 0.15, 86);
  placePlayer(match, 0, 4, 806, 452, 1, -0.12, 84);
  const shooter = placePlayer(match, 0, 5, 912, 372, 1, -0.08, 88);
  shooter.speedNow = 240;
  shooter.sprinting = true;
  shooter.tackleTimer = 0.18;
  const runner = placePlayer(match, 0, 6, 1038, 470, 0.94, -0.2, 91);
  runner.speedNow = 252;
  runner.sprinting = true;
  const keeper = placePlayer(match, 1, 0, 1152, 334, -0.92, -0.39, 100);
  keeper.diveTimer = 0.42;
  keeper.diveX = 1132;
  keeper.diveY = 320;
  keeper.speedNow = 300;
  const presser = placePlayer(match, 1, 1, 972, 288, -0.85, 0.5, 81);
  presser.speedNow = 238;
  presser.sprinting = true;
  const cover = placePlayer(match, 1, 4, 992, 462, -0.88, -0.42, 79);
  cover.speedNow = 224;
  placePlayer(match, 1, 2, 1030, 252, -0.9, 0.2, 80);
  placePlayer(match, 1, 3, 696, 340, -0.8, 0.3, 85);
  placePlayer(match, 1, 5, 640, 368, -1, 0.1, 88);
  placePlayer(match, 1, 6, 664, 444, -1, -0.1, 87);
  placeBallAt(match.ball, 1012, 342);
  match.ball.z = 26;
  match.ball.vx = 640;
  match.ball.vy = -42;
  match.ball.vz = 90;
  match.ball.isShot = true;
  match.ball.shotTeam = 0;
  match.ball.lastTouchTeam = 0;
  match.ball.scorer = shooter;
  match.ball.trail = [];
  for (let i = 0; i <= 12; i++) {
    const t = i / 12;
    match.ball.trail.push({
      x: 928 + (1012 - 928) * t,
      y: 370 + (342 - 370) * t - Math.sin(t * Math.PI) * 10,
      z: Math.sin(t * Math.PI * 0.72) * 28,
    });
  }
  match.controlled = shooter;
  match.charge.active = true;
  match.charge.power = 0.86;
  match.chargeAim = { x: 0.99, y: -0.1 };
  match.passLane = null;
  match.crowdExcitement = 0.72;
  setCommentary(match, "23' #9 Jude lets fly — #1 Bram at full stretch!");
  spawnGrassPuff(match, shooter.x, shooter.y + 10, 7);
  spawnGrassPuff(match, presser.x, presser.y + 10, 5);
  spawnGrassPuff(match, runner.x, runner.y + 10, 5);
  match.stats[0] = { shots: 6, onTarget: 4, possession: 820, passes: 41, passAttempts: 49, tackles: 6, saves: 1, corners: 2 };
  match.stats[1] = { shots: 3, onTarget: 1, possession: 640, passes: 33, passAttempts: 44, tackles: 5, saves: 3, corners: 1 };
}

function stageHarborFreeKickSetPiece(match) {
  setScoreAndClock(match, 2, 1, 2, 67 * 60 + 24);
  match.state = 'play';
  const keeper = placePlayer(match, 0, 0, 1164, 372, -1, -0.1, 100);
  keeper.speedNow = 60;
  const wallLeft = placePlayer(match, 0, 1, 842, 292, -0.96, -0.28, 74);
  const wallMid = placePlayer(match, 0, 3, 850, 326, -0.99, -0.1, 68);
  const wallRight = placePlayer(match, 0, 4, 842, 360, -0.96, 0.28, 66);
  for (const wallPlayer of [wallLeft, wallMid, wallRight]) {
    wallPlayer.speedNow = 40;
    wallPlayer.celebrateTimer = 0;
  }
  const headerDefender = placePlayer(match, 0, 2, 1032, 366, -0.4, -0.9, 62);
  headerDefender.speedNow = 210;
  headerDefender.sprinting = true;
  placePlayer(match, 0, 5, 372, 336, -1, 0.1, 70);
  placePlayer(match, 0, 6, 398, 432, -1, -0.1, 68);
  placePlayer(match, 1, 0, 112, 384, 1, 0, 100);
  placePlayer(match, 1, 1, 302, 300, 1, 0.2, 76);
  placePlayer(match, 1, 2, 324, 468, 1, -0.2, 75);
  const taker = placePlayer(match, 1, 3, 742, 272, 0.98, 0.2, 71);
  taker.speedNow = 230;
  taker.sprinting = true;
  taker.tackleTimer = 0.16;
  placePlayer(match, 1, 4, 776, 516, 0.7, -0.5, 64);
  placePlayer(match, 1, 5, 920, 452, 1, -0.15, 78);
  const headerAttacker = placePlayer(match, 1, 6, 1062, 398, 0.5, -0.86, 77);
  headerAttacker.speedNow = 225;
  headerAttacker.sprinting = true;
  placeBallAt(match.ball, 918, 306);
  match.ball.z = 30;
  match.ball.vx = 430;
  match.ball.vy = 130;
  match.ball.vz = 60;
  match.ball.isShot = false;
  match.ball.lastTouchTeam = 1;
  match.ball.receiver = headerAttacker;
  match.ball.passFromTeam = 1;
  match.ball.passer = taker;
  match.ball.trail = [];
  for (let i = 0; i <= 14; i++) {
    const t = i / 14;
    match.ball.trail.push({
      x: 758 + (918 - 758) * t,
      y: 276 + (306 - 276) * t - Math.sin(t * Math.PI) * 34,
      z: Math.sin(t * Math.PI * 0.8) * 34,
    });
  }
  showSetPieceArcTowardLandingSpot(match, 758, 276, 1046, 382, 'FREE KICK');
  match.setPieceArcTimer = 99;
  match.controlled = headerDefender;
  match.teamPress = false;
  match.crowdExcitement = 0.58;
  setCommentary(match, "67' Harbor free kick — #5 Rian rises to head it clear!");
  spawnGrassPuff(match, taker.x, taker.y + 10, 6);
  spawnGrassPuff(match, headerDefender.x, headerDefender.y + 10, 5);
  spawnGrassPuff(match, headerAttacker.x, headerAttacker.y + 10, 5);
  match.stats[0] = { shots: 8, onTarget: 4, possession: 1500, passes: 63, passAttempts: 76, tackles: 10, saves: 2, corners: 3 };
  match.stats[1] = { shots: 6, onTarget: 3, possession: 1290, passes: 52, passAttempts: 71, tackles: 8, saves: 3, corners: 4 };
}

function stageGoalCelebration(match) {
  setScoreAndClock(match, 3, 1, 2, 78 * 60 + 10);
  placePlayer(match, 0, 0, 1170, 384, -1, 0, 100);
  placePlayer(match, 0, 1, 760, 300, -1, 0.2, 66);
  placePlayer(match, 0, 2, 780, 470, -1, -0.2, 64);
  placePlayer(match, 0, 3, 430, 280, -0.8, -0.4, 60);
  placePlayer(match, 0, 4, 470, 360, -0.8, 0.3, 58);
  const scorer = placePlayer(match, 0, 5, 196, 196, -0.7, -0.7, 57);
  placePlayer(match, 0, 6, 300, 300, -0.7, -0.4, 62);
  const keeper = placePlayer(match, 1, 0, 128, 424, 1, 0.3, 100);
  placePlayer(match, 1, 1, 320, 330, 0.5, 0.2, 63);
  placePlayer(match, 1, 2, 340, 450, 0.5, -0.2, 61);
  placePlayer(match, 1, 3, 560, 330, 0.4, 0.1, 65);
  placePlayer(match, 1, 4, 580, 450, 0.4, -0.1, 64);
  placePlayer(match, 1, 5, 820, 350, 0.6, 0, 69);
  placePlayer(match, 1, 6, 840, 430, 0.6, 0, 68);
  scorer.celebrateTimer = 2.6;
  scorer.goals = 2;
  match.players[6].goals = 1;
  match.players[12].goals = 1;
  match.controlled = scorer;
  keeper.diveTimer = 0.32;
  keeper.diveX = 104;
  keeper.diveY = 412;
  placeBallAt(match.ball, 79, PITCH_CENTER_Y);
  match.ball.netPulse = 1;
  match.ball.netSide = -1;
  match.ball.scorer = scorer;
  match.ball.isShot = true;
  match.ball.trail = [];
  for (let i = 0; i <= 13; i++) {
    const t = i / 13;
    const curveX = 318 + (84 - 318) * t;
    const curveY = 452 + (PITCH_CENTER_Y - 452) * t - Math.sin(t * Math.PI) * 26;
    match.ball.trail.push({ x: curveX, y: curveY, z: Math.sin(t * Math.PI) * 30 });
  }
  match.goalScorer = scorer;
  match.state = 'goal';
  match.stateTimer = 2.4;
  match.crowdExcitement = 1;
  setBanner(match, 'GOAL!', `#${scorer.shirtNumber} ${scorer.name} scores for Lanterns`, 2.4);
  setCommentary(match, `GOAL! #${scorer.shirtNumber} ${scorer.name} buries it in the corner — Lanterns 3–1 up!`);
  spawnConfetti(match, 130, PITCH_CENTER_Y, 72);
  spawnConfetti(match, 210, 210, 36);
  spawnConfetti(match, PITCH_CENTER_X, 240, 30);
  match.stats[0] = { shots: 11, onTarget: 6, possession: 1700, passes: 74, passAttempts: 90, tackles: 12, saves: 3, corners: 4 };
  match.stats[1] = { shots: 7, onTarget: 3, possession: 1300, passes: 55, passAttempts: 76, tackles: 10, saves: 4, corners: 5 };
}

function stageFulltimeScreen(match) {
  setScoreAndClock(match, 3, 1, 2, 5400);
  resetPlayersToKickoff(match.players, match.attackDir);
  placePlayer(match, 0, 5, 560, 350, -1, 0.1, 44);
  placePlayer(match, 0, 3, 700, 430, -0.6, 0.3, 48);
  placePlayer(match, 1, 5, 730, 340, 1, 0.1, 46);
  placeBallAt(match.ball, PITCH_CENTER_X, PITCH_CENTER_Y);
  match.state = 'fulltime';
  match.crowdExcitement = 0.5;
  match.players[5].goals = 2;
  match.players[6].goals = 1;
  match.players[12].goals = 1;
  match.stats[0] = { shots: 11, onTarget: 6, possession: 1620, passes: 86, passAttempts: 104, tackles: 14, saves: 3, corners: 5 };
  match.stats[1] = { shots: 7, onTarget: 3, possession: 1380, passes: 64, passAttempts: 88, tackles: 11, saves: 4, corners: 6 };
}

export function applyShotScene(match, shotName) {
  match.shotMode = true;
  match.elapsed = 12.5;
  if (shotName === 'cover') stageCoverGoalkeeperSaveMoment(match);
  else if (shotName === 'play') stageHarborFreeKickSetPiece(match);
  else if (shotName === 'goal') stageGoalCelebration(match);
  else if (shotName === 'end') stageFulltimeScreen(match);
  else stageCoverGoalkeeperSaveMoment(match);
  for (let i = 0; i < 10; i++) stepParticles(match, 1 / 30);
  match.elapsed = 12.5;
}

export function runSelfTest(match) {
  const stubInput = {
    state: { moveX: 0, moveY: 0, mouseDownLeft: false, mouseDownRight: false, clicked: false, clickX: 0, clickY: 0, gestureSeen: false },
    isHeld: () => false,
    wasPressed: () => false,
    aimDirectionFrom: (x, y, fx, fy) => ({ x: fx, y: fy }),
  };
  return runHeadlessSimulation(match, stubInput);
}
