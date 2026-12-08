// NUSANTARA STRIKERS — ball and player physics: rolling, bouncing, shots that
// rise and fall, goal-line and sideline bounces, and gentle player separation.
import {
  BALL_AIR_DRAG, BALL_BOUNCE, BALL_FRICTION, BALL_GRAVITY, BALL_R,
  GOAL, GOAL_Y0, GOAL_Y1, PITCH, PLAYER_R,
} from './config.js';

export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

export function angleTo(ax, ay, bx, by) {
  return Math.atan2(by - ay, bx - ax);
}

/** Advance the ball one fixed step: friction, gravity for its height, wall bounces. */
export function stepBall(ball, dt) {
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.z += ball.vz * dt;
  ball.vz -= BALL_GRAVITY * dt;
  if (ball.z <= 0) {
    ball.z = 0;
    if (ball.vz < -90) ball.vz = -ball.vz * BALL_BOUNCE;
    else ball.vz = 0;
  }
  const drag = ball.z > 1 ? BALL_AIR_DRAG : BALL_FRICTION;
  ball.vx *= drag;
  ball.vy *= drag;
  if (Math.abs(ball.vx) < 4) ball.vx = 0;
  if (Math.abs(ball.vy) < 4) ball.vy = 0;

  // Sidelines do NOT bounce: a ball crossing one is a throw-in, decided by the
  // match layer. Behind each goal line the net stops the ball instead.
  const leftNet = PITCH.x - GOAL.depth;
  const rightNet = PITCH.x + PITCH.w + GOAL.depth;
  if (ball.x < leftNet + BALL_R) {
    ball.x = leftNet + BALL_R;
    ball.vx = Math.abs(ball.vx) * BALL_BOUNCE;
  } else if (ball.x > rightNet - BALL_R) {
    ball.x = rightNet - BALL_R;
    ball.vx = -Math.abs(ball.vx) * BALL_BOUNCE;
  }
}

/** Is the ball fully over a goal line inside the mouth? Returns 'left' | 'right' | null. */
export function crossedGoalLine(ball) {
  if (ball.z > 26) return null; // a ball over the bar cannot score
  if (ball.y < GOAL_Y0 || ball.y > GOAL_Y1) return null;
  if (ball.x <= PITCH.x - 2) return 'left';
  if (ball.x >= PITCH.x + PITCH.w + 2) return 'right';
  return null;
}

/** Move a player by its velocity, clamped to the pitch plus the goal mouths. */
export function movePlayer(p, dt) {
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  const minX = PITCH.x - GOAL.depth + PLAYER_R;
  const maxX = PITCH.x + PITCH.w + GOAL.depth - PLAYER_R;
  p.x = clamp(p.x, minX, maxX);
  p.y = clamp(p.y, PITCH.y + PLAYER_R, PITCH.y + PITCH.h - PLAYER_R);
}

/** Push two overlapping players apart so the pack never collapses into one dot. */
export function separatePlayers(players) {
  for (let i = 0; i < players.length; i++) {
    for (let j = i + 1; j < players.length; j++) {
      const a = players[i];
      const b = players[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = PLAYER_R * 2 - 2;
      if (d > 0.01 && d < min) {
        const push = (min - d) / 2;
        const nx = dx / d;
        const ny = dy / d;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
      }
    }
  }
}

/** Kick the ball from a spot with a speed and direction, optionally with lift. */
export function kickBall(ball, fromX, fromY, angle, speed, lift) {
  ball.owner = null;
  ball.x = fromX;
  ball.y = fromY;
  ball.vx = Math.cos(angle) * speed;
  ball.vy = Math.sin(angle) * speed;
  ball.vz = lift || 0;
  ball.z = Math.max(ball.z, 0);
}
