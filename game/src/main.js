// main.js — game state, loop, human controls, stats, screenshot staging.
import { VIEW, PITCH, GOAL, MATCH, PLAYER, TEAMS, FORMATION, AI } from './config.js';
import { mulberry32, clamp, dist, angleTo } from './random.js';
import { SoundFX } from './audio.js';
import { Input } from './input.js';
import { makeBall, makePlayer, resetKickoff, stepBall, tryTrap, kickBall, drivePlayer } from './physics.js';
import { aiStep } from './ai.js';
import { drawPitch, drawPlayer, drawBall, drawScoreboard, drawBanner, drawControlsHint, drawShotCharge } from './render.js';
import { drawTitle, drawPause, drawFullTime, inside } from './ui.js';

const params = new URLSearchParams(location.search);
const SHOT = params.get('shot'); // title | kickoff | attack | goal | fulltime
const DEMO = params.get('demo') === '1';

class Game {
  constructor() {
    this.canvas = document.getElementById('game');
    this.ctx = this.canvas.getContext('2d');
    this.input = new Input(this.canvas);
    this.sfx = new SoundFX();
    this.rng = mulberry32(20261207);
    this.difficulty = 'amateur';
    this.skill = AI.amateur;
    this.dt = 0;
    this.time = 0;
    this.state = 'title';
    this.score = [0, 0];
    this.elapsed = 0; // real seconds of play
    this.players = [];
    this.ball = makeBall();
    this.controlled = null;
    this.charging = 0;
    this.banner = null; // { text, sub, until }
    this.goalFreeze = 0;
    this.crowdExcite = 0;
    this.stats = { shots: [0, 0], possession: [50, 50], possTime: [0, 0] };
    this.titleButtons = [];
    this.kickoffButton = null;
    this.againButton = null;
    this.mouse = this.input.mouse;
    this.buildTeams();
    if (SHOT) this.stageShot(SHOT);
    // Dev hook: ?autostart=1 skips the title screen (used for headless play tests).
    if (params.get('autostart') === '1' && !SHOT) this.startMatch();
  }

  get skillName() {
    return this.difficulty;
  }

  buildTeams() {
    this.players = [];
    for (const team of TEAMS) {
      FORMATION.forEach((spot, i) => {
        this.players.push(makePlayer(team, i, spot));
      });
    }
    resetKickoff(this.players, this.ball, 0);
  }

  controlledPlayer() {
    return this.controlled;
  }

  clockLabel() {
    const mins = this.elapsed * MATCH.minutesPerSecond;
    const m = Math.min(90, Math.floor(mins));
    const s = Math.floor((mins - Math.floor(mins)) * 60);
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  halfLabel() {
    return this.elapsed * MATCH.minutesPerSecond < 45 ? '1ST HALF' : '2ND HALF';
  }

  // The human always controls Merapi's nearest outfielder to the ball.
  autoControl() {
    if (this.state !== 'playing') return;
    const cands = this.players.filter((p) => p.team === 0 && p.role !== 'gk');
    let best = null;
    let bestD = Infinity;
    for (const p of cands) {
      const d = dist(p.x, p.y, this.ball.x, this.ball.y);
      if (d < bestD) {
        best = p;
        bestD = d;
      }
    }
    // Keep control while dribbling; switch on a pass or a turnover.
    if (this.ball.owner && this.ball.owner.team === 0) {
      best = this.ball.owner;
    }
    if (best && best !== this.controlled) {
      if (this.controlled) this.controlled.controlled = false;
      this.controlled = best;
      best.controlled = true;
    }
  }

  onKick(p, kind) {
    this.sfx.thump(kind === 'shoot' ? 1 : 0.6);
    if (kind === 'shoot') this.stats.shots[p.team] += 1;
  }

  humanPass() {
    const p = this.controlled;
    if (!p || this.ball.owner !== p) return;
    const mates = this.players.filter((m) => m.team === 0 && m !== p && m.role !== 'gk');
    let best = null;
    let bestScore = -Infinity;
    for (const m of mates) {
      const dx = m.x - p.x;
      const dy = m.y - p.y;
      const d = Math.sqrt(dx * dx + dy * dy) || 1;
      // Prefer a teammate ahead of where the player faces.
      const facing = (dx * Math.cos(p.face) + dy * Math.sin(p.face)) / d;
      const forward = (m.x - p.x) * TEAMS[0].attackDir;
      const score = facing * 2 + forward / 200 - d / 400;
      if (score > bestScore) {
        best = m;
        bestScore = score;
      }
    }
    if (!best) return;
    const lead = 22;
    const tx = best.x + best.vx * 0.12 + Math.cos(best.face) * lead;
    const ty = best.y + best.vy * 0.12 + Math.sin(best.face) * lead;
    const angle = angleTo(p.x, p.y, tx, ty);
    const d = dist(p.x, p.y, tx, ty);
    kickBall(this.ball, p, angle, Math.min(PLAYER.passSpeed, 230 + d * 0.85));
    this.onKick(p, 'pass');
  }

  humanShoot(power, aimX, aimY) {
    const p = this.controlled;
    if (!p || this.ball.owner !== p) return;
    const gx = PITCH.x + PITCH.w;
    const gy = PITCH.y + PITCH.h / 2;
    const tx = aimX !== undefined ? aimX : gx;
    let ty = aimY !== undefined ? aimY : gy;
    if (aimY === undefined) {
      // Aim up or down with W/S while shooting.
      if (this.input.down('KeyW', 'ArrowUp')) ty = gy - GOAL.halfWidth * 0.55;
      if (this.input.down('KeyS', 'ArrowDown')) ty = gy + GOAL.halfWidth * 0.55;
    }
    const angle = angleTo(p.x, p.y, tx, ty);
    const rise = power > 0.8 ? 90 + this.rng() * 110 : 0;
    kickBall(this.ball, p, angle, PLAYER.shootSpeed * (0.7 + power * 0.5), rise);
    this.onKick(p, 'shoot');
  }

  startMatch() {
    this.sfx.ensure();
    this.sfx.click();
    this.state = 'playing';
    this.score = [0, 0];
    this.elapsed = 0;
    this.stats = { shots: [0, 0], possession: [50, 50], possTime: [0, 0] };
    this.banner = null;
    this.goalFreeze = 0;
    this.crowdExcite = 0;
    this.buildTeams();
    this.skill = AI[this.difficulty];
    this.autoControl();
    this.sfx.whistle(false);
  }

  onGoal(team) {
    this.score[team] += 1;
    this.crowdExcite = 1;
    this.sfx.cheer();
    this.sfx.whistle(false);
    const name = TEAMS[team].full.toUpperCase();
    this.banner = { text: 'GOAL!', sub: `${name}  •  ${this.score[0]} – ${this.score[1]}`, until: this.time + 2.4 };
    this.goalFreeze = 2.4;
    this.state = 'goal';
    setTimeout(() => {
      if (this.state !== 'goal') return;
      resetKickoff(this.players, this.ball, 1 - team);
      this.state = 'playing';
      this.banner = null;
      this.autoControl();
    }, 2400);
  }

  endMatch() {
    this.state = 'fulltime';
    this.sfx.whistle(true);
    const total = Math.max(1, this.stats.possTime[0] + this.stats.possTime[1]);
    this.stats.possession = [
      Math.round((this.stats.possTime[0] / total) * 100),
      Math.round((this.stats.possTime[1] / total) * 100),
    ];
  }

  update(dt) {
    this.dt = dt;
    this.time += dt;
    if (this.state === 'title') {
      this.handleTitleClick();
      return;
    }
    if (this.state === 'fulltime') {
      if (this.input.mouse.clicked && inside(this.againButton, this.input.mouse.x, this.input.mouse.y)) {
        this.startMatch();
      }
      if (this.input.wasPressed('KeyR', 'Enter', 'Space')) this.startMatch();
      return;
    }
    if (this.state === 'paused') {
      if (this.input.wasPressed('KeyP', 'Escape')) this.state = 'playing';
      if (this.input.wasPressed('KeyR')) this.startMatch();
      return;
    }
    if (this.state === 'goal') {
      this.crowdExcite = Math.max(0, this.crowdExcite - dt * 0.4);
      return;
    }
    if (this.state !== 'playing') return;

    // Clock.
    this.elapsed += dt;
    if (this.elapsed * MATCH.minutesPerSecond >= 90) {
      this.endMatch();
      return;
    }

    // Global keys.
    if (this.input.wasPressed('KeyP', 'Escape')) {
      this.state = 'paused';
      return;
    }
    if (this.input.wasPressed('KeyR')) {
      this.startMatch();
      return;
    }
    if (this.input.wasPressed('KeyM')) this.sfx.toggleMute();

    // Human control.
    this.autoControl();
    const p = this.controlled;
    if (p) {
      const mv = this.input.moveVector();
      const sprint = this.input.down('ShiftLeft', 'ShiftRight');
      drivePlayer(p, mv.x, mv.y, sprint, dt);
      if (mv.x !== 0 || mv.y !== 0) p.face = Math.atan2(mv.y, mv.x);

      if (this.ball.owner === p) {
        if (this.input.wasPressed('KeyX')) this.humanPass();
        // Hold SPACE to charge a shot, release to shoot.
        if (this.input.down('Space')) {
          this.charging = Math.min(PLAYER.shootChargeMax, this.charging + dt);
        } else if (this.charging > 0) {
          this.humanShoot(this.charging / PLAYER.shootChargeMax);
          this.charging = 0;
        }
        // Mouse click shoots towards the pointer.
        if (this.input.mouse.clicked) {
          this.humanShoot(0.9, this.input.mouse.x, this.input.mouse.y);
          this.charging = 0;
        }
      } else {
        this.charging = 0;
        // Press SPACE without the ball to call for it: nearest mate passes.
        if (this.input.wasPressed('Space') && this.ball.owner && this.ball.owner.team === 0) {
          this.humanPass();
        }
      }
    }

    // AI for everyone else (and Merapi in demo mode).
    for (const pl of this.players) {
      if (pl === this.controlled && !DEMO) continue;
      aiStep(pl, this.players, this.ball, this, this.rng);
      if (pl.kickCooldown > 0) pl.kickCooldown -= dt;
    }

    // Ball.
    const goal = stepBall(this.ball, dt);
    if (goal) {
      this.onGoal(goal.goalFor);
      return;
    }
    tryTrap(this.ball, this.players, this.rng);

    // Possession stat.
    if (this.ball.owner) {
      this.stats.possTime[this.ball.owner.team] += dt;
    }

    // Crowd excitement decays.
    this.crowdExcite = Math.max(0, this.crowdExcite - dt * 0.25);
    window.__crowdExcite = this.crowdExcite;

    // Banner expiry.
    if (this.banner && this.time > this.banner.until) this.banner = null;
  }

  handleTitleClick() {
    if (!this.input.mouse.clicked) return;
    const { x, y } = this.input.mouse;
    for (const b of this.titleButtons) {
      if (inside(b, x, y)) {
        this.difficulty = b.difficulty;
        this.skill = AI[this.difficulty];
        this.sfx.ensure();
        this.sfx.click();
        return;
      }
    }
    if (inside(this.kickoffButton, x, y)) this.startMatch();
  }

  render() {
    const ctx = this.ctx;
    drawPitch(ctx, this.time);
    // Players sorted by y so nearer ones draw on top.
    const sorted = [...this.players].sort((a, b) => a.y - b.y);
    for (const p of sorted) drawPlayer(ctx, p, this.time);
    drawBall(ctx, this.ball);
    if (this.state === 'playing' || this.state === 'goal' || this.state === 'paused') {
      drawScoreboard(ctx, this);
      drawShotCharge(ctx, this);
      drawControlsHint(ctx);
    }
    if (this.banner) drawBanner(ctx, this.banner.text, this.banner.sub, this.time);
    if (this.state === 'title') drawTitle(ctx, this, this.time);
    if (this.state === 'paused') drawPause(ctx, this);
    if (this.state === 'fulltime') drawFullTime(ctx, this);
  }

  frame(now) {
    const dt = Math.min(0.05, (now - (this.lastNow || now)) / 1000 || 0.016);
    this.lastNow = now;
    if (SHOT) {
      // Staged screenshot: hold the composed scene still, let the crowd shimmer.
      this.time += dt;
      this.render();
    } else {
      this.update(dt);
      this.render();
      this.input.endFrame();
    }
    requestAnimationFrame((t) => this.frame(t));
  }

  start() {
    requestAnimationFrame((t) => this.frame(t));
  }

  // Compose a deterministic scene for a screenshot.
  stageShot(shot) {
    const cx = PITCH.x + PITCH.w / 2;
    const cy = PITCH.y + PITCH.h / 2;
    const rng = mulberry32(77);
    if (shot === 'title') {
      this.state = 'title';
      return;
    }
    if (shot === 'kickoff') {
      this.state = 'playing';
      this.elapsed = 0.4; // 00:12 on the clock
      this.score = [0, 0];
      this.buildTeams();
      // A touch of life: nudge the forwards off their spots.
      this.players[3].x += 30;
      this.players[3].y -= 20;
      this.players[8].x -= 26;
      this.autoControl();
      return;
    }
    if (shot === 'attack') {
      this.state = 'playing';
      this.elapsed = 134.8; // 67:24
      this.score = [1, 0];
      this.stats.shots = [6, 3];
      this.stats.possTime = [80, 64];
      this.buildTeams();
      // Merapi forward with the ball, driving at the Segara box.
      const fw = this.players[3];
      fw.x = PITCH.x + PITCH.w - 250;
      fw.y = cy - 46;
      fw.face = 0;
      fw.hasBall = true;
      this.ball.owner = fw;
      this.ball.x = fw.x + 20;
      this.ball.y = fw.y;
      this.ball.z = 0;
      // A second Merapi forward making a run.
      this.players[4].x = PITCH.x + PITCH.w - 190;
      this.players[4].y = cy + 90;
      // Segara defenders closing in, GK off his line.
      this.players[6].x = PITCH.x + PITCH.w - 190;
      this.players[6].y = cy - 90;
      this.players[7].x = PITCH.x + PITCH.w - 150;
      this.players[7].y = cy + 20;
      const gk = this.players[5];
      gk.x = PITCH.x + PITCH.w - 34;
      gk.y = cy - 30;
      this.controlled = fw;
      fw.controlled = true;
      this.charging = 1.1; // shot charge bar visible
      this.crowdExcite = 0.4;
      return;
    }
    if (shot === 'goal') {
      this.state = 'goal';
      this.elapsed = 157.3; // 78:41
      this.score = [2, 0];
      this.stats.shots = [9, 4];
      this.banner = { text: 'GOAL!', sub: 'MERAPI FC  •  2 – 0', until: this.time + 30 };
      this.crowdExcite = 1;
      this.buildTeams();
      // Ball in the back of the Segara net.
      this.ball.x = PITCH.x + PITCH.w + 14;
      this.ball.y = cy + 8;
      this.ball.z = 0;
      this.ball.owner = null;
      // Scorer wheeling away below the banner, arms up (frozen mid-celebration).
      const fw = this.players[3];
      fw.x = PITCH.x + PITCH.w - 200;
      fw.y = cy + 120;
      fw.face = -Math.PI / 2;
      const fw2 = this.players[4];
      fw2.x = PITCH.x + PITCH.w - 270;
      fw2.y = cy + 150;
      // Beaten GK on the ground near the post.
      const gk = this.players[5];
      gk.x = PITCH.x + PITCH.w - 30;
      gk.y = cy + 44;
      return;
    }
    if (shot === 'fulltime') {
      this.state = 'fulltime';
      this.elapsed = 180;
      this.score = [2, 1];
      this.stats.shots = [11, 8];
      this.stats.possTime = [96, 84];
      this.stats.possession = [53, 47];
      this.buildTeams();
      return;
    }
    void rng;
  }
}

window.addEventListener('error', (e) => {
  const el = document.getElementById('err');
  if (el) el.textContent = `ERROR: ${e.message} @ ${e.filename}:${e.lineno}`;
});

const game = new Game();
window.__game = game;
game.start();
