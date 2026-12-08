// NUSANTARA STRIKERS — the AI: teammates hold shape and support, opponents press
// and mark, the ball carrier picks a pass or a shot, and keepers guard the line
// and dive at fast balls. Difficulty scales speed, reaction and shot error.
import {
  BALL_R, GOAL, GOAL_Y0, GOAL_Y1, PITCH, PLAYER_R, SHOT_MAX_SPEED,
  SHOT_MIN_SPEED, SPRINT_MULT, STAMINA_DRAIN, STAMINA_REGEN, WALK_SPEED,
} from './config.js';
import { angleTo, clamp, dist, kickBall } from './physics.js';
import { formationSpot, FORMATION } from './teams.js';

function goalCenterX(team) {
  // team 0 attacks right, team 1 attacks left.
  return team === 0 ? PITCH.x + PITCH.w : PITCH.x;
}

function goalCenterY() {
  return PITCH.y + PITCH.h / 2;
}

function otherTeam(t) { return t === 0 ? 1 : 0; }

/** Steer a player toward a point at its running speed. Returns true when arrived. */
export function steerTo(p, tx, ty, speedMul, dt, sprint) {
  const dx = tx - p.x;
  const dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  if (d < 6) { p.vx = 0; p.vy = 0; return true; }
  const base = WALK_SPEED * p.teamSpeed * speedMul * (sprint ? SPRINT_MULT : 1);
  const sp = Math.min(base, d / Math.max(dt, 0.001) * 0.5 + 40);
  p.vx = (dx / d) * sp;
  p.vy = (dy / d) * sp;
  p.facing = Math.atan2(dy, dx);
  return false;
}

function drainStamina(p, dt, sprinting) {
  if (sprinting && p.stamina > 1) p.stamina = Math.max(0, p.stamina - STAMINA_DRAIN * dt);
  else p.stamina = Math.min(100, p.stamina + STAMINA_REGEN * dt);
}

/** Where a player stands when its team does not have the ball, shifted toward play. */
function supportSpot(p, m) {
  const base = formationSpot(FORMATION[p.slot], p.team === 0);
  const ballBias = 0.32;
  const attackDir = p.team === 0 ? 1 : -1;
  const x = base.x + (m.ball.x - (PITCH.x + PITCH.w / 2)) * ballBias * 0.4;
  const y = base.y + (m.ball.y - (PITCH.y + PITCH.h / 2)) * ballBias * 0.45;
  return { x: clamp(x, PITCH.x + 20, PITCH.x + PITCH.w - 20), y: clamp(y, PITCH.y + 24, PITCH.y + PITCH.h - 24) };
}

function nearestTeammate(m, p, excludeKeeper) {
  let best = null;
  let bestD = Infinity;
  for (const q of m.players) {
    if (q.team !== p.team || q === p) continue;
    if (excludeKeeper && q.role === 'GK') continue;
    const d = dist(p.x, p.y, q.x, q.y);
    if (d < bestD) { bestD = d; best = q; }
  }
  return best;
}

function bestPassTarget(m, carrier) {
  // Prefer the teammate furthest upfield who is not tightly marked.
  let best = null;
  let bestScore = -Infinity;
  const attackDir = carrier.team === 0 ? 1 : -1;
  for (const q of m.players) {
    if (q.team !== carrier.team || q === carrier || q.role === 'GK') continue;
    let nearestFoe = Infinity;
    for (const f of m.players) {
      if (f.team === carrier.team) continue;
      nearestFoe = Math.min(nearestFoe, dist(q.x, q.y, f.x, f.y));
    }
    const forward = (q.x - carrier.x) * attackDir;
    const score = forward * 1.4 + nearestFoe * 1.1 - dist(carrier.x, carrier.y, q.x, q.y) * 0.3;
    if (score > bestScore) { bestScore = score; best = q; }
  }
  return best;
}

function tryShoot(m, carrier) {
  const gx = goalCenterX(carrier.team);
  const gy = goalCenterY();
  const d = dist(carrier.x, carrier.y, gx, gy);
  const err = (m.rng() - 0.5) * 2 * m.difficulty.aiShotError;
  const aimY = clamp(gy + err, GOAL_Y0 + 14, GOAL_Y1 - 14);
  const power = clamp(1 - d / 900, 0.35, 1);
  const speed = SHOT_MIN_SPEED + (SHOT_MAX_SPEED - SHOT_MIN_SPEED) * power;
  kickBall(m.ball, carrier.x, carrier.y, angleTo(carrier.x, carrier.y, gx, aimY), speed, 260 + 320 * power);
  m.ball.lastTouch = carrier.team;
  m.stats.shots[carrier.team] += 1;
  m.events.push({ type: 'shot', team: carrier.team, power });
  carrier.kickCd = 0.5;
}

/** The AI ball carrier: shoot when close, pass when pressed, dribble otherwise. */
function carrierThink(m, p, dt) {
  const gx = goalCenterX(p.team);
  const gy = goalCenterY();
  const dGoal = dist(p.x, p.y, gx, gy);
  const attackDir = p.team === 0 ? 1 : -1;
  // Dribble upfield by default, slower with the ball than without it.
  const targetX = p.x + attackDir * 130;
  const targetY = clamp(p.y + (gy - p.y) * 0.25, PITCH.y + 30, PITCH.y + PITCH.h - 30);
  steerTo(p, targetX, targetY, m.difficulty.aiSpeed * 0.82, dt, false);
  drainStamina(p, dt, false);
  if (p.aiTimer > 0) return;
  p.aiTimer = m.difficulty.aiReact + m.rng() * 0.25;
  let nearestFoe = Infinity;
  for (const f of m.players) {
    if (f.team === p.team) continue;
    nearestFoe = Math.min(nearestFoe, dist(p.x, p.y, f.x, f.y));
  }
  if (dGoal < 330 && p.kickCd <= 0) { tryShoot(m, p); return; }
  if (nearestFoe < 70) {
    const target = bestPassTarget(m, p);
    if (target && p.kickCd <= 0) {
      const d = dist(p.x, p.y, target.x, target.y);
      const lead = 0.35;
      const aimX = target.x + target.vx * lead;
      const aimY = target.y + target.vy * lead;
      kickBall(m.ball, p.x, p.y, angleTo(p.x, p.y, aimX, aimY), Math.min(640, 300 + d * 0.9), 60);
      m.ball.lastTouch = p.team;
      m.stats.passes[p.team] += 1;
      m.events.push({ type: 'pass', team: p.team });
      p.kickCd = 0.45;
    }
  }
}

/** Goalkeeper: hold the line between ball and goal, dive at fast close balls. */
function keeperThink(m, p, dt) {
  const ownGoalX = p.team === 0 ? PITCH.x : PITCH.x + PITCH.w;
  const dir = p.team === 0 ? 1 : -1; // stand just in front of the line
  const ball = m.ball;
  const loose = !ball.owner;
  const ballComing = loose && ball.vx * dir < -100 && Math.abs(ball.x - ownGoalX) < 400;
  if (ballComing) {
    // Dive: sprint at the ball's predicted spot.
    const t = clamp(Math.abs(ball.x - ownGoalX) / Math.max(1, Math.abs(ball.vx)), 0, 0.6);
    steerTo(p, ball.x + ball.vx * t, clamp(ball.y + ball.vy * t, GOAL_Y0, GOAL_Y1), m.difficulty.aiSpeed * m.difficulty.keeperReach * 1.6, dt, true);
    drainStamina(p, dt, true);
    return;
  }
  // Track the ball along the line harder when danger is close.
  const danger = Math.abs(ball.x - ownGoalX) < 380;
  const track = danger ? 0.62 : 0.42;
  const guardX = ownGoalX + dir * (danger ? 52 : 34);
  const guardY = clamp(
    PITCH.y + PITCH.h / 2 + (ball.y - (PITCH.y + PITCH.h / 2)) * track,
    GOAL_Y0 + 6, GOAL_Y1 - 6,
  );
  steerTo(p, guardX, guardY, m.difficulty.aiSpeed * 1.1, dt, false);
  drainStamina(p, dt, false);
}

/** One AI-controlled outfield player per fixed step. */
export function updateAIPlayer(m, p, dt) {
  if (p.kickCd > 0) p.kickCd -= dt;
  if (p.slideCd > 0) p.slideCd -= dt;
  if (p.aiTimer > 0) p.aiTimer -= dt;
  if (p.slideT > 0) {
    p.slideT -= dt;
    p.vx = p.slideVx;
    p.vy = p.slideVy;
    return;
  }
  const ball = m.ball;
  const hasBall = ball.owner === p;
  if (p.role === 'GK') { keeperThink(m, p, dt); return; }
  if (hasBall) { carrierThink(m, p, dt); return; }

  const myTeamHasBall = ball.owner && ball.owner.team === p.team;
  const looseBall = !ball.owner;
  if (!myTeamHasBall) {
    // Defending: the nearest outfield player presses the carrier (or the loose ball).
    // In the final third a second defender joins the press.
    const ownGoalX = p.team === 0 ? PITCH.x : PITCH.x + PITCH.w;
    const danger = Math.abs(ball.x - ownGoalX) < 380;
    let presser = null;
    let second = null;
    let bestD = Infinity;
    let secondD = Infinity;
    for (const q of m.players) {
      if (q.team !== p.team || q.role === 'GK' || q === m.players[m.controlled]) continue;
      const d = dist(q.x, q.y, ball.x, ball.y);
      if (d < bestD) { secondD = bestD; second = presser; bestD = d; presser = q; }
      else if (d < secondD) { secondD = d; second = q; }
    }
    if (presser === p || (danger && second === p)) {
      const target = looseBall ? { x: ball.x, y: ball.y } : { x: ball.owner.x, y: ball.owner.y };
      // A pressing defender always sprints after the carrier.
      const arrived = steerTo(p, target.x, target.y, m.difficulty.aiSpeed * 1.14, dt, true);
      drainStamina(p, dt, true);
      // Slide tackle when close to the carrier: one decision per reaction window,
      // never a roll every frame.
      if (ball.owner && ball.owner.team !== p.team && dist(p.x, p.y, ball.owner.x, ball.owner.y) < 42 && p.slideCd <= 0 && p.aiTimer <= 0) {
        p.aiTimer = 1.4 + m.rng() * 0.8;
        if (m.rng() < 0.45) startSlide(m, p, angleTo(p.x, p.y, ball.owner.x, ball.owner.y));
      }
      if (arrived) { p.vx = 0; p.vy = 0; }
      return;
    }
    // Everyone else: fall back to a shifted home spot and cut the passing lane.
    const spot = supportSpot(p, m);
    steerTo(p, spot.x, spot.y, m.difficulty.aiSpeed * 0.85, dt, false);
    drainStamina(p, dt, false);
    return;
  }
  // Attacking without the ball: push up, offer a passing option.
  const spot = supportSpot(p, m);
  const attackDir = p.team === 0 ? 1 : -1;
  steerTo(p, clamp(spot.x + attackDir * 60, PITCH.x + 20, PITCH.x + PITCH.w - 20), spot.y, m.difficulty.aiSpeed * 0.9, dt, false);
  drainStamina(p, dt, false);
}

/** Start a slide tackle lunge in a direction. */
export function startSlide(m, p, angle) {
  p.slideT = 0.32;
  p.slideCd = 1.1;
  p.slideVx = Math.cos(angle) * 520;
  p.slideVy = Math.sin(angle) * 520;
  p.vx = p.slideVx;
  p.vy = p.slideVy;
  m.events.push({ type: 'tackle', team: p.team, player: p });
}

/** Penalty shootout AI: pick a dive side for the keeper. */
export function aiPenaltyDive(m) {
  // Legend keepers read the kick better; amateurs guess.
  const read = m.difficulty.id === 'legend' ? 0.55 : m.difficulty.id === 'pro' ? 0.38 : 0.25;
  if (m.rng() < read && m.pens.aim) return m.pens.aim.side;
  const r = m.rng();
  return r < 0.4 ? 'left' : r < 0.8 ? 'right' : 'center';
}

/** Penalty shootout AI kicker: pick a corner and a power. */
export function aiPenaltyKick(m) {
  const r = m.rng();
  const side = r < 0.42 ? 'left' : r < 0.84 ? 'right' : 'center';
  const high = m.rng() < 0.35;
  const miss = m.rng() < (m.difficulty.id === 'amateur' ? 0.16 : 0.08);
  return { side, high, miss };
}
