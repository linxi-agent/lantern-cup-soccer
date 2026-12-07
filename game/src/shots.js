// Screenshot staging and the headless self-test: real match states, frozen for the camera.

import { PITCH_CENTER_X, PITCH_CENTER_Y } from './config.js';
import { placeBallAt, giveBallToPlayer } from './ball.js';
import { resetPlayersToKickoff } from './players.js';
import { setBanner, spawnConfetti, stepParticles, runHeadlessSimulation } from './match.js';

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
  placePlayer(match, 0, 0, 112, 384, 1, 0, 100);
  placePlayer(match, 0, 1, 300, 288, 1, 0.2, 92);
  placePlayer(match, 0, 2, 322, 480, 1, -0.2, 90);
  placePlayer(match, 0, 3, 522, 298, 1, 0.1, 86);
  placePlayer(match, 0, 4, 562, 472, 1, -0.1, 84);
  const scorer = placePlayer(match, 0, 5, 882, 358, 1, 0.12, 88);
  placePlayer(match, 0, 6, 952, 296, 0.92, -0.3, 90);
  placePlayer(match, 1, 0, 1170, 394, -1, 0, 100);
  placePlayer(match, 1, 1, 932, 342, -0.92, 0.25, 82);
  placePlayer(match, 1, 2, 984, 434, -0.9, -0.2, 80);
  placePlayer(match, 1, 3, 702, 298, -0.8, 0.3, 85);
  placePlayer(match, 1, 4, 724, 472, -0.8, -0.3, 83);
  placePlayer(match, 1, 5, 518, 348, -1, 0.1, 88);
  placePlayer(match, 1, 6, 542, 424, -1, -0.1, 87);
  giveBallToPlayer(match.ball, scorer);
  match.controlled = scorer;
  match.charge.active = true;
  match.charge.power = 0.55;
  match.chargeAim = { x: 0.97, y: 0.1 };
  match.crowdExcitement = 0.35;
  match.stats[0].shots = 5;
  match.stats[0].onTarget = 3;
  match.stats[1].shots = 3;
  match.stats[1].onTarget = 1;
}

function stageMidfieldPress(match) {
  setScoreAndClock(match, 2, 1, 2, 67 * 60 + 24);
  match.state = 'play';
  placePlayer(match, 0, 0, 1170, 384, -1, 0, 100);
  placePlayer(match, 0, 1, 1010, 300, -1, 0.2, 74);
  placePlayer(match, 0, 2, 1024, 468, -1, -0.2, 72);
  const presser = placePlayer(match, 0, 3, 598, 342, 0.82, 0.42, 62);
  placePlayer(match, 0, 4, 558, 444, 0.7, -0.5, 66);
  placePlayer(match, 0, 5, 362, 348, -1, 0.1, 70);
  placePlayer(match, 0, 6, 384, 424, -1, -0.1, 68);
  placePlayer(match, 1, 0, 112, 384, 1, 0, 100);
  placePlayer(match, 1, 1, 296, 298, 1, 0.2, 76);
  placePlayer(match, 1, 2, 318, 472, 1, -0.2, 75);
  const carrier = placePlayer(match, 1, 3, 646, 372, 1, 0.08, 71);
  placePlayer(match, 1, 4, 762, 452, 1, -0.2, 73);
  placePlayer(match, 1, 5, 904, 338, 1, 0.1, 78);
  placePlayer(match, 1, 6, 924, 432, 1, -0.1, 77);
  giveBallToPlayer(match.ball, carrier);
  match.controlled = presser;
  match.teamPress = true;
  match.crowdExcitement = 0.28;
  match.stats[0].shots = 8;
  match.stats[0].onTarget = 4;
  match.stats[1].shots = 6;
  match.stats[1].onTarget = 3;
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
  match.controlled = scorer;
  keeper.diveTimer = 0.32;
  keeper.diveX = 104;
  keeper.diveY = 412;
  placeBallAt(match.ball, 79, PITCH_CENTER_Y);
  match.ball.netPulse = 1;
  match.ball.netSide = -1;
  match.ball.scorer = scorer;
  match.goalScorer = scorer;
  match.state = 'goal';
  match.stateTimer = 2.4;
  match.crowdExcitement = 1;
  setBanner(match, 'GOAL!', `${scorer.name} scores for Lanterns`, 2.4);
  spawnConfetti(match, 130, PITCH_CENTER_Y, 72);
  spawnConfetti(match, 210, 210, 36);
  spawnConfetti(match, PITCH_CENTER_X, 240, 30);
  match.stats[0].shots = 11;
  match.stats[0].onTarget = 6;
  match.stats[1].shots = 7;
  match.stats[1].onTarget = 3;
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
  match.stats[0] = { shots: 11, onTarget: 6, possession: 1620, passes: 86, tackles: 14 };
  match.stats[1] = { shots: 7, onTarget: 3, possession: 1380, passes: 64, tackles: 11 };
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
