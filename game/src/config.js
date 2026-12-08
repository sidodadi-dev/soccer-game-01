// NUSANTARA STRIKERS — shared constants: pitch geometry, timings, tuning.
// All dimensions are in the game's logical canvas space (1280 x 720).
export const VIEW_W = 1280;
export const VIEW_H = 720;

// Pitch rectangle (the playable grass). Goals sit on the left and right edges.
export const PITCH = { x: 70, y: 92, w: 1140, h: 536 };
export const GOAL = { depth: 26, mouth: 132 }; // mouth height centred on the pitch middle
export const GOAL_Y0 = PITCH.y + (PITCH.h - GOAL.mouth) / 2;
export const GOAL_Y1 = GOAL_Y0 + GOAL.mouth;

export const PLAYER_R = 13;
export const BALL_R = 8;
export const STEP = 1 / 60;

// A half lasts 90 real seconds and is shown as 45 match minutes.
export const HALF_SECONDS = 90;
export const EXTRA_HALF_SECONDS = 20;
export const GOAL_CELEBRATION_SECONDS = 2.6;
export const SET_PIECE_DELAY = 1.0;

// Ball tuning.
export const BALL_FRICTION = 0.985; // per 60 Hz step on the ground
export const BALL_AIR_DRAG = 0.992;
export const BALL_GRAVITY = 1500; // px/s^2, pulls the ball's height back down
export const BALL_BOUNCE = 0.55;
export const PASS_SPEED = 560;
export const SHOT_MIN_SPEED = 620;
export const SHOT_MAX_SPEED = 1080;
export const SHOT_CHARGE_SECONDS = 0.9;

// Player tuning.
export const WALK_SPEED = 235;
export const SPRINT_MULT = 1.45;
export const STAMINA_MAX = 100;
export const STAMINA_DRAIN = 26; // per second while sprinting
export const STAMINA_REGEN = 15; // per second while not sprinting
export const TACKLE_LUNGE_SPEED = 520;
export const TACKLE_COOLDOWN = 1.1;
export const POSSESSION_RADIUS = 24;

// Difficulty table: AI speed, reaction time, shot error, keeper reach.
export const DIFFICULTIES = [
  { id: 'amateur', label: 'Amateur', aiSpeed: 0.82, aiReact: 0.55, aiShotError: 46, keeperReach: 0.8, aiPassDelay: 0.9 },
  { id: 'pro', label: 'Pro', aiSpeed: 1.0, aiReact: 0.32, aiShotError: 26, keeperReach: 1.0, aiPassDelay: 0.55 },
  { id: 'legend', label: 'Legend', aiSpeed: 1.13, aiReact: 0.16, aiShotError: 12, keeperReach: 1.18, aiPassDelay: 0.3 },
];

// UI palette.
export const COLORS = {
  grassA: '#3f9e4d',
  grassB: '#379147',
  line: 'rgba(255,255,255,0.92)',
  stand: '#1c2733',
  crowdDot: '#e8d44d',
  hud: '#101820',
  hudText: '#ffffff',
  accent: '#ffd23f',
};
