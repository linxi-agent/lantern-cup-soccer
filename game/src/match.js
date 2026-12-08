// Match flow: state machine, clock, scoring, set pieces, fouls, statistics and the human controls.
import {
  PITCH_LEFT, PITCH_RIGHT, PITCH_TOP, PITCH_BOTTOM, CENTER_X, CENTER_Y,
  GOAL_HALF_HEIGHT, PLAYERS_PER_TEAM, DIFFICULTIES, TEAMS,
  clampValue, distanceBetween, normalizeVector, attackingGoalX,
} from './config.js';
import { createSeededRandom } from './random.js';
import {
  createTeamPlayers, resetPlayersForKickoff, movePlayerToward,
  drainStamina, recoverStamina, staminaSpeedFactor, playersSortedByDistance, nearestPlayerTo,
} from './players.js';
import { createBall, placeBallAt, giveBallToPlayer, kickBallToward, updateBallPhysics, ballSpeed, ballIsGoal, ballCrossedGoalLine } from './ball.js';
import { teamPlayers, opponentTeam, decideCarrierAction, shapeTeamWithoutBall, runGoalkeeperBrain, bestPassTarget } from './ai.js';

export function formatMatchClock(totalSeconds) {
  const clamped = clampValue(Math.floor(totalSeconds), 0, 5400);
  const minutes = Math.floor(clamped / 60);
  const seconds = clamped % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

function freshTeamStats() {
  return { shots: 0, onTarget: 0, possessionSeconds: 0, passes: 0, tackles: 0, corners: 0 };
}

export function createMatch(options) {
  const difficulty = DIFFICULTIES[options.difficultyIndex || 0];
  const durationMinutes = options.durationMinutes || 4;
  const match = {
    difficulty,
    difficultyIndex: options.difficultyIndex || 0,
    durationMinutes,
    humanTeam: options.humanTeam === undefined ? 0 : options.humanTeam,
    rng: createSeededRandom(options.seed || 7),
    state: 'kickoff',
    stateTimer: 0.8,
    time: 0,
    clockSeconds: 0,
    clockRate: 5400 / (durationMinutes * 60),
    half: 1,
    score: [0, 0],
    attackDirection: [1, -1],
    firstKickoffTeam: 0,
    stats: [freshTeamStats(), freshTeamStats()],
    recentPossession: [1, 1],
    ball: createBall(),
    players: [],
    controlledPlayer: null,
    charge: { active: false, value: 0, player: null },
    banner: { title: '', subtitle: '', timer: 0 },
    commentary: { text: '', timer: 0 },
    particles: [],
    confetti: [],
    crowdExcitement: 0.3,
    netBulge: 0,
    netSide: null,
    pendingSetPiece: null,
    events: [],
    staged: false,
    playerOfMatch: '',
    lastScorer: null,
  };
  match.players = [
    ...createTeamPlayers(0, match.attackDirection[0]),
    ...createTeamPlayers(1, match.attackDirection[1]),
  ];
  match.passBall = (player, through, targetHint) => passBall(match, player, through, targetHint);
  match.shootBall = (player, charge) => shootBall(match, player, charge);
  match.tackleAttempt = (player) => tackleAttempt(match, player);
  resetForKickoff(match, match.firstKickoffTeam);
  showBanner(match, 'KICK OFF', `${TEAMS[0].name} v ${TEAMS[1].name} — ${difficulty.name}`, 1.6);
  setCommentary(match, 'We are under way under the floodlights.');
  return match;
}

export function showBanner(match, title, subtitle, seconds) {
  match.banner = { title, subtitle: subtitle || '', timer: seconds || 2 };
}

export function setCommentary(match, text) {
  const minute = Math.floor(match.clockSeconds / 60) + 1;
  match.commentary = { text: `${minute}' ${text}`, timer: 4.5 };
}

function pushEvent(match, name, data) {
  match.events.push({ name, data });
}

export function resetForKickoff(match, kickoffTeam) {
  const taker = resetPlayersForKickoff(match, kickoffTeam);
  placeBallAt(match.ball, CENTER_X, CENTER_Y);
  giveBallToPlayer(match.ball, taker);
  match.state = 'kickoff';
  match.stateTimer = 0.75;
  match.charge.active = false;
  refreshControlledPlayer(match);
}

export function refreshControlledPlayer(match) {
  if (match.humanTeam < 0) {
    match.controlledPlayer = null;
    return;
  }
  const owner = match.ball.owner;
  if (owner && owner.team === match.humanTeam) {
    match.controlledPlayer = owner;
    return;
  }
  const nearest = nearestPlayerTo(
    teamPlayers(match, match.humanTeam),
    match.ball.x, match.ball.y,
    (p) => p.role !== 'GK',
  );
  match.controlledPlayer = nearest;
}

export function switchControlledPlayer(match) {
  if (match.humanTeam < 0) return;
  const sorted = playersSortedByDistance(
    teamPlayers(match, match.humanTeam),
    match.ball.x, match.ball.y,
    (p) => p.role !== 'GK',
  );
  const index = sorted.indexOf(match.controlledPlayer);
  match.controlledPlayer = sorted[(index + 1) % sorted.length] || sorted[0];
}

export function passBall(match, player, through, targetHint) {
  const ball = match.ball;
  if (ball.owner !== player) return false;
  const aim = normalizeVector(match.attackDirection[player.team], 0);
  const target = targetHint || bestPassTarget(match, player, aim.x, aim.y, through);
  if (!target) return false;
  let targetX = target.x;
  let targetY = target.y;
  const distance = distanceBetween(player.x, player.y, targetX, targetY);
  if (through) {
    const runDirection = normalizeVector(target.vx + match.attackDirection[player.team] * 60, target.vy);
    targetX = clampValue(target.x + runDirection.x * 86, PITCH_LEFT + 16, PITCH_RIGHT - 16);
    targetY = clampValue(target.y + runDirection.y * 86, PITCH_TOP + 16, PITCH_BOTTOM - 16);
  } else {
    const leadTime = distance / 520;
    targetX += target.vx * leadTime * 0.8;
    targetY += target.vy * leadTime * 0.8;
  }
  if (player.team !== match.humanTeam && match.rng.chance(match.difficulty.passError)) {
    targetX += match.rng.between(-46, 46);
    targetY += match.rng.between(-46, 46);
  }
  const speed = through ? 480 : clampValue(320 + distance * 0.6, 340, 650);
  kickBallToward(ball, player, targetX, targetY, speed, through ? 6 : 0);
  ball.passFrom = player;
  ball.passTarget = target;
  ball.shotInFlight = false;
  pushEvent(match, 'kick', 0.4);
  return true;
}

export function shootBall(match, player, charge) {
  const ball = match.ball;
  if (ball.owner !== player) return false;
  const goalX = attackingGoalX(match.attackDirection[player.team]);
  const keeper = teamPlayers(match, opponentTeam(player.team))[0];
  const farCornerY = CENTER_Y + (keeper.y < CENTER_Y ? GOAL_HALF_HEIGHT - 14 : -(GOAL_HALF_HEIGHT - 14));
  let targetX = goalX;
  let targetY = farCornerY;
  if (player.team !== match.humanTeam) {
    targetY += match.rng.between(-match.difficulty.shotError, match.difficulty.shotError);
  }
  if (player.aimOverride) {
    targetX = player.x + player.aimOverride.x * 400;
    targetY = player.y + player.aimOverride.y * 400;
    player.aimOverride = null;
  }
  const staminaFactor = 0.75 + staminaSpeedFactor(player) * 0.25;
  let speed = (400 + 540 * charge) * staminaFactor;
  let lift = 26 + charge * 235;
  const volley = ball.z > 12;
  if (volley) {
    speed *= 1.22;
    lift *= 0.66;
  }
  kickBallToward(ball, player, targetX, targetY, speed, lift);
  ball.shotInFlight = true;
  ball.shotBy = player;
  ball.shotCounted = false;
  ball.saveAttempted = false;
  ball.passFrom = null;
  ball.passTarget = null;
  player.shotsTaken += 1;
  match.stats[player.team].shots += 1;
  match.lastScorer = player;
  spawnGrassParticles(match, player.x, player.y, 7);
  pushEvent(match, 'kick', 0.6 + charge * 0.4);
  setCommentary(match, volley ? `${player.name} meets it on the volley!` : `${player.name} lets fly!`);
  return true;
}

export function tackleAttempt(match, player) {
  const ball = match.ball;
  const carrier = ball.owner;
  if (!carrier || carrier.team === player.team) return false;
  if (player.kickCooldown > 0) return false;
  player.kickCooldown = 0.7;
  drainStamina(player, 6);
  const distance = distanceBetween(player.x, player.y, carrier.x, carrier.y);
  const lunging = normalizeVector(carrier.x - player.x, carrier.y - player.y);
  player.facingX = lunging.x;
  player.facingY = lunging.y;
  spawnGrassParticles(match, player.x, player.y, 5);
  pushEvent(match, 'tackle');
  if (distance > 50) {
    player.stumbleTimer = 0.45;
    return false;
  }
  const fromBehind = carrier.facingX * lunging.x + carrier.facingY * lunging.y > 0.25;
  const successChance = clampValue(0.66 - distance * 0.007 + staminaSpeedFactor(player) * 0.08, 0.25, 0.85);
  if (match.rng.chance(successChance)) {
    ball.owner = null;
    ball.vx = lunging.x * 250 + carrier.vx * 0.2;
    ball.vy = lunging.y * 250 + carrier.vy * 0.2;
    ball.vz = 30;
    ball.z = 2;
    ball.lastTouchTeam = player.team;
    ball.passFrom = null;
    ball.passTarget = null;
    player.tacklesWon += 1;
    match.stats[player.team].tackles += 1;
    setCommentary(match, `${player.name} wins it back with a clean tackle.`);
    return true;
  }
  player.stumbleTimer = 0.55;
  if (fromBehind && match.rng.chance(0.5)) {
    awardFreeKick(match, carrier.team, carrier.x, carrier.y, player);
  }
  return false;
}

function awardFreeKick(match, teamId, x, y, fouler) {
  match.state = 'setpiece';
  match.stateTimer = 1.0;
  match.pendingSetPiece = { kind: 'freekick', team: teamId, x, y };
  placeBallAt(match.ball, x, y);
  match.ball.lastTouchTeam = teamId;
  showBanner(match, 'FOUL', `Free kick to ${TEAMS[teamId].name}`, 1.6);
  setCommentary(match, fouler ? `Foul by ${fouler.name} — free kick ${TEAMS[teamId].code}.` : 'Free kick.');
  pushEvent(match, 'whistle');
}

function awardThrowIn(match, teamId, x, y) {
  match.state = 'setpiece';
  match.stateTimer = 0.85;
  match.pendingSetPiece = { kind: 'throw', team: teamId, x, y };
  placeBallAt(match.ball, x, y);
  match.ball.lastTouchTeam = teamId;
  showBanner(match, 'THROW-IN', `${TEAMS[teamId].name} ball`, 1.2);
}

function awardCorner(match, teamId, sideX, y) {
  match.state = 'setpiece';
  match.stateTimer = 1.15;
  const cornerY = y < CENTER_Y ? PITCH_TOP + 10 : PITCH_BOTTOM - 10;
  match.pendingSetPiece = { kind: 'corner', team: teamId, x: sideX, y: cornerY };
  placeBallAt(match.ball, sideX, cornerY);
  match.ball.lastTouchTeam = teamId;
  match.stats[teamId].corners += 1;
  showBanner(match, 'CORNER', `${TEAMS[teamId].name} to swing it in`, 1.4);
  setCommentary(match, `Corner to ${TEAMS[teamId].code} — bodies in the box.`);
}

function awardGoalKick(match, teamId) {
  const keeper = teamPlayers(match, teamId)[0];
  const goalX = attackingGoalX(-match.attackDirection[teamId]);
  placeBallAt(match.ball, goalX + match.attackDirection[teamId] * 40, CENTER_Y);
  giveBallToPlayer(match.ball, keeper);
  keeper.x = match.ball.x;
  keeper.y = CENTER_Y;
  keeper.holdTimer = 0.4;
  showBanner(match, 'GOAL KICK', `${TEAMS[teamId].name} restart`, 1.1);
  match.state = 'play';
}

function executeSetPiece(match) {
  const piece = match.pendingSetPiece;
  match.pendingSetPiece = null;
  match.state = 'play';
  if (!piece) return;
  const team = teamPlayers(match, piece.team);
  if (piece.kind === 'throw') {
    const thrower = nearestPlayerTo(team, piece.x, piece.y, (p) => p.role !== 'GK');
    const receiver = nearestPlayerTo(team, piece.x, piece.y, (p) => p !== thrower && p.role !== 'GK');
    thrower.x = piece.x;
    thrower.y = piece.y;
    giveBallToPlayer(match.ball, thrower);
    if (receiver) passBall(match, thrower, false, receiver);
  } else if (piece.kind === 'corner') {
    const taker = nearestPlayerTo(team, piece.x, piece.y, (p) => p.role !== 'GK');
    taker.x = piece.x;
    taker.y = piece.y;
    giveBallToPlayer(match.ball, taker);
    const goalX = attackingGoalX(match.attackDirection[piece.team]);
    const spotX = goalX - match.attackDirection[piece.team] * 96;
    const spotY = CENTER_Y + match.rng.between(-46, 46);
    kickBallToward(match.ball, taker, spotX, spotY, 430, 205);
    match.ball.passFrom = taker;
    match.ball.passTarget = null;
    for (const player of match.players) {
      if (Math.abs(player.x - goalX) < 190 && Math.abs(player.y - CENTER_Y) < 180) {
        player.jumpTimer = 0.9;
      }
    }
    setCommentary(match, 'The corner is swung in — heads up!');
  } else if (piece.kind === 'freekick') {
    const taker = nearestPlayerTo(team, piece.x, piece.y, (p) => p.role !== 'GK');
    taker.x = piece.x;
    taker.y = piece.y;
    giveBallToPlayer(match.ball, taker);
    const goalX = attackingGoalX(match.attackDirection[piece.team]);
    if (distanceBetween(piece.x, piece.y, goalX, CENTER_Y) < 320) {
      shootBall(match, taker, 0.72);
    } else {
      const target = bestPassTarget(match, taker, match.attackDirection[piece.team], 0, false);
      if (target) passBall(match, taker, false, target);
    }
  }
  refreshControlledPlayer(match);
}

function onGoalScored(match, scoringTeam) {
  match.score[scoringTeam] += 1;
  const scorer = match.ball.shotBy && match.ball.shotBy.team === scoringTeam
    ? match.ball.shotBy
    : nearestPlayerTo(teamPlayers(match, scoringTeam), match.ball.x, match.ball.y);
  if (scorer) scorer.goals += 1;
  if (match.ball.shotInFlight && !match.ball.shotCounted) {
    match.stats[scoringTeam].onTarget += 1;
    match.ball.shotCounted = true;
  }
  match.netBulge = 1;
  match.netSide = match.attackDirection[scoringTeam] > 0 ? 1 : 0;
  match.crowdExcitement = 1;
  match.state = 'goal';
  match.stateTimer = 2.9;
  match.goalTeam = scoringTeam;
  showBanner(match, 'GOAL!', `${TEAMS[scoringTeam].name} — ${match.score[0]}–${match.score[1]}`, 2.6);
  setCommentary(match, scorer ? `${scorer.name} scores for ${TEAMS[scoringTeam].code}!` : `Goal for ${TEAMS[scoringTeam].code}!`);
  pushEvent(match, 'goal');
  pushEvent(match, 'whistle');
  spawnConfetti(match);
  if (scorer) scorer.celebrateTimer = 2.9;
  for (const player of teamPlayers(match, scoringTeam)) {
    if (player !== scorer) player.celebrateTimer = 2.2;
  }
}

function enterHalftime(match) {
  match.half = 2;
  match.attackDirection = [-match.attackDirection[0], -match.attackDirection[1]];
  for (const player of match.players) {
    player.stamina = clampValue(player.stamina + 38, 0, 100);
  }
  match.state = 'halftime';
  match.stateTimer = 2.4;
  showBanner(match, 'HALF TIME', `${TEAMS[0].code} ${match.score[0]}–${match.score[1]} ${TEAMS[1].code} — teams change ends`, 2.4);
  setCommentary(match, 'Half time — the teams change ends.');
  pushEvent(match, 'whistle', true);
  placeBallAt(match.ball, CENTER_X, CENTER_Y);
}

export function computePlayerOfMatch(match) {
  let best = null;
  let bestScore = -Infinity;
  for (const player of match.players) {
    const score = player.goals * 3 + player.shotsTaken * 0.4 + player.tacklesWon * 0.55 + player.passesMade * 0.06;
    if (score > bestScore) {
      bestScore = score;
      best = player;
    }
  }
  if (!best) return '';
  const parts = [];
  if (best.goals > 0) parts.push(`${best.goals} goal${best.goals > 1 ? 's' : ''}`);
  if (best.tacklesWon > 0) parts.push(`${best.tacklesWon} tackles`);
  if (parts.length === 0) parts.push(`${best.shotsTaken} shots`);
  return `${best.name} (${TEAMS[best.team].code}) — ${parts.join(', ')}`;
}

function enterFulltime(match) {
  match.state = 'fulltime';
  match.clockSeconds = 5400;
  match.playerOfMatch = computePlayerOfMatch(match);
  const winner = match.score[0] === match.score[1] ? 'Honours even' : `${TEAMS[match.score[0] > match.score[1] ? 0 : 1].name} win`;
  showBanner(match, 'FULL TIME', winner, 3);
  setCommentary(match, `Full time: ${TEAMS[0].code} ${match.score[0]}–${match.score[1]} ${TEAMS[1].code}.`);
  pushEvent(match, 'whistle', true);
  match.crowdExcitement = 0.9;
}

export function spawnGrassParticles(match, x, y, count) {
  for (let i = 0; i < count; i++) {
    match.particles.push({
      x, y,
      vx: match.rng.between(-46, 46),
      vy: match.rng.between(-46, 46),
      life: match.rng.between(0.25, 0.55),
      maxLife: 0.55,
      color: '#7fae5a',
      size: match.rng.between(1.5, 3),
    });
  }
}

function spawnConfetti(match) {
  const colors = ['#17b8a6', '#f2a81d', '#f5f0e6', '#e879f9', '#7dd3fc'];
  for (let i = 0; i < 90; i++) {
    match.confetti.push({
      x: match.rng.between(PITCH_LEFT, PITCH_RIGHT),
      y: match.rng.between(PITCH_TOP - 30, PITCH_TOP + 40),
      vx: match.rng.between(-24, 24),
      vy: match.rng.between(28, 74),
      life: match.rng.between(1.6, 3.2),
      color: colors[i % colors.length],
      size: match.rng.between(3, 5.5),
      spin: match.rng.between(0, 6.28),
    });
  }
}

function updateVisuals(match, dt) {
  for (const particle of match.particles) {
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    particle.life -= dt;
  }
  match.particles = match.particles.filter((p) => p.life > 0);
  for (const piece of match.confetti) {
    piece.x += piece.vx * dt + Math.sin(match.time * 3 + piece.spin) * 14 * dt;
    piece.y += piece.vy * dt;
    piece.spin += dt * 4;
    piece.life -= dt;
  }
  match.confetti = match.confetti.filter((p) => p.life > 0);
  match.netBulge = Math.max(0, match.netBulge - dt * 0.7);
  if (match.banner.timer > 0) match.banner.timer -= dt;
  if (match.commentary.timer > 0) match.commentary.timer -= dt;
  const danger = match.ball.owner && Math.abs(match.ball.x - attackingGoalX(match.attackDirection[match.ball.owner.team])) < 260 ? 0.55 : 0.3;
  const target = match.state === 'goal' || match.state === 'fulltime' ? 1 : danger;
  match.crowdExcitement += (target - match.crowdExcitement) * clampValue(dt * 1.6, 0, 1);
}

function resolveBallContacts(match) {
  const ball = match.ball;
  if (ball.owner) return;
  const speed = ballSpeed(ball);

  // Keeper save: judged as the shot reaches the keeper's plane.
  if (ball.shotInFlight && !ball.saveAttempted) {
    const defendingTeam = opponentTeam(ball.shotBy.team);
    const keeper = teamPlayers(match, defendingTeam)[0];
    const goalX = attackingGoalX(match.attackDirection[ball.shotBy.team]);
    const reachedKeeper = Math.abs(ball.x - keeper.x) < 26 && Math.sign(ball.vx) === Math.sign(goalX - ball.x);
    if (reachedKeeper || Math.abs(ball.x - goalX) < 30) {
      ball.saveAttempted = true;
      const timeToLine = Math.abs((goalX - ball.x) / (ball.vx || 1));
      const crossY = ball.y + ball.vy * timeToLine;
      const onTarget = Math.abs(crossY - CENTER_Y) < GOAL_HALF_HEIGHT && ball.z < 40;
      if (onTarget) {
        const reach = defendingTeam === match.humanTeam ? 56 : match.difficulty.keeperReach;
        const placement = Math.abs(crossY - keeper.y);
        if (placement < reach + 16) {
          const saveChance = clampValue(
            (defendingTeam === match.humanTeam ? 0.62 : match.difficulty.keeperSave) - (speed - 520) * 0.00035 - placement * 0.002,
            0.08, 0.92,
          );
          keeper.diveTimer = 0.55;
          keeper.diveDirectionY = crossY >= keeper.y ? 1 : -1;
          if (match.rng.chance(saveChance)) {
            match.stats[ball.shotBy.team].onTarget += 1;
            ball.shotCounted = true;
            ball.shotInFlight = false;
            if (match.rng.chance(0.42)) {
              giveBallToPlayer(ball, keeper);
              setCommentary(match, `Held by ${keeper.name}!`);
            } else {
              const inward = match.attackDirection[defendingTeam];
              ball.vx = inward * 250;
              ball.vy = (crossY >= keeper.y ? 1 : -1) * 235;
              ball.vz = 130;
              ball.z = 6;
              ball.lastTouchTeam = defendingTeam;
              setCommentary(match, `What a save by ${keeper.name}!`);
            }
            pushEvent(match, 'save');
            return;
          }
        }
      }
    }
  }

  for (const player of match.players) {
    if (player.kickCooldown > 0) continue;
    const distance = distanceBetween(player.x, player.y, ball.x, ball.y);
    if (distance > 17 || ball.z > 30) continue;
    if (ball.shotInFlight && player.role !== 'GK' && speed > 380) {
      // A defender throws a block in: the shot deflects away.
      const normal = normalizeVector(ball.x - player.x, ball.y - player.y);
      ball.vx = normal.x * speed * 0.34 + player.vx * 0.2;
      ball.vy = normal.y * speed * 0.34 + player.vy * 0.2;
      ball.vz = 90;
      ball.z = 4;
      ball.lastTouchTeam = player.team;
      ball.shotInFlight = false;
      setCommentary(match, `Blocked by ${player.name}!`);
      return;
    }
    if (speed > 330 && ball.passTarget !== player) {
      const normal = normalizeVector(ball.x - player.x, ball.y - player.y);
      ball.vx = normal.x * speed * 0.3;
      ball.vy = normal.y * speed * 0.3;
      ball.vz = Math.max(ball.vz, 40);
      ball.lastTouchTeam = player.team;
      ball.passTarget = null;
      return;
    }
    const fromTeammate = ball.passFrom && ball.passFrom.team === player.team && ball.passFrom !== player;
    giveBallToPlayer(ball, player);
    if (fromTeammate) {
      ball.passFrom.passesMade += 1;
      match.stats[player.team].passes += 1;
    }
    ball.passFrom = null;
    ball.passTarget = null;
    refreshControlledPlayer(match);
    return;
  }
}

function resolveOutOfBounds(match) {
  const ball = match.ball;
  const goalSide = ballIsGoal(ball);
  if (goalSide) {
    const scoringTeam = match.attackDirection[0] === (goalSide === 'right' ? 1 : -1) ? 0 : 1;
    onGoalScored(match, scoringTeam);
    return;
  }
  if (ball.y < PITCH_TOP - 4 || ball.y > PITCH_BOTTOM + 4) {
    const teamId = opponentTeam(ball.lastTouchTeam);
    const x = clampValue(ball.x, PITCH_LEFT + 20, PITCH_RIGHT - 20);
    const y = ball.y < CENTER_Y ? PITCH_TOP + 4 : PITCH_BOTTOM - 4;
    awardThrowIn(match, teamId, x, y);
    return;
  }
  const crossed = ballCrossedGoalLine(ball);
  if (crossed) {
    if (ball.shotInFlight && !ball.shotCounted && Math.abs(ball.y - CENTER_Y) < GOAL_HALF_HEIGHT + 26) {
      pushEvent(match, 'gasp');
      setCommentary(match, 'Just wide of the post!');
    }
    ball.shotInFlight = false;
    const defendingTeam = match.attackDirection[0] === (crossed === 'right' ? 1 : -1) ? 1 : 0;
    const attackingTeam = opponentTeam(defendingTeam);
    if (ball.lastTouchTeam === defendingTeam) {
      const sideX = crossed === 'right' ? PITCH_RIGHT - 8 : PITCH_LEFT + 8;
      awardCorner(match, attackingTeam, sideX, ball.y);
    } else {
      awardGoalKick(match, defendingTeam);
    }
  }
}

function separateOverlappingPlayers(match) {
  for (let i = 0; i < match.players.length; i++) {
    for (let j = i + 1; j < match.players.length; j++) {
      const a = match.players[i];
      const b = match.players[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const distance = Math.sqrt(dx * dx + dy * dy);
      if (distance > 0.01 && distance < 15) {
        const push = (15 - distance) / 2;
        const unit = normalizeVector(dx, dy);
        a.x -= unit.x * push;
        a.y -= unit.y * push;
        b.x += unit.x * push;
        b.y += unit.y * push;
      }
    }
  }
}

function integratePlayers(match, dt) {
  for (const player of match.players) {
    const speedScale = player.intentSprint ? 1.18 : (player.intentSpeed || 1);
    const speed = movePlayerToward(player, player.intentX, player.intentY, speedScale, dt);
    if (player.intentSprint && speed > 150) {
      drainStamina(player, dt * 13);
      if (match.rng.chance(dt * 6)) spawnGrassParticles(match, player.x, player.y + 8, 1);
    } else {
      recoverStamina(player, dt, speed);
    }
    player.kickCooldown = Math.max(0, player.kickCooldown - dt);
    player.stumbleTimer = Math.max(0, player.stumbleTimer - dt);
    player.diveTimer = Math.max(0, player.diveTimer - dt);
    player.jumpTimer = Math.max(0, player.jumpTimer - dt);
    player.celebrateTimer = Math.max(0, player.celebrateTimer - dt);
  }
  separateOverlappingPlayers(match);
}

function updateHumanControl(match, input, dt) {
  if (!input || match.humanTeam < 0) return;
  const controlled = match.controlledPlayer;
  if (!controlled) return;
  const move = input.readMoveVector();
  const sprinting = input.isActionHeld('sprint') && controlled.stamina > 4;
  if (move.active) {
    controlled.intentX = controlled.x + move.x * 120;
    controlled.intentY = controlled.y + move.y * 120;
    controlled.intentSprint = sprinting;
    controlled.facingX = move.x;
    controlled.facingY = move.y;
  } else {
    controlled.intentX = controlled.x;
    controlled.intentY = controlled.y;
    controlled.intentSprint = false;
  }

  if (input.wasActionPressed('switchPlayer')) switchControlledPlayer(match);

  const hasBall = match.ball.owner === controlled;
  if (hasBall) {
    if (input.wasActionPressed('pass')) {
      const aim = input.aimDirectionFor(controlled);
      const target = bestPassTarget(match, controlled, aim.x, aim.y, false)
        || nearestPlayerTo(teamPlayers(match, controlled.team), controlled.x + aim.x * 160, controlled.y + aim.y * 160, (p) => p !== controlled && p.role !== 'GK');
      if (target) passBall(match, controlled, false, target);
    }
    if (input.wasActionPressed('through')) {
      const aim = input.aimDirectionFor(controlled);
      const target = bestPassTarget(match, controlled, aim.x, aim.y, true);
      if (target) passBall(match, controlled, true, target);
    }
    if (input.isActionHeld('shoot')) {
      match.charge.active = true;
      match.charge.player = controlled;
      match.charge.value = clampValue(match.charge.value + dt / 0.95, 0, 1);
      const aim = input.aimDirectionFor(controlled);
      controlled.facingX = aim.x;
      controlled.facingY = aim.y;
      controlled.aimOverride = aim;
      controlled.intentX = controlled.x;
      controlled.intentY = controlled.y;
      controlled.intentSprint = false;
    } else if (match.charge.active && match.charge.player === controlled) {
      shootBall(match, controlled, Math.max(match.charge.value, 0.18));
      match.charge.active = false;
      match.charge.value = 0;
    }
  } else {
    match.charge.active = false;
    match.charge.value = 0;
    if (input.wasActionPressed('tackle')) tackleAttempt(match, controlled);
    if (input.isActionHeld('tackle') && match.ball.owner && match.ball.owner.team !== match.humanTeam) {
      // Double press: the nearest teammate sprints in to screen the passing lane.
      const carrier = match.ball.owner;
      const partners = playersSortedByDistance(
        teamPlayers(match, match.humanTeam),
        carrier.x, carrier.y,
        (p) => p !== controlled && p.role !== 'GK',
      );
      const partner = partners[0];
      if (partner) {
        const screenTarget = bestPassTarget(match, carrier, match.attackDirection[carrier.team], 0, false);
        if (screenTarget) {
          partner.intentX = (carrier.x + screenTarget.x) / 2;
          partner.intentY = (carrier.y + screenTarget.y) / 2;
        } else {
          partner.intentX = carrier.x;
          partner.intentY = carrier.y;
        }
        partner.intentSprint = true;
        drainStamina(partner, dt * 9);
      }
    }
  }
}

function updatePlayState(match, input, dt) {
  match.clockSeconds += dt * match.clockRate;
  if (match.half === 1 && match.clockSeconds >= 2700) {
    enterHalftime(match);
    return;
  }
  if (match.clockSeconds >= 5400) {
    enterFulltime(match);
    return;
  }

  const owner = match.ball.owner;
  const decay = Math.exp(-dt / 25);
  match.recentPossession[0] *= decay;
  match.recentPossession[1] *= decay;
  if (owner) {
    match.stats[owner.team].possessionSeconds += dt;
    match.recentPossession[owner.team] += dt;
  }

  updateHumanControl(match, input, dt);

  for (const teamId of [0, 1]) {
    const carrier = match.ball.owner;
    if (carrier && carrier.team === teamId && teamId !== match.humanTeam) {
      decideCarrierAction(match, carrier, dt);
    }
    shapeTeamWithoutBall(match, teamId, dt);
    runGoalkeeperBrain(match, teamPlayers(match, teamId)[0], dt);
  }

  integratePlayers(match, dt);

  const ballEvents = [];
  updateBallPhysics(match.ball, dt, ballEvents);
  for (const name of ballEvents) {
    if (name === 'post') {
      pushEvent(match, 'post');
      pushEvent(match, 'gasp');
      setCommentary(match, 'Off the woodwork!');
    }
  }
  resolveBallContacts(match);
  if (match.state === 'play') resolveOutOfBounds(match);
  refreshControlledPlayer(match);
}

function updateGoalCelebration(match, dt) {
  const scorer = match.lastScorer;
  const cornerX = match.goalTeam === undefined ? CENTER_X : attackingGoalX(match.attackDirection[match.goalTeam]);
  const cornerY = PITCH_BOTTOM - 24;
  for (const player of match.players) {
    if (player === scorer) {
      player.intentX = cornerX - match.attackDirection[player.team] * 30;
      player.intentY = cornerY;
      player.intentSprint = true;
    } else if (player.team === match.goalTeam) {
      player.intentX = scorer ? scorer.x + (player.slot - 3) * 22 : player.x;
      player.intentY = scorer ? scorer.y + 18 : player.y;
      player.intentSprint = true;
    } else {
      player.intentX = player.x;
      player.intentY = player.y;
      player.intentSprint = false;
    }
  }
  integratePlayers(match, dt);
  updateBallPhysics(match.ball, dt, []);
  match.stateTimer -= dt;
  if (match.stateTimer <= 0) {
    if (match.clockSeconds >= 5400) enterFulltime(match);
    else if (match.half === 1 && match.clockSeconds >= 2700) enterHalftime(match);
    else resetForKickoff(match, opponentTeam(match.goalTeam));
  }
}

export function updateMatch(match, input, dt) {
  match.time += dt;
  match.events.length = 0;
  if (match.state === 'play') {
    updatePlayState(match, input, dt);
  } else if (match.state === 'goal') {
    match.clockSeconds += dt * match.clockRate * 0.35;
    updateGoalCelebration(match, dt);
  } else if (match.state === 'kickoff') {
    integratePlayers(match, dt);
    match.stateTimer -= dt;
    if (match.stateTimer <= 0) {
      match.state = 'play';
      const taker = match.ball.owner;
      if (taker && taker.team !== match.humanTeam) {
        const partner = nearestPlayerTo(teamPlayers(match, taker.team), taker.x, taker.y, (p) => p !== taker && p.role !== 'GK');
        if (partner) passBall(match, taker, false, partner);
      }
      pushEvent(match, 'whistle');
    }
  } else if (match.state === 'setpiece') {
    for (const player of match.players) {
      if (match.pendingSetPiece && match.pendingSetPiece.kind === 'corner') {
        const goalX = attackingGoalX(match.attackDirection[match.pendingSetPiece.team]);
        if (player.role === 'FW' || player.role === 'MF') {
          player.intentX = goalX - match.attackDirection[match.pendingSetPiece.team] * (70 + player.slot * 16);
          player.intentY = CENTER_Y + (player.slot - 3) * 34;
          player.intentSprint = true;
        }
      }
    }
    integratePlayers(match, dt);
    match.stateTimer -= dt;
    if (match.stateTimer <= 0) executeSetPiece(match);
  } else if (match.state === 'halftime') {
    integratePlayers(match, dt);
    match.stateTimer -= dt;
    if (match.stateTimer <= 0) {
      resetForKickoff(match, opponentTeam(match.firstKickoffTeam));
      showBanner(match, 'SECOND HALF', 'Play resumes', 1.4);
    }
  } else if (match.state === 'fulltime') {
    integratePlayers(match, dt);
  }
  updateVisuals(match, dt);
}

export function simulateFullMatch(seed, difficultyIndex, durationMinutes) {
  const match = createMatch({ seed, difficultyIndex, durationMinutes, humanTeam: -1 });
  let steps = 0;
  let sawNaN = false;
  while (match.state !== 'fulltime' && steps < 60 * 60 * 12) {
    updateMatch(match, null, 1 / 60);
    steps += 1;
    if (steps % 240 === 0) {
      for (const player of match.players) {
        if (!Number.isFinite(player.x) || !Number.isFinite(player.y)) sawNaN = true;
      }
      if (!Number.isFinite(match.ball.x) || !Number.isFinite(match.ball.y)) sawNaN = true;
    }
  }
  const finiteStats = match.stats.every((s) => Object.values(s).every((v) => Number.isFinite(v)));
  return {
    ok: match.state === 'fulltime' && !sawNaN && finiteStats,
    seed,
    score: match.score.slice(),
    shots: [match.stats[0].shots, match.stats[1].shots],
    steps,
    playerOfMatch: match.playerOfMatch,
  };
}
