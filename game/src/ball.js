// Ball physics: dribbling, passes that travel, shots that rise, posts, nets and bounds.

import {
  PITCH_LEFT, PITCH_RIGHT, PITCH_TOP, PITCH_BOTTOM, PITCH_CENTER_Y,
  GOAL_MOUTH_HALF, GOAL_BAR_HEIGHT, BALL_RADIUS, POST_RADIUS,
  BALL_FRICTION, BALL_GRAVITY, clampValue, normalizeVector,
} from './config.js';

export function createBall() {
  return {
    x: 640, y: 384, vx: 0, vy: 0, z: 0, vz: 0,
    owner: null, lastTouchTeam: 0, receiver: null, passFromTeam: -1,
    isShot: false, shotTeam: -1, spin: 0, netPulse: 0, netSide: 0,
    looseTimer: 0, trail: [],
  };
}

function recordTrailPoint(ball) {
  const speed = Math.sqrt(ball.vx * ball.vx + ball.vy * ball.vy);
  if (speed < 170) {
    if (ball.trail.length > 0) ball.trail.shift();
    return;
  }
  const last = ball.trail[ball.trail.length - 1];
  if (last) {
    const dx = ball.x - last.x;
    const dy = ball.y - last.y;
    if (dx * dx + dy * dy < 49) return;
  }
  ball.trail.push({ x: ball.x, y: ball.y, z: ball.z });
  if (ball.trail.length > 16) ball.trail.shift();
}

export function placeBallAt(ball, x, y) {
  ball.x = x;
  ball.y = y;
  ball.vx = 0;
  ball.vy = 0;
  ball.z = 0;
  ball.vz = 0;
  ball.owner = null;
  ball.receiver = null;
  ball.isShot = false;
  ball.trail = [];
}

export function giveBallToPlayer(ball, player) {
  ball.owner = player;
  ball.receiver = null;
  ball.isShot = false;
  ball.trail = [];
  ball.lastTouchTeam = player.team;
  ball.vx = 0;
  ball.vy = 0;
  ball.z = 0;
  ball.vz = 0;
  ball.x = player.x + player.facingX * 16;
  ball.y = player.y + player.facingY * 16;
}

export function kickBallToward(ball, fromPlayer, targetX, targetY, speed, lift) {
  const direction = normalizeVector(targetX - ball.x, targetY - ball.y);
  ball.owner = null;
  ball.vx = direction.x * speed;
  ball.vy = direction.y * speed;
  ball.vz = lift;
  ball.z = Math.max(ball.z, 0);
  ball.lastTouchTeam = fromPlayer.team;
  ball.looseTimer = 0;
  ball.spin = direction.x * 2;
  ball.trail = [{ x: ball.x, y: ball.y, z: ball.z }];
  fromPlayer.kickCooldown = 0.35;
  return direction;
}

export function dribbleBallWithOwner(ball, dt) {
  const owner = ball.owner;
  if (!owner) return;
  const lead = 15 + owner.speedNow * 0.035;
  const targetX = owner.x + owner.facingX * lead;
  const targetY = owner.y + owner.facingY * lead;
  const pull = clampValue(dt * 14, 0, 1);
  ball.x += (targetX - ball.x) * pull;
  ball.y += (targetY - ball.y) * pull;
  ball.vx = owner.vx;
  ball.vy = owner.vy;
  ball.z = 0;
  ball.vz = 0;
  ball.spin += dt * owner.speedNow * 0.02;
  if (ball.trail.length > 0) ball.trail.shift();
}

export function stepLooseBall(ball, dt, events) {
  ball.looseTimer += dt;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  if (ball.z > 0 || ball.vz > 0) {
    ball.vz -= BALL_GRAVITY * dt;
    ball.z += ball.vz * dt;
    if (ball.z <= 0) {
      ball.z = 0;
      if (ball.vz < -120) {
        ball.vz = -ball.vz * 0.42;
        ball.vx *= 0.82;
        ball.vy *= 0.82;
        events.push({ type: 'bounce' });
      } else {
        ball.vz = 0;
      }
    }
  }
  if (ball.z === 0) {
    const speed = Math.sqrt(ball.vx * ball.vx + ball.vy * ball.vy);
    if (speed > 0) {
      const slowed = Math.max(0, speed - BALL_FRICTION * dt - speed * 0.55 * dt);
      ball.vx = (ball.vx / speed) * slowed;
      ball.vy = (ball.vy / speed) * slowed;
    }
  } else {
    ball.vx *= 1 - 0.12 * dt;
    ball.vy *= 1 - 0.12 * dt;
  }
  ball.spin += dt * Math.sqrt(ball.vx * ball.vx + ball.vy * ball.vy) * 0.02;
  recordTrailPoint(ball);
  bounceBallOffPosts(ball, events);
}

function bounceBallOffPosts(ball, events) {
  const posts = [
    { x: PITCH_LEFT, y: PITCH_CENTER_Y - GOAL_MOUTH_HALF },
    { x: PITCH_LEFT, y: PITCH_CENTER_Y + GOAL_MOUTH_HALF },
    { x: PITCH_RIGHT, y: PITCH_CENTER_Y - GOAL_MOUTH_HALF },
    { x: PITCH_RIGHT, y: PITCH_CENTER_Y + GOAL_MOUTH_HALF },
  ];
  for (const post of posts) {
    const dx = ball.x - post.x;
    const dy = ball.y - post.y;
    const distance = Math.sqrt(dx * dx + dy * dy);
    const minimum = BALL_RADIUS + POST_RADIUS;
    if (distance > 0.01 && distance < minimum && ball.z < GOAL_BAR_HEIGHT + 6) {
      const normal = normalizeVector(dx, dy);
      ball.x = post.x + normal.x * minimum;
      ball.y = post.y + normal.y * minimum;
      const dot = ball.vx * normal.x + ball.vy * normal.y;
      if (dot < 0) {
        ball.vx -= 1.75 * dot * normal.x;
        ball.vy -= 1.75 * dot * normal.y;
        ball.vx *= 0.72;
        ball.vy *= 0.72;
        events.push({ type: 'post' });
      }
    }
  }
}

export function checkBallCrossedGoalLine(ball, attackDir) {
  const insideMouth = Math.abs(ball.y - PITCH_CENTER_Y) < GOAL_MOUTH_HALF - 2;
  if (!insideMouth) return null;
  if (ball.x < PITCH_LEFT - BALL_RADIUS * 0.4) {
    const goalForTeam = attackDir[0] < 0 ? 0 : 1;
    return ball.z <= GOAL_BAR_HEIGHT ? { goalForTeam, side: -1 } : { overBar: true, side: -1 };
  }
  if (ball.x > PITCH_RIGHT + BALL_RADIUS * 0.4) {
    const goalForTeam = attackDir[0] > 0 ? 0 : 1;
    return ball.z <= GOAL_BAR_HEIGHT ? { goalForTeam, side: 1 } : { overBar: true, side: 1 };
  }
  return null;
}

export function checkBallOutOfBounds(ball) {
  if (ball.y < PITCH_TOP - BALL_RADIUS) return { kind: 'throwin', side: -1 };
  if (ball.y > PITCH_BOTTOM + BALL_RADIUS) return { kind: 'throwin', side: 1 };
  if (ball.x < PITCH_LEFT - BALL_RADIUS) return { kind: 'goalline', side: -1 };
  if (ball.x > PITCH_RIGHT + BALL_RADIUS) return { kind: 'goalline', side: 1 };
  return null;
}

export function ballSpeed(ball) {
  return Math.sqrt(ball.vx * ball.vx + ball.vy * ball.vy);
}

export function trapLooseBall(ball, player) {
  const speed = ballSpeed(ball);
  if (ball.z > 26) return false;
  const dx = ball.x - player.x;
  const dy = ball.y - player.y;
  const distance = Math.sqrt(dx * dx + dy * dy);
  const reach = ball.z > 8 ? 20 : 24;
  if (distance > reach) return false;
  if (speed > 430 && ball.receiver !== player) return false;
  giveBallToPlayer(ball, player);
  return true;
}
