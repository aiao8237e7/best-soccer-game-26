// ai.js — decisions for every player the human is not controlling.
import { PITCH, GOAL, PLAYER, FORMATION } from './config.js';
import { clamp, dist, angleTo, range } from './random.js';
import { steerPlayer, kickBall } from './physics.js';

function goalX(teamId) {
  // The x of the goal a team defends.
  return teamId === 0 ? PITCH.x : PITCH.x + PITCH.w;
}

function attackGoalX(teamId) {
  return teamId === 0 ? PITCH.x + PITCH.w : PITCH.x;
}

function teamMates(players, teamId) {
  return players.filter((p) => p.team === teamId);
}

function nearestTo(players, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const p of players) {
    const d = dist(p.x, p.y, x, y);
    if (d < bestD) {
      best = p;
      bestD = d;
    }
  }
  return best;
}

// Pick a passing target: the teammate furthest upfield with a clear lane.
function pickPassTarget(p, mates, ball, rng, skill) {
  const dir = p.team === 0 ? 1 : -1;
  const options = mates.filter((m) => m !== p && m.role !== 'gk');
  if (options.length === 0) return null;
  let best = null;
  let bestScore = -Infinity;
  for (const m of options) {
    const forward = (m.x - p.x) * dir;
    const lane = dist(p.x, p.y, m.x, m.y);
    const score = forward * 2.0 - lane * 0.4 + rng() * 25;
    if (score > bestScore) {
      best = m;
      bestScore = score;
    }
  }
  return best;
}

function decideKick(p, mates, ball, foes, rng, skill, game) {
  const dir = p.team === 0 ? 1 : -1;
  const gx = attackGoalX(p.team);
  const gy = PITCH.y + PITCH.h / 2;
  const dGoal = dist(p.x, p.y, gx, gy);
  const forward = (p.x - (PITCH.x + PITCH.w / 2)) * dir;
  const presser = nearestTo(foes, p.x, p.y);
  const pressed = presser && dist(presser.x, presser.y, p.x, p.y) < 46;
  const inBox =
    (p.team === 0 && p.x > PITCH.x + PITCH.w - 170) || (p.team === 1 && p.x < PITCH.x + 170);

  // Hold the ball a beat before deciding, so play is soccer, not pinball.
  if (p.holdTime < 0.35) {
    if (!p.dribble || dist(p.x, p.y, p.dribble.x, p.dribble.y) < 30) {
      p.dribble = {
        x: clamp(PITCH.x + PITCH.w / 2 + dir * (PITCH.w * 0.32) + range(rng, -30, 30), PITCH.x + 30, PITCH.x + PITCH.w - 30),
        y: clamp(p.y + range(rng, -70, 70), PITCH.y + 30, PITCH.y + PITCH.h - 30),
      };
    }
    steerPlayer(p, p.dribble.x, p.dribble.y, PLAYER.walk * 0.98, game.dt);
    return;
  }

  // Shoot when close and roughly central, in the box, or pressed near the goal.
  if ((dGoal < 300 && Math.abs(p.y - gy) < 150) || inBox || (pressed && dGoal < 340)) {
    const aimY = gy + range(rng, -1, 1) * GOAL.halfWidth * 0.75 * (1 + skill.shotError * 4);
    const angle = angleTo(p.x, p.y, gx, clamp(aimY, gy - GOAL.halfWidth + 8, gy + GOAL.halfWidth - 8));
    const power = PLAYER.shootSpeed * (0.85 + rng() * 0.3);
    const rise = rng() < 0.4 ? range(rng, 60, 170) : 0;
    kickBall(ball, p, angle, power, rise);
    game.onKick(p, 'shoot');
    p.dribble = null;
    return;
  }
  // Pass when pressed, when well into our own half, or occasionally to switch play.
  // The -60 neutral zone around midfield is symmetric: neither side is forced
  // to pass just for receiving the ball a step past the centre spot.
  if (pressed || forward < -60 || rng() < 0.12) {
    const target = pickPassTarget(p, mates, ball, rng, skill);
    if (target) {
      const tx = target.x + target.vx * 0.12 + range(rng, -1, 1) * 20 * skill.passError * 10;
      const ty = target.y + target.vy * 0.12 + range(rng, -1, 1) * 20 * skill.passError * 10;
      const angle = angleTo(p.x, p.y, tx, ty);
      const d = dist(p.x, p.y, tx, ty);
      kickBall(ball, p, angle, Math.min(PLAYER.passSpeed, 240 + d * 0.85));
      game.onKick(p, 'pass');
      p.dribble = null;
      return;
    }
  }
  // Otherwise dribble upfield toward a fixed spot, so the run is coherent.
  if (!p.dribble || dist(p.x, p.y, p.dribble.x, p.dribble.y) < 30) {
    p.dribble = {
      x: clamp(PITCH.x + PITCH.w / 2 + dir * (PITCH.w * 0.32) + range(rng, -30, 30), PITCH.x + 30, PITCH.x + PITCH.w - 30),
      y: clamp(p.y + range(rng, -70, 70), PITCH.y + 30, PITCH.y + PITCH.h - 30),
    };
  }
  steerPlayer(p, p.dribble.x, p.dribble.y, PLAYER.walk * 0.98, game.dt);
}

function gkTarget(p, ball) {
  // Stand on the line between the ball and the centre of the goal.
  const gx = goalX(p.team);
  const gy = PITCH.y + PITCH.h / 2;
  const y = gy + (ball.y - gy) * 0.32;
  return {
    x: gx + (p.team === 0 ? 16 : -16),
    y: clamp(y, gy - GOAL.halfWidth + 6, gy + GOAL.halfWidth - 6),
  };
}

// One AI tick for a single player.
export function aiStep(p, players, ball, game, rng) {
  const dt = game.dt;
  const skill = game.skill;
  const mates = teamMates(players, p.team);
  const foes = teamMates(players, 1 - p.team);
  const dir = p.team === 0 ? 1 : -1;

  if (p.kickCooldown > 0) p.kickCooldown -= dt;
  if (ball.owner !== p) p.dribble = null;
  if (ball.owner === p) p.holdTime += dt;
  else p.holdTime = 0;

  // Goalkeeper: hold the line, rush a close loose ball, distribute when holding it.
  if (p.role === 'gk') {
    if (ball.owner === p) {
      if (p.holdTime > 0.9) {
        const mates = teamMates(players, p.team).filter((m) => m.role !== 'gk');
        const target = pickPassTarget(p, mates, ball, rng, skill);
        if (target) {
          const angle = angleTo(p.x, p.y, target.x, target.y);
          const d = dist(p.x, p.y, target.x, target.y);
          kickBall(ball, p, angle, Math.min(PLAYER.passSpeed, 230 + d * 0.85));
          game.onKick(p, 'pass');
          p.holdTime = 0;
        }
      }
      return;
    }
    p.holdTime = 0;
    if (!ball.owner && dist(p.x, p.y, ball.x, ball.y) < 90 && Math.abs(ball.x - goalX(p.team)) < 130) {
      // Rush a close loose ball.
      steerPlayer(p, ball.x, ball.y, PLAYER.walk * 1.05 * skill.gkReach, dt);
    } else if (ball.owner && ball.owner.team !== p.team && dist(ball.owner.x, ball.owner.y, goalX(p.team), PITCH.y + PITCH.h / 2) < 200) {
      // Shot coming: step out to cut the angle.
      const t = gkTarget(p, ball);
      steerPlayer(p, t.x + dir * -14, t.y, PLAYER.sprint * 0.9 * skill.gkReach, dt);
    } else {
      const t = gkTarget(p, ball);
      steerPlayer(p, t.x, t.y, PLAYER.walk * 0.9, dt);
    }
    return;
  }

  // With the ball: decide to shoot, pass or dribble.
  if (ball.owner === p) {
    decideKick(p, mates, ball, foes, rng, skill, game);
    return;
  }

  const ourBall = ball.owner && ball.owner.team === p.team;
  const ballLoose = !ball.owner;

  if (ourBall || ballLoose) {
    // A loose ball: the closest mate sprints to win it.
    if (ballLoose) {
      const chaser = nearestTo(mates.filter((m) => m.role !== 'gk'), ball.x, ball.y);
      if (chaser === p) {
        steerPlayer(p, ball.x, ball.y, PLAYER.sprint * 0.96 * skill.pressSpeed, dt);
        return;
      }
    }
    // Our ball: push upfield of the carrier, spread out, so a pass goes forward.
    const spot = FORMATION[p.index];
    const upX = clamp(ball.x + dir * 150, PITCH.x + 40, PITCH.x + PITCH.w - 40);
    const tx = clamp(upX + (spot.x - 0.5) * 200 * dir, PITCH.x + 30, PITCH.x + PITCH.w - 30);
    const ty = clamp(PITCH.y + spot.y * PITCH.h + (ball.y - (PITCH.y + PITCH.h / 2)) * 0.25, PITCH.y + 30, PITCH.y + PITCH.h - 30);
    steerPlayer(p, tx, ty, PLAYER.walk * 0.85, dt);
    return;
  }

  // Defending: nearest presses, others fall back goal-side.
  const presser = nearestTo(mates.filter((m) => m.role !== 'gk'), ball.x, ball.y);
  if (presser === p) {
    steerPlayer(p, ball.x, ball.y, PLAYER.sprint * 0.94 * skill.pressSpeed, dt);
    return;
  }
  const spot = FORMATION[p.index];
  const gx = goalX(p.team);
  const tx = clamp(gx + (ball.x - gx) * 0.3 + (spot.x - 0.3) * 120 * dir, PITCH.x + 30, PITCH.x + PITCH.w - 30);
  const ty = clamp(PITCH.y + spot.y * PITCH.h + (ball.y - (PITCH.y + PITCH.h / 2)) * 0.3, PITCH.y + 30, PITCH.y + PITCH.h - 30);
  steerPlayer(p, tx, ty, PLAYER.walk * 0.9, dt);
}
