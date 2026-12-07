// config.js — every tunable number for Liga Kampung, in one place.
export const VIEW = { w: 960, h: 600 };

// Pitch rectangle (the green), inside the crowd ring.
export const PITCH = { x: 76, y: 64, w: 808, h: 472 };
export const GOAL = { halfWidth: 70, depth: 26 };

export const MATCH = {
  // Real seconds for a full 90:00 game clock.
  realSeconds: 180,
  // Game minutes shown per real second.
  minutesPerSecond: 0.5,
};

export const BALL = { r: 7, friction: 0.55, maxSpeed: 720, bounce: 0.55 };

export const PLAYER = {
  r: 13,
  walk: 168,
  sprint: 238,
  accel: 1500,
  friction: 6.5,
  staminaMax: 100,
  sprintDrain: 34,
  staminaRegen: 16,
  // How close the controlled player must be to take the ball.
  trapRadius: 22,
  // Kick powers.
  passSpeed: 430,
  shootSpeed: 640,
  shootChargeMax: 1.6,
};

export const TEAMS = [
  {
    id: 0,
    name: 'MERAPI',
    full: 'Merapi FC',
    home: true,
    attackDir: 1, // attacks to the right
    shirt: '#d7263d',
    shorts: '#ffffff',
    socks: '#d7263d',
    trim: '#ffffff',
  },
  {
    id: 1,
    name: 'SEGARA',
    full: 'Segara FC',
    home: false,
    attackDir: -1, // attacks to the left
    shirt: '#1b6fd0',
    shorts: '#0d2b52',
    socks: '#ffffff',
    trim: '#ffd23f',
  },
];

// Formation spots (fractions of the pitch, from the team's own goal).
// Order: GK, DF, DF, FW, FW.
export const FORMATION = [
  { x: 0.04, y: 0.5, role: 'gk' },
  { x: 0.26, y: 0.26, role: 'df' },
  { x: 0.26, y: 0.74, role: 'df' },
  { x: 0.52, y: 0.32, role: 'fw' },
  { x: 0.52, y: 0.68, role: 'fw' },
];

export const AI = {
  // Reaction / skill by difficulty. 'amateur' is the default.
  amateur: { pressSpeed: 0.82, passError: 0.10, shotError: 0.16, gkReach: 0.8 },
  pro: { pressSpeed: 1.0, passError: 0.04, shotError: 0.07, gkReach: 1.0 },
};

export const CROWD = {
  rows: 2,
  // Colours the crowd dots are drawn from.
  palette: ['#f4f1de', '#e07a5f', '#81b29a', '#f2cc8f', '#3d405b', '#e07a5f'],
};

export const SHOTS = ['title', 'kickoff', 'attack', 'goal', 'fulltime'];
