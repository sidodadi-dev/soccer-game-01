// NUSANTARA STRIKERS — the match engine: kickoff, clock, goals, set pieces
// (throw-in, corner, goal kick, free kick), fouls, extra time, penalties and
// the 8-team tournament bracket. It owns the players, the ball and the stats.
import {
  BALL_R, EXTRA_HALF_SECONDS, GOAL, GOAL_CELEBRATION_SECONDS, GOAL_Y0, GOAL_Y1,
  HALF_SECONDS, PASS_SPEED, PITCH, PLAYER_R, POSSESSION_RADIUS, SET_PIECE_DELAY,
  SHOT_CHARGE_SECONDS, SHOT_MAX_SPEED, SHOT_MIN_SPEED, SPRINT_MULT,
  STAMINA_DRAIN, STAMINA_MAX, STAMINA_REGEN, WALK_SPEED,
} from './config.js';
import { FORMATION, TEAMS, formationSpot } from './teams.js';
import { angleTo, clamp, crossedGoalLine, dist, kickBall, movePlayer, separatePlayers, stepBall } from './physics.js';
import { aiPenaltyDive, aiPenaltyKick, startSlide, steerTo, updateAIPlayer } from './ai.js';
import { COMMENTARY, pickLine } from './ui.js';

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makePlayer(team, teamObj, slot, attackRight, rng) {
  const spot = formationSpot(FORMATION[slot], attackRight);
  return {
    team, slot, role: FORMATION[slot].role, number: FORMATION[slot].number,
    x: spot.x, y: spot.y, vx: 0, vy: 0, facing: attackRight ? 0 : Math.PI,
    home: spot, stamina: STAMINA_MAX, teamSpeed: teamObj.speed, teamShot: teamObj.shot,
    slideT: 0, slideCd: 0, slideVx: 0, slideVy: 0, kickCd: 0, aiTimer: rng() * 0.4,
    pickupCd: 0, isUser: false,
  };
}

function makeBall() {
  return { x: PITCH.x + PITCH.w / 2, y: PITCH.y + PITCH.h / 2, z: 0, vx: 0, vy: 0, vz: 0, owner: null, lastTouch: 0 };
}

/** Build a fresh match. opts: mode, homeTeam, awayTeam, difficulty, rng, tournament. */
export function createMatch(opts) {
  const rng = opts.rng || Math.random;
  const m = {
    mode: opts.mode || 'quick',
    difficulty: opts.difficulty,
    homeTeam: opts.homeTeam,
    awayTeam: opts.awayTeam,
    userTeam: 0, // the user always plays the home side (attacking right)
    players: [],
    ball: makeBall(),
    score: [0, 0],
    clock: 0,
    totalTime: 0,
    half: 1,
    extra: false,
    phase: 'kickoff',
    phaseT: 0,
    setPiece: null,
    controlled: 4,
    stats: { shots: [0, 0], passes: [0, 0], fouls: [0, 0], possession: [0, 0] },
    events: [],
    comment: { text: '', t: 0 },
    confetti: [],
    charge: 0,
    charging: false,
    rng,
    crowd: 0.25,
    winner: null,
    draw: false,
    lastScorer: null,
    tournament: opts.tournament || null,
    pens: null,
    postHitAt: -10,
  };
  for (let t = 0; t < 2; t++) {
    const teamObj = t === 0 ? opts.homeTeam : opts.awayTeam;
    for (let s = 0; s < 5; s++) m.players.push(makePlayer(t, teamObj, s, t === 0, rng));
  }
  m.players[4].isUser = true; // home forward starts as the controlled player
  resetKickoff(m, 0);
  return m;
}

/** Place everyone at their formation spots; the given team kicks off from centre. */
export function resetKickoff(m, kickoffTeam) {
  for (const p of m.players) {
    p.x = p.home.x; p.y = p.home.y; p.vx = 0; p.vy = 0;
    p.stamina = Math.max(p.stamina, 60);
    p.slideT = 0; p.slideCd = 0; p.pickupCd = 0;
    p.facing = p.team === 0 ? 0 : Math.PI;
  }
  m.ball = makeBall();
  const fw = m.players.find((p) => p.team === kickoffTeam && p.role === 'FW');
  m.ball.owner = fw;
  fw.x = PITCH.x + PITCH.w / 2 - (kickoffTeam === 0 ? 24 : -24);
  fw.y = PITCH.y + PITCH.h / 2;
  m.ball.x = fw.x; m.ball.y = fw.y;
  m.ball.lastTouch = kickoffTeam;
  m.phase = 'kickoff';
  m.phaseT = 0.8;
  m.setPiece = null;
  m.charge = 0; m.charging = false;
  pickControlled(m);
  setComment(m, pickLine(COMMENTARY.kickoff, m.rng));
}

/** The controlled player is the outfield teammate nearest the ball. */
export function pickControlled(m) {
  const ball = m.ball;
  let best = null;
  let bestD = Infinity;
  for (let i = 0; i < m.players.length; i++) {
    const p = m.players[i];
    if (p.team !== m.userTeam || p.role === 'GK') continue;
    const d = dist(p.x, p.y, ball.x, ball.y);
    if (d < bestD) { bestD = d; best = i; }
  }
  if (best !== null && best !== m.controlled) {
    for (const p of m.players) p.isUser = false;
    m.players[best].isUser = true;
    m.controlled = best;
  }
}

export function setComment(m, text) {
  m.comment = { text, t: 4 };
}

function spawnConfetti(m, x, y) {
  const colors = ['#ffd23f', '#ffffff', '#ff5a5a', '#7ed957', '#4db2ff'];
  for (let i = 0; i < 130; i++) {
    m.confetti.push({
      x, y,
      vx: (m.rng() - 0.5) * 520,
      vy: -m.rng() * 420 - 60,
      color: colors[Math.floor(m.rng() * colors.length)],
      life: 1.6 + m.rng() * 1.2,
      size: 4 + m.rng() * 5,
    });
  }
}

function updateConfetti(m, dt) {
  for (const c of m.confetti) {
    c.vy += 500 * dt;
    c.x += c.vx * dt;
    c.y += c.vy * dt;
    c.life -= dt;
  }
  m.confetti = m.confetti.filter((c) => c.life > 0 && c.y < 720);
}

function onGoal(m, team) {
  m.score[team] += 1;
  m.lastScorer = team;
  m.crowd = 1;
  const gx = team === 0 ? PITCH.x + PITCH.w : PITCH.x;
  spawnConfetti(m, gx, PITCH.y + PITCH.h / 2);
  const wasBehind = m.score[team] - 1 < m.score[1 - team];
  const equalized = m.score[0] === m.score[1];
  if (equalized) setComment(m, pickLine(COMMENTARY.equalizer, m.rng));
  else if (wasBehind) setComment(m, pickLine(COMMENTARY.lead, m.rng));
  else setComment(m, pickLine(COMMENTARY.goal, m.rng));
  m.events.push({ type: 'goal', team });
  m.phase = 'celebrate';
  m.phaseT = GOAL_CELEBRATION_SECONDS;
  m.ball.owner = null;
  m.ball.vx = 0; m.ball.vy = 0; m.ball.vz = 120;
}

function outOfBounds(m) {
  const b = m.ball;
  if (b.owner) return;
  if (b.y < PITCH.y - 4 || b.y > PITCH.y + PITCH.h + 4) {
    const throwTeam = 1 - b.lastTouch;
    startSetPiece(m, 'throwin', throwTeam, clamp(b.x, PITCH.x + 40, PITCH.x + PITCH.w - 40), b.y < PITCH.y ? PITCH.y + 6 : PITCH.y + PITCH.h - 6);
  } else if (b.x < PITCH.x - 4 || b.x > PITCH.x + PITCH.w + 4) {
    // Crossed a goal line outside the mouth: corner or goal kick.
    const attackingRight = b.x > PITCH.x + PITCH.w;
    const attackTeam = attackingRight ? 0 : 1;
    if (b.lastTouch === attackTeam) {
      const gkTeam = 1 - attackTeam;
      startSetPiece(m, 'goalkick', gkTeam, attackingRight ? PITCH.x + PITCH.w - 130 : PITCH.x + 130, PITCH.y + PITCH.h / 2);
    } else {
      const cx = attackingRight ? PITCH.x + PITCH.w - 24 : PITCH.x + 24;
      const cy = b.y < PITCH.y + PITCH.h / 2 ? PITCH.y + 24 : PITCH.y + PITCH.h - 24;
      startSetPiece(m, 'corner', attackTeam, cx, cy);
      setComment(m, pickLine(COMMENTARY.corner, m.rng));
    }
  }
}

function startSetPiece(m, kind, team, x, y) {
  m.phase = 'setpiece';
  m.phaseT = SET_PIECE_DELAY;
  const taker = nearestOutfield(m, team, x, y);
  m.setPiece = { kind, team, x, y, taker };
  m.ball.x = x; m.ball.y = y; m.ball.z = 0;
  m.ball.vx = 0; m.ball.vy = 0; m.ball.vz = 0;
  m.ball.owner = null;
  m.ball.lastTouch = team;
  for (const p of m.players) { p.vx = 0; p.vy = 0; }
}

function nearestOutfield(m, team, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const p of m.players) {
    if (p.team !== team || p.role === 'GK') continue;
    const d = dist(p.x, p.y, x, y);
    if (d < bestD) { bestD = d; best = p; }
  }
  return best || m.players.find((p) => p.team === team);
}

function takeSetPiece(m) {
  const sp = m.setPiece;
  if (!sp) { m.phase = 'play'; return; }
  const taker = sp.taker;
  taker.x = sp.x;
  taker.y = sp.y;
  m.ball.owner = taker;
  m.ball.x = taker.x; m.ball.y = taker.y;
  m.phase = 'play';
  m.setPiece = null;
  pickControlled(m);
}

function onFoul(m, foulTeam, x, y) {
  m.stats.fouls[foulTeam] += 1;
  setComment(m, pickLine(COMMENTARY.foul, m.rng));
  m.events.push({ type: 'foul', team: 1 - foulTeam });
  startSetPiece(m, 'freekick', 1 - foulTeam, x, y);
}

function checkPost(m) {
  const b = m.ball;
  if (b.owner || b.z > 26 || Math.abs(b.vx) < 200) return;
  if (m.totalTime - m.postHitAt < 1) return;
  const posts = [
    { x: PITCH.x, y: GOAL_Y0 }, { x: PITCH.x, y: GOAL_Y1 },
    { x: PITCH.x + PITCH.w, y: GOAL_Y0 }, { x: PITCH.x + PITCH.w, y: GOAL_Y1 },
  ];
  for (const post of posts) {
    if (dist(b.x, b.y, post.x, post.y) < BALL_R + 5) {
      b.vx = -b.vx * 0.55;
      b.vy += (m.rng() - 0.5) * 160;
      m.postHitAt = m.totalTime;
      setComment(m, pickLine(COMMENTARY.post, m.rng));
      m.events.push({ type: 'post' });
      return;
    }
  }
}

/** A fast loose ball that hits a player is blocked: the keeper parries, a
 * defender deflects. Without this, shots would pass straight through bodies. */
function checkBlocks(m) {
  const b = m.ball;
  if (b.owner || b.z > 30) return;
  const speed = Math.hypot(b.vx, b.vy);
  if (speed < 420) return;
  for (const p of m.players) {
    const reach = (p.role === 'GK' ? 30 : 18) + BALL_R;
    if (dist(p.x, p.y, b.x, b.y) >= reach) continue;
    // Deflect away from the nearer goal, never into it.
    const nearRight = b.x > PITCH.x + PITCH.w / 2;
    b.vx = (nearRight ? -1 : 1) * (140 + m.rng() * 160);
    b.vy = (m.rng() - 0.5) * 420;
    b.vz = 120 + m.rng() * 120;
    b.lastTouch = p.team;
    p.pickupCd = 0.3;
    if (p.role === 'GK') {
      setComment(m, pickLine(COMMENTARY.save, m.rng));
      m.events.push({ type: 'save', team: p.team });
    } else {
      m.events.push({ type: 'block', team: p.team });
    }
    return;
  }
}
function tryPickup(m) {
  const b = m.ball;
  if (b.owner || b.z > 30) return;
  const speed = Math.hypot(b.vx, b.vy);
  for (const p of m.players) {
    if (p.pickupCd > 0) continue;
    const d = dist(p.x, p.y, b.x, b.y);
    const reach = POSSESSION_RADIUS + (p.role === 'GK' ? 8 : 0);
    const maxSpeed = p.role === 'GK' ? 950 : 480;
    if (d < reach && speed < maxSpeed) {
      b.owner = p;
      b.vx = 0; b.vy = 0; b.vz = 0;
      b.lastTouch = p.team;
      if (p.role === 'GK' && speed > 480) {
        setComment(m, pickLine(COMMENTARY.save, m.rng));
        m.events.push({ type: 'save', team: p.team });
      }
      pickControlled(m);
      return;
    }
  }
}

function glueBallToOwner(m) {
  const b = m.ball;
  if (!b.owner) return;
  const o = b.owner;
  b.x = o.x + Math.cos(o.facing) * 17;
  b.y = o.y + Math.sin(o.facing) * 17;
  b.z = 0;
  b.vx = 0; b.vy = 0; b.vz = 0;
}

/** User-controlled player: move, sprint, pass, charged shot, slide tackle. */
function updateUserPlayer(m, p, input, actions, dt) {
  if (p.slideT > 0) {
    p.slideT -= dt;
    p.vx = p.slideVx;
    p.vy = p.slideVy;
    return;
  }
  const mv = input.moveVector();
  const wantSprint = input.sprinting() && p.stamina > 1 && (mv.x !== 0 || mv.y !== 0);
  // Dribbling with the ball is slower than running free — and sprinting with
  // the ball barely helps, so defenders can catch up.
  const carrying = m.ball.owner === p;
  const dribble = carrying ? 0.75 : 1;
  const sprintMult = carrying ? 1.15 : SPRINT_MULT;
  const speed = WALK_SPEED * p.teamSpeed * (wantSprint ? sprintMult : 1) * dribble;
  p.vx = mv.x * speed;
  p.vy = mv.y * speed;
  if (mv.x !== 0 || mv.y !== 0) p.facing = Math.atan2(mv.y, mv.x);
  if (wantSprint) p.stamina = Math.max(0, p.stamina - STAMINA_DRAIN * dt);
  else p.stamina = Math.min(STAMINA_MAX, p.stamina + STAMINA_REGEN * dt);

  const hasBall = m.ball.owner === p;
  const mouse = input.mouse();
  if (hasBall) {
    // Aim the pass / shot with the mouse.
    p.facing = angleTo(p.x, p.y, mouse.x, mouse.y);
    if ((actions & 1) || input.takeMouseClick()) doPass(m, p, mouse);
    const shoot = input.shootState();
    if (shoot.pressed) { m.charging = true; m.charge = 0; }
    if (m.charging && shoot.held) m.charge = Math.min(1, m.charge + dt / SHOT_CHARGE_SECONDS);
    if (m.charging && shoot.released) { doShoot(m, p, mouse); m.charging = false; m.charge = 0; }
  } else if (actions & 2) {
    const ang = (mv.x !== 0 || mv.y !== 0) ? Math.atan2(mv.y, mv.x) : angleTo(p.x, p.y, m.ball.x, m.ball.y);
    startSlide(m, p, ang);
    m.events.push({ type: 'tackle', team: p.team, player: p });
  }
  if (p.kickCd > 0) p.kickCd -= dt;
  if (p.slideCd > 0) p.slideCd -= dt;
  if (p.pickupCd > 0) p.pickupCd -= dt;
}

function doPass(m, p, mouse) {
  // Pick the teammate best aligned with the mouse direction.
  const aim = angleTo(p.x, p.y, mouse.x, mouse.y);
  let best = null;
  let bestScore = -Infinity;
  for (const q of m.players) {
    if (q.team !== p.team || q === p || q.role === 'GK') continue;
    const ang = angleTo(p.x, p.y, q.x, q.y);
    let diff = Math.abs(ang - aim);
    if (diff > Math.PI) diff = 2 * Math.PI - diff;
    const d = dist(p.x, p.y, q.x, q.y);
    const score = -diff * 2 - d * 0.002;
    if (score > bestScore) { bestScore = score; best = q; }
  }
  if (!best) return;
  const d = dist(p.x, p.y, best.x, best.y);
  const lead = 0.3;
  const tx = best.x + best.vx * lead;
  const ty = best.y + best.vy * lead;
  kickBall(m.ball, p.x, p.y, angleTo(p.x, p.y, tx, ty), Math.min(660, 320 + d * 0.9), 70);
  m.ball.lastTouch = p.team;
  m.stats.passes[p.team] += 1;
  p.kickCd = 0.4;
  p.pickupCd = 0.4;
  m.events.push({ type: 'pass', team: p.team });
}

function doShoot(m, p, mouse) {
  const gx = p.team === 0 ? PITCH.x + PITCH.w : PITCH.x;
  const gy = clamp(mouse.y, GOAL_Y0 + 16, GOAL_Y1 - 16);
  const power = 0.35 + 0.65 * m.charge;
  const speed = (SHOT_MIN_SPEED + (SHOT_MAX_SPEED - SHOT_MIN_SPEED) * m.charge) * p.teamShot;
  kickBall(m.ball, p.x, p.y, angleTo(p.x, p.y, gx, gy), speed, 240 + 380 * m.charge);
  m.ball.lastTouch = p.team;
  m.stats.shots[p.team] += 1;
  p.kickCd = 0.5;
  p.pickupCd = 0.5;
  setComment(m, pickLine(COMMENTARY.shoot, m.rng));
  m.events.push({ type: 'shot', team: p.team, power });
}

/** Slide-tackle contacts: win the ball, or foul the carrier. */
function checkTackles(m) {
  for (const p of m.players) {
    if (p.slideT <= 0) continue;
    const b = m.ball;
    if (b.owner && b.owner.team !== p.team && dist(p.x, p.y, b.owner.x, b.owner.y) < 26) {
      const carrier = b.owner;
      if (m.rng() < 0.72) {
        // Clean win: ball pops loose in the slide direction, never toward the
        // tackler's own goal.
        b.owner = null;
        let kvx = p.slideVx * 0.55;
        const kvy = p.slideVy * 0.55 + (m.rng() - 0.5) * 300;
        const ownGoalRight = p.team === 1;
        if ((ownGoalRight && kvx > 0) || (!ownGoalRight && kvx < 0)) kvx = -kvx * 0.5;
        b.vx = kvx;
        b.vy = kvy;
        b.vz = 60;
        b.lastTouch = p.team;
        carrier.pickupCd = 0.5;
        setComment(m, pickLine(COMMENTARY.tackle, m.rng));
        m.events.push({ type: 'tackle-win', team: p.team });
      } else {
        onFoul(m, p.team, carrier.x, carrier.y);
      }
      p.slideT = 0;
      return;
    }
    if (!b.owner && dist(p.x, p.y, b.x, b.y) < 24) {
      b.vx = p.slideVx * 0.5;
      b.vy = p.slideVy * 0.5;
      b.lastTouch = p.team;
      p.slideT = 0;
    }
  }
}

function endHalfOrMatch(m) {
  if (!m.extra && m.half === 1) {
    m.half = 2;
    m.clock = 0;
    setComment(m, pickLine(COMMENTARY.halfTime, m.rng));
    resetKickoff(m, 1);
    m.events.push({ type: 'halftime' });
    return;
  }
  if (m.extra && m.half === 3) {
    m.half = 4;
    m.clock = 0;
    resetKickoff(m, 0);
    return;
  }
  finishMatch(m);
}

function finishMatch(m) {
  m.phase = 'over';
  m.phaseT = 0;
  m.ball.owner = null;
  setComment(m, pickLine(COMMENTARY.fullTime, m.rng));
  m.events.push({ type: 'fulltime' });
  if (m.score[0] === m.score[1]) {
    if (m.mode === 'tournament' && !m.extra) {
      // Knockout draw: extra time, then penalties.
      m.extra = true;
      m.half = 3;
      m.clock = 0;
      m.phase = 'kickoff';
      m.phaseT = 0.8;
      resetKickoff(m, 0);
      setComment(m, 'Hasil imbang — babak tambahan!');
      m.events.push({ type: 'extratime' });
      return;
    }
    if (m.mode === 'tournament' && m.extra) {
      startPenalties(m);
      return;
    }
    m.draw = true;
    m.winner = null;
  } else {
    m.winner = m.score[0] > m.score[1] ? 0 : 1;
    m.draw = false;
  }
  if (m.mode === 'tournament' && m.tournament) advanceTournament(m);
}

/** Simulate the other bracket ties and record the user's result. */
function advanceTournament(m) {
  const t = m.tournament;
  const userWon = m.winner === 0;
  t.results.push({ round: t.round, userScore: m.score[0], oppScore: m.score[1], userWon });
  const other = t.round === 'QF' ? 3 : t.round === 'SF' ? 1 : 0;
  for (let i = 0; i < other; i++) {
    const a = 1 + Math.floor(m.rng() * 3);
    const b = Math.floor(m.rng() * 3);
    t.results.push({ round: t.round, userScore: a, oppScore: b, userWon: false, simulated: true });
  }
  if (!userWon) { t.out = true; return; }
  if (t.round === 'QF') t.round = 'SF';
  else if (t.round === 'SF') t.round = 'F';
  else if (t.round === 'F') t.champion = true;
}

/** Build an 8-team tournament with the user's team in it. */
export function createTournament(userTeam) {
  const others = TEAMS.filter((t) => t.id !== userTeam.id);
  const shuffled = [...others].sort(() => 0.5 - Math.random());
  const teams = [userTeam, ...shuffled.slice(0, 7)];
  return { teams, round: 'QF', results: [], out: false, champion: false };
}

export function tournamentOpponent(t, round, userTeam) {
  const pool = t.teams.filter((x) => x.id !== userTeam.id);
  if (round === 'QF') return pool[0];
  if (round === 'SF') return pool[1];
  return pool[2];
}

// ---------------- Penalty shootout ----------------

export function startPenalties(m) {
  m.phase = 'penalty';
  m.phaseT = 0;
  m.pens = {
    round: 1, turn: 0, score: [0, 0], kicks: [],
    stage: 'aim', stageT: 0, aim: null, dive: null, result: null, winner: null,
    shooter: null, keeper: null,
  };
  setupPenaltyKick(m);
  setComment(m, pickLine(COMMENTARY.penalty, m.rng));
  m.events.push({ type: 'penalties' });
}

function setupPenaltyKick(m) {
  const pen = m.pens;
  const kickTeam = pen.turn;
  const gkTeam = 1 - kickTeam;
  for (const p of m.players) {
    p.vx = 0; p.vy = 0; p.slideT = 0;
    if (p.team === kickTeam && p.role === 'FW') {
      p.x = PITCH.x + PITCH.w / 2 - (kickTeam === 0 ? 190 : -190);
      p.y = PITCH.y + PITCH.h / 2;
    } else if (p.team === gkTeam && p.role === 'GK') {
      p.x = kickTeam === 0 ? PITCH.x + PITCH.w - 30 : PITCH.x + 30;
      p.y = PITCH.y + PITCH.h / 2;
    } else {
      p.x = p.home.x; p.y = p.home.y;
    }
  }
  const shooter = m.players.find((p) => p.team === kickTeam && p.role === 'FW');
  const keeper = m.players.find((p) => p.team === gkTeam && p.role === 'GK');
  pen.shooter = shooter;
  pen.keeper = keeper;
  m.ball.x = shooter.x + (kickTeam === 0 ? 26 : -26);
  m.ball.y = shooter.y;
  m.ball.z = 0; m.ball.vx = 0; m.ball.vy = 0; m.ball.vz = 0;
  m.ball.owner = shooter;
  pen.stage = 'aim';
  pen.stageT = kickTeam === m.userTeam ? 99 : 1.1;
  pen.aim = null; pen.dive = null; pen.result = null;
}

function resolvePenaltyKick(m) {
  const pen = m.pens;
  const kickTeam = pen.turn;
  const aim = pen.aim;
  let scored = false;
  if (aim.miss) scored = false;
  else if (kickTeam === m.userTeam) {
    // User kicked: the AI keeper guessed a side.
    const dive = pen.dive;
    scored = aim.side === 'center' ? dive !== 'center' : dive !== aim.side;
  } else {
    // AI kicked: the user keeper must be covering the ball's line.
    scored = Math.abs(pen.keeper.y - m.ball.y) > 34;
  }
  if (scored) pen.score[kickTeam] += 1;
  pen.result = scored ? 'goal' : 'miss';
  pen.kicks.push({ team: kickTeam, round: pen.round, scored });
  m.events.push({ type: 'penalty-kick', team: kickTeam, scored });
  if (scored) {
    m.crowd = 1;
    spawnConfetti(m, kickTeam === 0 ? PITCH.x + PITCH.w : PITCH.x, PITCH.y + PITCH.h / 2);
    setComment(m, 'GOL dari titik penalti!');
  } else {
    setComment(m, 'GAGAL! Kiper membaca arah tendangan!');
  }
  // Decide whether the shootout is over.
  const taken = [0, 0];
  for (const k of pen.kicks) taken[k.team] += 1;
  const remaining = [5 - taken[0], 5 - taken[1]];
  let winner = null;
  if (pen.score[0] > pen.score[1] + remaining[1]) winner = 0;
  else if (pen.score[1] > pen.score[0] + remaining[0]) winner = 1;
  else if (taken[0] === 5 && taken[1] === 5) {
    if (pen.score[0] !== pen.score[1]) winner = pen.score[0] > pen.score[1] ? 0 : 1;
    else pen.round = 6; // sudden death continues past round 5
  }
  if (pen.round >= 6 && taken[0] === taken[1] && pen.score[0] !== pen.score[1]) {
    winner = pen.score[0] > pen.score[1] ? 0 : 1;
  }
  if (winner !== null) {
    pen.winner = winner;
    pen.stage = 'done';
    pen.stageT = 2.2;
    m.winner = winner;
    m.draw = false;
    if (m.mode === 'tournament' && m.tournament) advanceTournament(m);
    return;
  }
  pen.turn = 1 - pen.turn;
  if (pen.turn === 0) pen.round += 1;
  pen.stage = 'between';
  pen.stageT = 1.2;
}

function updatePenalty(m, dt, input, actions) {
  const pen = m.pens;
  updateConfetti(m, dt);
  pen.stageT -= dt;
  const kickTeam = pen.turn;
  const isUserKick = kickTeam === m.userTeam;
  const goalX = kickTeam === 0 ? PITCH.x + PITCH.w : PITCH.x;
  const goalY = PITCH.y + PITCH.h / 2;

  if (pen.stage === 'done') {
    if (pen.stageT <= 0) { m.phase = 'over'; }
    return;
  }
  if (pen.stage === 'between') {
    if (pen.stageT <= 0) setupPenaltyKick(m);
    return;
  }
  if (pen.stage === 'aim') {
    if (isUserKick) {
      const mouse = input.mouse();
      if (input.takeMouseClick() && mouse.x > PITCH.x + PITCH.w - 160) {
        const relY = mouse.y - goalY;
        pen.aim = { side: relY < -28 ? 'left' : relY > 28 ? 'right' : 'center', high: mouse.y < goalY - 40, miss: false };
        pen.dive = aiPenaltyDive(m);
        const gy = goalY + (pen.aim.side === 'left' ? -52 : pen.aim.side === 'right' ? 52 : 0);
        kickBall(m.ball, pen.shooter.x, pen.shooter.y, angleTo(pen.shooter.x, pen.shooter.y, goalX, gy), 880, pen.aim.high ? 320 : 120);
        m.ball.lastTouch = kickTeam;
        pen.stage = 'flight';
        pen.stageT = 0.9;
      }
      // Keeper shuffles on the line while the user aims.
      pen.keeper.y = goalY + Math.sin(performance.now() / 300) * 12;
      return;
    }
    if (pen.stageT <= 0) {
      pen.aim = aiPenaltyKick(m);
      pen.dive = 'user';
      const gy = goalY + (pen.aim.side === 'left' ? -52 : pen.aim.side === 'right' ? 52 : 0);
      kickBall(m.ball, pen.shooter.x, pen.shooter.y, angleTo(pen.shooter.x, pen.shooter.y, goalX, gy), 880, pen.aim.high ? 320 : 120);
      m.ball.lastTouch = kickTeam;
      pen.stage = 'flight';
      pen.stageT = 0.9;
    } else {
      // While the AI kicker lines up, the user keeper tracks the mouse.
      const mouse = input.mouse();
      pen.keeper.y = clamp(mouse.y, GOAL_Y0 + 8, GOAL_Y1 - 8);
    }
    return;
  }
  if (pen.stage === 'flight') {
    // The keeper dives: AI keeper guesses a side on the user's kick, while on
    // an AI kick the user keeper follows the mouse along the goal line.
    const goalY = PITCH.y + PITCH.h / 2;
    if (isUserKick) {
      const diveSide = pen.dive;
      const targetY = goalY + (diveSide === 'left' ? -58 : diveSide === 'right' ? 58 : 0);
      pen.keeper.y += (targetY - pen.keeper.y) * Math.min(1, dt * 9);
      pen.keeper.x = goalX + (kickTeam === 0 ? -34 : 34);
    } else {
      const mouse = input.mouse();
      pen.keeper.y = clamp(mouse.y, GOAL_Y0 + 8, GOAL_Y1 - 8);
      pen.keeper.x = goalX + (kickTeam === 0 ? -34 : 34);
    }
    stepBall(m.ball, dt);
    if (pen.stageT <= 0) resolvePenaltyKick(m);
  }
}

// ---------------- Main update ----------------

export function updateMatch(m, dt, input, actions) {
  if (m.comment.t > 0) m.comment.t -= dt;
  m.crowd = Math.max(0.25, m.crowd - dt * 0.12);

  if (m.phase === 'penalty') { updatePenalty(m, dt, input, actions); return; }
  if (m.phase === 'over') { updateConfetti(m, dt); return; }

  if (m.phase === 'celebrate') {
    m.phaseT -= dt;
    updateConfetti(m, dt);
    stepBall(m.ball, dt);
    for (const p of m.players) {
      // Scorers jump; everyone else jogs back.
      if (p.team === m.lastScorer) { p.y += Math.sin(m.phaseT * 9) * 12 * dt; }
      p.vx = 0; p.vy = 0;
    }
    if (m.phaseT <= 0) resetKickoff(m, 1 - m.lastScorer);
    return;
  }

  if (m.phase === 'kickoff') {
    m.phaseT -= dt;
    if (m.phaseT <= 0) { m.phase = 'play'; m.events.push({ type: 'whistle' }); }
    return;
  }

  if (m.phase === 'setpiece') {
    m.phaseT -= dt;
    if (m.phaseT <= 0) takeSetPiece(m);
    return;
  }

  // phase === 'play'
  const halfLen = m.extra ? EXTRA_HALF_SECONDS : HALF_SECONDS;
  m.clock += dt;
  m.totalTime += dt;
  if (m.ball.owner) m.stats.possession[m.ball.owner.team] += dt;

  const user = m.players[m.controlled];
  for (let i = 0; i < m.players.length; i++) {
    const p = m.players[i];
    if (p.pickupCd > 0) p.pickupCd -= dt;
    if (i === m.controlled) updateUserPlayer(m, p, input, actions, dt);
    else updateAIPlayer(m, p, dt);
    movePlayer(p, dt);
  }
  // A ball carrier may never walk the ball over the goal line: keep the owner
  // out of the mouth so a goal always needs a kick, not a stroll.
  if (m.ball.owner) {
    const o = m.ball.owner;
    if (o.y > GOAL_Y0 - 10 && o.y < GOAL_Y1 + 10) {
      if (o.x < PITCH.x + 22) o.x = PITCH.x + 22;
      if (o.x > PITCH.x + PITCH.w - 22) o.x = PITCH.x + PITCH.w - 22;
    }
  }
  separatePlayers(m.players);
  if (m.ball.owner) glueBallToOwner(m);
  else stepBall(m.ball, dt);
  checkTackles(m);
  checkPost(m);
  checkBlocks(m);
  tryPickup(m);

  const goalSide = crossedGoalLine(m.ball);
  if (goalSide) {
    const scoringTeam = goalSide === 'right' ? 0 : 1;
    onGoal(m, scoringTeam);
    return;
  }
  outOfBounds(m);
  if (m.phase === 'setpiece') return;

  if (m.clock >= halfLen) endHalfOrMatch(m);
}

/** Match clock shown as minutes:seconds of a 45-minute half. */
export function clockText(m) {
  const halfLen = m.extra ? EXTRA_HALF_SECONDS : HALF_SECONDS;
  const mins = Math.min(45, Math.floor((m.clock / halfLen) * 45));
  const secs = Math.floor((((m.clock / halfLen) * 45) - mins) * 60);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function halfLabel(m) {
  if (m.phase === 'penalty') return 'PEN';
  if (!m.extra) return m.half === 1 ? '1st Half' : '2nd Half';
  return m.half === 3 ? 'ET 1st' : 'ET 2nd';
}
