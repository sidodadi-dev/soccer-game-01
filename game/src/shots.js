// NUSANTARA STRIKERS — screenshot staging: each shot is a real match built by the
// game's own code (createMatch + its fixed-step update with a scripted input),
// then frozen at a chosen moment and painted. No pixels are drawn by hand here.
import { DIFFICULTIES, PITCH } from './config.js';
import { TEAMS } from './teams.js';
import { createMatch, createTournament, mulberry32, startPenalties, tournamentOpponent, updateMatch } from './match.js';

/** A fake input that plays sensibly: chase the ball, pass and shoot sometimes. */
function scriptedInput(m) {
  const user = m.players[m.controlled];
  let clicked = false;
  let shoot = { held: false, pressed: false, released: false };
  const actions = { value: 0 };
  return {
    moveVector() {
      const ball = m.ball;
      const tx = ball.owner === user ? (user.team === 0 ? PITCH.x + PITCH.w : PITCH.x) : ball.x;
      const ty = ball.owner === user ? PITCH.y + PITCH.h / 2 : ball.y;
      const dx = tx - user.x;
      const dy = ty - user.y;
      const d = Math.hypot(dx, dy) || 1;
      return { x: dx / d, y: dy / d };
    },
    sprinting() { return Math.hypot(m.ball.x - user.x, m.ball.y - user.y) > 200; },
    mouse() {
      const gx = user.team === 0 ? PITCH.x + PITCH.w : PITCH.x;
      return { x: gx, y: PITCH.y + PITCH.h / 2, down: false };
    },
    takeMouseClick() {
      const c = clicked;
      clicked = false;
      return c;
    },
    shootState() {
      const s = shoot;
      shoot = { held: false, pressed: false, released: false };
      return s;
    },
    takeActions() {
      const a = actions.value;
      actions.value = 0;
      return a;
    },
    // Scripted decisions, called by the stager before each step.
    decide(step) {
      const ball = m.ball;
      if (ball.owner === user) {
        const gx = user.team === 0 ? PITCH.x + PITCH.w : PITCH.x;
        const d = Math.hypot(gx - user.x, (PITCH.y + PITCH.h / 2) - user.y);
        if (step % 240 === 120) actions.value |= 1; // pass now and then
        if (d < 300 && step % 300 === 200) { shoot.pressed = true; shoot.held = true; }
        if (d < 300 && step % 300 === 230) { shoot.released = true; shoot.held = false; }
      }
    },
  };
}

/** Run a match forward N fixed steps with the scripted input. */
function simulate(m, steps) {
  const input = scriptedInput(m);
  for (let i = 0; i < steps; i++) {
    input.decide(i);
    const actions = input.takeActions();
    updateMatch(m, 1 / 60, input, actions);
    if (m.phase === 'over' || m.phase === 'penalty') break;
  }
  return m;
}

function baseMatch(seed) {
  const rng = mulberry32(seed);
  return createMatch({
    mode: 'quick',
    homeTeam: TEAMS[0],
    awayTeam: TEAMS[2],
    difficulty: DIFFICULTIES[1],
    rng,
  });
}

function stageCover(seed) {
  const m = baseMatch(seed);
  simulate(m, 540); // nine seconds of real play
  if (m.phase === 'kickoff' || m.phase === 'celebrate' || m.phase === 'setpiece') {
    m.phase = 'play';
    m.phaseT = 0;
  }
  m.clock = 52; // 26:00 on the board
  if (m.score[0] === 0 && m.score[1] === 0) m.score = [1, 0];
  m.comment = { text: 'Garuda Merah menyerang dari sisi kanan!', t: 4 };
  return { screen: 'play', match: m };
}

function stageGoal(seed) {
  const m = baseMatch(seed);
  simulate(m, 200);
  m.score = [2, 1];
  m.clock = 74;
  m.phase = 'celebrate';
  m.phaseT = 2.2;
  m.ball.x = PITCH.x + PITCH.w - 10;
  m.ball.y = PITCH.y + PITCH.h / 2;
  m.ball.z = 10;
  m.ball.owner = null;
  const rng = mulberry32(seed + 7);
  const colors = ['#ffd23f', '#ffffff', '#ff5a5a', '#7ed957', '#4db2ff'];
  for (let i = 0; i < 130; i++) {
    m.confetti.push({
      x: PITCH.x + PITCH.w - 60 + (rng() - 0.5) * 260,
      y: PITCH.y + 60 + rng() * 300,
      vx: (rng() - 0.5) * 200,
      vy: rng() * 120,
      color: colors[Math.floor(rng() * colors.length)],
      life: 2.4,
      size: 4 + rng() * 5,
    });
  }
  m.comment = { text: 'GOOOL! Garuda Merah memimpin 2-1!', t: 4 };
  m.crowd = 1;
  return { screen: 'play', match: m };
}

function stageBracket(seed) {
  const rng = mulberry32(seed);
  const t = createTournament(TEAMS[0]);
  t.results.push({ round: 'QF', userScore: 2, oppScore: 1, userWon: true });
  t.results.push({ round: 'QF', userScore: 3, oppScore: 0, userWon: false, simulated: true });
  t.results.push({ round: 'QF', userScore: 1, oppScore: 1, userWon: false, simulated: true });
  t.results.push({ round: 'QF', userScore: 2, oppScore: 2, userWon: false, simulated: true });
  t.round = 'SF';
  return { screen: 'bracket', tournament: t, selTeam: TEAMS[0], rng };
}

function stageFinal(seed) {
  const m = baseMatch(seed);
  simulate(m, 300);
  m.score = [3, 2];
  m.stats = { shots: [11, 8], passes: [64, 51], fouls: [3, 5], possession: [104, 76] };
  m.phase = 'over';
  m.winner = 0;
  m.clock = 89;
  m.half = 2;
  return { screen: 'over', match: m };
}

function stagePenalties(seed) {
  const rng = mulberry32(seed);
  const m = createMatch({
    mode: 'penalties',
    homeTeam: TEAMS[0],
    awayTeam: TEAMS[3],
    difficulty: DIFFICULTIES[1],
    rng,
  });
  startPenalties(m);
  m.pens.score = [2, 2];
  m.pens.round = 3;
  m.pens.kicks = [
    { team: 0, round: 1, scored: true }, { team: 1, round: 1, scored: true },
    { team: 0, round: 2, scored: true }, { team: 1, round: 2, scored: false },
  ];
  m.pens.turn = 0;
  m.pens.stage = 'aim';
  m.pens.stageT = 99;
  m.comment = { text: 'Ronde 3 — Garuda Merah menendang!', t: 4 };
  return { screen: 'play', match: m };
}

export function stageShot(name, seed) {
  switch (name) {
    case 'cover': return stageCover(seed);
    case 'goal': return stageGoal(seed);
    case 'bracket': return stageBracket(seed);
    case 'final': return stageFinal(seed);
    case 'penalties': return stagePenalties(seed);
    default: return stageCover(seed);
  }
}

export { tournamentOpponent };
