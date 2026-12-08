// Rendering: floodlit pitch, crowd, players, ball, scoreboard, banners and panels.

import {
  VIEW_WIDTH, VIEW_HEIGHT, HUD_HEIGHT,
  PITCH_LEFT, PITCH_RIGHT, PITCH_TOP, PITCH_BOTTOM, PITCH_CENTER_X, PITCH_CENTER_Y,
  PITCH_WIDTH, PITCH_HEIGHT, GOAL_MOUTH_HALF, GOAL_DEPTH, PENALTY_BOX_DEPTH, PENALTY_BOX_HALF,
  SIX_YARD_DEPTH, SIX_YARD_HALF, PENALTY_SPOT_DEPTH, CENTER_CIRCLE_RADIUS,
  PLAYER_RADIUS, BALL_RADIUS, BALL_GRAVITY, TEAMS, DIFFICULTIES, MATCH_LENGTHS, FORMATION,
  clampValue, distanceBetween,
} from './config.js';
import { createSeededRandom } from './random.js';
import { formatMatchClock, TITLE_LAYOUT } from './match.js';
import { isMuted } from './audio.js';

const crowdDots = buildCrowdDots();
const SKIN_TONES = ['#e8b98a', '#c98d5f', '#8a5a3b', '#f0c9a0', '#6f452a', '#d9a06b', '#b57e52'];

function buildCrowdDots() {
  const rng = createSeededRandom(4242);
  const palette = ['#17b8a6', '#f2a81d', '#e8e4d8', '#5b7fa6', '#c65b4e', '#7d9b76', '#e8e4d8'];
  const dots = [];
  for (let row = 0; row < 5; row++) {
    for (let x = 26; x < VIEW_WIDTH - 20; x += 11) {
      dots.push({
        x: x + rng.randomBetween(-2.5, 2.5),
        y: 64 + row * 10 + rng.randomBetween(-1.5, 1.5),
        color: palette[Math.floor(rng.nextRandom() * palette.length)],
        phase: rng.randomBetween(0, 6.28),
        size: rng.randomBetween(2.2, 3.4),
      });
      dots.push({
        x: x + rng.randomBetween(-2.5, 2.5),
        y: 662 + row * 11 + rng.randomBetween(-1.5, 1.5),
        color: palette[Math.floor(rng.nextRandom() * palette.length)],
        phase: rng.randomBetween(0, 6.28),
        size: rng.randomBetween(2.2, 3.4),
      });
    }
  }
  return dots;
}

function drawStandBoard(ctx, centerX, top, width, text, boardColor, textColor, fontSize) {
  ctx.fillStyle = boardColor;
  ctx.beginPath();
  ctx.roundRect(centerX - width / 2, top, width, 27, 7);
  ctx.fill();
  ctx.strokeStyle = 'rgba(244,241,230,0.4)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = textColor;
  ctx.font = `900 ${fontSize}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText(text, centerX, top + 19);
}

function drawCrowdStands(ctx, match) {
  ctx.fillStyle = '#101c26';
  ctx.fillRect(0, HUD_HEIGHT, VIEW_WIDTH, 58);
  ctx.fillRect(0, PITCH_BOTTOM + 4, VIEW_WIDTH, VIEW_HEIGHT - PITCH_BOTTOM - 4);
  const excitement = match.crowdExcitement;
  const dip = match.crowdDip > 0 ? 2.2 : 0;
  for (const dot of crowdDots) {
    const wave = Math.sin(dot.x * 0.018 - match.elapsed * 7) * excitement * 3.2;
    const bounce = Math.sin(match.elapsed * 3.2 + dot.phase) * (1.1 + excitement * 3.4);
    ctx.fillStyle = dot.color;
    ctx.beginPath();
    ctx.arc(dot.x, dot.y + bounce + wave + dip, dot.size, 0, 6.29);
    ctx.fill();
  }
  drawStandBoard(ctx, PITCH_CENTER_X, HUD_HEIGHT + 4, 380, '★ LANTERN CUP ★', 'rgba(9,22,16,0.92)', '#ffd94d', 19);
  drawStandBoard(ctx, 205, HUD_HEIGHT + 4, 210, 'LANTERNS', 'rgba(12,74,66,0.92)', '#a9ecdf', 16);
  drawStandBoard(ctx, VIEW_WIDTH - 205, HUD_HEIGHT + 4, 210, 'HARBOR', 'rgba(94,58,4,0.92)', '#ffe1a8', 16);
  drawStandBoard(ctx, PITCH_CENTER_X, VIEW_HEIGHT - 32, 430, 'FLOODLIT 7-A-SIDE · ONE NIGHT ONLY', 'rgba(9,22,16,0.9)', 'rgba(244,241,230,0.92)', 14);
}

function drawSideBoards(ctx) {
  for (const side of [-1, 1]) {
    const boardX = side < 0 ? 26 : VIEW_WIDTH - 58;
    ctx.fillStyle = 'rgba(9,22,16,0.9)';
    ctx.beginPath();
    ctx.roundRect(boardX, PITCH_CENTER_Y - 150, 32, 300, 8);
    ctx.fill();
    ctx.strokeStyle = 'rgba(244,241,230,0.35)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.save();
    ctx.translate(boardX + 16, PITCH_CENTER_Y);
    ctx.rotate(side < 0 ? -Math.PI / 2 : Math.PI / 2);
    ctx.fillStyle = '#ffd94d';
    ctx.font = '900 17px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('★ LANTERN CUP ★', 0, 6);
    ctx.restore();
  }
}

function drawPitchSurface(ctx) {
  ctx.fillStyle = '#14301f';
  ctx.fillRect(0, HUD_HEIGHT + 58, VIEW_WIDTH, PITCH_BOTTOM - HUD_HEIGHT - 54);
  const stripes = 12;
  const stripeWidth = PITCH_WIDTH / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#3cab58' : '#226b39';
    ctx.fillRect(PITCH_LEFT + i * stripeWidth, PITCH_TOP, stripeWidth + 1, PITCH_HEIGHT);
  }
  const sheen = ctx.createLinearGradient(PITCH_LEFT, PITCH_TOP, PITCH_RIGHT, PITCH_BOTTOM);
  sheen.addColorStop(0, 'rgba(255,255,240,0.07)');
  sheen.addColorStop(0.5, 'rgba(255,255,240,0)');
  sheen.addColorStop(1, 'rgba(0,0,0,0.08)');
  ctx.fillStyle = sheen;
  ctx.fillRect(PITCH_LEFT, PITCH_TOP, PITCH_WIDTH, PITCH_HEIGHT);
  drawSideBoards(ctx);
  ctx.strokeStyle = 'rgba(255,255,255,0.97)';
  ctx.lineWidth = 4;
  ctx.strokeRect(PITCH_LEFT, PITCH_TOP, PITCH_WIDTH, PITCH_HEIGHT);
  ctx.beginPath();
  ctx.moveTo(PITCH_CENTER_X, PITCH_TOP);
  ctx.lineTo(PITCH_CENTER_X, PITCH_BOTTOM);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH_CENTER_X, PITCH_CENTER_Y, CENTER_CIRCLE_RADIUS, 0, 6.29);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.beginPath();
  ctx.arc(PITCH_CENTER_X, PITCH_CENTER_Y, 4, 0, 6.29);
  ctx.fill();
  for (const side of [-1, 1]) {
    const goalX = side < 0 ? PITCH_LEFT : PITCH_RIGHT;
    const inward = side < 0 ? 1 : -1;
    ctx.strokeRect(
      side < 0 ? goalX : goalX - PENALTY_BOX_DEPTH,
      PITCH_CENTER_Y - PENALTY_BOX_HALF,
      PENALTY_BOX_DEPTH, PENALTY_BOX_HALF * 2,
    );
    ctx.strokeRect(
      side < 0 ? goalX : goalX - SIX_YARD_DEPTH,
      PITCH_CENTER_Y - SIX_YARD_HALF,
      SIX_YARD_DEPTH, SIX_YARD_HALF * 2,
    );
    ctx.beginPath();
    ctx.arc(goalX + inward * PENALTY_SPOT_DEPTH, PITCH_CENTER_Y, 4, 0, 6.29);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(goalX + inward * PENALTY_SPOT_DEPTH, PITCH_CENTER_Y, 62, side < 0 ? -0.95 : Math.PI - 0.95, side < 0 ? 0.95 : Math.PI + 0.95);
    ctx.stroke();
  }
  const cornerArcs = [
    [PITCH_LEFT, PITCH_TOP, 0, Math.PI / 2],
    [PITCH_RIGHT, PITCH_TOP, Math.PI / 2, Math.PI],
    [PITCH_RIGHT, PITCH_BOTTOM, Math.PI, Math.PI * 1.5],
    [PITCH_LEFT, PITCH_BOTTOM, Math.PI * 1.5, Math.PI * 2],
  ];
  for (const [cornerX, cornerY, startAngle, endAngle] of cornerArcs) {
    ctx.beginPath();
    ctx.arc(cornerX, cornerY, 13, startAngle, endAngle);
    ctx.stroke();
  }
}

function drawGoal(ctx, match, side) {
  const goalX = side < 0 ? PITCH_LEFT : PITCH_RIGHT;
  const netX = side < 0 ? goalX - GOAL_DEPTH : goalX;
  const top = PITCH_CENTER_Y - GOAL_MOUTH_HALF;
  const bottom = PITCH_CENTER_Y + GOAL_MOUTH_HALF;
  const bulge = match.ball.netSide === side ? match.ball.netPulse * 9 : 0;
  const backX = side < 0 ? netX - bulge : netX + GOAL_DEPTH + bulge;
  ctx.fillStyle = 'rgba(8,16,12,0.72)';
  ctx.fillRect(netX, top, GOAL_DEPTH, GOAL_MOUTH_HALF * 2);
  ctx.strokeStyle = 'rgba(245,248,245,0.85)';
  ctx.lineWidth = 1.3;
  for (let x = 0; x <= GOAL_DEPTH; x += 5) {
    ctx.beginPath();
    ctx.moveTo(netX + x, top);
    ctx.lineTo(netX + x + (side < 0 ? -bulge * (x / GOAL_DEPTH) : bulge * (x / GOAL_DEPTH)), bottom);
    ctx.stroke();
  }
  for (let y = top; y <= bottom; y += 6) {
    ctx.beginPath();
    ctx.moveTo(netX, y);
    ctx.lineTo(netX + GOAL_DEPTH + (side < 0 ? -bulge : bulge), y);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(245,248,245,0.5)';
  ctx.lineWidth = 1;
  for (let i = 0; i <= 4; i++) {
    const t = i / 4;
    ctx.beginPath();
    ctx.moveTo(netX + t * GOAL_DEPTH, top);
    ctx.lineTo(backX, top + t * (GOAL_MOUTH_HALF * 2));
    ctx.stroke();
  }
  ctx.strokeStyle = '#f7f9f7';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(goalX, top);
  ctx.lineTo(backX, top);
  ctx.moveTo(goalX, bottom);
  ctx.lineTo(backX, bottom);
  ctx.moveTo(backX, top);
  ctx.lineTo(backX, bottom);
  ctx.stroke();
  ctx.fillStyle = 'rgba(6,20,12,0.35)';
  ctx.beginPath();
  ctx.ellipse(goalX + 3, top + 4, 6, 3, 0, 0, 6.29);
  ctx.ellipse(goalX + 3, bottom + 4, 6, 3, 0, 0, 6.29);
  ctx.fill();
  ctx.fillStyle = '#f7f9f7';
  ctx.beginPath();
  ctx.arc(goalX, top, 7, 0, 6.29);
  ctx.arc(goalX, bottom, 7, 0, 6.29);
  ctx.fill();
  ctx.strokeStyle = '#f7f9f7';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(goalX, top);
  ctx.lineTo(goalX, bottom);
  ctx.stroke();
}

function drawPlayerBody(ctx, match, player) {
  const kit = TEAMS[player.team];
  const isKeeper = player.role === 'GK';
  const shirt = isKeeper ? kit.keeperShirt : kit.shirt;
  const shirtDark = isKeeper ? kit.keeperShorts : kit.shirtDark;
  const shorts = isKeeper ? kit.keeperShorts : kit.shorts;
  const skin = SKIN_TONES[player.slot % SKIN_TONES.length];
  const diving = player.diveTimer > 0;
  const celebrating = player.celebrateTimer > 0;
  const stumbling = player.stumbleTimer > 0;
  const tackling = player.tackleTimer > 0;
  const running = player.speedNow > 30;
  const swing = Math.sin(player.runPhase * 2) * (running ? 5.5 : 1.2);
  const bob = Math.sin(player.runPhase * 2) * (running ? 1.1 : 0.3);

  ctx.fillStyle = 'rgba(5,18,10,0.46)';
  ctx.beginPath();
  ctx.ellipse(player.x + 5, player.y + 15, 20, 7.5, 0, 0, 6.29);
  ctx.fill();

  if (!match.demoMode && player === match.controlled) {
    ctx.strokeStyle = 'rgba(255,255,255,0.97)';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.arc(player.x, player.y, 26 + Math.sin(match.elapsed * 6) * 1.4, 0, 6.29);
    ctx.stroke();
    const stamina = player.stamina / 100;
    ctx.strokeStyle = stamina > 0.5 ? '#7ee787' : stamina > 0.25 ? '#ffd94d' : '#ff7b72';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.arc(player.x, player.y, 31.5, Math.PI * 0.75, Math.PI * 0.75 + stamina * Math.PI * 1.5);
    ctx.stroke();
  }

  ctx.save();
  ctx.translate(player.x, player.y + bob * 0.4 + (stumbling ? 2 : 0));
  ctx.rotate(Math.atan2(player.facingY, player.facingX) + (stumbling ? Math.sin(match.elapsed * 18) * 0.12 : 0));
  if (diving) ctx.scale(1.7, 0.86);

  if (player.speedNow > 235 && !diving) {
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-17, -5);
    ctx.lineTo(-27, -5);
    ctx.moveTo(-17, 5);
    ctx.lineTo(-25, 5);
    ctx.stroke();
  }

  const footBack = tackling ? { x: -9, y: -6 } : { x: -11 - swing, y: -5 };
  const footFront = tackling ? { x: 17, y: 4 } : { x: -11 + swing, y: 5 };
  ctx.strokeStyle = kit.socks;
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-3, -4);
  ctx.lineTo(footBack.x, footBack.y);
  ctx.moveTo(-3, 4);
  ctx.lineTo(footFront.x, footFront.y);
  ctx.stroke();
  ctx.fillStyle = '#16202b';
  ctx.beginPath();
  ctx.arc(footBack.x, footBack.y, 2.8, 0, 6.29);
  ctx.arc(footFront.x, footFront.y, 2.8, 0, 6.29);
  ctx.fill();

  let handA;
  let handB;
  if (celebrating) {
    handA = { x: 13, y: -14 };
    handB = { x: 13, y: 14 };
  } else if (diving) {
    handA = { x: 17, y: -6 };
    handB = { x: 17, y: 6 };
  } else {
    handA = { x: 3 + swing * 0.6, y: -13 };
    handB = { x: 3 - swing * 0.6, y: 13 };
  }
  ctx.strokeStyle = shirtDark;
  ctx.lineWidth = 4.4;
  ctx.beginPath();
  ctx.moveTo(3, -9);
  ctx.lineTo(handA.x, handA.y);
  ctx.moveTo(3, 9);
  ctx.lineTo(handB.x, handB.y);
  ctx.stroke();
  ctx.fillStyle = isKeeper ? '#f4f6f4' : skin;
  ctx.beginPath();
  ctx.arc(handA.x, handA.y, isKeeper ? 3.4 : 2.5, 0, 6.29);
  ctx.arc(handB.x, handB.y, isKeeper ? 3.4 : 2.5, 0, 6.29);
  ctx.fill();

  ctx.fillStyle = shirt;
  ctx.beginPath();
  ctx.ellipse(0, 0, 16.5, 13.5, 0, 0, 6.29);
  ctx.fill();
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(0, 0, 16.5, 13.5, 0, 0, 6.29);
  ctx.clip();
  ctx.fillStyle = shirtDark;
  ctx.globalAlpha = 0.5;
  ctx.fillRect(-3, -13.5, 6, 27);
  ctx.globalAlpha = 1;
  ctx.fillStyle = shorts;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.ellipse(0, 0, 16.5, 13.5, 0, Math.PI * 0.7, Math.PI * 1.3);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = 'rgba(8,18,12,0.7)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.ellipse(0, 0, 16.5, 13.5, 0, 0, 6.29);
  ctx.stroke();

  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.arc(10.5, 0, 6.8, 0, 6.29);
  ctx.fill();
  ctx.fillStyle = '#2b2118';
  ctx.beginPath();
  ctx.arc(10.5, 0, 6.8, Math.PI * 0.5, Math.PI * 1.5);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(8,18,12,0.5)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(10.5, 0, 6.8, 0, 6.29);
  ctx.stroke();
  ctx.restore();

  ctx.font = '900 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.strokeStyle = 'rgba(8,18,12,0.65)';
  ctx.lineWidth = 3.5;
  ctx.strokeText(String(player.shirtNumber), player.x - 1, player.y + 5 + bob * 0.4);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(String(player.shirtNumber), player.x - 1, player.y + 5 + bob * 0.4);
}

function nearestPresserToCarrier(match) {
  const carrier = match.ball.owner;
  if (!carrier) return null;
  let best = null;
  let bestDistance = Infinity;
  for (const player of match.players) {
    if (player.team === carrier.team || player.role === 'GK') continue;
    const distance = distanceBetween(player.x, player.y, carrier.x, carrier.y);
    if (distance < bestDistance) { bestDistance = distance; best = player; }
  }
  return best;
}

function drawNameplateWithShirtNumberAndStamina(ctx, player, showStamina) {
  const label = `#${player.shirtNumber} ${player.name}`;
  ctx.font = '800 14px system-ui, sans-serif';
  const textWidth = ctx.measureText(label).width;
  const tired = player.stamina < 25;
  const plateWidth = textWidth + 26 + (tired ? 50 : 0);
  const plateX = player.x - plateWidth / 2;
  const plateY = player.y - 50;
  ctx.fillStyle = 'rgba(8,20,14,0.9)';
  ctx.beginPath();
  ctx.roundRect(plateX, plateY, plateWidth, 21, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = TEAMS[player.team].shirt;
  ctx.beginPath();
  ctx.arc(plateX + 11, plateY + 10.5, 5, 0, 6.29);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'left';
  ctx.fillText(label, plateX + 20, plateY + 15);
  if (tired) {
    ctx.fillStyle = '#ff7b72';
    ctx.font = '900 10px system-ui, sans-serif';
    ctx.fillText('TIRED', plateX + 22 + textWidth, plateY + 14.5);
    ctx.font = '800 14px system-ui, sans-serif';
  }
  if (showStamina) {
    const barWidth = 58;
    const barX = player.x - barWidth / 2;
    const barY = plateY + 24;
    ctx.fillStyle = 'rgba(8,20,14,0.8)';
    ctx.fillRect(barX - 1, barY - 1, barWidth + 2, 8);
    const stamina = player.stamina / 100;
    ctx.fillStyle = stamina > 0.5 ? '#7ee787' : stamina > 0.25 ? '#ffd94d' : '#ff7b72';
    ctx.fillRect(barX, barY, barWidth * stamina, 6);
  }
}

function drawNameplates(ctx, match) {
  if (match.state === 'title' || match.state === 'fulltime') return;
  const carrier = match.ball.owner;
  const presser = nearestPresserToCarrier(match);
  const plated = new Set();
  if (carrier) {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(carrier.x, carrier.y - 32);
    ctx.lineTo(carrier.x - 7, carrier.y - 42);
    ctx.lineTo(carrier.x + 7, carrier.y - 42);
    ctx.closePath();
    ctx.fill();
    drawNameplateWithShirtNumberAndStamina(ctx, carrier, carrier.stamina < 25);
    plated.add(carrier);
  }
  if (presser && !plated.has(presser)) {
    drawNameplateWithShirtNumberAndStamina(ctx, presser, true);
    plated.add(presser);
  }
  if (!match.demoMode && match.controlled && !plated.has(match.controlled)) {
    drawNameplateWithShirtNumberAndStamina(ctx, match.controlled, true);
  }
  if (match.goalScorer && !plated.has(match.goalScorer)) {
    drawNameplateWithShirtNumberAndStamina(ctx, match.goalScorer, false);
  }
}

function drawBallTrail(ctx, match) {
  const ball = match.ball;
  const trail = ball.trail || [];
  if (trail.length < 2) return;
  for (let i = 0; i < trail.length; i++) {
    const point = trail[i];
    const t = (i + 1) / trail.length;
    ctx.globalAlpha = t * 0.82;
    ctx.fillStyle = ball.isShot ? '#ffd94d' : '#ffffff';
    ctx.beginPath();
    ctx.arc(point.x, point.y - point.z * 0.55, 3.5 + t * 8, 0, 6.29);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawPassLane(ctx, match) {
  const lane = match.passLane;
  if (!lane) return;
  ctx.save();
  ctx.strokeStyle = 'rgba(126,231,196,0.97)';
  ctx.lineWidth = 4.5;
  ctx.setLineDash([11, 7]);
  ctx.beginPath();
  ctx.moveTo(lane.x1, lane.y1);
  ctx.lineTo(lane.x2, lane.y2);
  ctx.stroke();
  ctx.setLineDash([]);
  const angle = Math.atan2(lane.y2 - lane.y1, lane.x2 - lane.x1);
  ctx.fillStyle = 'rgba(126,231,196,0.95)';
  ctx.beginPath();
  ctx.moveTo(lane.x2 + Math.cos(angle) * 12, lane.y2 + Math.sin(angle) * 12);
  ctx.lineTo(lane.x2 + Math.cos(angle + 2.5) * 11, lane.y2 + Math.sin(angle + 2.5) * 11);
  ctx.lineTo(lane.x2 + Math.cos(angle - 2.5) * 11, lane.y2 + Math.sin(angle - 2.5) * 11);
  ctx.closePath();
  ctx.fill();
  const pulse = 11 + Math.sin(match.elapsed * 7) * 2.5;
  ctx.strokeStyle = 'rgba(255,217,77,0.95)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(lane.x2, lane.y2, pulse, 0, 6.29);
  ctx.stroke();
  ctx.font = '800 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.strokeStyle = 'rgba(8,18,12,0.85)';
  ctx.lineWidth = 3.5;
  ctx.strokeText(lane.receiverName, lane.x2, lane.y2 - pulse - 6);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(lane.receiverName, lane.x2, lane.y2 - pulse - 6);
  ctx.restore();
}

function drawBall(ctx, match) {
  const ball = match.ball;
  const shadowX = ball.x + ball.z * 0.38 + 4;
  const shadowY = ball.y + ball.z * 0.2 + 9;
  ctx.fillStyle = 'rgba(6,20,12,0.5)';
  ctx.beginPath();
  ctx.ellipse(shadowX, shadowY, BALL_RADIUS + 6, 6, 0, 0, 6.29);
  ctx.fill();
  const radius = (BALL_RADIUS + 4.5) * (1 + ball.z / 200);
  const drawY = ball.y - ball.z * 0.55;
  ctx.fillStyle = '#f8faf8';
  ctx.beginPath();
  ctx.arc(ball.x, drawY, radius, 0, 6.29);
  ctx.fill();
  ctx.strokeStyle = '#1c2733';
  ctx.lineWidth = 2.2;
  ctx.stroke();
  ctx.fillStyle = '#1c2733';
  for (let i = 0; i < 3; i++) {
    const angle = ball.spin + i * 2.1;
    ctx.beginPath();
    ctx.arc(ball.x + Math.cos(angle) * radius * 0.52, drawY + Math.sin(angle) * radius * 0.52, radius * 0.26, 0, 6.29);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(ball.x, drawY, radius * 0.3, 0, 6.29);
  ctx.fill();
}

function drawParticles(ctx, match) {
  for (const particle of match.particles) {
    const alpha = clampValue(particle.life / particle.maxLife, 0, 1);
    if (particle.kind === 'confetti') {
      ctx.save();
      ctx.translate(particle.x, particle.y);
      ctx.rotate(particle.spin || 0);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = particle.color;
      ctx.fillRect(-particle.size / 2, -particle.size / 4, particle.size, particle.size / 2);
      ctx.restore();
    } else {
      ctx.globalAlpha = alpha * 0.8;
      ctx.fillStyle = '#9fd48a';
      ctx.beginPath();
      ctx.arc(particle.x, particle.y, particle.size, 0, 6.29);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

function drawSetPieceArcPreview(ctx, match) {
  const arc = match.setPieceArc;
  if (!arc) return;
  const midX = (arc.x1 + arc.x2) / 2;
  const midY = (arc.y1 + arc.y2) / 2 - 120;
  ctx.save();
  for (let step = 0; step <= 16; step++) {
    const t = step / 16;
    const px = (1 - t) * (1 - t) * arc.x1 + 2 * (1 - t) * t * midX + t * t * arc.x2;
    const py = (1 - t) * (1 - t) * arc.y1 + 2 * (1 - t) * t * midY + t * t * arc.y2;
    ctx.globalAlpha = 0.35 + t * 0.6;
    ctx.fillStyle = '#ffd94d';
    ctx.beginPath();
    ctx.arc(px, py, 3 + t * 3.5, 0, 6.29);
    ctx.fill();
    ctx.strokeStyle = 'rgba(8,18,12,0.55)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  const pulse = 16 + Math.sin(match.elapsed * 7) * 3;
  ctx.strokeStyle = '#ffd94d';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(arc.x2, arc.y2, pulse, 0, 6.29);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(arc.x2, arc.y2, 4, 0, 6.29);
  ctx.fillStyle = '#ffd94d';
  ctx.fill();
  ctx.font = '900 14px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.strokeStyle = 'rgba(8,18,12,0.9)';
  ctx.lineWidth = 4;
  const landingLabel = `${arc.label} — HEADER!`;
  ctx.strokeText(landingLabel, arc.x2, arc.y2 + pulse + 42);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(landingLabel, arc.x2, arc.y2 + pulse + 42);
  ctx.restore();
}

function drawShotTrajectoryPreview(ctx, match, aim) {
  const power = match.charge.power;
  const speed = 405 + 505 * power;
  const lift = 24 + 330 * Math.pow(power, 1.6);
  const ball = match.ball;
  for (let step = 1; step <= 11; step++) {
    const t = step * 0.085;
    const z = lift * t - 0.5 * BALL_GRAVITY * t * t;
    if (z < -6 && step > 3) break;
    const px = ball.x + aim.x * speed * t;
    const py = ball.y + aim.y * speed * t - Math.max(0, z) * 0.55;
    if (px < PITCH_LEFT - 30 || px > PITCH_RIGHT + 30) break;
    const radius = 6.2 - step * 0.28;
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = '#7a5b00';
    ctx.beginPath();
    ctx.arc(px, py, radius + 1.8, 0, 6.29);
    ctx.fill();
    ctx.globalAlpha = 0.95 - step * 0.05;
    ctx.fillStyle = '#ffe98a';
    ctx.beginPath();
    ctx.arc(px, py, radius, 0, 6.29);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawChargeMeter(ctx, match) {
  if (!match.charge.active || !match.controlled) return;
  const player = match.controlled;
  const aim = match.chargeAim || { x: player.facingX, y: player.facingY };
  const power = match.charge.power;
  drawShotTrajectoryPreview(ctx, match, aim);
  const length = 64 + power * 110;
  const tipX = match.ball.x + aim.x * length;
  const tipY = match.ball.y + aim.y * length;
  ctx.strokeStyle = '#ffd94d';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(match.ball.x, match.ball.y);
  ctx.lineTo(tipX, tipY);
  ctx.stroke();
  const angle = Math.atan2(aim.y, aim.x);
  ctx.fillStyle = '#ffd94d';
  ctx.beginPath();
  ctx.moveTo(tipX + Math.cos(angle) * 13, tipY + Math.sin(angle) * 13);
  ctx.lineTo(tipX + Math.cos(angle + 2.6) * 11, tipY + Math.sin(angle + 2.6) * 11);
  ctx.lineTo(tipX + Math.cos(angle - 2.6) * 11, tipY + Math.sin(angle - 2.6) * 11);
  ctx.closePath();
  ctx.fill();

  const barWidth = 112;
  const barX = player.x - barWidth / 2;
  const barY = player.y + 30;
  ctx.fillStyle = 'rgba(8,18,12,0.9)';
  ctx.beginPath();
  ctx.roundRect(barX - 4, barY - 4, barWidth + 8, 20, 6);
  ctx.fill();
  const segments = 10;
  const segmentWidth = (barWidth - (segments - 1) * 2) / segments;
  for (let i = 0; i < segments; i++) {
    const filled = power * segments > i;
    ctx.fillStyle = !filled ? 'rgba(255,255,255,0.16)' : i < 5 ? '#7ee787' : i < 8 ? '#ffd94d' : '#ff7b72';
    ctx.fillRect(barX + i * (segmentWidth + 2), barY, segmentWidth, 12);
  }
  ctx.font = '900 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.strokeStyle = 'rgba(8,18,12,0.9)';
  ctx.lineWidth = 4;
  const label = `SHOT POWER ${Math.round(power * 100)}%`;
  ctx.strokeText(label, player.x, barY + 30);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(label, player.x, barY + 30);
}

function formationLabel() {
  const count = (role) => FORMATION.filter((slot) => slot.role === role).length;
  return `${count('DF')}-${count('MF')}-${count('FW')}`;
}

function drawPossessionBar(ctx, match) {
  const total = match.stats[0].possession + match.stats[1].possession;
  const share = total > 0 ? match.stats[0].possession / total : 0.5;
  const barWidth = 300;
  const barX = PITCH_CENTER_X - barWidth / 2;
  const barY = 48;
  ctx.fillStyle = TEAMS[1].shirt;
  ctx.fillRect(barX, barY, barWidth, 8);
  ctx.fillStyle = TEAMS[0].shirt;
  ctx.fillRect(barX, barY, barWidth * share, 8);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(barX + barWidth * share - 1, barY - 1, 2, 10);
  ctx.font = '800 13px system-ui, sans-serif';
  ctx.fillStyle = TEAMS[0].shirt;
  ctx.textAlign = 'right';
  ctx.fillText(`${Math.round(share * 100)}%`, barX - 8, barY + 8);
  ctx.fillStyle = TEAMS[1].shirt;
  ctx.textAlign = 'left';
  ctx.fillText(`${Math.round((1 - share) * 100)}%`, barX + barWidth + 8, barY + 8);
}

function drawHud(ctx, match) {
  ctx.fillStyle = 'rgba(9,22,16,0.96)';
  ctx.fillRect(0, 0, VIEW_WIDTH, HUD_HEIGHT);
  ctx.fillStyle = TEAMS[0].shirt;
  ctx.fillRect(16, 8, 16, 34);
  ctx.fillStyle = '#f4f1e6';
  ctx.font = '900 34px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`${TEAMS[0].short} ${match.score[0]} – ${match.score[1]} ${TEAMS[1].short}`, 42, 38);
  const scoreWidth = ctx.measureText(`${TEAMS[0].short} ${match.score[0]} – ${match.score[1]} ${TEAMS[1].short}`).width;
  ctx.fillStyle = TEAMS[1].shirt;
  ctx.fillRect(42 + scoreWidth + 10, 8, 16, 34);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#f4f1e6';
  ctx.font = '900 34px system-ui, sans-serif';
  ctx.fillText(formatMatchClock(match.clock), PITCH_CENTER_X, 31);
  ctx.font = '800 12px system-ui, sans-serif';
  ctx.fillStyle = '#b9d6c2';
  const halfLabel = match.state === 'fulltime' ? 'FULL TIME' : match.half === 1 ? '1ST HALF' : '2ND HALF';
  ctx.fillText(halfLabel, PITCH_CENTER_X, 44);
  drawPossessionBar(ctx, match);

  const controlled = match.controlled;
  const stamina = controlled ? controlled.stamina / 100 : 1;
  ctx.textAlign = 'right';
  ctx.font = '800 14px system-ui, sans-serif';
  ctx.fillStyle = '#e8f3ea';
  ctx.fillText(controlled ? `STAMINA · #${controlled.shirtNumber} ${controlled.name}` : 'STAMINA', VIEW_WIDTH - 190, 22);
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.fillRect(VIEW_WIDTH - 190, 28, 172, 12);
  ctx.fillStyle = stamina > 0.5 ? '#7ee787' : stamina > 0.25 ? '#ffd94d' : '#ff7b72';
  ctx.fillRect(VIEW_WIDTH - 190, 28, 172 * stamina, 12);
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.fillStyle = '#8fb49c';
  ctx.fillText(`${match.difficulty.name} · ${MATCH_LENGTHS[match.lengthIndex].label}${isMuted() ? ' · MUTED' : ''}`, VIEW_WIDTH - 18, 52);
  if (match.teamPress) {
    ctx.fillStyle = '#ffd94d';
    ctx.font = '900 15px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('TEAM PRESS!', 300, 40);
  }
}

function drawCommentaryTicker(ctx, match) {
  if (match.state === 'title' || match.state === 'fulltime') return;
  const stripY = 656;
  ctx.fillStyle = 'rgba(8,20,14,0.94)';
  ctx.beginPath();
  ctx.roundRect(14, stripY, VIEW_WIDTH - 28, 32, 9);
  ctx.fill();
  ctx.strokeStyle = 'rgba(244,241,230,0.3)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = '#17b8a6';
  ctx.beginPath();
  ctx.roundRect(22, stripY + 6, 60, 20, 9);
  ctx.fill();
  ctx.fillStyle = '#06231e';
  ctx.font = '900 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('LIVE', 52, stripY + 20);
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 17px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(match.commentary || '', 94, stripY + 21);
  ctx.font = '800 13px system-ui, sans-serif';
  ctx.fillStyle = '#b9d6c2';
  ctx.textAlign = 'right';
  ctx.fillText(`${TEAMS[0].short} ${match.score[0]}–${match.score[1]} ${TEAMS[1].short} · ${formatMatchClock(match.clock)}`, VIEW_WIDTH - 26, stripY + 21);
}

function drawBanner(ctx, match) {
  if (match.banner.timer <= 0 || !match.banner.text) return;
  const alpha = match.banner.timer > 0.45 ? 1 : match.banner.timer / 0.45;
  ctx.globalAlpha = alpha;
  ctx.textAlign = 'center';
  ctx.font = '900 66px system-ui, sans-serif';
  ctx.strokeStyle = 'rgba(7,17,11,0.92)';
  ctx.lineWidth = 10;
  ctx.strokeText(match.banner.text, PITCH_CENTER_X, PITCH_CENTER_Y - 70);
  ctx.fillStyle = match.banner.text === 'GOAL!' ? '#ffd94d' : '#f4f1e6';
  ctx.fillText(match.banner.text, PITCH_CENTER_X, PITCH_CENTER_Y - 70);
  if (match.banner.sub) {
    ctx.font = '800 24px system-ui, sans-serif';
    ctx.lineWidth = 6;
    ctx.strokeText(match.banner.sub, PITCH_CENTER_X, PITCH_CENTER_Y - 34);
    ctx.fillStyle = '#e8f3ea';
    ctx.fillText(match.banner.sub, PITCH_CENTER_X, PITCH_CENTER_Y - 34);
  }
  ctx.globalAlpha = 1;
}

function drawPanelBox(ctx, x, y, width, height) {
  ctx.fillStyle = 'rgba(8,20,14,0.88)';
  ctx.strokeStyle = 'rgba(244,241,230,0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, 16);
  ctx.fill();
  ctx.stroke();
}

function drawControlsList(ctx, centerX, startY, compact) {
  const lines = [
    'Move  WASD / Arrows        Sprint  Shift (stamina)',
    'Pass  J / Left click        Through ball  U',
    'Shoot  hold K / Right click, release to fire',
    'Switch player  L / Space    Tackle  E · hold E = team press',
    'Pause  P / Esc        Mute  M        Restart  R',
    'Tip: volley a bouncing ball for extra power.',
  ];
  ctx.font = `${compact ? 15 : 16}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#d7e8da';
  lines.forEach((line, index) => {
    ctx.fillText(line, centerX, startY + index * (compact ? 21 : 23));
  });
}

function drawTitlePanel(ctx, match) {
  ctx.fillStyle = 'rgba(5,12,8,0.55)';
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  drawPanelBox(ctx, 300, 96, 680, 528);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd94d';
  ctx.font = '900 62px system-ui, sans-serif';
  ctx.fillText('LANTERN CUP', PITCH_CENTER_X, 176);
  ctx.fillStyle = '#e8f3ea';
  ctx.font = '600 19px system-ui, sans-serif';
  ctx.fillText('A floodlit 7-a-side soccer night — shape the move, mind your stamina.', PITCH_CENTER_X, 206);
  ctx.font = '700 17px system-ui, sans-serif';
  ctx.fillStyle = '#9fd4ae';
  ctx.fillText(`${TEAMS[0].name} (you)  vs  ${TEAMS[1].name}`, PITCH_CENTER_X, 234);

  const rows = [
    { label: 'Difficulty', value: DIFFICULTIES[match.difficultyIndex].name, y: TITLE_LAYOUT.difficultyRowY },
    { label: 'Match length', value: MATCH_LENGTHS[match.lengthIndex].label, y: TITLE_LAYOUT.lengthRowY },
  ];
  rows.forEach((row, index) => {
    const selected = match.titleRow === index;
    ctx.fillStyle = selected ? 'rgba(255,217,77,0.16)' : 'rgba(255,255,255,0.05)';
    ctx.beginPath();
    ctx.roundRect(430, row.y, 420, TITLE_LAYOUT.rowHeight, 10);
    ctx.fill();
    ctx.font = '700 19px system-ui, sans-serif';
    ctx.fillStyle = '#b9d6c2';
    ctx.textAlign = 'left';
    ctx.fillText(row.label, 452, row.y + 29);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(`‹ ${row.value} ›`, 828, row.y + 29);
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = '#b9d6c2';
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.fillText('↑↓ choose row · ←→ change value · click a row to cycle it', PITCH_CENTER_X, 452);
  drawControlsList(ctx, PITCH_CENTER_X, 482, true);
  ctx.fillStyle = '#17b8a6';
  ctx.beginPath();
  ctx.roundRect(490, 574, 300, 42, 12);
  ctx.fill();
  ctx.fillStyle = '#06231e';
  ctx.font = '900 23px system-ui, sans-serif';
  ctx.fillText('KICK OFF', PITCH_CENTER_X, 603);
}

function drawPausePanel(ctx, match) {
  ctx.fillStyle = 'rgba(5,12,8,0.6)';
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  drawPanelBox(ctx, 360, 170, 560, 380);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f4f1e6';
  ctx.font = '900 46px system-ui, sans-serif';
  ctx.fillText('PAUSED', PITCH_CENTER_X, 240);
  ctx.font = '700 20px system-ui, sans-serif';
  ctx.fillText(`${TEAMS[0].short} ${match.score[0]} – ${match.score[1]} ${TEAMS[1].short}   ·   ${formatMatchClock(match.clock)}`, PITCH_CENTER_X, 278);
  drawControlsList(ctx, PITCH_CENTER_X, 330, true);
  ctx.font = '700 16px system-ui, sans-serif';
  ctx.fillStyle = '#ffd94d';
  ctx.fillText('P / Esc to resume · R to restart the match', PITCH_CENTER_X, 516);
}

function pickManOfTheMatch(match) {
  let best = null;
  let bestScore = -Infinity;
  for (const player of match.players) {
    let score = (player.goals || 0) * 10;
    if (player.role === 'GK') score += match.stats[player.team].saves * 2;
    if (match.score[player.team] > match.score[1 - player.team]) score += 1;
    score += player.stamina / 200;
    if (score > bestScore) { bestScore = score; best = player; }
  }
  return best;
}

function drawFulltimePanel(ctx, match) {
  ctx.fillStyle = 'rgba(5,12,8,0.45)';
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  drawPanelBox(ctx, 330, 114, 620, 492);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f4f1e6';
  ctx.font = '900 52px system-ui, sans-serif';
  ctx.fillText('FULL TIME', PITCH_CENTER_X, 186);
  ctx.font = '900 58px system-ui, sans-serif';
  ctx.fillStyle = TEAMS[0].shirt;
  ctx.fillText(`${TEAMS[0].short} ${match.score[0]}`, PITCH_CENTER_X - 150, 250);
  ctx.fillStyle = '#f4f1e6';
  ctx.fillText('–', PITCH_CENTER_X, 250);
  ctx.fillStyle = TEAMS[1].shirt;
  ctx.fillText(`${match.score[1]} ${TEAMS[1].short}`, PITCH_CENTER_X + 150, 250);
  const result = match.score[0] > match.score[1] ? 'Lanterns win the Lantern Cup!' : match.score[0] < match.score[1] ? 'Harbor take the cup tonight.' : 'Honours even — a draw under the lights.';
  ctx.fillStyle = '#ffd94d';
  ctx.font = '700 21px system-ui, sans-serif';
  ctx.fillText(result, PITCH_CENTER_X, 288);

  const possessionTotal = Math.max(1, match.stats[0].possession + match.stats[1].possession);
  const passAccuracy = (team) => {
    const attempts = match.stats[team].passAttempts || 0;
    return attempts > 0 ? `${Math.round((match.stats[team].passes / attempts) * 100)}%` : '—';
  };
  const rows = [
    ['Shots', match.stats[0].shots, match.stats[1].shots],
    ['On target', match.stats[0].onTarget, match.stats[1].onTarget],
    ['Possession', `${Math.round((match.stats[0].possession / possessionTotal) * 100)}%`, `${Math.round((match.stats[1].possession / possessionTotal) * 100)}%`],
    ['Passes', match.stats[0].passes, match.stats[1].passes],
    ['Pass accuracy', passAccuracy(0), passAccuracy(1)],
    ['Tackles won', match.stats[0].tackles, match.stats[1].tackles],
    ['Corners', match.stats[0].corners || 0, match.stats[1].corners || 0],
    ['Saves', match.stats[0].saves, match.stats[1].saves],
  ];
  ctx.font = '700 17px system-ui, sans-serif';
  ctx.fillStyle = TEAMS[0].shirt;
  ctx.textAlign = 'center';
  ctx.fillText(TEAMS[0].short, PITCH_CENTER_X - 170, 324);
  ctx.fillStyle = TEAMS[1].shirt;
  ctx.fillText(TEAMS[1].short, PITCH_CENTER_X + 170, 324);
  rows.forEach((row, index) => {
    const y = 348 + index * 25;
    if (index % 2 === 0) {
      ctx.fillStyle = 'rgba(255,255,255,0.05)';
      ctx.beginPath();
      ctx.roundRect(PITCH_CENTER_X - 240, y - 18, 480, 23, 6);
      ctx.fill();
    }
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 17px system-ui, sans-serif';
    ctx.fillText(String(row[1]), PITCH_CENTER_X - 170, y);
    ctx.fillText(String(row[2]), PITCH_CENTER_X + 170, y);
    ctx.fillStyle = '#b9d6c2';
    ctx.font = '600 16px system-ui, sans-serif';
    ctx.fillText(row[0], PITCH_CENTER_X, y);
  });
  const star = pickManOfTheMatch(match);
  if (star) {
    const starLine = star.goals > 0
      ? `★ Man of the match: #${star.shirtNumber} ${star.name} (${TEAMS[star.team].short}) — ${star.goals} goal${star.goals === 1 ? '' : 's'}`
      : `★ Man of the match: #${star.shirtNumber} ${star.name} (${TEAMS[star.team].short})`;
    ctx.fillStyle = '#ffd94d';
    ctx.font = '800 18px system-ui, sans-serif';
    ctx.fillText(starLine, PITCH_CENTER_X, 560);
  }
  ctx.fillStyle = '#ffd94d';
  ctx.font = '800 18px system-ui, sans-serif';
  ctx.fillText('Press R to play again · ENTER for title', PITCH_CENTER_X, 584);
}

function drawFloodlightPylon(ctx, x, y) {
  ctx.strokeStyle = 'rgba(200,210,220,0.85)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x, y + 16);
  ctx.lineTo(x, y - 8);
  ctx.stroke();
  ctx.fillStyle = '#fff6cf';
  for (const [dx, dy] of [[-7, -12], [0, -15], [7, -12], [-4, -6], [4, -6]]) {
    ctx.beginPath();
    ctx.arc(x + dx, y + dy, 3.4, 0, 6.29);
    ctx.fill();
  }
  const halo = ctx.createRadialGradient(x, y - 10, 2, x, y - 10, 46);
  halo.addColorStop(0, 'rgba(255,246,207,0.55)');
  halo.addColorStop(1, 'rgba(255,246,207,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(x - 46, y - 56, 92, 92);
}

function drawFloodlightGlow(ctx) {
  const corners = [[70, 130], [1210, 130], [70, 640], [1210, 640]];
  for (const [x, y] of corners) {
    ctx.fillStyle = 'rgba(255,244,200,0.026)';
    ctx.beginPath();
    ctx.moveTo(x, y - 10);
    ctx.lineTo(PITCH_CENTER_X - 210, PITCH_CENTER_Y - 130);
    ctx.lineTo(PITCH_CENTER_X + 210, PITCH_CENTER_Y + 130);
    ctx.closePath();
    ctx.fill();
    const gradient = ctx.createRadialGradient(x, y, 10, x, y, 390);
    gradient.addColorStop(0, 'rgba(255,244,200,0.17)');
    gradient.addColorStop(1, 'rgba(255,244,200,0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(x - 390, y - 390, 780, 780);
    drawFloodlightPylon(ctx, x, y);
  }
  const vignette = ctx.createRadialGradient(PITCH_CENTER_X, PITCH_CENTER_Y, 420, PITCH_CENTER_X, PITCH_CENTER_Y, 820);
  vignette.addColorStop(0, 'rgba(0,0,0,0)');
  vignette.addColorStop(1, 'rgba(0,0,0,0.28)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
}

export function drawMatch(ctx, match) {
  ctx.fillStyle = '#0a1410';
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  drawCrowdStands(ctx, match);
  drawPitchSurface(ctx);
  drawGoal(ctx, match, -1);
  drawGoal(ctx, match, 1);
  drawPassLane(ctx, match);
  drawSetPieceArcPreview(ctx, match);
  drawBallTrail(ctx, match);
  const sortedPlayers = [...match.players].sort((a, b) => a.y - b.y);
  for (const player of sortedPlayers) drawPlayerBody(ctx, match, player);
  drawBall(ctx, match);
  drawNameplates(ctx, match);
  drawParticles(ctx, match);
  drawChargeMeter(ctx, match);
  drawFloodlightGlow(ctx);
  drawHud(ctx, match);
  drawCommentaryTicker(ctx, match);
  if (match.state !== 'fulltime' && match.state !== 'title') drawBanner(ctx, match);
  if (match.state === 'title') drawTitlePanel(ctx, match);
  else if (match.state === 'fulltime') drawFulltimePanel(ctx, match);
  else if (match.paused) drawPausePanel(ctx, match);
}
