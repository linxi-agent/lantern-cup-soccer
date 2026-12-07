// Screenshot staging and the headless self-test: real match states, frozen for the camera.

import { PITCH_CENTER_X, PITCH_CENTER_Y } from './config.js';
import { placeBallAt, giveBallToPlayer } from './ball.js';
import { resetPlayersToKickoff } from './players.js';
import { setBanner, setCommentary, spawnConfetti, spawnGrassPuff, stepParticles, runHeadlessSimulation } from './match.js';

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

function stageCoverAttack(match) {
  setScoreAndClock(match, 1, 0, 1, 23 * 60 + 41);
  match.state = 'play';
  placePlayer(match, 0, 0, 114, 384, 1, 0, 100);
  placePlayer(match, 0, 1, 392, 300, 1, 0.2, 92);
  placePlayer(match, 0, 2, 408, 468, 1, -0.2, 90);
  placePlayer(match, 0, 3, 756, 296, 1, 0.15, 86);
  placePlayer(match, 0, 4, 806, 452, 1, -0.12, 84);
  const scorer = placePlayer(match, 0, 5, 898, 364, 1, 0.1, 88);
  const runner = placePlayer(match, 0, 6, 1002, 292, 0.94, -0.34, 91);
  runner.speedNow = 262;
  runner.sprinting = true;
  placePlayer(match, 1, 0, 1162, 378, -1, 0.06, 100);
  const presser = placePlayer(match, 1, 1, 946, 320, -0.85, 0.5, 81);
  presser.speedNow = 238;
  presser.sprinting = true;
  const cover = placePlayer(match, 1, 4, 968, 416, -0.88, -0.42, 79);
  cover.speedNow = 224;
  placePlayer(match, 1, 2, 1022, 474, -0.9, -0.2, 80);
  placePlayer(match, 1, 3, 696, 340, -0.8, 0.3, 85);
  placePlayer(match, 1, 5, 640, 368, -1, 0.1, 88);
  placePlayer(match, 1, 6, 664, 444, -1, -0.1, 87);
  giveBallToPlayer(match.ball, scorer);
  match.controlled = scorer;
  match.charge.active = true;
  match.charge.power = 0.62;
  match.chargeAim = { x: 0.99, y: -0.07 };
  match.passLane = {
    x1: match.ball.x, y1: match.ball.y,
    x2: 1072, y2: 312,
    receiverName: runner.name,
  };
  match.crowdExcitement = 0.42;
  setCommentary(match, 'Jude shapes to shoot — two Harbor shirts closing in, Silas darting beyond!');
  spawnGrassPuff(match, presser.x, presser.y + 10, 6);
  spawnGrassPuff(match, cover.x, cover.y + 10, 5);
  spawnGrassPuff(match, runner.x, runner.y + 10, 5);
  match.stats[0] = { shots: 5, onTarget: 3, possession: 820, passes: 41, passAttempts: 49, tackles: 6, saves: 1 };
  match.stats[1] = { shots: 3, onTarget: 1, possession: 640, passes: 33, passAttempts: 44, tackles: 5, saves: 2 };
}

function stageMidfieldPress(match) {
  setScoreAndClock(match, 2, 1, 2, 67 * 60 + 24);
  match.state = 'play';
  placePlayer(match, 0, 0, 1170, 384, -1, 0, 100);
  placePlayer(match, 0, 1, 986, 296, -1, 0.2, 74);
  placePlayer(match, 0, 2, 1008, 458, -1, -0.2, 72);
  const presser = placePlayer(match, 0, 3, 594, 546, 0.62, 0.78, 62);
  presser.speedNow = 244;
  presser.sprinting = true;
  const cover = placePlayer(match, 0, 4, 718, 544, -0.42, 0.9, 58);
  cover.speedNow = 218;
  placePlayer(match, 0, 5, 372, 336, -1, 0.1, 70);
  placePlayer(match, 0, 6, 398, 432, -1, -0.1, 68);
  placePlayer(match, 1, 0, 112, 384, 1, 0, 100);
  placePlayer(match, 1, 1, 302, 300, 1, 0.2, 76);
  placePlayer(match, 1, 2, 324, 468, 1, -0.2, 75);
  const carrier = placePlayer(match, 1, 3, 654, 600, 0.18, -0.98, 16);
  placePlayer(match, 1, 4, 776, 516, 0.7, -0.5, 44);
  placePlayer(match, 1, 5, 892, 392, 1, 0.1, 78);
  placePlayer(match, 1, 6, 918, 462, 1, -0.1, 77);
  giveBallToPlayer(match.ball, carrier);
  match.controlled = presser;
  match.teamPress = true;
  match.crowdExcitement = 0.34;
  setCommentary(match, 'Trapped against the touchline — the double-team closes the trap on a tiring Hugo!');
  spawnGrassPuff(match, presser.x, presser.y + 10, 6);
  spawnGrassPuff(match, cover.x, cover.y + 10, 5);
  spawnGrassPuff(match, carrier.x, carrier.y + 10, 4);
  match.stats[0] = { shots: 8, onTarget: 4, possession: 1500, passes: 63, passAttempts: 76, tackles: 10, saves: 2 };
  match.stats[1] = { shots: 6, onTarget: 3, possession: 1290, passes: 52, passAttempts: 71, tackles: 8, saves: 3 };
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
  setBanner(match, 'GOAL!', `${scorer.name} scores for Lanterns`, 2.4);
  setCommentary(match, `GOAL! ${scorer.name} buries it in the corner — Lanterns 3–1 up!`);
  spawnConfetti(match, 130, PITCH_CENTER_Y, 72);
  spawnConfetti(match, 210, 210, 36);
  spawnConfetti(match, PITCH_CENTER_X, 240, 30);
  match.stats[0] = { shots: 11, onTarget: 6, possession: 1700, passes: 74, passAttempts: 90, tackles: 12, saves: 3 };
  match.stats[1] = { shots: 7, onTarget: 3, possession: 1300, passes: 55, passAttempts: 76, tackles: 10, saves: 4 };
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
  match.stats[0] = { shots: 11, onTarget: 6, possession: 1620, passes: 86, passAttempts: 104, tackles: 14, saves: 3 };
  match.stats[1] = { shots: 7, onTarget: 3, possession: 1380, passes: 64, passAttempts: 88, tackles: 11, saves: 4 };
}

export function applyShotScene(match, shotName) {
  match.shotMode = true;
  match.elapsed = 12.5;
  if (shotName === 'cover') stageCoverAttack(match);
  else if (shotName === 'play') stageMidfieldPress(match);
  else if (shotName === 'goal') stageGoalCelebration(match);
  else if (shotName === 'end') stageFulltimeScreen(match);
  else stageCoverAttack(match);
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
