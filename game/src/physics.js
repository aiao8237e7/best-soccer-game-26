// physics.js — ball and player movement, tackles, shots, goals.
import { PITCH, GOAL, BALL, PLAYER } from './config.js';
import { clamp, dist } from './random.js';

export function makeBall() {
  return {
    x: PITCH.x + PITCH.w / 2,
    y: PITCH.y + PITCH.h / 2,
    vx: 0,
    vy: 0,
    // z is the ball's height off the ground when a shot rises.
    z: 0,
    vz: 0,
    owner: null, // the player dribbling it, or null when loose
    lastTouch: null,
  };
}

export function makePlayer(team, index, spot) {
  const dir = team.attackDir;
  const baseX = team.home
    ? PITCH.x + spot.x * PITCH.w
    : PITCH.x + PITCH.w - spot.x * PITCH.w;
  return {
    team: team.id,
    index,
    role: spot.role,
    homeX: baseX,
    homeY: PITCH.y + spot.y * PITCH.h,
    x: baseX,
    y: PITCH.y + spot.y * PITCH.h,
    vx: 0,
    vy: 0,
    face: dir > 0 ? 0 : Math.PI, // facing angle
    stamina: PLAYER.staminaMax,
    sprinting: false,
    controlled: false,
    hasBall: false,
    kickCooldown: 0,
    holdTime: 0,
    dribble: null,
    anim: Math.random() * 6,
  };
}

// Reset both teams to their formation spots for a kickoff.
// concedingTeam is the team that just conceded, so it takes the kickoff.
export function resetKickoff(players, ball, concedingTeam) {
  for (const p of players) {
    p.x = p.homeX;
    p.y = p.homeY;
    p.vx = 0;
    p.vy = 0;
    p.stamina = PLAYER.staminaMax;
    p.hasBall = false;
    p.face = TEAMS_DIR(p);
  }
  ball.x = PITCH.x + PITCH.w / 2;
  ball.y = PITCH.y + PITCH.h / 2;
  ball.vx = 0;
  ball.vy = 0;
  ball.z = 0;
  ball.vz = 0;
  ball.owner = null;
  // Kickoff goes to the conceding team's centre forward.
  const taker = players.find((p) => p.team === concedingTeam && p.role === 'fw');
  if (taker) {
    taker.x = ball.x - 18 * (concedingTeam === 0 ? 1 : -1);
    taker.y = ball.y;
    taker.hasBall = true;
    ball.owner = taker;
  }
}

function TEAMS_DIR(p) {
  return p.team === 0 ? 0 : Math.PI;
}

// Move a player toward a target point at a given speed.
export function steerPlayer(p, tx, ty, speed, dt) {
  const dx = tx - p.x;
  const dy = ty - p.y;
  const d = Math.sqrt(dx * dx + dy * dy);
  if (d < 2) {
    p.vx *= Math.max(0, 1 - PLAYER.friction * dt);
    p.vy *= Math.max(0, 1 - PLAYER.friction * dt);
  } else {
    const ax = (dx / d) * PLAYER.accel;
    const ay = (dy / d) * PLAYER.accel;
    p.vx += ax * dt;
    p.vy += ay * dt;
    const sp = Math.sqrt(p.vx * p.vx + p.vy * p.vy);
    if (sp > speed) {
      p.vx = (p.vx / sp) * speed;
      p.vy = (p.vy / sp) * speed;
    }
    p.face = Math.atan2(p.vy, p.vx);
  }
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  p.x = clamp(p.x, PITCH.x + 6, PITCH.x + PITCH.w - 6);
  p.y = clamp(p.y, PITCH.y + 6, PITCH.y + PITCH.h - 6);
  p.anim += dt * (Math.sqrt(p.vx * p.vx + p.vy * p.vy) / 60 + 1);
}

// Direct velocity control for the human player.
export function drivePlayer(p, mx, my, sprint, dt) {
  const wantSprint = sprint && p.stamina > 1 && (mx !== 0 || my !== 0);
  if (wantSprint) p.stamina = Math.max(0, p.stamina - PLAYER.sprintDrain * dt);
  else p.stamina = Math.min(PLAYER.staminaMax, p.stamina + PLAYER.staminaRegen * dt);
  p.sprinting = wantSprint;
  const speed = wantSprint ? PLAYER.sprint : PLAYER.walk;
  const tired = p.stamina < 25 ? 0.85 : 1;
  const tx = p.x + mx * 40;
  const ty = p.y + my * 40;
  steerPlayer(p, tx, ty, speed * tired, dt);
}

// Loose ball physics: friction, posts, goal mouths, sidelines.
export function stepBall(ball, dt) {
  if (ball.owner) {
    // Dribbling: the ball sits just ahead of its owner's feet.
    const o = ball.owner;
    ball.x = o.x + Math.cos(o.face) * (PLAYER.r + BALL.r - 2);
    ball.y = o.y + Math.sin(o.face) * (PLAYER.r + BALL.r - 2);
    ball.z = 0;
    return null;
  }
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  // Height arc for rising shots.
  if (ball.z > 0 || ball.vz !== 0) {
    ball.z += ball.vz * dt;
    ball.vz -= 520 * dt; // gravity
    if (ball.z <= 0) {
      ball.z = 0;
      ball.vz = 0;
    }
  }
  const damp = Math.exp(-BALL.friction * dt);
  ball.vx *= damp;
  ball.vy *= damp;
  if (Math.abs(ball.vx) < 2) ball.vx = 0;
  if (Math.abs(ball.vy) < 2) ball.vy = 0;

  const top = PITCH.y;
  const bottom = PITCH.y + PITCH.h;
  const left = PITCH.x;
  const right = PITCH.x + PITCH.w;
  const cy = PITCH.y + PITCH.h / 2;
  const inMouth = Math.abs(ball.y - cy) < GOAL.halfWidth - BALL.r;

  // Goal! Ball crossed the line inside the posts.
  if (ball.x < left - GOAL.depth && inMouth && ball.z < 26) return { goalFor: 1 };
  if (ball.x > right + GOAL.depth && inMouth && ball.z < 26) return { goalFor: 0 };

  // Goal frame: posts and crossbar edges bounce the ball.
  if (ball.x < left + BALL.r && !inMouth) {
    if (ball.x < left - GOAL.depth) {
      // Behind the line outside the mouth: treat as a bounce off the net.
      ball.x = left - GOAL.depth;
      ball.vx = Math.abs(ball.vx) * BALL.bounce;
    } else if (ball.vx < 0) {
      ball.x = left + BALL.r;
      ball.vx = -ball.vx * BALL.bounce;
    }
  }
  if (ball.x > right - BALL.r && !inMouth) {
    if (ball.x > right + GOAL.depth) {
      ball.x = right + GOAL.depth;
      ball.vx = -Math.abs(ball.vx) * BALL.bounce;
    } else if (ball.vx > 0) {
      ball.x = right - BALL.r;
      ball.vx = -ball.vx * BALL.bounce;
    }
  }
  // Inside the mouth but above the bar height: bounce off the crossbar line.
  if (inMouth && ball.z >= 26) {
    if (ball.x < left + BALL.r && ball.vx < 0) {
      ball.x = left + BALL.r;
      ball.vx = -ball.vx * BALL.bounce;
    }
    if (ball.x > right - BALL.r && ball.vx > 0) {
      ball.x = right - BALL.r;
      ball.vx = -ball.vx * BALL.bounce;
    }
  }
  // Sidelines: the ball stays in play (street-soccer walls).
  if (ball.y < top + BALL.r) {
    ball.y = top + BALL.r;
    ball.vy = Math.abs(ball.vy) * BALL.bounce;
  }
  if (ball.y > bottom - BALL.r) {
    ball.y = bottom - BALL.r;
    ball.vy = -Math.abs(ball.vy) * BALL.bounce;
  }
  return null;
}

// A loose ball close to a player's feet is trapped — unless it is flying too
// fast to control (a driven shot). A goalkeeper parries a fast ball instead.
export function tryTrap(ball, players, rng) {
  if (ball.owner || ball.z > 18) return null;
  const speed = Math.sqrt(ball.vx * ball.vx + ball.vy * ball.vy);
  let best = null;
  let bestD = Infinity;
  for (const p of players) {
    if (p.kickCooldown > 0) continue;
    const d = dist(p.x, p.y, ball.x, ball.y);
    if (d < PLAYER.trapRadius && d < bestD) {
      best = p;
      bestD = d;
    }
  }
  if (!best) return null;
  if (speed > 400) {
    if (best.role === 'gk') {
      // Parry: knock the ball away, wide of the goal.
      const jitter = rng ? (rng() - 0.5) * 160 : 0;
      ball.vx = -ball.vx * 0.45 + jitter;
      ball.vy = ball.vy * 0.5 + (ball.vy >= 0 ? 120 : -120);
      best.kickCooldown = 0.4;
      return 'parried';
    }
    return null;
  }
  best.hasBall = true;
  ball.owner = best;
  ball.vx = 0;
  ball.vy = 0;
  ball.lastTouch = best;
  return best;
}

export function kickBall(ball, from, angle, power, rise = 0) {
  if (ball.owner) {
    ball.owner.hasBall = false;
    ball.owner = null;
  }
  ball.vx = Math.cos(angle) * power;
  ball.vy = Math.sin(angle) * power;
  ball.vz = rise;
  ball.lastTouch = from;
  from.kickCooldown = 0.25;
}
