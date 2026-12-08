// Rendering: floodlit stadium, striped pitch, player figures with nameplates, HUD and panels.
import {
  VIEW_WIDTH, VIEW_HEIGHT, HUD_HEIGHT,
  PITCH_LEFT, PITCH_RIGHT, PITCH_TOP, PITCH_BOTTOM, PITCH_WIDTH, PITCH_HEIGHT, CENTER_X, CENTER_Y,
  GOAL_HALF_HEIGHT, GOAL_DEPTH, BOX_WIDTH, BOX_HEIGHT, SMALL_BOX_WIDTH, SMALL_BOX_HEIGHT,
  PENALTY_SPOT_DISTANCE, CENTER_CIRCLE_RADIUS, CORNER_ARC_RADIUS,
  TEAMS, DIFFICULTIES, MATCH_LENGTHS, clampValue,
} from './config.js';
import { createSeededRandom } from './random.js';
import { formatMatchClock } from './match.js';

function buildCrowdDots() {
  const rng = createSeededRandom(20261208);
  const palette = ['#d8d3c3', '#9db4c8', '#c8a24a', '#7d9b76', '#b5654d', '#e8e4d8', '#5b7fa6', '#8a6f9e'];
  const dots = [];
  for (const band of [{ top: 64, bottom: 112 }, { top: 668, bottom: 714 }]) {
    for (let y = band.top; y < band.bottom; y += 7) {
      for (let x = 66; x < VIEW_WIDTH - 60; x += 7) {
        dots.push({
          x: x + rng.between(-2, 2),
          y: y + rng.between(-2, 2),
          color: palette[Math.floor(rng.next() * palette.length)],
          phase: rng.between(0, 6.28),
        });
      }
    }
  }
  return dots;
}

const crowdDots = buildCrowdDots();

function drawText(ctx, text, x, y, size, color, align, weight) {
  ctx.font = `${weight || 600} ${size}px "Segoe UI", Arial, sans-serif`;
  ctx.textAlign = align || 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

function drawStadium(ctx, match, now) {
  ctx.fillStyle = '#0a101d';
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  // Floodlight glow in the four corners.
  for (const corner of [[70, 90], [VIEW_WIDTH - 70, 90], [70, VIEW_HEIGHT - 60], [VIEW_WIDTH - 70, VIEW_HEIGHT - 60]]) {
    const glow = ctx.createRadialGradient(corner[0], corner[1], 8, corner[0], corner[1], 330);
    glow.addColorStop(0, 'rgba(255,244,190,0.20)');
    glow.addColorStop(1, 'rgba(255,244,190,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(corner[0] - 330, corner[1] - 330, 660, 660);
  }
  // Stands behind each touchline.
  ctx.fillStyle = '#131c2e';
  ctx.fillRect(52, 58, VIEW_WIDTH - 104, 58);
  ctx.fillRect(52, 664, VIEW_WIDTH - 104, 56);
  const excitement = match.crowdExcitement;
  for (const dot of crowdDots) {
    const wave = Math.sin(now * (2 + excitement * 3) + dot.phase + dot.x * 0.012) * (0.8 + excitement * 2.6);
    ctx.fillStyle = dot.color;
    ctx.beginPath();
    ctx.arc(dot.x, dot.y + wave, 2.1, 0, 6.29);
    ctx.fill();
  }
  // Event banners on the far stand.
  ctx.fillStyle = 'rgba(10,16,29,0.85)';
  ctx.fillRect(CENTER_X - 240, 78, 480, 26);
  drawText(ctx, 'LANTERN CUP · FLOODLIT SEVEN-A-SIDE', CENTER_X, 92, 15, '#f5e9c8', 'center', 700);
}

function drawPitch(ctx) {
  ctx.fillStyle = '#22603a';
  ctx.fillRect(52, 108, VIEW_WIDTH - 104, 606);
  const stripes = 14;
  const stripeWidth = PITCH_WIDTH / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#2f8a4c' : '#2a7d45';
    ctx.fillRect(PITCH_LEFT + i * stripeWidth, PITCH_TOP, stripeWidth + 1, PITCH_HEIGHT);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 2;
  ctx.strokeRect(PITCH_LEFT, PITCH_TOP, PITCH_WIDTH, PITCH_HEIGHT);
  ctx.beginPath();
  ctx.moveTo(CENTER_X, PITCH_TOP);
  ctx.lineTo(CENTER_X, PITCH_BOTTOM);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(CENTER_X, CENTER_Y, CENTER_CIRCLE_RADIUS, 0, 6.29);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.beginPath();
  ctx.arc(CENTER_X, CENTER_Y, 3, 0, 6.29);
  ctx.fill();

  for (const side of [0, 1]) {
    const goalX = side === 0 ? PITCH_LEFT : PITCH_RIGHT;
    const inward = side === 0 ? 1 : -1;
    ctx.strokeRect(
      side === 0 ? goalX : goalX - BOX_WIDTH,
      CENTER_Y - BOX_HEIGHT / 2, BOX_WIDTH, BOX_HEIGHT,
    );
    ctx.strokeRect(
      side === 0 ? goalX : goalX - SMALL_BOX_WIDTH,
      CENTER_Y - SMALL_BOX_HEIGHT / 2, SMALL_BOX_WIDTH, SMALL_BOX_HEIGHT,
    );
    const spotX = goalX + inward * PENALTY_SPOT_DISTANCE;
    ctx.beginPath();
    ctx.arc(spotX, CENTER_Y, 3, 0, 6.29);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(spotX, CENTER_Y, 58, side === 0 ? -0.93 : Math.PI - 0.93, side === 0 ? 0.93 : Math.PI + 0.93);
    ctx.stroke();
  }
  for (const corner of [[PITCH_LEFT, PITCH_TOP], [PITCH_RIGHT, PITCH_TOP], [PITCH_LEFT, PITCH_BOTTOM], [PITCH_RIGHT, PITCH_BOTTOM]]) {
    ctx.beginPath();
    ctx.arc(corner[0], corner[1], CORNER_ARC_RADIUS, 0, 6.29);
    ctx.stroke();
  }
}

function drawGoal(ctx, match, side) {
  const goalX = side === 0 ? PITCH_LEFT : PITCH_RIGHT;
  const outward = side === 0 ? -1 : 1;
  const bulge = match.netSide === side ? match.netBulge * 9 : 0;
  const backX = goalX + outward * (GOAL_DEPTH + bulge);
  ctx.strokeStyle = 'rgba(240,246,255,0.75)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 0; i <= 6; i++) {
    const y = CENTER_Y - GOAL_HALF_HEIGHT + (i * GOAL_HALF_HEIGHT * 2) / 6;
    ctx.moveTo(goalX, y);
    ctx.lineTo(backX, y);
  }
  for (let i = 0; i <= 4; i++) {
    const x = goalX + (outward * (GOAL_DEPTH + bulge) * i) / 4;
    ctx.moveTo(x, CENTER_Y - GOAL_HALF_HEIGHT);
    ctx.lineTo(x, CENTER_Y + GOAL_HALF_HEIGHT);
  }
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  for (const postY of [CENTER_Y - GOAL_HALF_HEIGHT, CENTER_Y + GOAL_HALF_HEIGHT]) {
    ctx.beginPath();
    ctx.arc(goalX, postY, 4.5, 0, 6.29);
    ctx.fill();
  }
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(goalX, CENTER_Y - GOAL_HALF_HEIGHT);
  ctx.lineTo(goalX, CENTER_Y + GOAL_HALF_HEIGHT);
  ctx.stroke();
}

function drawPlayerFigure(ctx, match, player, now) {
  const team = TEAMS[player.team];
  const isKeeper = player.role === 'GK';
  const shirt = isKeeper ? team.keeperShirt : team.shirt;
  const jumpLift = player.jumpTimer > 0 ? Math.sin((0.9 - player.jumpTimer) / 0.9 * Math.PI) * 11 : 0;
  const celebrateBounce = player.celebrateTimer > 0 ? Math.abs(Math.sin(now * 7 + player.slot)) * 4 : 0;
  const baseY = player.y - jumpLift - celebrateBounce;
  const speed = Math.sqrt(player.vx * player.vx + player.vy * player.vy);
  const legSwing = Math.sin(player.runPhase) * clampValue(speed / 40, 0, 6);

  // Shadow and controlled ring stay on the ground.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(player.x, player.y + 11, 11, 4, 0, 0, 6.29);
  ctx.fill();
  if (player === match.controlledPlayer) {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(player.x, player.y + 11, 15, 6, 0, 0, 6.29);
    ctx.stroke();
    // Stamina arc under the controlled player.
    ctx.strokeStyle = player.stamina > 30 ? '#4ade80' : '#f87171';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(player.x, player.y + 11, 18, Math.PI * 0.15, Math.PI * 0.15 + Math.PI * 0.7 * (player.stamina / 100));
    ctx.stroke();
  }

  ctx.save();
  ctx.translate(player.x, baseY);
  if (player.diveTimer > 0) {
    ctx.rotate(player.diveDirectionY * 0.78);
    ctx.scale(1.18, 0.85);
  }
  // Legs with socks and boots.
  ctx.strokeStyle = team.socks;
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.moveTo(-3, 4);
  ctx.lineTo(-3 + legSwing, 12);
  ctx.moveTo(3, 4);
  ctx.lineTo(3 - legSwing, 12);
  ctx.stroke();
  // Shorts and torso.
  ctx.fillStyle = team.shorts;
  ctx.fillRect(-6, 0, 12, 6);
  ctx.fillStyle = shirt;
  ctx.beginPath();
  ctx.roundRect(-8, -11, 16, 12, 4);
  ctx.fill();
  ctx.fillStyle = team.shirtDark;
  ctx.fillRect(-8, -4, 16, 3);
  // Shirt number on the back.
  drawText(ctx, String(player.number), 0, -6.5, 8.5, '#ffffff', 'center', 800);
  // Arms: up in celebration, swinging otherwise.
  ctx.strokeStyle = player.skinTone;
  ctx.lineWidth = 3;
  ctx.beginPath();
  if (player.celebrateTimer > 0) {
    ctx.moveTo(-8, -8);
    ctx.lineTo(-13, -17);
    ctx.moveTo(8, -8);
    ctx.lineTo(13, -17);
  } else if (player.diveTimer > 0) {
    ctx.moveTo(-8, -8);
    ctx.lineTo(-16, -12);
    ctx.moveTo(8, -8);
    ctx.lineTo(16, -12);
  } else {
    ctx.moveTo(-8, -8);
    ctx.lineTo(-11, -1 + legSwing * 0.4);
    ctx.moveTo(8, -8);
    ctx.lineTo(11, -1 - legSwing * 0.4);
  }
  ctx.stroke();
  // Head.
  ctx.fillStyle = player.skinTone;
  ctx.beginPath();
  ctx.arc(0, -15, 5, 0, 6.29);
  ctx.fill();
  ctx.fillStyle = 'rgba(30,20,12,0.85)';
  ctx.beginPath();
  ctx.arc(0, -17, 4.6, Math.PI, 6.29);
  ctx.fill();
  ctx.restore();

  // Number-and-name plate above the head.
  const plate = `${player.number} ${player.name}`;
  ctx.font = '700 10.5px "Segoe UI", Arial, sans-serif';
  const plateWidth = ctx.measureText(plate).width + 10;
  ctx.fillStyle = 'rgba(6,12,20,0.74)';
  ctx.beginPath();
  ctx.roundRect(player.x - plateWidth / 2, baseY - 34, plateWidth, 14, 4);
  ctx.fill();
  drawText(ctx, plate, player.x, baseY - 26.5, 10.5, '#ffffff', 'center', 700);

  if (match.ball.owner === player) {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(player.x - 5, baseY - 42);
    ctx.lineTo(player.x + 5, baseY - 42);
    ctx.lineTo(player.x, baseY - 36);
    ctx.fill();
  }
}

function drawBall(ctx, match) {
  const ball = match.ball;
  for (let i = 0; i < ball.trail.length; i++) {
    const point = ball.trail[i];
    const alpha = (i / ball.trail.length) * 0.3;
    ctx.fillStyle = `rgba(255,255,255,${alpha.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(point.x, point.y - point.z * 0.55, 3 + i * 0.25, 0, 6.29);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath();
  ctx.ellipse(ball.x + 3 + ball.z * 0.22, ball.y + 5 + ball.z * 0.14, 7, 3, 0, 0, 6.29);
  ctx.fill();
  const radius = 7 * (1 + ball.z * 0.005);
  const drawY = ball.y - ball.z * 0.55;
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#1c2430';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(ball.x, drawY, radius, 0, 6.29);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#1c2430';
  for (let i = 0; i < 3; i++) {
    const angle = ball.spinAngle + (i * 6.28) / 3;
    ctx.beginPath();
    ctx.arc(ball.x + Math.cos(angle) * radius * 0.5, drawY + Math.sin(angle) * radius * 0.5, radius * 0.24, 0, 6.29);
    ctx.fill();
  }
}

function drawChargeMeter(ctx, match) {
  if (!match.charge.active || !match.charge.player) return;
  const player = match.charge.player;
  const value = match.charge.value;
  const aim = player.aimOverride || { x: player.facingX, y: player.facingY };
  const arrowLength = 44 + value * 66;
  ctx.strokeStyle = value > 0.9 ? '#f87171' : '#fde68a';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(player.x + aim.x * 16, player.y + aim.y * 16);
  ctx.lineTo(player.x + aim.x * arrowLength, player.y + aim.y * arrowLength);
  ctx.stroke();
  ctx.fillStyle = 'rgba(6,12,20,0.8)';
  ctx.fillRect(player.x - 24, player.y - 52, 48, 7);
  ctx.fillStyle = value > 0.9 ? '#f87171' : value > 0.6 ? '#fbbf24' : '#4ade80';
  ctx.fillRect(player.x - 23, player.y - 51, 46 * value, 5);
}

function drawParticles(ctx, match) {
  for (const particle of match.particles) {
    ctx.globalAlpha = clampValue(particle.life / particle.maxLife, 0, 1);
    ctx.fillStyle = particle.color;
    ctx.fillRect(particle.x, particle.y, particle.size, particle.size);
  }
  ctx.globalAlpha = 1;
  for (const piece of match.confetti) {
    ctx.save();
    ctx.translate(piece.x, piece.y);
    ctx.rotate(piece.spin);
    ctx.globalAlpha = clampValue(piece.life / 1.4, 0, 1);
    ctx.fillStyle = piece.color;
    ctx.fillRect(-piece.size / 2, -piece.size / 4, piece.size, piece.size / 2);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

function drawHud(ctx, match, view) {
  ctx.fillStyle = '#0d1524';
  ctx.fillRect(0, 0, VIEW_WIDTH, HUD_HEIGHT);
  ctx.fillStyle = '#1b2942';
  ctx.fillRect(0, HUD_HEIGHT - 2, VIEW_WIDTH, 2);

  // Scoreboard.
  ctx.fillStyle = TEAMS[0].shirt;
  ctx.fillRect(18, 14, 12, 28);
  ctx.fillStyle = TEAMS[1].shirt;
  ctx.fillRect(264, 14, 12, 28);
  drawText(ctx, `LAN ${match.score[0]} – ${match.score[1]} HAR`, 40, 29, 27, '#ffffff', 'left', 800);
  drawText(ctx, formatMatchClock(match.clockSeconds), 396, 29, 27, '#fde68a', 'center', 800);
  drawText(ctx, match.state === 'fulltime' ? 'FULL TIME' : match.half === 1 ? '1ST HALF' : '2ND HALF', 396, 49, 10.5, '#9fb3c8', 'center', 700);

  // Momentum bar from the last half-minute of possession.
  const total = match.recentPossession[0] + match.recentPossession[1];
  const share = total > 0 ? match.recentPossession[0] / total : 0.5;
  drawText(ctx, 'MOMENTUM', 470, 16, 10, '#9fb3c8', 'left', 700);
  ctx.fillStyle = TEAMS[1].shirt;
  ctx.fillRect(470, 26, 190, 10);
  ctx.fillStyle = TEAMS[0].shirt;
  ctx.fillRect(470, 26, 190 * share, 10);
  drawText(ctx, `LAN ${Math.round(share * 100)}%`, 470, 47, 10.5, '#cfe3f5', 'left', 600);

  // Controlled player's stamina.
  const controlled = match.controlledPlayer;
  drawText(ctx, 'STAMINA', 700, 16, 10, '#9fb3c8', 'left', 700);
  ctx.fillStyle = '#24344f';
  ctx.fillRect(700, 26, 170, 10);
  if (controlled) {
    ctx.fillStyle = controlled.stamina > 30 ? '#4ade80' : '#f87171';
    ctx.fillRect(700, 26, 170 * (controlled.stamina / 100), 10);
    drawText(ctx, `${controlled.number} ${controlled.name}`, 700, 47, 10.5, '#cfe3f5', 'left', 600);
  }

  drawText(ctx, match.difficulty.name.toUpperCase(), VIEW_WIDTH - 18, 20, 13, '#9fb3c8', 'right', 700);
  if (view.muted) drawText(ctx, 'MUTED (M)', VIEW_WIDTH - 18, 42, 11, '#f87171', 'right', 700);

  // One-line commentary above the bottom stand.
  if (match.commentary.timer > 0 && match.state !== 'fulltime') {
    ctx.font = '600 15px "Segoe UI", Arial, sans-serif';
    const width = ctx.measureText(match.commentary.text).width + 28;
    ctx.fillStyle = 'rgba(6,12,20,0.82)';
    ctx.beginPath();
    ctx.roundRect(CENTER_X - width / 2, VIEW_HEIGHT - 52, width, 26, 6);
    ctx.fill();
    drawText(ctx, match.commentary.text, CENTER_X, VIEW_HEIGHT - 39, 15, '#f5f0e6', 'center', 600);
  }
}

function drawBanner(ctx, match) {
  if (match.banner.timer <= 0) return;
  const scale = clampValue(1.6 - match.banner.timer * 0.2, 1, 1.12);
  ctx.save();
  ctx.translate(CENTER_X, 300);
  ctx.scale(scale, scale);
  ctx.fillStyle = 'rgba(6,12,20,0.72)';
  ctx.beginPath();
  ctx.roundRect(-280, -52, 560, 104, 12);
  ctx.fill();
  drawText(ctx, match.banner.title, 0, -14, 46, '#fde68a', 'center', 800);
  drawText(ctx, match.banner.subtitle, 0, 26, 16, '#e8eef7', 'center', 600);
  ctx.restore();
}

function drawPanel(ctx, x, y, width, height) {
  ctx.fillStyle = 'rgba(8,14,24,0.88)';
  ctx.strokeStyle = 'rgba(245,233,200,0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, 14);
  ctx.fill();
  ctx.stroke();
}

export function drawTitleScreen(ctx, match, titleState, now) {
  ctx.fillStyle = 'rgba(5,9,16,0.66)';
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  drawPanel(ctx, CENTER_X - 380, 96, 760, 520);
  drawText(ctx, 'LANTERN CUP', CENTER_X, 150, 58, '#fde68a', 'center', 800);
  drawText(ctx, 'Floodlit seven-a-side soccer — Lanterns v Harbor', CENTER_X, 190, 16, '#cfe3f5', 'center', 600);

  drawText(ctx, 'DIFFICULTY', CENTER_X - 300, 238, 13, '#9fb3c8', 'left', 700);
  DIFFICULTIES.forEach((difficulty, index) => {
    const x = CENTER_X - 300 + index * 170;
    const selected = titleState.difficultyIndex === index;
    ctx.fillStyle = selected ? '#f2a81d' : '#1b2942';
    ctx.beginPath();
    ctx.roundRect(x, 254, 150, 34, 8);
    ctx.fill();
    drawText(ctx, difficulty.name, x + 75, 271, 16, selected ? '#14100a' : '#e8eef7', 'center', 700);
  });
  drawText(ctx, 'MATCH LENGTH', CENTER_X - 300, 322, 13, '#9fb3c8', 'left', 700);
  MATCH_LENGTHS.forEach((minutes, index) => {
    const x = CENTER_X - 300 + index * 170;
    const selected = titleState.durationIndex === index;
    ctx.fillStyle = selected ? '#17b8a6' : '#1b2942';
    ctx.beginPath();
    ctx.roundRect(x, 338, 150, 34, 8);
    ctx.fill();
    drawText(ctx, `${minutes} MIN`, x + 75, 355, 16, selected ? '#06231f' : '#e8eef7', 'center', 700);
  });
  drawText(ctx, 'Use ← → for difficulty, ↑ ↓ for length, or click an option.', CENTER_X, 398, 13, '#9fb3c8', 'center', 600);

  const controls = [
    ['Move', 'WASD / Arrows'],
    ['Sprint (stamina)', 'Shift'],
    ['Pass', 'J / Left click'],
    ['Through pass', 'U'],
    ['Charged shot', 'Hold K / Right click'],
    ['Switch player', 'L / Space'],
    ['Tackle · hold for double press', 'E'],
    ['Pause · Mute', 'P · M'],
  ];
  controls.forEach((row, index) => {
    const y = 432 + index * 20;
    drawText(ctx, row[0], CENTER_X - 300, y, 13.5, '#e8eef7', 'left', 600);
    drawText(ctx, row[1], CENTER_X + 300, y, 13.5, '#fde68a', 'right', 600);
  });
  const pulse = 0.65 + Math.sin(now * 3.2) * 0.35;
  ctx.globalAlpha = pulse;
  drawText(ctx, 'PRESS ENTER TO KICK OFF', CENTER_X, 600, 20, '#ffffff', 'center', 800);
  ctx.globalAlpha = 1;
}

export function drawPausePanel(ctx) {
  ctx.fillStyle = 'rgba(5,9,16,0.55)';
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  drawPanel(ctx, CENTER_X - 260, 220, 520, 280);
  drawText(ctx, 'PAUSED', CENTER_X, 268, 36, '#fde68a', 'center', 800);
  const lines = [
    'Move WASD / Arrows · Sprint Shift',
    'Pass J · Through U · Hold K to charge a shot',
    'Switch L · Tackle E (hold for double press)',
    'Shots rise with charge — volley a high ball for power',
    '',
    'P resume · M mute',
  ];
  lines.forEach((line, index) => {
    drawText(ctx, line, CENTER_X, 322 + index * 26, 15, '#e8eef7', 'center', 600);
  });
}

export function drawEndScreen(ctx, match) {
  ctx.fillStyle = 'rgba(5,9,16,0.45)';
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  drawPanel(ctx, CENTER_X - 330, 120, 660, 470);
  drawText(ctx, 'FULL TIME', CENTER_X, 168, 40, '#fde68a', 'center', 800);
  drawText(ctx, `LAN ${match.score[0]} – ${match.score[1]} HAR`, CENTER_X, 216, 44, '#ffffff', 'center', 800);
  const result = match.score[0] === match.score[1]
    ? 'Honours even under the lights'
    : match.score[0] > match.score[1] ? 'Lanterns take the cup points' : 'Harbor take the cup points';
  drawText(ctx, result, CENTER_X, 254, 16, '#cfe3f5', 'center', 600);

  const possessionTotal = match.stats[0].possessionSeconds + match.stats[1].possessionSeconds;
  const possessionShare = possessionTotal > 0 ? Math.round((match.stats[0].possessionSeconds / possessionTotal) * 100) : 50;
  const rows = [
    ['Shots', match.stats[0].shots, match.stats[1].shots],
    ['On target', match.stats[0].onTarget, match.stats[1].onTarget],
    ['Possession', `${possessionShare}%`, `${100 - possessionShare}%`],
    ['Passes', match.stats[0].passes, match.stats[1].passes],
    ['Tackles', match.stats[0].tackles, match.stats[1].tackles],
    ['Corners', match.stats[0].corners, match.stats[1].corners],
  ];
  drawText(ctx, 'LAN', CENTER_X - 210, 292, 15, TEAMS[0].shirt, 'center', 800);
  drawText(ctx, 'HAR', CENTER_X + 210, 292, 15, TEAMS[1].shirt, 'center', 800);
  rows.forEach((row, index) => {
    const y = 322 + index * 30;
    if (index % 2 === 0) {
      ctx.fillStyle = 'rgba(255,255,255,0.05)';
      ctx.fillRect(CENTER_X - 280, y - 13, 560, 26);
    }
    drawText(ctx, String(row[1]), CENTER_X - 210, y, 17, '#ffffff', 'center', 700);
    drawText(ctx, row[0], CENTER_X, y, 15, '#9fb3c8', 'center', 600);
    drawText(ctx, String(row[2]), CENTER_X + 210, y, 17, '#ffffff', 'center', 700);
  });
  drawText(ctx, `Player of the match: ${match.playerOfMatch}`, CENTER_X, 516, 16, '#fde68a', 'center', 700);
  drawText(ctx, 'Press R to play again · ENTER for the title screen', CENTER_X, 552, 14, '#cfe3f5', 'center', 600);
}

export function drawScene(ctx, match, view) {
  drawStadium(ctx, match, view.now);
  drawPitch(ctx);
  drawGoal(ctx, match, 0);
  drawGoal(ctx, match, 1);
  const sorted = match.players.slice().sort((a, b) => a.y - b.y);
  for (const player of sorted) drawPlayerFigure(ctx, match, player, view.now);
  drawBall(ctx, match);
  drawChargeMeter(ctx, match);
  drawParticles(ctx, match);
  drawHud(ctx, match, view);
  if (match.state !== 'fulltime') drawBanner(ctx, match);
}
