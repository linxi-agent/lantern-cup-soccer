// Player bodies: creation from the formation, movement, stamina, tackles and dives.

import {
  FORMATION, PITCH_LEFT, PITCH_RIGHT, PITCH_TOP, PITCH_BOTTOM, PITCH_WIDTH, PITCH_HEIGHT,
  BASE_SPEED, SPRINT_SPEED, PLAYER_RADIUS, clampValue, normalizeVector,
} from './config.js';

const LANTERN_NAMES = ['Milo', 'Tomas', 'Rian', 'Felix', 'Omar', 'Jude', 'Silas'];
const HARBOR_NAMES = ['Bram', 'Otto', 'Nico', 'Hugo', 'Emil', 'Pavel', 'Rune'];
const SHIRT_NUMBERS_BY_SLOT = [1, 2, 5, 4, 8, 9, 11];

export function assignShirtNumberToSlot(slot) {
  return SHIRT_NUMBERS_BY_SLOT[slot];
}

export function describePlayerWithShirtNumber(player) {
  return `#${player.shirtNumber} ${player.name}`;
}

export function formationAnchorPoint(teamId, slot, attackDirection) {
  const anchor = FORMATION[slot];
  const depth = attackDirection > 0 ? anchor.x : 1 - anchor.x;
  return {
    x: PITCH_LEFT + depth * PITCH_WIDTH,
    y: PITCH_TOP + anchor.y * PITCH_HEIGHT,
  };
}

export function createTeamPlayers(teamId, attackDirection) {
  const names = teamId === 0 ? LANTERN_NAMES : HARBOR_NAMES;
  return FORMATION.map((anchor, slot) => {
    const home = formationAnchorPoint(teamId, slot, attackDirection);
    return {
      team: teamId, slot, role: anchor.role, name: names[slot],
      shirtNumber: assignShirtNumberToSlot(slot),
      x: home.x, y: home.y, vx: 0, vy: 0,
      facingX: attackDirection, facingY: 0,
      stamina: 100, runPhase: slot * 0.7, speedNow: 0,
      tackleTimer: 0, tackleCooldown: 0, stumbleTimer: 0,
      diveTimer: 0, diveX: 0, diveY: 0,
      celebrateTimer: 0, decisionTimer: 0, kickCooldown: 0, goals: 0,
      targetX: home.x, targetY: home.y, sprinting: false,
    };
  });
}

export function resetPlayersToKickoff(players, attackDirections) {
  for (const player of players) {
    const home = formationAnchorPoint(player.team, player.slot, attackDirections[player.team]);
    player.x = home.x;
    player.y = home.y;
    player.vx = 0;
    player.vy = 0;
    player.facingX = attackDirections[player.team];
    player.facingY = 0;
    player.tackleTimer = 0;
    player.stumbleTimer = 0;
    player.diveTimer = 0;
    player.celebrateTimer = 0;
    player.kickCooldown = 0;
  }
}

export function staminaSpeedFactor(player) {
  if (player.stamina >= 30) return 1;
  if (player.stamina >= 15) return 0.9;
  return 0.8;
}

export function staminaShotFactor(player) {
  return player.stamina >= 25 ? 1 : 0.82;
}

export function movePlayerToward(player, targetX, targetY, speedScale, dt) {
  const dx = targetX - player.x;
  const dy = targetY - player.y;
  const distance = Math.sqrt(dx * dx + dy * dy);
  if (distance < 4) {
    player.vx = 0;
    player.vy = 0;
    player.speedNow = 0;
    return 0;
  }
  const direction = normalizeVector(dx, dy);
  const arriveScale = clampValue(distance / 60, 0.35, 1);
  const speed = BASE_SPEED * speedScale * staminaSpeedFactor(player) * arriveScale;
  player.vx = direction.x * speed;
  player.vy = direction.y * speed;
  player.facingX = direction.x;
  player.facingY = direction.y;
  player.x += player.vx * dt;
  player.y += player.vy * dt;
  player.speedNow = speed;
  player.runPhase += dt * speed * 0.055;
  keepPlayerOnPitch(player);
  return distance;
}

export function movePlayerWithInput(player, moveX, moveY, sprinting, dt) {
  const moving = moveX !== 0 || moveY !== 0;
  if (!moving) {
    player.vx = 0;
    player.vy = 0;
    player.speedNow = 0;
    player.sprinting = false;
    return;
  }
  const direction = normalizeVector(moveX, moveY);
  const wantsSprint = sprinting && player.stamina > 4;
  const topSpeed = wantsSprint ? SPRINT_SPEED : BASE_SPEED;
  const speed = topSpeed * staminaSpeedFactor(player);
  player.vx = direction.x * speed;
  player.vy = direction.y * speed;
  player.facingX = direction.x;
  player.facingY = direction.y;
  player.x += player.vx * dt;
  player.y += player.vy * dt;
  player.speedNow = speed;
  player.sprinting = wantsSprint;
  player.runPhase += dt * speed * 0.055;
  keepPlayerOnPitch(player);
}

export function keepPlayerOnPitch(player) {
  player.x = clampValue(player.x, PITCH_LEFT - 18, PITCH_RIGHT + 18);
  player.y = clampValue(player.y, PITCH_TOP - 10, PITCH_BOTTOM + 10);
}

export function updatePlayerStamina(player, dt, pressingHard) {
  let delta = 0;
  if (player.sprinting && player.speedNow > BASE_SPEED * 0.7) delta -= 15;
  else if (player.speedNow > BASE_SPEED * 0.55) delta -= 1.5;
  else if (player.speedNow > 20) delta += 6;
  else delta += 10;
  if (pressingHard) delta -= 7;
  player.stamina = clampValue(player.stamina + delta * dt, 0, 100);
}

export function separateOverlappingPlayers(players) {
  for (let i = 0; i < players.length; i++) {
    for (let j = i + 1; j < players.length; j++) {
      const a = players[i];
      const b = players[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const distance = Math.sqrt(dx * dx + dy * dy);
      const minimum = PLAYER_RADIUS * 1.7;
      if (distance > 0.01 && distance < minimum) {
        const push = (minimum - distance) / 2;
        const direction = normalizeVector(dx, dy);
        a.x -= direction.x * push;
        a.y -= direction.y * push;
        b.x += direction.x * push;
        b.y += direction.y * push;
      }
    }
  }
}

export function nearestPlayerToPoint(players, x, y, teamId, skipKeeper) {
  let best = null;
  let bestDistance = Infinity;
  for (const player of players) {
    if (teamId !== null && player.team !== teamId) continue;
    if (skipKeeper && player.role === 'GK') continue;
    const dx = player.x - x;
    const dy = player.y - y;
    const distance = dx * dx + dy * dy;
    if (distance < bestDistance) { bestDistance = distance; best = player; }
  }
  return best;
}
