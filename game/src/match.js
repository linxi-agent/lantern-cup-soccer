// Match orchestration: clock, kickoffs, goals, set pieces, tackles, saves and stats.

import {
  PITCH_LEFT, PITCH_RIGHT, PITCH_TOP, PITCH_BOTTOM, PITCH_CENTER_X, PITCH_CENTER_Y,
  GOAL_MOUTH_HALF, DIFFICULTIES, MATCH_LENGTHS, TEAMS,
  clampValue, normalizeVector, distanceBetween,
} from './config.js';
import { createSeededRandom } from './random.js';
import {
  createTeamPlayers, resetPlayersToKickoff, movePlayerToward, movePlayerWithInput,
  updatePlayerStamina, separateOverlappingPlayers, nearestPlayerToPoint, staminaShotFactor,
} from './players.js';
import {
  createBall, placeBallAt, giveBallToPlayer, kickBallToward, dribbleBallWithOwner,
  stepLooseBall, checkBallCrossedGoalLine, checkBallOutOfBounds, trapLooseBall, ballSpeed,
} from './ball.js';
import {
  attackingGoalX, computeAiMoveTarget, choosePassReceiver, predictBallCrossingY,
} from './ai.js';
import {
  playKickSound, playPostSound, playWhistleSound, playTackleSound, playSaveSound,
  playGoalSound, playClickSound, swellCrowd,
} from './audio.js';

export const TITLE_LAYOUT = {
  difficultyRowY: 332,
  lengthRowY: 384,
  startButtonY: 472,
  rowHeight: 44,
  startHeight: 56,
};

export function formatMatchClock(totalSeconds) {
  const clamped = clampValue(Math.floor(totalSeconds), 0, 5400);
  const minutes = Math.floor(clamped / 60);
  const seconds = clamped % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

function freshStats() {
  return { shots: 0, onTarget: 0, possession: 0, passes: 0, passAttempts: 0, tackles: 0, saves: 0, corners: 0 };
}

export function recordCornerAwardedForTeam(match, teamId) {
  match.stats[teamId].corners += 1;
}

export function showSetPieceArcTowardLandingSpot(match, fromX, fromY, landingX, landingY, label) {
  match.setPieceArc = { x1: fromX, y1: fromY, x2: landingX, y2: landingY, label };
  match.setPieceArcTimer = 2.2;
}

export function createMatch(settings) {
  const difficultyIndex = settings.difficultyIndex ?? 1;
  const lengthIndex = settings.lengthIndex ?? 1;
  const match = {
    players: [...createTeamPlayers(0, 1), ...createTeamPlayers(1, -1)],
    ball: createBall(),
    score: [0, 0],
    stats: [freshStats(), freshStats()],
    half: 1,
    clock: 0,
    state: 'title',
    stateTimer: 0,
    attackDir: [1, -1],
    playerTeam: 0,
    controlled: null,
    charge: { active: false, power: 0 },
    banner: { text: '', sub: '', timer: 0 },
    setpiece: null,
    difficulty: DIFFICULTIES[difficultyIndex],
    difficultyIndex,
    lengthIndex,
    realSeconds: MATCH_LENGTHS[lengthIndex].realSeconds,
    demoMode: Boolean(settings.demoMode),
    rng: createSeededRandom(settings.seed ?? 7),
    seed: settings.seed ?? 7,
    elapsed: 0,
    stepCount: 0,
    frameDt: 1 / 60,
    particles: [],
    crowdExcitement: 0,
    crowdDip: 0,
    goalScorer: null,
    kickoffTeam: 0,
    teamPress: false,
    commentary: 'Welcome to the Lantern Cup — a floodlit 7-a-side night.',
    passLane: null,
    setPieceArc: null,
    setPieceArcTimer: 0,
    paused: false,
    lastPossessionTeam: -1,
    prevMouseLeft: false,
    prevMouseRight: false,
    titleRow: 0,
    shotMode: false,
  };
  match.controlled = match.players[3];
  placeBallAt(match.ball, PITCH_CENTER_X, PITCH_CENTER_Y);
  return match;
}

export function setBanner(match, text, sub, seconds) {
  match.banner.text = text;
  match.banner.sub = sub || '';
  match.banner.timer = seconds;
}

export function setCommentary(match, text) {
  match.commentary = text;
}

export function updatePassLanePreview(match) {
  const ball = match.ball;
  const owner = ball.owner;
  if (match.demoMode || !owner || owner.team !== match.playerTeam || owner !== match.controlled) {
    match.passLane = null;
    return;
  }
  const choice = choosePassReceiver(match, owner, { x: owner.facingX, y: owner.facingY }, true);
  if (!choice) {
    match.passLane = null;
    return;
  }
  match.passLane = {
    x1: ball.x, y1: ball.y,
    x2: choice.targetX, y2: choice.targetY,
    receiverName: choice.receiver.name,
  };
}

export function spawnGrassPuff(match, x, y, count = 5) {
  for (let i = 0; i < count; i++) {
    match.particles.push({
      x, y, vx: match.rng.randomBetween(-40, 40), vy: match.rng.randomBetween(-70, -15),
      life: match.rng.randomBetween(0.3, 0.6), maxLife: 0.6, kind: 'grass', size: match.rng.randomBetween(2, 4),
    });
  }
}

export function spawnConfetti(match, x, y, count = 42) {
  const colors = ['#17b8a6', '#f2a81d', '#f4f1e6', '#e5488c', '#ffd94d'];
  for (let i = 0; i < count; i++) {
    match.particles.push({
      x: x + match.rng.randomBetween(-30, 30), y: y + match.rng.randomBetween(-14, 14),
      vx: match.rng.randomBetween(-160, 160), vy: match.rng.randomBetween(-260, -60),
      life: match.rng.randomBetween(1.2, 2.4), maxLife: 2.4, kind: 'confetti',
      size: match.rng.randomBetween(4, 7.5), color: colors[i % colors.length],
      spin: match.rng.randomBetween(0, 6.28),
    });
  }
}

export function stepParticles(match, dt) {
  for (const particle of match.particles) {
    particle.life -= dt;
    if (particle.kind === 'confetti') {
      particle.vy += 320 * dt;
      particle.vx *= 1 - 0.7 * dt;
      particle.spin += dt * 6;
    } else {
      particle.vy += 190 * dt;
    }
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
  }
  match.particles = match.particles.filter((particle) => particle.life > 0);
}

export function setupKickoff(match, kickoffTeam, bannerText) {
  resetPlayersToKickoff(match.players, match.attackDir);
  placeBallAt(match.ball, PITCH_CENTER_X, PITCH_CENTER_Y);
  match.kickoffTeam = kickoffTeam;
  const taker = match.players[kickoffTeam * 7 + 5];
  taker.x = PITCH_CENTER_X - match.attackDir[kickoffTeam] * 14;
  taker.y = PITCH_CENTER_Y;
  const partner = match.players[kickoffTeam * 7 + 6];
  partner.x = PITCH_CENTER_X - match.attackDir[kickoffTeam] * 26;
  partner.y = PITCH_CENTER_Y + 34;
  match.state = 'kickoff';
  match.stateTimer = 1.15;
  match.charge.active = false;
  match.charge.power = 0;
  match.passLane = null;
  setBanner(match, bannerText, `${TEAMS[kickoffTeam].name} to kick off`, 1.15);
  setCommentary(match, `Kick-off — ${TEAMS[kickoffTeam].name} get us under way under the lights.`);
}

export function startMatchFromTitle(match) {
  match.score = [0, 0];
  match.stats = [freshStats(), freshStats()];
  match.half = 1;
  match.clock = 0;
  match.attackDir = [1, -1];
  for (const player of match.players) {
    player.stamina = 100;
    player.goals = 0;
  }
  setupKickoff(match, 0, 'KICK OFF');
}

export function restartMatch(match) {
  const fresh = createMatch({
    difficultyIndex: match.difficultyIndex,
    lengthIndex: match.lengthIndex,
    seed: match.seed + 1,
    demoMode: match.demoMode,
  });
  Object.assign(match, fresh);
  startMatchFromTitle(match);
}

export function returnToTitle(match) {
  const fresh = createMatch({
    difficultyIndex: match.difficultyIndex,
    lengthIndex: match.lengthIndex,
    seed: match.seed,
    demoMode: match.demoMode,
  });
  Object.assign(match, fresh);
}

export function updateTitle(match, input) {
  match.elapsed += match.frameDt;
  stepParticles(match, match.frameDt);
  if (input.wasPressed('menuUp') || input.wasPressed('menuDown')) {
    match.titleRow = match.titleRow === 0 ? 1 : 0;
    playClickSound();
  }
  const change = (input.wasPressed('menuRight') ? 1 : 0) - (input.wasPressed('menuLeft') ? 1 : 0);
  if (change !== 0) {
    if (match.titleRow === 0) {
      match.difficultyIndex = (match.difficultyIndex + change + DIFFICULTIES.length) % DIFFICULTIES.length;
      match.difficulty = DIFFICULTIES[match.difficultyIndex];
    } else {
      match.lengthIndex = (match.lengthIndex + change + MATCH_LENGTHS.length) % MATCH_LENGTHS.length;
      match.realSeconds = MATCH_LENGTHS[match.lengthIndex].realSeconds;
    }
    playClickSound();
  }
  if (input.state.clicked) {
    const y = input.state.clickY;
    if (y >= TITLE_LAYOUT.difficultyRowY && y < TITLE_LAYOUT.difficultyRowY + TITLE_LAYOUT.rowHeight) {
      match.difficultyIndex = (match.difficultyIndex + 1) % DIFFICULTIES.length;
      match.difficulty = DIFFICULTIES[match.difficultyIndex];
      playClickSound();
      return;
    }
    if (y >= TITLE_LAYOUT.lengthRowY && y < TITLE_LAYOUT.lengthRowY + TITLE_LAYOUT.rowHeight) {
      match.lengthIndex = (match.lengthIndex + 1) % MATCH_LENGTHS.length;
      match.realSeconds = MATCH_LENGTHS[match.lengthIndex].realSeconds;
      playClickSound();
      return;
    }
  }
  if (input.wasPressed('confirm') || input.state.clicked) {
    playClickSound();
    startMatchFromTitle(match);
  }
}

function executePass(match, passer, choice, throughBall) {
  const distance = distanceBetween(match.ball.x, match.ball.y, choice.targetX, choice.targetY);
  const speed = clampValue(distance * 2.05, 270, 660);
  kickBallToward(match.ball, passer, choice.targetX, choice.targetY, speed, throughBall ? 30 : 0);
  match.ball.receiver = choice.receiver;
  match.ball.passFromTeam = passer.team;
  match.ball.passer = passer;
  match.ball.isShot = false;
  match.stats[passer.team].passAttempts += 1;
  if (throughBall) setCommentary(match, `${passer.name} threads it through for ${choice.receiver.name}!`);
  playKickSound(0.35);
  spawnGrassPuff(match, match.ball.x, match.ball.y, 3);
}

function executeShoot(match, shooter, targetX, targetY, charge) {
  const volley = match.ball.z > 10;
  const speed = (405 + 505 * charge) * staminaShotFactor(shooter) * (volley ? 1.22 : 1);
  const lift = (24 + 330 * Math.pow(charge, 1.6)) * (volley ? 0.65 : 1);
  kickBallToward(match.ball, shooter, targetX, targetY, speed, lift);
  match.ball.isShot = true;
  match.ball.countedOnTarget = false;
  match.ball.shotTeam = shooter.team;
  match.ball.scorer = shooter;
  match.ball.receiver = null;
  match.stats[shooter.team].shots += 1;
  setCommentary(match, `${shooter.name} lets fly for ${TEAMS[shooter.team].name}!`);
  const keeper = match.players.find((player) => player.team !== shooter.team && player.role === 'GK');
  if (keeper) keeper.reactionTimer = 0;
  playKickSound(0.55 + charge * 0.45);
  spawnGrassPuff(match, match.ball.x, match.ball.y, 6);
}

function executePlayerPass(match, input, throughBall) {
  const passer = match.controlled;
  if (!passer || match.ball.owner !== passer) return;
  const aim = input.aimDirectionFrom(passer.x, passer.y, passer.facingX, passer.facingY);
  const choice = choosePassReceiver(match, passer, aim, throughBall);
  if (choice) executePass(match, passer, choice, throughBall);
}

function executePlayerShoot(match, input, charge) {
  const shooter = match.controlled;
  if (!shooter || match.ball.owner !== shooter) return;
  const aim = input.aimDirectionFrom(match.ball.x, match.ball.y, shooter.facingX, shooter.facingY);
  const attackDir = match.attackDir[0];
  const goalX = attackingGoalX(match, 0);
  let targetX;
  let targetY;
  if (aim.x * attackDir > 0.22) {
    const t = (goalX - match.ball.x) / aim.x;
    targetX = goalX;
    targetY = clampValue(match.ball.y + aim.y * t, PITCH_CENTER_Y - GOAL_MOUTH_HALF - 95, PITCH_CENTER_Y + GOAL_MOUTH_HALF + 95);
  } else {
    targetX = match.ball.x + aim.x * 430;
    targetY = match.ball.y + aim.y * 430;
  }
  executeShoot(match, shooter, targetX, targetY, charge);
}

function startTackle(match, tackler, isAi) {
  if (tackler.tackleCooldown > 0 || tackler.stumbleTimer > 0) return;
  tackler.tackleTimer = 0.28;
  tackler.tackleCooldown = isAi ? 1.6 : 0.9;
  tackler.stamina = clampValue(tackler.stamina - 5, 0, 100);
  tackler.x += tackler.facingX * 9;
  tackler.y += tackler.facingY * 9;
  spawnGrassPuff(match, tackler.x, tackler.y, 4);
}

function resolveTackleContact(match, tackler) {
  const ball = match.ball;
  const carrier = ball.owner;
  if (!carrier || carrier.team === tackler.team) return false;
  if (distanceBetween(tackler.x, tackler.y, ball.x, ball.y) > 31) return false;
  tackler.tackleTimer = 0;
  const toCarrier = normalizeVector(carrier.x - tackler.x, carrier.y - tackler.y);
  const fromBehind = carrier.facingX * toCarrier.x + carrier.facingY * toCarrier.y < -0.3;
  const foulChance = fromBehind ? 0.45 : 0.12;
  if (match.rng.randomChance(foulChance)) {
    carrier.stumbleTimer = 0.8;
    playWhistleSound(false);
    setupSetpiece(match, 'freekick', carrier.team, ball.x, ball.y);
    return true;
  }
  const pokeDirection = normalizeVector(
    tackler.facingX + match.rng.randomBetween(-0.4, 0.4),
    tackler.facingY + match.rng.randomBetween(-0.4, 0.4),
  );
  ball.owner = null;
  ball.receiver = null;
  ball.isShot = false;
  ball.vx = pokeDirection.x * 310;
  ball.vy = pokeDirection.y * 310;
  ball.vz = 40;
  ball.lastTouchTeam = tackler.team;
  carrier.stumbleTimer = 0.35;
  match.stats[tackler.team].tackles += 1;
  setCommentary(match, `${tackler.name} wins it back for ${TEAMS[tackler.team].name}!`);
  playTackleSound();
  spawnGrassPuff(match, ball.x, ball.y, 7);
  return true;
}

function setupSetpiece(match, kind, team, x, y) {
  const spotX = clampValue(x, PITCH_LEFT + 8, PITCH_RIGHT - 8);
  const spotY = clampValue(y, PITCH_TOP + 8, PITCH_BOTTOM - 8);
  placeBallAt(match.ball, spotX, spotY);
  match.ball.lastTouchTeam = 1 - team;
  let taker;
  if (kind === 'goalkick') {
    taker = match.players[team * 7];
    placeBallAt(match.ball, spotX, spotY);
  } else if (kind === 'corner') {
    taker = match.players[team * 7 + 3];
  } else {
    taker = nearestPlayerToPoint(match.players, spotX, spotY, team, true);
  }
  if (kind === 'corner') recordCornerAwardedForTeam(match, team);
  match.setpiece = { kind, team, x: spotX, y: spotY, timer: 1.15, taker };
  match.state = 'setpiece';
  match.stateTimer = 1.15;
  match.charge.active = false;
  const labels = { throwin: 'THROW-IN', corner: 'CORNER', goalkick: 'GOAL KICK', freekick: 'FOUL — FREE KICK' };
  setBanner(match, labels[kind], TEAMS[team].name, 1.15);
  match.passLane = null;
  const spoken = { throwin: 'Throw-in', corner: 'Corner', goalkick: 'Goal kick', freekick: 'Free kick after the foul' };
  setCommentary(match, `${spoken[kind]} to ${TEAMS[team].name}.`);
}

function executeSetpiece(match) {
  const piece = match.setpiece;
  const ball = match.ball;
  const taker = piece.taker;
  match.setpiece = null;
  if (piece.kind === 'throwin' || piece.kind === 'freekick') {
    if (piece.team === match.playerTeam && !match.demoMode) {
      giveBallToPlayer(ball, taker);
      match.controlled = taker;
      match.state = 'play';
      return;
    }
    if (piece.kind === 'freekick' && distanceBetween(ball.x, ball.y, attackingGoalX(match, piece.team), PITCH_CENTER_Y) < 310) {
      showSetPieceArcTowardLandingSpot(match, ball.x, ball.y, attackingGoalX(match, piece.team), PITCH_CENTER_Y, 'FREE KICK');
      executeShoot(match, taker, attackingGoalX(match, piece.team), PITCH_CENTER_Y + match.rng.randomBetween(-30, 30), 0.72);
      match.state = 'play';
      return;
    }
    const choice = choosePassReceiver(match, taker, { x: match.attackDir[piece.team], y: 0 }, false);
    if (choice) executePass(match, taker, choice, false);
    match.state = 'play';
    return;
  }
  if (piece.kind === 'corner') {
    if (piece.team === match.playerTeam && !match.demoMode) {
      giveBallToPlayer(ball, taker);
      match.controlled = taker;
      match.state = 'play';
      return;
    }
    const goalX = attackingGoalX(match, piece.team);
    const targetX = goalX - match.attackDir[piece.team] * 105;
    const targetY = PITCH_CENTER_Y + match.rng.randomBetween(-46, 46);
    kickBallToward(ball, taker, targetX, targetY, 480, 250);
    showSetPieceArcTowardLandingSpot(match, ball.x, ball.y, targetX, targetY, 'CORNER');
    ball.receiver = nearestPlayerToPoint(match.players, targetX, targetY, piece.team, true);
    ball.passFromTeam = piece.team;
    ball.passer = taker;
    ball.isShot = false;
    match.stats[piece.team].passAttempts += 1;
    playKickSound(0.6);
    match.state = 'play';
    return;
  }
  const choice = choosePassReceiver(match, taker, { x: match.attackDir[piece.team], y: 0 }, false)
    || { receiver: match.players[piece.team * 7 + 3], targetX: match.players[piece.team * 7 + 3].x, targetY: match.players[piece.team * 7 + 3].y };
  kickBallToward(ball, taker, choice.targetX, choice.targetY, 545, 235);
  ball.receiver = choice.receiver;
  ball.passFromTeam = piece.team;
  ball.passer = taker;
  ball.isShot = false;
  match.stats[piece.team].passAttempts += 1;
  playKickSound(0.7);
  match.state = 'play';
}

function registerGoal(match, scoringTeam, side) {
  match.score[scoringTeam] += 1;
  if (!match.ball.countedOnTarget) {
    match.stats[scoringTeam].onTarget += 1;
    match.ball.countedOnTarget = true;
  }
  const scorer = match.ball.scorer || nearestPlayerToPoint(match.players, match.ball.x, match.ball.y, scoringTeam, true);
  match.goalScorer = scorer;
  if (scorer) {
    scorer.celebrateTimer = 2.8;
    scorer.goals += 1;
  }
  match.passLane = null;
  setCommentary(match, scorer
    ? `GOAL! ${scorer.name} scores for ${TEAMS[scoringTeam].name} — ${TEAMS[0].short} ${match.score[0]}–${match.score[1]} ${TEAMS[1].short}!`
    : `GOAL for ${TEAMS[scoringTeam].name}!`);
  const goalX = side < 0 ? PITCH_LEFT : PITCH_RIGHT;
  match.ball.x = goalX + side * 13;
  match.ball.vx *= 0.12;
  match.ball.vy *= 0.12;
  match.ball.owner = null;
  match.ball.isShot = false;
  match.ball.netPulse = 1;
  match.ball.netSide = side;
  match.state = 'goal';
  match.stateTimer = 2.8;
  match.crowdExcitement = 1;
  setBanner(match, 'GOAL!', scorer ? `${scorer.name} scores for ${TEAMS[scoringTeam].name}` : TEAMS[scoringTeam].name, 2.8);
  spawnConfetti(match, goalX, PITCH_CENTER_Y, 46);
  spawnConfetti(match, PITCH_CENTER_X, PITCH_CENTER_Y - 120, 26);
  playGoalSound();
  match.kickoffTeam = 1 - scoringTeam;
}

function handleBallOutOfPlay(match) {
  const ball = match.ball;
  const crossed = checkBallCrossedGoalLine(ball, match.attackDir);
  if (crossed && crossed.goalForTeam !== undefined) {
    registerGoal(match, crossed.goalForTeam, crossed.side);
    return true;
  }
  const out = checkBallOutOfBounds(ball);
  if (!out && !crossed) return false;
  const side = out ? out.side : crossed.side;
  if (out && out.kind === 'throwin') {
    const team = 1 - ball.lastTouchTeam;
    const spotY = side < 0 ? PITCH_TOP + 4 : PITCH_BOTTOM - 4;
    setupSetpiece(match, 'throwin', team, ball.x, spotY);
    return true;
  }
  const defendingTeam = side < 0 ? (match.attackDir[0] > 0 ? 0 : 1) : (match.attackDir[0] > 0 ? 1 : 0);
  const attackingTeam = 1 - defendingTeam;
  if (crossed && crossed.overBar) {
    setupSetpiece(match, 'goalkick', defendingTeam, side < 0 ? PITCH_LEFT + 52 : PITCH_RIGHT - 52, PITCH_CENTER_Y);
    return true;
  }
  if (ball.lastTouchTeam === attackingTeam) {
    setupSetpiece(match, 'goalkick', defendingTeam, side < 0 ? PITCH_LEFT + 52 : PITCH_RIGHT - 52, PITCH_CENTER_Y);
  } else {
    const cornerY = ball.y < PITCH_CENTER_Y ? PITCH_TOP + 6 : PITCH_BOTTOM - 6;
    const cornerX = side < 0 ? PITCH_LEFT + 6 : PITCH_RIGHT - 6;
    setupSetpiece(match, 'corner', attackingTeam, cornerX, cornerY);
  }
  return true;
}

function resolveKeeperSave(match, keeper) {
  const ball = match.ball;
  if (!ball.isShot || ball.shotTeam === keeper.team) return false;
  const dx = ball.x - keeper.x;
  const dy = ball.y - keeper.y;
  const reachX = 34;
  const reachY = 40 * match.difficulty.keeperReach;
  if (Math.abs(dx) > reachX || Math.abs(dy) > reachY || ball.z > 44) return false;
  if (!ball.countedOnTarget) {
    match.stats[ball.shotTeam].onTarget += 1;
    ball.countedOnTarget = true;
  }
  ball.isShot = false;
  match.stats[keeper.team].saves += 1;
  playSaveSound();
  match.crowdExcitement = Math.max(match.crowdExcitement, 0.55);
  if (ballSpeed(ball) < 440) {
    giveBallToPlayer(ball, keeper);
    keeper.holdTimer = 0;
    setBanner(match, 'SAVED!', `${keeper.name} holds it`, 1.1);
    setCommentary(match, `${keeper.name} keeps it out — held safely!`);
  } else {
    const outward = match.attackDir[keeper.team];
    ball.owner = null;
    ball.vx = outward * match.rng.randomBetween(120, 220);
    ball.vy = (dy >= 0 ? 1 : -1) * match.rng.randomBetween(180, 300);
    ball.vz = 150;
    ball.lastTouchTeam = keeper.team;
    ball.receiver = null;
    setBanner(match, 'SAVED!', `${keeper.name} parries it away`, 1.1);
    setCommentary(match, `Parried away by ${keeper.name} — what a stop!`);
  }
  return true;
}

function updateKeeperDive(match, keeper, dt) {
  const ball = match.ball;
  if (keeper.diveTimer > 0) {
    keeper.diveTimer -= dt;
    movePlayerToward(keeper, keeper.diveX, keeper.diveY, 2.25, dt);
    return;
  }
  if (!ball.isShot || ball.shotTeam === keeper.team) return;
  const goalX = keeper.team === 0 ? (match.attackDir[0] > 0 ? PITCH_LEFT : PITCH_RIGHT) : (match.attackDir[1] > 0 ? PITCH_LEFT : PITCH_RIGHT);
  const crossingY = predictBallCrossingY(ball, goalX);
  if (crossingY === null) return;
  if (Math.abs(crossingY - PITCH_CENTER_Y) > GOAL_MOUTH_HALF + 34) return;
  keeper.reactionTimer = (keeper.reactionTimer || 0) + dt;
  const reactionNeeded = keeper.team === match.playerTeam && !match.demoMode ? 0.16 : match.difficulty.keeperReaction;
  if (keeper.reactionTimer < reactionNeeded) return;
  const timeToLine = Math.abs((goalX - ball.x) / ball.vx);
  if (timeToLine > 0.62) return;
  keeper.diveTimer = 0.5;
  keeper.diveX = goalX + match.attackDir[keeper.team] * 12;
  keeper.diveY = clampValue(crossingY, PITCH_CENTER_Y - GOAL_MOUTH_HALF - 20, PITCH_CENTER_Y + GOAL_MOUTH_HALF + 20);
  keeper.facingX = match.attackDir[keeper.team];
  keeper.facingY = keeper.diveY > keeper.y ? 0.6 : -0.6;
}

function updateKeeperHoldingBall(match, keeper, dt) {
  if (match.ball.owner !== keeper) return;
  keeper.holdTimer = (keeper.holdTimer || 0) + dt;
  if (keeper.holdTimer < 0.9) return;
  keeper.holdTimer = 0;
  const choice = choosePassReceiver(match, keeper, { x: match.attackDir[keeper.team], y: 0 }, false)
    || { receiver: match.players[keeper.team * 7 + 3], targetX: match.players[keeper.team * 7 + 3].x, targetY: match.players[keeper.team * 7 + 3].y };
  kickBallToward(match.ball, keeper, choice.targetX, choice.targetY, 540, 230);
  match.ball.receiver = choice.receiver;
  match.ball.passFromTeam = keeper.team;
  match.ball.passer = keeper;
  match.stats[keeper.team].passAttempts += 1;
  match.ball.isShot = false;
  playKickSound(0.65);
}

function cycleControlledPlayer(match) {
  const ball = match.ball;
  const candidates = match.players
    .filter((player) => player.team === 0 && player.role !== 'GK')
    .sort((a, b) => distanceBetween(a.x, a.y, ball.x, ball.y) - distanceBetween(b.x, b.y, ball.x, ball.y));
  const index = candidates.indexOf(match.controlled);
  match.controlled = candidates[(index + 1) % candidates.length] || candidates[0];
}

function updateControlledPlayer(match, input, dt) {
  const controlled = match.controlled;
  if (!controlled) return;
  const ball = match.ball;
  if (input.wasPressed('switchPlayer')) cycleControlledPlayer(match);
  const shootHeld = input.isHeld('shoot') || input.state.mouseDownRight;
  const passPressed = input.wasPressed('pass') || (input.state.mouseDownLeft && !match.prevMouseLeft);
  match.prevMouseLeft = input.state.mouseDownLeft;
  match.prevMouseRight = input.state.mouseDownRight;

  if (controlled.stumbleTimer > 0) return;
  const beforeX = controlled.x;
  const beforeY = controlled.y;
  movePlayerWithInput(controlled, input.state.moveX, input.state.moveY, input.isHeld('sprint'), dt);
  if (match.charge.active) {
    controlled.x = beforeX + (controlled.x - beforeX) * 0.55;
    controlled.y = beforeY + (controlled.y - beforeY) * 0.55;
  }

  if (ball.owner === controlled) {
    if (passPressed) executePlayerPass(match, input, false);
    else if (input.wasPressed('through')) executePlayerPass(match, input, true);
    if (shootHeld) {
      match.charge.active = true;
      match.charge.power = clampValue(match.charge.power + dt / 0.85, 0, 1);
      match.chargeAim = input.aimDirectionFrom(match.ball.x, match.ball.y, controlled.facingX, controlled.facingY);
    } else if (match.charge.active) {
      const power = match.charge.power;
      match.charge.active = false;
      match.charge.power = 0;
      executePlayerShoot(match, input, Math.max(power, 0.18));
    }
  } else {
    match.charge.active = false;
    match.charge.power = 0;
    if (input.wasPressed('tackle')) startTackle(match, controlled, false);
  }
  match.teamPress = input.isHeld('tackle') && ball.owner !== null && ball.owner.team !== 0;
}

function updateAiPlayers(match, dt) {
  const orderedPlayers = match.stepCount % 2 === 0 ? match.players : [...match.players].reverse();
  for (const player of orderedPlayers) {
    if (!match.demoMode && player === match.controlled) continue;
    if (player.stumbleTimer > 0) continue;
    if (player.role === 'GK') {
      updateKeeperDive(match, player, dt);
      if (player.diveTimer > 0) continue;
      updateKeeperHoldingBall(match, player, dt);
      if (match.ball.owner === player) continue;
    }
    const plan = computeAiMoveTarget(match, player);
    player.pressingNow = Boolean(plan.pressing);
    if (plan.action) {
      const action = plan.action;
      if (action.type === 'pass') {
        executePass(match, player, action, action.through);
      } else if (action.type === 'shoot') {
        executeShoot(match, player, action.targetX, action.targetY, action.charge);
      } else {
        movePlayerToward(player, action.targetX, action.targetY, plan.speedScale * (player.stamina > 20 ? 1.04 : 0.9), dt);
        player.sprinting = player.stamina > 35 && match.rng.randomChance(0.02) ? true : player.sprinting;
        if (player.speedNow < 120) player.sprinting = false;
      }
      continue;
    }
    movePlayerToward(player, plan.x, plan.y, plan.speedScale, dt);
    player.sprinting = Boolean(plan.pressing) && player.stamina > 25;
    if (plan.wantsTackle) startTackle(match, player, true);
  }
}

function updatePlayerTimers(match, dt) {
  for (const player of match.players) {
    player.tackleCooldown = Math.max(0, player.tackleCooldown - dt);
    player.kickCooldown = Math.max(0, player.kickCooldown - dt);
    player.stumbleTimer = Math.max(0, player.stumbleTimer - dt);
    player.celebrateTimer = Math.max(0, player.celebrateTimer - dt);
    if (player.tackleTimer > 0) {
      player.tackleTimer -= dt;
      if (!resolveTackleContact(match, player) && player.tackleTimer <= 0 && match.state === 'play') {
        player.stumbleTimer = Math.max(player.stumbleTimer, 0.4);
      }
    }
    updatePlayerStamina(player, dt, Boolean(player.pressingNow));
    player.pressingNow = false;
  }
}

function updateControlledAssignment(match) {
  if (match.demoMode) return;
  const ball = match.ball;
  if (ball.owner && ball.owner.team === 0) {
    match.controlled = ball.owner;
  } else if (ball.owner && ball.owner.team === 1 && match.lastPossessionTeam !== 1) {
    match.controlled = nearestPlayerToPoint(match.players, ball.x, ball.y, 0, true) || match.controlled;
  }
  match.lastPossessionTeam = ball.owner ? ball.owner.team : match.lastPossessionTeam;
}

function stepBallAndResolve(match, dt) {
  const ball = match.ball;
  if (ball.owner) {
    dribbleBallWithOwner(ball, dt);
    handleBallOutOfPlay(match);
    return;
  }
  const events = [];
  stepLooseBall(ball, dt, events);
  for (const event of events) {
    if (event.type === 'post') {
      playPostSound();
      match.crowdDip = 0.7;
      match.crowdExcitement = Math.max(match.crowdExcitement, 0.4);
      if (ball.isShot) ball.isShot = false;
      setCommentary(match, 'Off the woodwork! So close!');
    }
  }
  for (const keeper of match.players.filter((player) => player.role === 'GK')) {
    if (resolveKeeperSave(match, keeper)) return;
  }
  if (handleBallOutOfPlay(match)) return;
  const candidates = [...match.players].sort((a, b) => {
    const aBoost = ball.receiver === a ? -400 : 0;
    const bBoost = ball.receiver === b ? -400 : 0;
    return distanceBetween(a.x, a.y, ball.x, ball.y) + aBoost - (distanceBetween(b.x, b.y, ball.x, ball.y) + bBoost);
  });
  for (const player of candidates) {
    if (player.kickCooldown > 0.18 && ball.passer === player) continue;
    if (player.stumbleTimer > 0) continue;
    if (trapLooseBall(ball, player)) {
      if (ball.passFromTeam === player.team && ball.passer && ball.passer !== player) {
        match.stats[player.team].passes += 1;
      }
      ball.passFromTeam = -1;
      ball.passer = null;
      return;
    }
  }
}

function updatePlayState(match, input, dt) {
  match.clock += dt * (5400 / match.realSeconds);
  if (match.ball.owner) match.stats[match.ball.owner.team].possession += dt;
  if (!match.demoMode) updateControlledPlayer(match, input, dt);
  updateAiPlayers(match, dt);
  updatePlayerTimers(match, dt);
  stepBallAndResolve(match, dt);
  if (match.state !== 'play') return;
  separateOverlappingPlayers(match.players);
  updateControlledAssignment(match);
  updatePassLanePreview(match);
  if (match.half === 1 && match.clock >= 2700) {
    match.state = 'halftime';
    match.stateTimer = 3;
    match.passLane = null;
    setBanner(match, 'HALFTIME', `${TEAMS[0].short} ${match.score[0]} – ${match.score[1]} ${TEAMS[1].short}`, 3);
    setCommentary(match, `Half-time: ${TEAMS[0].short} ${match.score[0]}–${match.score[1]} ${TEAMS[1].short}. Ends swap after the break.`);
    playWhistleSound(true);
    swellCrowd(0.12, 2);
    return;
  }
  if (match.clock >= 5400) {
    match.clock = 5400;
    match.state = 'fulltime';
    match.passLane = null;
    const verdict = match.score[0] > match.score[1] ? 'Lanterns lift the cup!' : match.score[0] < match.score[1] ? 'Harbor take the cup.' : 'Honours even.';
    setCommentary(match, `Full time — ${verdict}`);
    playWhistleSound(true);
    swellCrowd(0.22, 3);
  }
}

function updateKickoffState(match, dt) {
  match.stateTimer -= dt;
  for (const player of match.players) {
    if (player.slot === 5 && player.team === match.kickoffTeam) continue;
    const home = { x: player.x, y: player.y };
    movePlayerToward(player, home.x, home.y, 0.4, dt);
  }
  if (match.stateTimer <= 0) {
    const taker = match.players[match.kickoffTeam * 7 + 5];
    giveBallToPlayer(match.ball, taker);
    match.state = 'play';
    match.lastPossessionTeam = match.kickoffTeam;
    if (!match.demoMode) {
      match.controlled = match.kickoffTeam === 0 ? taker : nearestPlayerToPoint(match.players, match.ball.x, match.ball.y, 0, true);
    }
    playWhistleSound(false);
  }
}

function updateGoalState(match, dt) {
  match.stateTimer -= dt;
  match.ball.netPulse = Math.max(0, match.ball.netPulse - dt * 0.45);
  const scorer = match.goalScorer;
  for (const player of match.players) {
    if (player === scorer) {
      const cornerX = match.ball.netSide < 0 ? PITCH_LEFT + 24 : PITCH_RIGHT - 24;
      const cornerY = player.y < PITCH_CENTER_Y ? PITCH_TOP + 26 : PITCH_BOTTOM - 26;
      movePlayerToward(player, cornerX, cornerY, 1.1, dt);
    } else if (scorer && player.team === scorer.team && player.role !== 'GK') {
      movePlayerToward(player, scorer.x + (player.slot - 3) * 16, scorer.y + 20, 0.95, dt);
    } else {
      movePlayerToward(player, player.x, player.y, 0.2, dt);
    }
    player.runPhase += dt * 4;
  }
  if (match.stateTimer <= 0) setupKickoff(match, match.kickoffTeam, 'KICK OFF');
}

function updateHalftimeState(match, dt) {
  match.stateTimer -= dt;
  if (match.stateTimer <= 0) {
    match.half = 2;
    match.attackDir = [-1, 1];
    for (const player of match.players) player.stamina = clampValue(player.stamina + 35, 0, 100);
    setupKickoff(match, 1, 'SECOND HALF');
  }
}

function updateSetpieceState(match, dt) {
  const piece = match.setpiece;
  match.stateTimer -= dt;
  for (const player of match.players) {
    if (player === piece.taker) {
      movePlayerToward(player, piece.x - match.attackDir[piece.team] * 4, piece.y, 1.0, dt);
    } else {
      const distanceToSpot = distanceBetween(player.x, player.y, piece.x, piece.y);
      if (player.team !== piece.team && distanceToSpot < 78) {
        const away = normalizeVector(player.x - piece.x, player.y - piece.y);
        movePlayerToward(player, piece.x + away.x * 86, piece.y + away.y * 86, 0.9, dt);
      } else {
        movePlayerToward(player, player.x, player.y, 0.3, dt);
      }
    }
  }
  if (match.stateTimer <= 0) executeSetpiece(match);
}

export function updateMatch(match, input, dt) {
  match.frameDt = dt;
  match.stepCount += 1;
  match.elapsed += dt;
  match.banner.timer = Math.max(0, match.banner.timer - dt);
  match.setPieceArcTimer = Math.max(0, (match.setPieceArcTimer || 0) - dt);
  if (match.setPieceArcTimer <= 0) match.setPieceArc = null;
  match.crowdExcitement = Math.max(0, match.crowdExcitement - dt * 0.16);
  match.crowdDip = Math.max(0, match.crowdDip - dt);
  stepParticles(match, dt);
  if (match.state === 'kickoff') updateKickoffState(match, dt);
  else if (match.state === 'play') updatePlayState(match, input, dt);
  else if (match.state === 'goal') updateGoalState(match, dt);
  else if (match.state === 'halftime') updateHalftimeState(match, dt);
  else if (match.state === 'setpiece') updateSetpieceState(match, dt);
  else if (match.state === 'fulltime') {
    if (input.wasPressed('restart')) restartMatch(match);
    else if (input.wasPressed('confirm')) returnToTitle(match);
  }
}

export function runHeadlessSimulation(match, input) {
  const step = 1 / 30;
  let steps = 0;
  let finite = true;
  startMatchFromTitle(match);
  while (match.state !== 'fulltime' && steps < 20000) {
    updateMatch(match, input, step);
    steps += 1;
    if (steps % 90 === 0) {
      for (const player of match.players) {
        if (!Number.isFinite(player.x) || !Number.isFinite(player.y) || !Number.isFinite(player.stamina)) finite = false;
      }
      if (!Number.isFinite(match.ball.x) || !Number.isFinite(match.ball.y) || !Number.isFinite(match.ball.z)) finite = false;
      if (!finite) break;
    }
  }
  const possessionTotal = match.stats[0].possession + match.stats[1].possession;
  const passed = finite && match.state === 'fulltime' && possessionTotal > 0;
  return {
    passed,
    steps,
    score: [...match.score],
    shots: [match.stats[0].shots, match.stats[1].shots],
    passes: [match.stats[0].passes, match.stats[1].passes],
    tackles: [match.stats[0].tackles, match.stats[1].tackles],
    possession: [Math.round(match.stats[0].possession), Math.round(match.stats[1].possession)],
  };
}
