// Team intelligence: formation shape, pressing, support runs, carrier choices, goalkeeping.

import {
  PITCH_LEFT, PITCH_RIGHT, PITCH_TOP, PITCH_BOTTOM, PITCH_CENTER_X, PITCH_CENTER_Y,
  PITCH_WIDTH, PITCH_HEIGHT, GOAL_MOUTH_HALF, clampValue, normalizeVector, distanceBetween,
} from './config.js';
import { formationAnchorPoint, nearestPlayerToPoint } from './players.js';
import { ballSpeed } from './ball.js';

export function attackingGoalX(match, teamId) {
  return match.attackDir[teamId] > 0 ? PITCH_RIGHT : PITCH_LEFT;
}

export function defendingGoalX(match, teamId) {
  return match.attackDir[teamId] > 0 ? PITCH_LEFT : PITCH_RIGHT;
}

export function anchorTargetForPlayer(match, player) {
  const attackDir = match.attackDir[player.team];
  const base = formationAnchorPoint(player.team, player.slot, attackDir);
  const ballShiftX = (match.ball.x - PITCH_CENTER_X) * 0.30;
  const ballShiftY = (match.ball.y - PITCH_CENTER_Y) * 0.10;
  let targetX = base.x + ballShiftX;
  let targetY = base.y + ballShiftY;
  const teamHasBall = match.ball.owner && match.ball.owner.team === player.team;
  if (teamHasBall) {
    if (player.role === 'FW') {
      targetX += attackDir * 66;
      targetY += (PITCH_CENTER_Y - targetY) * 0.22;
    } else if (player.role === 'MF') {
      targetX += attackDir * 34;
    } else if (player.role === 'DF') {
      targetX += attackDir * 18;
    }
  } else {
    if (player.role !== 'GK') targetX -= attackDir * 42;
  }
  return {
    x: clampValue(targetX, PITCH_LEFT + 16, PITCH_RIGHT - 16),
    y: clampValue(targetY, PITCH_TOP + 14, PITCH_BOTTOM - 14),
  };
}

export function opennessOfPlayer(match, player) {
  let nearest = Infinity;
  for (const opponent of match.players) {
    if (opponent.team === player.team) continue;
    const distance = distanceBetween(player.x, player.y, opponent.x, opponent.y);
    if (distance < nearest) nearest = distance;
  }
  return nearest;
}

export function choosePassReceiver(match, passer, aimDirection, throughBall) {
  const attackDir = match.attackDir[passer.team];
  let best = null;
  let bestScore = -Infinity;
  for (const mate of match.players) {
    if (mate.team !== passer.team || mate === passer || mate.role === 'GK') continue;
    const dx = mate.x - passer.x;
    const dy = mate.y - passer.y;
    const distance = Math.sqrt(dx * dx + dy * dy);
    if (distance < 30) continue;
    const direction = normalizeVector(dx, dy);
    let score = 0;
    if (aimDirection) score += (direction.x * aimDirection.x + direction.y * aimDirection.y) * 2.4;
    score += clampValue(opennessOfPlayer(match, mate) / 90, 0, 1.4);
    score += clampValue((attackDir * dx) / 260, -0.7, 1.1);
    score -= clampValue(distance / 700, 0, 0.8);
    if (throughBall && mate.role === 'FW') score += 0.7;
    if (score > bestScore) { bestScore = score; best = mate; }
  }
  if (!best) return null;
  let targetX = best.x + best.vx * 0.35;
  let targetY = best.y + best.vy * 0.35;
  if (throughBall) {
    targetX += attackDir * 74;
    targetY += (PITCH_CENTER_Y - best.y) * 0.18;
  }
  return {
    receiver: best,
    targetX: clampValue(targetX, PITCH_LEFT + 10, PITCH_RIGHT - 10),
    targetY: clampValue(targetY, PITCH_TOP + 10, PITCH_BOTTOM - 10),
  };
}

export function pressingAssignments(match, defendingTeam) {
  const carrier = match.ball.owner;
  if (!carrier || carrier.team === defendingTeam) return { presser: null, cover: null };
  const sorted = match.players
    .filter((player) => player.team === defendingTeam && player.role !== 'GK')
    .sort((a, b) => distanceBetween(a.x, a.y, carrier.x, carrier.y) - distanceBetween(b.x, b.y, carrier.x, carrier.y));
  let presser = sorted[0] || null;
  let cover = sorted[1] || null;
  if (defendingTeam === match.playerTeam && !match.demoMode) {
    const nonControlled = sorted.filter((player) => player !== match.controlled);
    presser = nonControlled[0] || null;
    cover = nonControlled[1] || null;
  }
  return { presser, cover };
}

export function coverLanePoint(match, carrier, coverPlayer) {
  let danger = null;
  let dangerScore = -Infinity;
  for (const mate of match.players) {
    if (mate.team !== carrier.team || mate === carrier || mate.role === 'GK') continue;
    const progress = match.attackDir[carrier.team] * (mate.x - carrier.x);
    const score = progress + opennessOfPlayer(match, mate) * 0.4;
    if (score > dangerScore) { dangerScore = score; danger = mate; }
  }
  if (!danger) return anchorTargetForPlayer(match, coverPlayer);
  return {
    x: carrier.x + (danger.x - carrier.x) * 0.42,
    y: carrier.y + (danger.y - carrier.y) * 0.42,
  };
}

export function keeperTargetPoint(match, keeper) {
  const ownGoalX = defendingGoalX(match, keeper.team);
  const outward = match.attackDir[keeper.team] > 0 ? 1 : -1;
  const ball = match.ball;
  const ballDistance = distanceBetween(ball.x, ball.y, ownGoalX, PITCH_CENTER_Y);
  const looseNearBox = !ball.owner && ballDistance < 190 && ballSpeed(ball) < 200;
  if (looseNearBox && ball.z < 14) return { x: ball.x, y: ball.y };
  const standOut = clampValue(ballDistance * 0.055, 8, 44);
  const y = PITCH_CENTER_Y + clampValue((ball.y - PITCH_CENTER_Y) * 0.58, -GOAL_MOUTH_HALF - 26, GOAL_MOUTH_HALF + 26);
  return { x: ownGoalX + outward * standOut, y };
}

export function predictBallCrossingY(ball, goalX) {
  if (Math.abs(ball.vx) < 20) return null;
  const time = (goalX - ball.x) / ball.vx;
  if (time < 0 || time > 2.2) return null;
  return ball.y + ball.vy * time;
}

export function decideBallCarrierAction(match, owner, dt) {
  const difficulty = match.difficulty;
  const attackDir = match.attackDir[owner.team];
  const goalX = attackingGoalX(match, owner.team);
  const distanceToGoal = distanceBetween(owner.x, owner.y, goalX, PITCH_CENTER_Y);
  const nearestDefender = nearestPlayerToPoint(match.players, owner.x, owner.y, 1 - owner.team, false);
  const defenderDistance = nearestDefender ? distanceBetween(owner.x, owner.y, nearestDefender.x, nearestDefender.y) : 999;
  owner.decisionTimer -= dt;

  const shootingRange = owner.role === 'FW' ? 288 : 238;
  const centralEnough = Math.abs(owner.y - PITCH_CENTER_Y) < 175;
  if (distanceToGoal < shootingRange && centralEnough && owner.kickCooldown <= 0) {
    const keeper = match.players.find((player) => player.team !== owner.team && player.role === 'GK');
    const farPostY = keeper && keeper.y > PITCH_CENTER_Y
      ? PITCH_CENTER_Y - GOAL_MOUTH_HALF + 12
      : PITCH_CENTER_Y + GOAL_MOUTH_HALF - 12;
    const error = (match.rng.nextRandom() * 2 - 1) * difficulty.shotError * 130;
    const charge = clampValue(distanceToGoal / 330, 0.3, 0.9);
    return { type: 'shoot', targetX: goalX, targetY: farPostY + error, charge };
  }

  if ((defenderDistance < 96 || owner.decisionTimer <= 0) && owner.kickCooldown <= 0) {
    owner.decisionTimer = difficulty.aiReaction * (1.6 + match.rng.nextRandom());
    const through = match.rng.randomChance(0.3);
    const choice = choosePassReceiver(match, owner, { x: attackDir, y: 0 }, through);
    if (choice) {
      const errorScale = difficulty.passError * 90;
      choice.targetX += (match.rng.nextRandom() * 2 - 1) * errorScale * 0.4;
      choice.targetY += (match.rng.nextRandom() * 2 - 1) * errorScale;
      return { type: 'pass', receiver: choice.receiver, targetX: choice.targetX, targetY: choice.targetY, through };
    }
  }

  const weave = Math.sin(match.elapsed * 2.1 + owner.slot * 1.7) * 26;
  let targetX = goalX;
  let targetY = PITCH_CENTER_Y + weave + (owner.y - PITCH_CENTER_Y) * 0.35;
  if (nearestDefender && defenderDistance < 130) {
    const away = normalizeVector(owner.x - nearestDefender.x, owner.y - nearestDefender.y);
    targetX += away.x * 90;
    targetY += away.y * 90;
  }
  return { type: 'dribble', targetX, targetY };
}

export function computeAiMoveTarget(match, player) {
  const ball = match.ball;
  const difficulty = match.difficulty;
  const isPlayerTeam = player.team === match.playerTeam && !match.demoMode;
  const teamSpeed = isPlayerTeam ? 0.96 : difficulty.aiSpeed;

  if (player.role === 'GK') {
    return { ...keeperTargetPoint(match, player), speedScale: 1.02, pressing: false };
  }

  if (ball.owner === player) {
    const action = decideBallCarrierAction(match, player, match.frameDt);
    return { action, speedScale: teamSpeed, pressing: false };
  }

  if (!ball.owner) {
    if (ball.receiver === player) {
      const leadTime = clampValue(distanceBetween(player.x, player.y, ball.x, ball.y) / 420, 0, 0.7);
      return {
        x: clampValue(ball.x + ball.vx * leadTime, PITCH_LEFT, PITCH_RIGHT),
        y: clampValue(ball.y + ball.vy * leadTime, PITCH_TOP, PITCH_BOTTOM),
        speedScale: 1.05, pressing: false,
      };
    }
    const nearestOnTeam = nearestPlayerToPoint(match.players, ball.x, ball.y, player.team, true);
    if (nearestOnTeam === player && ball.z < 20) {
      return { x: ball.x, y: ball.y, speedScale: 1.04, pressing: false };
    }
    return { ...anchorTargetForPlayer(match, player), speedScale: teamSpeed * 0.92, pressing: false };
  }

  if (ball.owner.team === player.team) {
    const anchor = anchorTargetForPlayer(match, player);
    if (player.role === 'FW') {
      const runSide = player.y < PITCH_CENTER_Y ? -1 : 1;
      anchor.x += match.attackDir[player.team] * 30;
      anchor.y += runSide * 18 * Math.sin(match.elapsed * 0.7 + player.slot);
    }
    return { ...anchor, speedScale: teamSpeed, pressing: false };
  }

  const { presser, cover } = pressingAssignments(match, player.team);
  const carrier = ball.owner;
  if (player === presser) {
    const carrierDistance = distanceBetween(player.x, player.y, carrier.x, carrier.y);
    const withinRange = carrierDistance < difficulty.pressRange || match.teamPress;
    if (withinRange) {
      const approachX = carrier.x - carrier.facingX * 10;
      const approachY = carrier.y - carrier.facingY * 10;
      return { x: approachX, y: approachY, speedScale: teamSpeed * 1.12, pressing: true, wantsTackle: carrierDistance < 38 };
    }
  }
  if (player === cover) {
    if (match.teamPress && player.team === match.playerTeam) {
      return { x: carrier.x, y: carrier.y, speedScale: teamSpeed * 1.05, pressing: true, wantsTackle: false };
    }
    return { ...coverLanePoint(match, carrier, player), speedScale: teamSpeed, pressing: false };
  }
  return { ...anchorTargetForPlayer(match, player), speedScale: teamSpeed * 0.94, pressing: false };
}
