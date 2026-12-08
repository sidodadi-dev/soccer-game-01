// NUSANTARA STRIKERS — boot and the one loop: input is read every frame, the
// match advances in fixed 1/60 s steps, and the renderer paints what is there.
// Screens: title, team/mode select, play, pause, full time, tournament bracket.
//
// ?shot=cover|goal|bracket|final|penalties (with &seed=N) stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady.
import { DIFFICULTIES, STEP } from './config.js';
import { TEAMS } from './teams.js';
import { ACTION_BACK, ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createMatch, createTournament, startPenalties, tournamentOpponent, updateMatch } from './match.js';
import { createRenderer } from './render.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : 20261208;

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const renderer = createRenderer(canvas);
const audio = createAudio();

function runShot(name) {
  const view = stageShot(name, seed);
  view.mouse = { x: 640, y: 360 };
  view.hover = null;
  view.sel = { teamIdx: 0, modeIdx: 0, diffIdx: 1 };
  view.selTeam = TEAMS[0];
  let painted = 0;
  function paint() {
    renderer.draw(view);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = 'title';
  let showHowto = false;
  let sel = { teamIdx: 0, modeIdx: 0, diffIdx: 1 };
  let match = null;
  let tournament = null;
  let lastButtons = [];
  let accumulator = 0;
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function startMatch() {
    const homeTeam = TEAMS[sel.teamIdx];
    const mode = ['quick', 'tournament', 'penalties'][sel.modeIdx];
    const difficulty = DIFFICULTIES[sel.diffIdx];
    let awayTeam;
    if (mode === 'tournament') {
      tournament = createTournament(homeTeam);
      awayTeam = tournamentOpponent(tournament, 'QF', homeTeam);
    } else {
      tournament = null;
      awayTeam = TEAMS[(sel.teamIdx + 1 + Math.floor(Math.random() * 6)) % TEAMS.length];
      if (awayTeam.id === homeTeam.id) awayTeam = TEAMS[(sel.teamIdx + 1) % TEAMS.length];
    }
    match = createMatch({ mode, homeTeam, awayTeam, difficulty, tournament });
    if (mode === 'penalties') startPenalties(match);
    screen = 'play';
    audio.unlock();
    audio.whistle(1);
    announce(homeTeam.name + ' melawan ' + awayTeam.name + '. Pertandingan dimulai.');
  }

  function nextTournamentMatch() {
    const homeTeam = TEAMS[sel.teamIdx];
    const awayTeam = tournamentOpponent(tournament, tournament.round, homeTeam);
    match = createMatch({
      mode: 'tournament',
      homeTeam,
      awayTeam,
      difficulty: DIFFICULTIES[sel.diffIdx],
      tournament,
    });
    screen = 'play';
    audio.whistle(1);
    announce('Babak ' + tournament.round + ': ' + homeTeam.name + ' melawan ' + awayTeam.name + '.');
  }

  function handleEvents() {
    if (!match) return;
    for (const e of match.events) {
      if (e.type === 'goal') { audio.cheer(true); audio.whistle(1); }
      else if (e.type === 'shot' || e.type === 'pass') audio.kick(e.power || 0.4);
      else if (e.type === 'tackle' || e.type === 'tackle-win') audio.tackle();
      else if (e.type === 'foul') audio.whistle(2);
      else if (e.type === 'save') audio.cheer(false);
      else if (e.type === 'fulltime') audio.whistle(3);
      else if (e.type === 'whistle') audio.whistle(1);
      else if (e.type === 'penalty-kick') { if (e.scored) audio.cheer(true); }
    }
    match.events.length = 0;
  }

  function hoverId() {
    const mouse = input.mouse();
    for (const b of lastButtons) {
      if (mouse.x >= b.x && mouse.x <= b.x + b.w && mouse.y >= b.y && mouse.y <= b.y + b.h) return b.id;
    }
    return null;
  }

  function handleClicks() {
    if (!input.takeMouseClick()) return;
    audio.unlock();
    const mouse = input.mouse();
    const hover = hoverId();
    if (screen === 'title') {
      if (hover === 'start') { screen = 'select'; audio.click(); }
      else if (hover === 'howto') { showHowto = !showHowto; audio.click(); }
      return;
    }
    if (screen === 'select') {
      if (!hover) return;
      if (hover.startsWith('team:')) { sel.teamIdx = Number(hover.slice(5)); audio.click(); }
      else if (hover.startsWith('mode:')) { sel.modeIdx = Number(hover.slice(5)); audio.click(); }
      else if (hover.startsWith('diff:')) { sel.diffIdx = Number(hover.slice(5)); audio.click(); }
      else if (hover === 'play') startMatch();
      return;
    }
    if (screen === 'pause') {
      if (hover === 'resume') { screen = 'play'; audio.click(); }
      return;
    }
    if (screen === 'over') {
      if (hover === 'again') {
        if (tournament && !tournament.out && !tournament.champion) nextTournamentMatch();
        else startMatch();
      } else if (hover === 'bracket') screen = 'bracket';
      else if (hover === 'menu') { screen = 'title'; match = null; tournament = null; }
      return;
    }
    if (screen === 'bracket') {
      if (hover === 'next') nextTournamentMatch();
      else if (hover === 'menu') { screen = 'title'; match = null; tournament = null; }
      return;
    }
  }

  function handleKeys() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      const muted = audio.toggleMute();
      announce(muted ? 'Suara dimatikan.' : 'Suara dinyalakan.');
    }
    if (screen === 'title' && (actions & ACTION_CONFIRM)) { screen = 'select'; audio.unlock(); audio.click(); }
    else if (screen === 'select' && (actions & ACTION_CONFIRM)) startMatch();
    else if (screen === 'play' && (actions & ACTION_PAUSE)) { screen = 'pause'; announce('Jeda.'); }
    else if (screen === 'pause' && (actions & ACTION_PAUSE || actions & ACTION_CONFIRM)) { screen = 'play'; }
    else if (screen === 'over' && (actions & ACTION_CONFIRM)) {
      if (tournament && !tournament.out && !tournament.champion) nextTournamentMatch();
      else startMatch();
    } else if (screen === 'bracket' && (actions & ACTION_CONFIRM)) {
      if (tournament && !tournament.out && !tournament.champion) nextTournamentMatch();
    }
    if ((actions & ACTION_BACK) && (screen === 'select' || screen === 'bracket')) screen = 'title';
    return actions;
  }

  function step(actions) {
    if (screen !== 'play' || !match) return;
    updateMatch(match, STEP, input, actions);
    handleEvents();
    if (match.phase === 'over' && screen === 'play') {
      screen = 'over';
      announce('Pertandingan berakhir: ' + match.score[0] + '-' + match.score[1] + '.');
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    const mouse = input.mouse();
    const actions = handleKeys();
    if (screen === 'play' && match) {
      while (accumulator >= STEP) {
        step(actions);
        accumulator -= STEP;
        if (screen !== 'play') break;
      }
    } else {
      accumulator = 0;
    }
    handleClicks();
    const view = {
      screen,
      match,
      tournament,
      sel,
      selTeam: TEAMS[sel.teamIdx],
      mouse,
      hover: hoverId(),
      showHowto,
    };
    lastButtons = renderer.draw(view);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === 'play') screen = 'pause';
  });

  announce('Nusantara Strikers. Tekan Enter atau klik Mulai Bermain.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
