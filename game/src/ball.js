// Ball physics: friction, height and bounce, goalpost rebounds, net capture and dribbling.
import {
  PITCH_LEFT, PITCH_RIGHT, CENTER_Y, GOAL_HALF_HEIGHT, GOAL_DEPTH, CROSSBAR_HEIGHT,
  BALL_GRAVITY, clampValue, normalizeVector,
} from './config.js';

const POST_RADIUS = 6;
const POST_POSITIONS = [
  { x: PITCH_LEFT, y: CENTER_Y - GOAL_HALF_HEIGHT },
  { x: PITCH_LEFT, y: CENTER_Y + GOAL_HALF_HEIGHT },
  { x: PITCH_RIGHT, y: CENTER_Y - GOAL_HALF_HEIGHT },
  { x: PITCH_RIGHT, y: CENTER_Y + GOAL_HALF_HEIGHT },
];

export function createBall() {
  return {
    x: 0,
    y: 0,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    owner: null,
    lastTouchTeam: 0,
    lastKicker: null,
    trail: [],
    spinAngle: 0,
    shotInFlight: false,
  };
}

export function placeBallAt(ball, x, y) {
  ball.x = x;
  ball.y = y;
  ball.z = 0;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
  ball.owner = null;
  ball.trail.length = 0;
  ball.shotInFlight = false;
}

export function giveBallToPlayer(ball, player) {
  ball.owner = player;
  ball.lastTouchTeam = player.team;
  ball.shotInFlight = false;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
  ball.z = 0;
}

export function kickBallToward(ball, kicker, targetX, targetY, speed, lift) {
  const direction = normalizeVector(targetX - ball.x, targetY - ball.y);
  ball.vx = direction.x * speed;
  ball.vy = direction.y * speed;
  ball.vz = lift;
  ball.z = Math.max(ball.z, 2);
  ball.owner = null;
  ball.lastTouchTeam = kicker.team;
  ball.lastKicker = kicker;
  ball.trail.length = 0;
  if (kicker) kicker.kickCooldown = 0.35;
  return direction;
}

export function ballSpeed(ball) {
  return Math.sqrt(ball.vx * ball.vx + ball.vy * ball.vy);
}

export function dribbleBallWithOwner(ball, dt) {
  const owner = ball.owner;
  if (!owner) return;
  const speed = Math.sqrt(owner.vx * owner.vx + owner.vy * owner.vy);
  const ahead = 13 + speed * 0.028;
  const targetX = owner.x + owner.facingX * ahead;
  const targetY = owner.y + owner.facingY * ahead;
  const blend = clampValue(dt * 16, 0, 1);
  ball.x += (targetX - ball.x) * blend;
  ball.y += (targetY - ball.y) * blend;
  ball.z = 0;
  ball.vx = owner.vx;
  ball.vy = owner.vy;
  ball.spinAngle += speed * dt * 0.06;
}

function bounceOffGoalposts(ball, events) {
  for (const post of POST_POSITIONS) {
    const dx = ball.x - post.x;
    const dy = ball.y - post.y;
    const distance = Math.sqrt(dx * dx + dy * dy);
    if (distance < POST_RADIUS + 7 && ball.z < CROSSBAR_HEIGHT + 10) {
      const normal = normalizeVector(dx, dy);
      const dot = ball.vx * normal.x + ball.vy * normal.y;
      if (dot < 0) {
        ball.vx = (ball.vx - 2 * dot * normal.x) * 0.72;
        ball.vy = (ball.vy - 2 * dot * normal.y) * 0.72;
        ball.x = post.x + normal.x * (POST_RADIUS + 8);
        ball.y = post.y + normal.y * (POST_RADIUS + 8);
        ball.shotInFlight = false;
        events.push('post');
      }
    }
  }
}

// Integrates one fixed step. Returns true when the ball crossed a goal line inside the posts
// and under the bar; the match module decides goals, corners and goal kicks from positions.
export function updateBallPhysics(ball, dt, events) {
  if (ball.owner) {
    dribbleBallWithOwner(ball, dt);
    return;
  }
  ball.trail.push({ x: ball.x, y: ball.y, z: ball.z });
  if (ball.trail.length > 14) ball.trail.shift();

  const airborne = ball.z > 0.5 || ball.vz > 0;
  const drag = airborne ? 0.12 : 0.85;
  const keep = Math.exp(-drag * dt);
  ball.vx *= keep;
  ball.vy *= keep;
  if (!airborne && ballSpeed(ball) < 6) {
    ball.vx = 0;
    ball.vy = 0;
  }

  ball.vz -= BALL_GRAVITY * dt;
  ball.z += ball.vz * dt;
  if (ball.z <= 0) {
    ball.z = 0;
    ball.vz = ball.vz < -70 ? -ball.vz * 0.38 : 0;
  }

  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.spinAngle += ballSpeed(ball) * dt * 0.05;

  bounceOffGoalposts(ball, events);

  // The net swallows a scored ball: once it is inside the goal frame, kill its pace.
  const insideLeftGoal = ball.x < PITCH_LEFT && Math.abs(ball.y - CENTER_Y) < GOAL_HALF_HEIGHT && ball.z < CROSSBAR_HEIGHT;
  const insideRightGoal = ball.x > PITCH_RIGHT && Math.abs(ball.y - CENTER_Y) < GOAL_HALF_HEIGHT && ball.z < CROSSBAR_HEIGHT;
  if (insideLeftGoal) {
    ball.x = Math.max(ball.x, PITCH_LEFT - GOAL_DEPTH + 8);
    ball.vx *= 0.4;
    ball.vy *= 0.6;
  }
  if (insideRightGoal) {
    ball.x = Math.min(ball.x, PITCH_RIGHT + GOAL_DEPTH - 8);
    ball.vx *= 0.4;
    ball.vy *= 0.6;
  }
}

export function ballCrossedGoalLine(ball) {
  if (ball.x < PITCH_LEFT - 4) return 'left';
  if (ball.x > PITCH_RIGHT + 4) return 'right';
  return null;
}

export function ballIsGoal(ball) {
  const side = ballCrossedGoalLine(ball);
  if (!side) return null;
  if (Math.abs(ball.y - CENTER_Y) < GOAL_HALF_HEIGHT && ball.z < CROSSBAR_HEIGHT) return side;
  return null;
}
