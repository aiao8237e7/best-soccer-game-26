// render.js — everything drawn: pitch, crowd, players, ball, HUD, banners.
import { VIEW, PITCH, GOAL, PLAYER, BALL, TEAMS, CROWD } from './config.js';
import { clamp } from './random.js';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function drawPitch(ctx, time) {
  // Surroundings: dark stands.
  ctx.fillStyle = '#17233b';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);

  // Crowd ring: rows of dots around the pitch, bouncing on excitement.
  ctx.save();
  for (let row = 0; row < CROWD.rows; row++) {
    const inset = 14 + row * 16;
    const step = 18;
    for (let x = inset; x < VIEW.w - inset; x += step) {
      drawFan(ctx, x, inset, row, time);
      drawFan(ctx, x, VIEW.h - inset, row, time);
    }
    for (let y = inset + 10; y < VIEW.h - inset; y += step) {
      drawFan(ctx, inset, y, row, time);
      drawFan(ctx, VIEW.w - inset, y, row, time);
    }
  }
  ctx.restore();

  // Advertising boards.
  ctx.fillStyle = '#0e1830';
  ctx.fillRect(PITCH.x - 26, PITCH.y - 26, PITCH.w + 52, 14);
  ctx.fillRect(PITCH.x - 26, PITCH.y + PITCH.h + 12, PITCH.w + 52, 14);
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 10px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('KOPI KAMPUNG  •  BAKSO AREMA  •  WARUNG SEGA  •  ROKOK? TIDAK, OLAHRAGA SAJA', VIEW.w / 2, PITCH.y + PITCH.h + 19);

  // Grass with mowing stripes.
  const stripes = 10;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#2f9e44' : '#2b8f3e';
    ctx.fillRect(PITCH.x + (PITCH.w / stripes) * i, PITCH.y, PITCH.w / stripes + 1, PITCH.h);
  }

  // Line markings.
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
  ctx.beginPath();
  ctx.moveTo(PITCH.x + PITCH.w / 2, PITCH.y);
  ctx.lineTo(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h / 2, 62, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h / 2, 4, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.fill();

  // Penalty boxes and six-yard boxes, both ends.
  for (const side of [0, 1]) {
    const gx = side === 0 ? PITCH.x : PITCH.x + PITCH.w;
    const s = side === 0 ? 1 : -1;
    ctx.strokeRect(Math.min(gx, gx + s * 110), PITCH.y + PITCH.h / 2 - 110, 110, 220);
    ctx.strokeRect(Math.min(gx, gx + s * 46), PITCH.y + PITCH.h / 2 - 66, 46, 132);
    // Penalty spot.
    ctx.beginPath();
    ctx.arc(gx + s * 78, PITCH.y + PITCH.h / 2, 3.5, 0, Math.PI * 2);
    ctx.fill();
    // Corner arcs.
    const cy = side === 0 ? PITCH.y : PITCH.y;
    void cy;
    ctx.beginPath();
    ctx.arc(gx, PITCH.y, 12, side === 0 ? 0 : Math.PI / 2, side === 0 ? Math.PI / 2 : Math.PI);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(gx, PITCH.y + PITCH.h, 12, side === 0 ? -Math.PI / 2 : Math.PI, side === 0 ? 0 : Math.PI * 1.5);
    ctx.stroke();
  }

  // Goals: net box behind each line.
  drawGoal(ctx, 0);
  drawGoal(ctx, 1);
}

function drawFan(ctx, x, y, row, time) {
  const palette = CROWD.palette;
  const idx = (Math.floor(x * 7 + y * 13 + row * 5) % palette.length + palette.length) % palette.length;
  const jump = Math.sin(time * 2.2 + x * 0.35 + y * 0.21) * 1.2;
  const excite = window.__crowdExcite || 0;
  const bounce = excite * Math.abs(Math.sin(time * 9 + x * 0.4)) * 7;
  ctx.fillStyle = palette[idx];
  ctx.beginPath();
  ctx.arc(x, y - jump - bounce, 4.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.arc(x, y + 4.5, 3.4, 0, Math.PI);
  ctx.fill();
}

function drawGoal(ctx, side) {
  const gx = side === 0 ? PITCH.x : PITCH.x + PITCH.w;
  const s = side === 0 ? -1 : 1;
  const cy = PITCH.y + PITCH.h / 2;
  // Net.
  ctx.fillStyle = 'rgba(255,255,255,0.10)';
  ctx.fillRect(Math.min(gx, gx + s * GOAL.depth), cy - GOAL.halfWidth, GOAL.depth, GOAL.halfWidth * 2);
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 1;
  for (let i = 1; i < 5; i++) {
    ctx.beginPath();
    ctx.moveTo(gx + (s * GOAL.depth * i) / 5, cy - GOAL.halfWidth);
    ctx.lineTo(gx + (s * GOAL.depth * i) / 5, cy + GOAL.halfWidth);
    ctx.stroke();
  }
  // Posts.
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(gx - 3, cy - GOAL.halfWidth - 3, 6, 6);
  ctx.fillRect(gx - 3, cy + GOAL.halfWidth - 3, 6, 6);
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  ctx.fillRect(gx - 1.5, cy - GOAL.halfWidth, 3, GOAL.halfWidth * 2);
}

export function drawPlayer(ctx, p, time) {
  const team = TEAMS[p.team];
  const bob = Math.sin(p.anim * 2) * 1.5;
  const runSpeed = Math.sqrt(p.vx * p.vx + p.vy * p.vy);
  const lean = clamp(runSpeed / 240, 0, 1) * 2;

  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + PLAYER.r - 2, PLAYER.r * 0.9, PLAYER.r * 0.4, 0, 0, Math.PI * 2);
  ctx.fill();

  // Legs (two small dashes that swing while running).
  const swing = Math.sin(p.anim * 3) * clamp(runSpeed / 200, 0, 1) * 5;
  const px = Math.cos(p.face);
  const py = Math.sin(p.face);
  ctx.strokeStyle = team.shorts === '#ffffff' ? '#f1f1f1' : team.shorts;
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(p.x - px * 4 - py * 3, p.y - py * 4 + px * 3);
  ctx.lineTo(p.x - px * (8 + swing) - py * 3, p.y - py * (8 + swing) + px * 3);
  ctx.moveTo(p.x - px * 4 + py * 3, p.y - py * 4 - px * 3);
  ctx.lineTo(p.x - px * (8 - swing) + py * 3, p.y - py * (8 - swing) - px * 3);
  ctx.stroke();

  // Body: shirt circle with trim ring.
  ctx.fillStyle = team.shirt;
  ctx.beginPath();
  ctx.arc(p.x, p.y - bob * 0.4, PLAYER.r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = team.trim;
  ctx.lineWidth = 2;
  ctx.stroke();

  // Head.
  ctx.fillStyle = '#e8b98a';
  ctx.beginPath();
  ctx.arc(p.x + px * 2, p.y - bob * 0.4 + py * 2 - 3, 5.5, 0, Math.PI * 2);
  ctx.fill();

  // Number.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.index + 1), p.x, p.y - bob * 0.4 + 1);

  // Controlled-player ring.
  if (p.controlled) {
    ctx.strokeStyle = '#ffd23f';
    ctx.lineWidth = 2.5;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER.r + 6 + Math.sin(time * 5) * 1.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    // Direction arrow.
    ctx.fillStyle = '#ffd23f';
    ctx.beginPath();
    ctx.moveTo(p.x + px * (PLAYER.r + 12), p.y + py * (PLAYER.r + 12));
    ctx.lineTo(p.x + px * (PLAYER.r + 4) - py * 5, p.y + py * (PLAYER.r + 4) + px * 5);
    ctx.lineTo(p.x + px * (PLAYER.r + 4) + py * 5, p.y + py * (PLAYER.r + 4) - px * 5);
    ctx.closePath();
    ctx.fill();
  }

  // Stamina bar when sprinting or low.
  if (p.controlled && (p.sprinting || p.stamina < 99)) {
    const w = 30;
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    roundRect(ctx, p.x - w / 2, p.y + PLAYER.r + 8, w, 5, 2);
    ctx.fill();
    ctx.fillStyle = p.stamina < 25 ? '#ff5d5d' : '#7ee081';
    roundRect(ctx, p.x - w / 2, p.y + PLAYER.r + 8, (w * p.stamina) / 100, 5, 2);
    ctx.fill();
  }
  void lean;
}

export function drawBall(ctx, ball) {
  // Shadow on the ground, shrinking as the ball rises.
  const h = ball.z;
  const scale = clamp(1 - h / 220, 0.45, 1);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + BALL.r, BALL.r * scale, (BALL.r * 0.5) * scale, 0, 0, Math.PI * 2);
  ctx.fill();
  // The ball itself, lifted by its height.
  const bx = ball.x;
  const by = ball.y - h;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(bx, by, BALL.r * (1 + h / 400), 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#222222';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.fillStyle = '#222222';
  ctx.beginPath();
  ctx.arc(bx, by, 2.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(bx - 4, by - 3, 1.4, 0, Math.PI * 2);
  ctx.arc(bx + 4, by - 2, 1.4, 0, Math.PI * 2);
  ctx.arc(bx, by + 4.5, 1.4, 0, Math.PI * 2);
  ctx.fill();
}

export function drawScoreboard(ctx, game) {
  const w = 340;
  const h = 46;
  const x = VIEW.w / 2 - w / 2;
  const y = 8;
  ctx.fillStyle = 'rgba(10,16,32,0.88)';
  roundRect(ctx, x, y, w, h, 9);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.textBaseline = 'middle';

  ctx.textAlign = 'right';
  ctx.fillStyle = '#ff8fa3';
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.fillText('MERAPI', x + 108, y + h / 2);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText(`${game.score[0]}  -  ${game.score[1]}`, VIEW.w / 2, y + h / 2 + 1);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#7fb3ff';
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.fillText('SEGARA', x + w - 108, y + h / 2);

  // Clock chip: top-right corner, clear of the scoreboard and the pitch.
  const cw = 150;
  const cx = VIEW.w - cw - 12;
  ctx.fillStyle = 'rgba(10,16,32,0.88)';
  roundRect(ctx, cx, y, cw, 22, 8);
  ctx.fill();
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${game.clockLabel()}   •   ${game.halfLabel()}`, cx + cw / 2, y + 11);
}

export function drawBanner(ctx, text, sub, time) {
  const pulse = 1 + Math.sin(time * 6) * 0.02;
  ctx.save();
  ctx.translate(VIEW.w / 2, 240);
  ctx.scale(pulse, pulse);
  ctx.fillStyle = 'rgba(10,16,32,0.82)';
  roundRect(ctx, -230, -52, 460, 104, 16);
  ctx.fill();
  ctx.strokeStyle = '#ffd23f';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 52px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 0, -12);
  if (sub) {
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.fillText(sub, 0, 30);
  }
  ctx.restore();
}

export function drawControlsHint(ctx) {
  ctx.fillStyle = 'rgba(10,16,32,0.72)';
  roundRect(ctx, 12, VIEW.h - 34, 470, 24, 7);
  ctx.fill();
  ctx.fillStyle = '#dfe7ff';
  ctx.font = '13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('WASD / arrows move   •   SPACE shoot (hold to charge)   •   X pass   •   SHIFT sprint   •   P pause   •   M mute', 22, VIEW.h - 22);
}

export function drawShotCharge(ctx, game) {
  if (!game.charging || game.charging <= 0) return;
  const p = game.controlledPlayer();
  if (!p) return;
  const w = 64;
  const h = 8;
  const x = p.x - w / 2;
  const y = p.y - PLAYER.r - 18;
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  roundRect(ctx, x, y, w, h, 4);
  ctx.fill();
  const t = clamp(game.charging / PLAYER.shootChargeMax, 0, 1);
  ctx.fillStyle = t > 0.75 ? '#ff5d5d' : t > 0.4 ? '#ffd23f' : '#7ee081';
  roundRect(ctx, x, y, w * t, h, 4);
  ctx.fill();
}
