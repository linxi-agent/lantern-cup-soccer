// Rendering: floodlit pitch, crowd, players, ball, scoreboard, banners and panels.

import {
  VIEW_WIDTH, VIEW_HEIGHT, HUD_HEIGHT,
  PITCH_LEFT, PITCH_RIGHT, PITCH_TOP, PITCH_BOTTOM, PITCH_CENTER_X, PITCH_CENTER_Y,
  PITCH_WIDTH, PITCH_HEIGHT, GOAL_MOUTH_HALF, GOAL_DEPTH, PENALTY_BOX_DEPTH, PENALTY_BOX_HALF,
  SIX_YARD_DEPTH, SIX_YARD_HALF, PENALTY_SPOT_DEPTH, CENTER_CIRCLE_RADIUS,
  PLAYER_RADIUS, BALL_RADIUS, TEAMS, DIFFICULTIES, MATCH_LENGTHS, clampValue,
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
  ctx.fillStyle = 'rgba(9,22,16,0.82)';
  ctx.beginPath();
  ctx.roundRect(PITCH_CENTER_X - 86, HUD_HEIGHT + 3, 172, 20, 9);
  ctx.fill();
  ctx.fillStyle = 'rgba(244,241,230,0.92)';
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('★ LANTERN CUP ★', PITCH_CENTER_X, HUD_HEIGHT + 17);
}

function drawPitchSurface(ctx) {
  ctx.fillStyle = '#14301f';
  ctx.fillRect(0, HUD_HEIGHT + 58, VIEW_WIDTH, PITCH_BOTTOM - HUD_HEIGHT - 54);
  const stripes = 12;
  const stripeWidth = PITCH_WIDTH / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#2a7a45' : '#23703d';
    ctx.fillRect(PITCH_LEFT + i * stripeWidth, PITCH_TOP, stripeWidth + 1, PITCH_HEIGHT);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 3;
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
  ctx.fillStyle = 'rgba(10,18,14,0.55)';
  ctx.fillRect(netX, top, GOAL_DEPTH, GOAL_MOUTH_HALF * 2);
  ctx.strokeStyle = 'rgba(240,244,240,0.55)';
  ctx.lineWidth = 1;
  for (let x = 0; x <= GOAL_DEPTH; x += 6) {
    ctx.beginPath();
    ctx.moveTo(netX + x, top);
    ctx.lineTo(netX + x + (side < 0 ? -bulge * (x / GOAL_DEPTH) : bulge * (x / GOAL_DEPTH)), bottom);
    ctx.stroke();
  }
  for (let y = top; y <= bottom; y += 7) {
    ctx.beginPath();
    ctx.moveTo(netX, y);
    ctx.lineTo(netX + GOAL_DEPTH + (side < 0 ? -bulge : bulge), y);
    ctx.stroke();
  }
  ctx.fillStyle = '#f7f9f7';
  ctx.beginPath();
  ctx.arc(goalX, top, 4.5, 0, 6.29);
  ctx.arc(goalX, bottom, 4.5, 0, 6.29);
  ctx.fill();
  ctx.strokeStyle = '#f7f9f7';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(goalX, top);
  ctx.lineTo(goalX, bottom);
  ctx.stroke();
}

function drawPlayerBody(ctx, match, player) {
  const kit = TEAMS[player.team];
  const shirt = player.role === 'GK' ? kit.keeperShirt : kit.shirt;
  const shorts = player.role === 'GK' ? kit.keeperShorts : kit.shorts;
  const diving = player.diveTimer > 0;
  const celebrating = player.celebrateTimer > 0;
  const stumbling = player.stumbleTimer > 0;

  ctx.fillStyle = 'rgba(6,20,12,0.35)';
  ctx.beginPath();
  ctx.ellipse(player.x + 3, player.y + 12, 13, 5, 0, 0, 6.29);
  ctx.fill();

  if (!match.demoMode && player === match.controlled) {
    ctx.strokeStyle = 'rgba(255,255,255,0.95)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(player.x, player.y, PLAYER_RADIUS + 6 + Math.sin(match.elapsed * 6) * 1.2, 0, 6.29);
    ctx.stroke();
    const stamina = player.stamina / 100;
    ctx.strokeStyle = stamina > 0.5 ? '#7ee787' : stamina > 0.25 ? '#ffd94d' : '#ff7b72';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(player.x, player.y, PLAYER_RADIUS + 10, Math.PI * 0.75, Math.PI * 0.75 + stamina * Math.PI * 1.5);
    ctx.stroke();
  }

  const bob = Math.sin(player.runPhase * 2) * (player.speedNow > 30 ? 1.6 : 0.4);
  const bodyX = player.x;
  const bodyY = player.y + bob * 0.4 + (stumbling ? 2 : 0);
  const legSwing = Math.sin(player.runPhase * 2) * (player.speedNow > 30 ? 7 : 1.5);
  ctx.strokeStyle = '#1d2733';
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.moveTo(bodyX, bodyY + 4);
  ctx.lineTo(bodyX - player.facingY * 5 + player.facingX * legSwing * 0.4, bodyY + 13 + legSwing * 0.3);
  ctx.moveTo(bodyX, bodyY + 4);
  ctx.lineTo(bodyX + player.facingY * 5 - player.facingX * legSwing * 0.4, bodyY + 13 - legSwing * 0.3);
  ctx.stroke();

  if (celebrating) {
    ctx.strokeStyle = shirt;
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(bodyX, bodyY - 4);
    ctx.lineTo(bodyX - 10, bodyY - 16);
    ctx.moveTo(bodyX, bodyY - 4);
    ctx.lineTo(bodyX + 10, bodyY - 16);
    ctx.stroke();
  }

  ctx.fillStyle = shirt;
  ctx.beginPath();
  if (diving) {
    ctx.ellipse(bodyX, bodyY, PLAYER_RADIUS + 7, PLAYER_RADIUS - 3, Math.atan2(player.facingY, player.facingX), 0, 6.29);
  } else {
    ctx.arc(bodyX, bodyY, PLAYER_RADIUS, 0, 6.29);
  }
  ctx.fill();
  ctx.strokeStyle = 'rgba(10,20,16,0.55)';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  ctx.fillStyle = shorts;
  ctx.beginPath();
  ctx.arc(bodyX, bodyY, PLAYER_RADIUS - 1, Math.atan2(player.facingY, player.facingX) - 0.85, Math.atan2(player.facingY, player.facingX) + 0.85);
  ctx.lineTo(bodyX, bodyY);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = SKIN_TONES[player.slot % SKIN_TONES.length];
  ctx.beginPath();
  ctx.arc(bodyX + player.facingX * 3.5, bodyY - 3 + player.facingY * 3.5, 5.2, 0, 6.29);
  ctx.fill();
  ctx.strokeStyle = 'rgba(10,20,16,0.4)';
  ctx.lineWidth = 1;
  ctx.stroke();

  if (match.ball.owner === player) {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(bodyX, bodyY - PLAYER_RADIUS - 12);
    ctx.lineTo(bodyX - 6, bodyY - PLAYER_RADIUS - 21);
    ctx.lineTo(bodyX + 6, bodyY - PLAYER_RADIUS - 21);
    ctx.closePath();
    ctx.fill();
    ctx.font = '700 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.strokeStyle = 'rgba(8,18,12,0.8)';
    ctx.lineWidth = 3;
    ctx.strokeText(player.name, bodyX, bodyY - PLAYER_RADIUS - 25);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(player.name, bodyX, bodyY - PLAYER_RADIUS - 25);
  }
}

function drawBall(ctx, match) {
  const ball = match.ball;
  const shadowX = ball.x + ball.z * 0.38 + 3;
  const shadowY = ball.y + ball.z * 0.2 + 7;
  ctx.fillStyle = 'rgba(6,20,12,0.4)';
  ctx.beginPath();
  ctx.ellipse(shadowX, shadowY, BALL_RADIUS + 2, 4, 0, 0, 6.29);
  ctx.fill();
  const radius = BALL_RADIUS * (1 + ball.z / 230);
  const drawY = ball.y - ball.z * 0.55;
  ctx.fillStyle = '#f8faf8';
  ctx.beginPath();
  ctx.arc(ball.x, drawY, radius, 0, 6.29);
  ctx.fill();
  ctx.strokeStyle = '#1c2733';
  ctx.lineWidth = 1.6;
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

function drawChargeMeter(ctx, match) {
  if (!match.charge.active || !match.controlled) return;
  const player = match.controlled;
  const aim = match.chargeAim || { x: player.facingX, y: player.facingY };
  const length = 42 + match.charge.power * 72;
  ctx.strokeStyle = '#ffd94d';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(match.ball.x, match.ball.y);
  ctx.lineTo(match.ball.x + aim.x * length, match.ball.y + aim.y * length);
  ctx.stroke();
  ctx.fillStyle = '#ffd94d';
  ctx.beginPath();
  ctx.arc(match.ball.x + aim.x * length, match.ball.y + aim.y * length, 5, 0, 6.29);
  ctx.fill();
  const barWidth = 46;
  ctx.fillStyle = 'rgba(8,18,12,0.75)';
  ctx.fillRect(player.x - barWidth / 2, player.y - PLAYER_RADIUS - 26, barWidth, 7);
  ctx.fillStyle = match.charge.power > 0.85 ? '#ff7b72' : '#ffd94d';
  ctx.fillRect(player.x - barWidth / 2 + 1, player.y - PLAYER_RADIUS - 25, (barWidth - 2) * match.charge.power, 5);
}

function drawHud(ctx, match) {
  ctx.fillStyle = 'rgba(9,22,16,0.94)';
  ctx.fillRect(0, 0, VIEW_WIDTH, HUD_HEIGHT);
  ctx.fillStyle = TEAMS[0].shirt;
  ctx.fillRect(18, 13, 14, 30);
  ctx.fillStyle = TEAMS[1].shirt;
  ctx.fillRect(260, 13, 14, 30);
  ctx.fillStyle = '#f4f1e6';
  ctx.font = '800 30px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`${TEAMS[0].short} ${match.score[0]} – ${match.score[1]} ${TEAMS[1].short}`, 42, 39);

  ctx.textAlign = 'center';
  ctx.font = '800 32px system-ui, sans-serif';
  ctx.fillText(formatMatchClock(match.clock), PITCH_CENTER_X, 38);
  ctx.font = '700 12px system-ui, sans-serif';
  ctx.fillStyle = '#b9d6c2';
  const halfLabel = match.state === 'fulltime' ? 'FULL TIME' : match.half === 1 ? '1ST HALF' : '2ND HALF';
  ctx.fillText(halfLabel, PITCH_CENTER_X, 52);

  const controlled = match.controlled;
  const stamina = controlled ? controlled.stamina / 100 : 1;
  ctx.textAlign = 'right';
  ctx.font = '700 12px system-ui, sans-serif';
  ctx.fillStyle = '#b9d6c2';
  ctx.fillText(controlled ? `STAMINA · ${controlled.name}` : 'STAMINA', VIEW_WIDTH - 178, 20);
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.fillRect(VIEW_WIDTH - 178, 26, 160, 10);
  ctx.fillStyle = stamina > 0.5 ? '#7ee787' : stamina > 0.25 ? '#ffd94d' : '#ff7b72';
  ctx.fillRect(VIEW_WIDTH - 178, 26, 160 * stamina, 10);
  ctx.font = '600 11px system-ui, sans-serif';
  ctx.fillStyle = '#8fb49c';
  ctx.fillText(`${match.difficulty.name} · ${MATCH_LENGTHS[match.lengthIndex].label}${isMuted() ? ' · MUTED' : ''}`, VIEW_WIDTH - 18, 50);
  if (match.teamPress) {
    ctx.fillStyle = '#ffd94d';
    ctx.font = '800 13px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('TEAM PRESS!', 284, 39);
  }
}

function drawBanner(ctx, match) {
  if (match.banner.timer <= 0 || !match.banner.text) return;
  const alpha = match.banner.timer > 0.45 ? 1 : match.banner.timer / 0.45;
  ctx.globalAlpha = alpha;
  ctx.textAlign = 'center';
  ctx.font = '900 56px system-ui, sans-serif';
  ctx.strokeStyle = 'rgba(7,17,11,0.9)';
  ctx.lineWidth = 9;
  ctx.strokeText(match.banner.text, PITCH_CENTER_X, PITCH_CENTER_Y - 66);
  ctx.fillStyle = match.banner.text === 'GOAL!' ? '#ffd94d' : '#f4f1e6';
  ctx.fillText(match.banner.text, PITCH_CENTER_X, PITCH_CENTER_Y - 66);
  if (match.banner.sub) {
    ctx.font = '700 21px system-ui, sans-serif';
    ctx.lineWidth = 5;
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

function drawFulltimePanel(ctx, match) {
  ctx.fillStyle = 'rgba(5,12,8,0.45)';
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  drawPanelBox(ctx, 330, 128, 620, 464);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f4f1e6';
  ctx.font = '900 52px system-ui, sans-serif';
  ctx.fillText('FULL TIME', PITCH_CENTER_X, 198);
  ctx.font = '900 58px system-ui, sans-serif';
  ctx.fillStyle = TEAMS[0].shirt;
  ctx.fillText(`${TEAMS[0].short} ${match.score[0]}`, PITCH_CENTER_X - 150, 262);
  ctx.fillStyle = '#f4f1e6';
  ctx.fillText('–', PITCH_CENTER_X, 262);
  ctx.fillStyle = TEAMS[1].shirt;
  ctx.fillText(`${match.score[1]} ${TEAMS[1].short}`, PITCH_CENTER_X + 150, 262);
  const result = match.score[0] > match.score[1] ? 'Lanterns win the Lantern Cup!' : match.score[0] < match.score[1] ? 'Harbor take the cup tonight.' : 'Honours even — a draw under the lights.';
  ctx.fillStyle = '#ffd94d';
  ctx.font = '700 21px system-ui, sans-serif';
  ctx.fillText(result, PITCH_CENTER_X, 300);

  const possessionTotal = Math.max(1, match.stats[0].possession + match.stats[1].possession);
  const rows = [
    ['Shots', match.stats[0].shots, match.stats[1].shots],
    ['On target', match.stats[0].onTarget, match.stats[1].onTarget],
    ['Possession', `${Math.round((match.stats[0].possession / possessionTotal) * 100)}%`, `${Math.round((match.stats[1].possession / possessionTotal) * 100)}%`],
    ['Passes', match.stats[0].passes, match.stats[1].passes],
    ['Tackles won', match.stats[0].tackles, match.stats[1].tackles],
  ];
  ctx.font = '700 17px system-ui, sans-serif';
  ctx.fillStyle = TEAMS[0].shirt;
  ctx.textAlign = 'center';
  ctx.fillText(TEAMS[0].short, PITCH_CENTER_X - 170, 342);
  ctx.fillStyle = TEAMS[1].shirt;
  ctx.fillText(TEAMS[1].short, PITCH_CENTER_X + 170, 342);
  rows.forEach((row, index) => {
    const y = 372 + index * 30;
    ctx.fillStyle = '#ffffff';
    ctx.fillText(String(row[1]), PITCH_CENTER_X - 170, y);
    ctx.fillText(String(row[2]), PITCH_CENTER_X + 170, y);
    ctx.fillStyle = '#b9d6c2';
    ctx.font = '600 16px system-ui, sans-serif';
    ctx.fillText(row[0], PITCH_CENTER_X, y);
    ctx.font = '700 17px system-ui, sans-serif';
  });
  ctx.fillStyle = '#ffd94d';
  ctx.font = '800 18px system-ui, sans-serif';
  ctx.fillText('Press R to play again · ENTER for title', PITCH_CENTER_X, 556);
}

function drawFloodlightGlow(ctx) {
  const corners = [[70, 130], [1210, 130], [70, 640], [1210, 640]];
  for (const [x, y] of corners) {
    const gradient = ctx.createRadialGradient(x, y, 10, x, y, 330);
    gradient.addColorStop(0, 'rgba(255,244,200,0.13)');
    gradient.addColorStop(1, 'rgba(255,244,200,0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(x - 330, y - 330, 660, 660);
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
  const sortedPlayers = [...match.players].sort((a, b) => a.y - b.y);
  for (const player of sortedPlayers) drawPlayerBody(ctx, match, player);
  drawBall(ctx, match);
  drawParticles(ctx, match);
  drawChargeMeter(ctx, match);
  drawFloodlightGlow(ctx);
  drawHud(ctx, match);
  if (match.state !== 'fulltime' && match.state !== 'title') drawBanner(ctx, match);
  if (match.state === 'title') drawTitlePanel(ctx, match);
  else if (match.state === 'fulltime') drawFulltimePanel(ctx, match);
  else if (match.paused) drawPausePanel(ctx, match);
}
