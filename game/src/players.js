// Players: squad creation, formation anchors, movement, stamina and kickoff placement.
import {
  PITCH_LEFT, PITCH_RIGHT, PITCH_TOP, PITCH_BOTTOM, PITCH_WIDTH, PITCH_HEIGHT, CENTER_X, CENTER_Y,
  SQUADS, SLOT_ROLES, FORMATION_ANCHORS, PLAYERS_PER_TEAM,
  PLAYER_BASE_SPEED, PLAYER_SPRINT_SPEED, KEEPER_BASE_SPEED,
  clampValue, distanceBetween, normalizeVector,
} from './config.js';

const SKIN_TONES = ['#e8b98a', '#c98d5f', '#8a5a3b', '#f0c9a0', '#6f452a', '#d9a06b', '#b57e52'];

export function createTeamPlayers(teamId, attackDirection) {
  const players = [];
  for (let slot = 0; slot < PLAYERS_PER_TEAM; slot++) {
    const squad = SQUADS[teamId][slot];
    const anchor = formationAnchorPoint(teamId, slot, attackDirection);
    players.push({
      team: teamId,
      slot,
      role: SLOT_ROLES[slot],
      name: squad.name,
      number: squad.number,
      skinTone: SKIN_TONES[(slot + teamId * 3) % SKIN_TONES.length],
      x: anchor.x,
      y: anchor.y,
      vx: 0,
      vy: 0,
      facingX: attackDirection,
      facingY: 0,
      stamina: 100,
      runPhase: slot * 0.7,
      stumbleTimer: 0,
      diveTimer: 0,
      diveDirectionY: 0,
      jumpTimer: 0,
      celebrateTimer: 0,
      kickCooldown: 0,
      goals: 0,
      shotsTaken: 0,
      tacklesWon: 0,
      passesMade: 0,
      intentX: anchor.x,
      intentY: anchor.y,
      intentSprint: false,
    });
  }
  return players;
}

export function formationAnchorPoint(teamId, slot, attackDirection) {
  const anchor = FORMATION_ANCHORS[slot];
  const depth = attackDirection > 0 ? anchor.x : 1 - anchor.x;
  return {
    x: PITCH_LEFT + depth * PITCH_WIDTH,
    y: PITCH_TOP + anchor.y * PITCH_HEIGHT,
  };
}

// The whole block slides with the ball: forwards press up when the ball is deep in attack,
// and everyone drops toward their own goal when defending.
export function shiftedAnchorForPlayer(match, player) {
  const attackDirection = match.attackDirection[player.team];
  const base = formationAnchorPoint(player.team, player.slot, attackDirection);
  const ballDepth = (match.ball.x - CENTER_X) / (PITCH_WIDTH / 2);
  const teamHasBall = match.ball.owner && match.ball.owner.team === player.team;
  const shift = ballDepth * (teamHasBall ? 0.16 : 0.22) * PITCH_WIDTH * 0.5;
  const squeezeY = (match.ball.y - CENTER_Y) * 0.18;
  return {
    x: clampValue(base.x + shift, PITCH_LEFT + 18, PITCH_RIGHT - 18),
    y: clampValue(base.y + squeezeY, PITCH_TOP + 16, PITCH_BOTTOM - 16),
  };
}

export function staminaSpeedFactor(player) {
  if (player.stamina >= 30) return 1;
  return 0.72 + (player.stamina / 30) * 0.28;
}

export function topSpeedForPlayer(player, sprinting) {
  const base = player.role === 'GK' ? KEEPER_BASE_SPEED : sprinting ? PLAYER_SPRINT_SPEED : PLAYER_BASE_SPEED;
  return base * staminaSpeedFactor(player);
}

export function movePlayerToward(player, targetX, targetY, speedScale, dt) {
  const dx = targetX - player.x;
  const dy = targetY - player.y;
  const distance = Math.sqrt(dx * dx + dy * dy);
  const sprinting = speedScale > 1.05;
  const topSpeed = topSpeedForPlayer(player, sprinting) * Math.min(speedScale, 1.25);
  let desiredX = 0;
  let desiredY = 0;
  if (distance > 4) {
    const unit = normalizeVector(dx, dy);
    const arrival = clampValue(distance / 60, 0.25, 1);
    desiredX = unit.x * topSpeed * arrival;
    desiredY = unit.y * topSpeed * arrival;
    player.facingX = unit.x;
    player.facingY = unit.y;
  }
  const blend = clampValue(dt * 10, 0, 1);
  player.vx += (desiredX - player.vx) * blend;
  player.vy += (desiredY - player.vy) * blend;
  if (player.stumbleTimer > 0) {
    player.vx *= 0.55;
    player.vy *= 0.55;
  }
  player.x += player.vx * dt;
  player.y += player.vy * dt;
  player.x = clampValue(player.x, PITCH_LEFT - 26, PITCH_RIGHT + 26);
  player.y = clampValue(player.y, PITCH_TOP - 20, PITCH_BOTTOM + 20);
  const speed = Math.sqrt(player.vx * player.vx + player.vy * player.vy);
  player.runPhase += dt * (2 + speed * 0.055);
  return speed;
}

export function drainStamina(player, amount) {
  player.stamina = clampValue(player.stamina - amount, 0, 100);
}

export function recoverStamina(player, dt, speed) {
  const rate = speed < 30 ? 13 : speed < 120 ? 8 : 2.5;
  player.stamina = clampValue(player.stamina + rate * dt, 0, 100);
}

export function nearestPlayerTo(players, x, y, filter) {
  let best = null;
  let bestDistance = Infinity;
  for (const player of players) {
    if (filter && !filter(player)) continue;
    const d = distanceBetween(player.x, player.y, x, y);
    if (d < bestDistance) {
      bestDistance = d;
      best = player;
    }
  }
  return best;
}

export function playersSortedByDistance(players, x, y, filter) {
  return players
    .filter((player) => !filter || filter(player))
    .slice()
    .sort((a, b) => distanceBetween(a.x, a.y, x, y) - distanceBetween(b.x, b.y, x, y));
}

export function resetPlayersForKickoff(match, kickoffTeam) {
  for (const player of match.players) {
    const anchor = formationAnchorPoint(player.team, player.slot, match.attackDirection[player.team]);
    player.x = anchor.x;
    player.y = anchor.y;
    player.vx = 0;
    player.vy = 0;
    player.facingX = match.attackDirection[player.team];
    player.facingY = 0;
    player.stumbleTimer = 0;
    player.diveTimer = 0;
    player.jumpTimer = 0;
    player.celebrateTimer = 0;
    player.intentX = anchor.x;
    player.intentY = anchor.y;
  }
  const taker = match.players[kickoffTeam * PLAYERS_PER_TEAM + 5];
  const partner = match.players[kickoffTeam * PLAYERS_PER_TEAM + 4];
  taker.x = CENTER_X - match.attackDirection[kickoffTeam] * 12;
  taker.y = CENTER_Y;
  partner.x = CENTER_X - match.attackDirection[kickoffTeam] * 34;
  partner.y = CENTER_Y + 26;
  return taker;
}
