// ui.js — title, pause and full-time screens, drawn on the canvas.
import { VIEW, TEAMS } from './config.js';

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(8,14,30,0.86)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 16);
  ctx.fill();
  ctx.strokeStyle = '#ffd23f';
  ctx.lineWidth = 2;
  ctx.stroke();
}

function button(ctx, x, y, w, h, label, hover) {
  ctx.fillStyle = hover ? '#ffd23f' : '#d7263d';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.fillStyle = hover ? '#17233b' : '#ffffff';
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + w / 2, y + h / 2 + 1);
  return { x, y, w, h };
}

export function drawTitle(ctx, game, time) {
  ctx.fillStyle = 'rgba(8,14,30,0.55)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);

  panel(ctx, VIEW.w / 2 - 330, 92, 660, 400);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText('★  STREET SOCCER CUP  •  YOGYAKARTA  ★', VIEW.w / 2, 126);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 56px system-ui, sans-serif';
  ctx.fillText('LIGA KAMPUNG', VIEW.w / 2, 176);

  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillStyle = '#ff8fa3';
  ctx.fillText('MERAPI FC', VIEW.w / 2 - 130, 226);
  ctx.fillStyle = '#dfe7ff';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText('vs', VIEW.w / 2, 226);
  ctx.fillStyle = '#7fb3ff';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText('SEGARA FC', VIEW.w / 2 + 130, 226);

  ctx.fillStyle = '#c9d4ef';
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText('Five-a-side street soccer. One match, 90 minutes, winner takes the kampung.', VIEW.w / 2, 264);
  ctx.fillText('You play Merapi (red). Your nearest player wears the gold ring.', VIEW.w / 2, 288);

  ctx.fillStyle = '#9fb0d8';
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillText('WASD / arrows — move     SPACE — shoot (hold to charge)     X — pass', VIEW.w / 2, 322);
  ctx.fillText('SHIFT — sprint (uses stamina)     Click — shoot towards the mouse     P — pause     M — mute', VIEW.w / 2, 344);

  // Difficulty buttons.
  const hover = (b) => game.mouse.x >= b.x && game.mouse.x <= b.x + b.w && game.mouse.y >= b.y && game.mouse.y <= b.y + b.h;
  const b1 = button(ctx, VIEW.w / 2 - 250, 372, 230, 46, 'AMATEUR — relaxed', game.difficulty === 'amateur' && false);
  const b2 = button(ctx, VIEW.w / 2 + 20, 372, 230, 46, 'PRO — sharp AI', false);
  game.titleButtons = [
    { ...b1, difficulty: 'amateur', hover: hover(b1) },
    { ...b2, difficulty: 'pro', hover: hover(b2) },
  ];
  // Highlight the selected difficulty.
  ctx.strokeStyle = '#ffd23f';
  ctx.lineWidth = 3;
  const sel = game.difficulty === 'amateur' ? b1 : b2;
  ctx.beginPath();
  ctx.roundRect(sel.x - 4, sel.y - 4, sel.w + 8, sel.h + 8, 12);
  ctx.stroke();

  const kick = button(ctx, VIEW.w / 2 - 140, 434, 280, 48, '▶  KICK OFF', false);
  game.kickoffButton = { ...kick, hover: hover(kick) };
  void time;
}

export function drawPause(ctx, game) {
  ctx.fillStyle = 'rgba(8,14,30,0.6)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  panel(ctx, VIEW.w / 2 - 220, VIEW.h / 2 - 110, 440, 220);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.fillText('PAUSED', VIEW.w / 2, VIEW.h / 2 - 52);
  ctx.fillStyle = '#c9d4ef';
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText('P — resume      R — restart match      M — mute', VIEW.w / 2, VIEW.h / 2 - 8);
  ctx.fillText(`${TEAMS[0].full} ${game.score[0]} – ${game.score[1]} ${TEAMS[1].full}   •   ${game.clockLabel()}`, VIEW.w / 2, VIEW.h / 2 + 28);
  ctx.fillStyle = '#9fb0d8';
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText('Your stamina comes back while you jog. Pass before you are pressed.', VIEW.w / 2, VIEW.h / 2 + 62);
}

export function drawFullTime(ctx, game) {
  ctx.fillStyle = 'rgba(8,14,30,0.62)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  panel(ctx, VIEW.w / 2 - 280, 120, 560, 340);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText('FULL TIME  •  90:00', VIEW.w / 2, 154);

  const winner =
    game.score[0] > game.score[1] ? TEAMS[0] : game.score[1] > game.score[0] ? TEAMS[1] : null;
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 40px system-ui, sans-serif';
  ctx.fillText(
    winner ? `${winner.full.toUpperCase()} WIN!` : 'A KAMPUNG DRAW!',
    VIEW.w / 2,
    204,
  );

  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillStyle = '#ff8fa3';
  ctx.fillText(TEAMS[0].name, VIEW.w / 2 - 130, 262);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`${game.score[0]}  –  ${game.score[1]}`, VIEW.w / 2, 262);
  ctx.fillStyle = '#7fb3ff';
  ctx.fillText(TEAMS[1].name, VIEW.w / 2 + 130, 262);

  ctx.fillStyle = '#c9d4ef';
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText(`Shots   Merapi ${game.stats.shots[0]}  •  Segara ${game.stats.shots[1]}`, VIEW.w / 2, 306);
  ctx.fillText(`Possession   Merapi ${game.stats.possession[0]}%  •  Segara ${game.stats.possession[1]}%`, VIEW.w / 2, 330);

  const again = button(ctx, VIEW.w / 2 - 140, 372, 280, 48, '↻  PLAY AGAIN', false);
  game.againButton = { ...again, hover: false };
}

export function inside(button, mx, my) {
  return button && mx >= button.x && mx <= button.x + button.w && my >= button.y && my <= button.y + button.h;
}
