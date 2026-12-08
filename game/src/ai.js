// Team intelligence: formation shape, pressing traps, support runs, carrier decisions and the keeper.
import {
  PITCH_LEFT, PITCH_RIGHT, PITCH_TOP, PITCH_BOTTOM, CENTER_X, CENTER_Y, GOAL_HALF_HEIGHT,
  PLAYERS_PER_TEAM, clampValue, distanceBetween, normalizeVector, angleBetweenVectors,
  attackingGoalX, defendingGoalX,
} from './config.js';
import { shiftedAnchorForPlayer, playersSortedByDistance, drainStamina } from './players.js';

export function teamPlayers(match, teamId) {
  return match.players.slice(teamId * PLAYERS_PER_TEAM, teamId * PLAYERS_PER_TEAM + PLAYERS_PER_TEAM);
}

export function opponentTeam(teamId) {
  return teamId === 0 ? 1 : 0;
}

export function opennessOfPlayer(match, player) {
  let nearest = Infinity;
  for (const opponent of teamPlayers(match, opponentTeam(player.team))) {
    const d = distanceBetween(player.x, player.y, opponent.x, opponent.y);
    if (d < nearest) nearest = d;
  }
  return nearest;
}

export function bestPassTarget(match, passer, aimX, aimY, throughBall) {
  let best = null;
  let bestScore = -Infinity;
  for (const mate of teamPlayers(match, passer.team)) {
    if (mate === passer || mate.role === 'GK') continue;
    const dx = mate.x - passer.x;
    const dy = mate.y - passer.y;
    const distance = Math.sqrt(dx * dx + dy * dy);
    if (distance < 30) continue;
    const angle = angleBetweenVectors(aimX, aimY, dx, dy);
    if (angle > 1.15) continue;
    const openness = opennessOfPlayer(match, mate);
    const forwardGain = (mate.x - passer.x) * match.attackDirection[passer.team];
    let score = openness * 1.4 - angle * 130 - distance * 0.12 + forwardGain * 0.35;
    if (throughBall) score += forwardGain * 0.5 + (mate.role === 'FW' ? 40 : 0);
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}

export function passingLaneBlocked(match, fromX, fromY, toX, toY, teamId) {
  for (const opponent of teamPlayers(match, opponentTeam(teamId))) {
    const length = distanceBetween(fromX, fromY, toX, toY);
    if (length < 1) return false;
    const t = clampValue(((opponent.x - fromX) * (toX - fromX) + (opponent.y - fromY) * (toY - fromY)) / (length * length), 0, 1);
    const px = fromX + (toX - fromX) * t;
    const py = fromY + (toY - fromY) * t;
    if (distanceBetween(opponent.x, opponent.y, px, py) < 22) return true;
  }
  return false;
}

// The two nearest defenders split the work: one presses the carrier, the other screens the
// most dangerous passing lane. Everyone else holds a goal-side anchor.
export function assignPressingTrap(match, teamId) {
  const carrier = match.ball.owner;
  if (!carrier || carrier.team === teamId) return { presser: null, screener: null };
  const outfield = teamPlayers(match, teamId).filter((p) => p.role !== 'GK');
  const sorted = playersSortedByDistance(outfield, carrier.x, carrier.y);
  const presser = sorted[0] || null;
  let screener = null;
  let bestThreat = -Infinity;
  for (const mate of teamPlayers(match, carrier.team)) {
    if (mate === carrier || mate.role === 'GK') continue;
    const threat = opennessOfPlayer(match, mate) + (mate.x - carrier.x) * match.attackDirection[carrier.team] * 0.4;
    if (threat > bestThreat) {
      bestThreat = threat;
      screener = mate;
    }
  }
  const screenerPlayer = sorted.find((p) => p !== presser) || null;
  return { presser, screener: screenerPlayer, screenedTarget: screener };
}

export function decideCarrierAction(match, carrier, dt) {
  const difficulty = match.difficulty;
  const isOpponent = carrier.team !== match.humanTeam;
  const speedFactor = isOpponent ? difficulty.opponentSpeed : 1;
  const goalX = attackingGoalX(match.attackDirection[carrier.team]);
  const distanceToGoal = distanceBetween(carrier.x, carrier.y, goalX, CENTER_Y);
  const nearestDefender = playersSortedByDistance(
    teamPlayers(match, opponentTeam(carrier.team)),
    carrier.x, carrier.y,
    (p) => p.role !== 'GK',
  )[0];
  const pressure = nearestDefender ? distanceBetween(carrier.x, carrier.y, nearestDefender.x, nearestDefender.y) : 999;

  carrier.decisionTimer = (carrier.decisionTimer || 0) - dt;
  if (carrier.decisionTimer > 0) {
    carrier.intentX = goalX;
    carrier.intentY = CENTER_Y + (carrier.y - CENTER_Y) * 0.4;
    carrier.intentSprint = pressure > 90;
    return;
  }
  carrier.decisionTimer = 0.22 + match.rng.next() * 0.2;

  const shootingRange = carrier.role === 'FW' ? 320 : 260;
  const shootingAngle = Math.abs(carrier.y - CENTER_Y) < 210;
  if (distanceToGoal < shootingRange && shootingAngle && match.rng.chance(0.72)) {
    const charge = clampValue(0.45 + distanceToGoal / 420 + match.rng.between(-0.08, 0.12), 0.3, 0.95);
    match.shootBall(carrier, charge);
    return;
  }

  const aim = normalizeVector(goalX - carrier.x, CENTER_Y - carrier.y);
  if (pressure < 78) {
    const through = match.rng.chance(0.4);
    const target = bestPassTarget(match, carrier, aim.x, aim.y, through);
    if (target) {
      match.passBall(carrier, through, target);
      return;
    }
  }
  if (match.rng.chance(0.24 * (isOpponent ? difficulty.reaction : 1))) {
    const target = bestPassTarget(match, carrier, aim.x, aim.y, false);
    if (target && !passingLaneBlocked(match, carrier.x, carrier.y, target.x, target.y, carrier.team)) {
      match.passBall(carrier, false, target);
      return;
    }
  }

  // Dribble: head for goal, veering away from the nearest defender's shoulder.
  let steerX = goalX;
  let steerY = CENTER_Y + (carrier.y - CENTER_Y) * 0.35;
  if (nearestDefender && pressure < 120) {
    const away = normalizeVector(carrier.x - nearestDefender.x, carrier.y - nearestDefender.y);
    steerX = carrier.x + away.x * 90 + match.attackDirection[carrier.team] * 70;
    steerY = carrier.y + away.y * 90;
  }
  carrier.intentX = clampValue(steerX, PITCH_LEFT + 14, PITCH_RIGHT - 14);
  carrier.intentY = clampValue(steerY, PITCH_TOP + 14, PITCH_BOTTOM - 14);
  carrier.intentSprint = pressure > 70 && carrier.stamina > 30;
  carrier.intentSpeed = speedFactor;
}

// Off-the-ball shape: anchors slide with the ball, forwards bend diagonal runs into the
// channels, midfielders open a passing angle, and the far-side winger keeps the width.
export function shapeTeamWithoutBall(match, teamId, dt) {
  const attackDirection = match.attackDirection[teamId];
  const teamHasBall = match.ball.owner && match.ball.owner.team === teamId;
  const trap = assignPressingTrap(match, teamId);
  for (const player of teamPlayers(match, teamId)) {
    if (player.role === 'GK') continue;
    if (match.ball.owner === player) continue;
    if (player === match.controlledPlayer) continue;
    const anchor = shiftedAnchorForPlayer(match, player);
    let targetX = anchor.x;
    let targetY = anchor.y;
    let sprint = false;

    if (!teamHasBall && trap.presser === player && match.ball.owner) {
      const carrier = match.ball.owner;
      const goalSide = normalizeVector(defendingGoalX(attackDirection) - carrier.x, CENTER_Y - carrier.y);
      targetX = carrier.x + goalSide.x * 20;
      targetY = carrier.y + goalSide.y * 20;
      sprint = player.stamina > 22;
      drainStamina(player, dt * 6 * match.difficulty.pressStrength);
      if (distanceBetween(player.x, player.y, carrier.x, carrier.y) < 40 && player.kickCooldown <= 0) {
        match.tackleAttempt(player);
      }
    } else if (!teamHasBall && trap.screener === player && trap.screenedTarget && match.ball.owner) {
      targetX = (match.ball.owner.x + trap.screenedTarget.x) / 2;
      targetY = (match.ball.owner.y + trap.screenedTarget.y) / 2;
      sprint = true;
    } else if (teamHasBall) {
      if (player.role === 'FW') {
        const channelY = player.slot === 5 ? CENTER_Y - 120 : CENTER_Y + 120;
        targetX = anchor.x + attackDirection * 90;
        targetY = channelY + (match.ball.y - CENTER_Y) * 0.25;
        sprint = true;
      } else if (player.role === 'MF') {
        targetX = anchor.x + attackDirection * 30;
        targetY = anchor.y + (player.y < match.ball.y ? -36 : 36);
      }
    } else if (!match.ball.owner) {
      const loose = playersSortedByDistance(teamPlayers(match, teamId), match.ball.x, match.ball.y, (p) => p.role !== 'GK');
      if (loose[0] === player) {
        targetX = match.ball.x;
        targetY = match.ball.y;
        sprint = true;
      }
    }

    player.intentX = clampValue(targetX, PITCH_LEFT + 12, PITCH_RIGHT - 12);
    player.intentY = clampValue(targetY, PITCH_TOP + 12, PITCH_BOTTOM - 12);
    player.intentSprint = sprint;
    player.intentSpeed = teamId === match.humanTeam ? 1 : match.difficulty.opponentSpeed;
  }
}

// The keeper guards the near-post arc, rushes loose balls in the box, and launches a full
// dive when a shot is on its way past him.
export function runGoalkeeperBrain(match, keeper, dt) {
  const attackDirection = match.attackDirection[keeper.team];
  const goalX = defendingGoalX(attackDirection);
  const inward = attackDirection > 0 ? 1 : -1;
  const ball = match.ball;
  const ballDistance = distanceBetween(keeper.x, keeper.y, ball.x, ball.y);

  if (ball.owner === keeper) {
    keeper.holdTimer = (keeper.holdTimer || 0) + dt;
    keeper.intentX = goalX + inward * 26;
    keeper.intentY = CENTER_Y;
    keeper.intentSprint = false;
    if (keeper.holdTimer > 1.1) {
      keeper.holdTimer = 0;
      const target = bestPassTarget(match, keeper, attackDirection, 0, false);
      if (target) match.passBall(keeper, false, target);
    }
    return;
  }
  keeper.holdTimer = 0;

  const shotComing = ball.shotInFlight && ((inward > 0 && ball.vx < -160) || (inward < 0 && ball.vx > 160));
  if (shotComing && ballDistance < 190) {
    const timeToGoal = Math.abs((goalX - ball.x) / (ball.vx || 1));
    const crossY = ball.y + ball.vy * timeToGoal;
    keeper.diveTimer = 0.55;
    keeper.diveDirectionY = crossY >= keeper.y ? 1 : -1;
    keeper.intentX = goalX + inward * 12;
    keeper.intentY = clampValue(crossY, CENTER_Y - GOAL_HALF_HEIGHT - 16, CENTER_Y + GOAL_HALF_HEIGHT + 16);
    keeper.intentSprint = true;
    keeper.intentSpeed = 1.6;
    return;
  }

  const looseInBox = !ball.owner && Math.abs(ball.x - goalX) < 130 && Math.abs(ball.y - CENTER_Y) < 170;
  if (looseInBox && ballDistance < 150) {
    keeper.intentX = ball.x;
    keeper.intentY = ball.y;
    keeper.intentSprint = true;
    keeper.intentSpeed = 1.2;
    return;
  }

  const angle = Math.atan2(ball.y - CENTER_Y, Math.abs(ball.x - goalX) + 40);
  const depth = clampValue(30 - Math.abs(ball.x - goalX) * 0.02, 12, 30);
  keeper.intentX = goalX + inward * depth;
  keeper.intentY = CENTER_Y + Math.sin(angle) * 46;
  keeper.intentSprint = false;
  keeper.intentSpeed = 1;
}
