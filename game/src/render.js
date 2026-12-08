// NUSANTARA STRIKERS — everything on screen: the striped pitch with its marked
// areas, two goals with nets, readable kits, the ball with its shadow, the
// scoreboard and clock, menus, the tournament bracket, celebrations and confetti.
import { COLORS, GOAL, GOAL_Y0, GOAL_Y1, PITCH, PLAYER_R, VIEW_H, VIEW_W } from './config.js';
import { TEAMS } from './teams.js';
import { clockText, halfLabel } from './match.js';
import { MENU_COPY } from './ui.js';

function crowdDots(seed, count, w, y0, y1) {
  let a = seed >>> 0;
  const dots = [];
  for (let i = 0; i < count; i++) {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    const r1 = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    a = (a + 0x6d2b79f5) | 0;
    t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    const r2 = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    dots.push({ x: 8 + r1 * (w - 16), y: y0 + r2 * (y1 - y0), c: r2 > 0.86 ? '#ffd23f' : r2 > 0.7 ? '#ff8a5c' : r2 > 0.5 ? '#7ed957' : '#e8e8e8' });
  }
  return dots;
}

const TOP_CROWD = crowdDots(12345, 260, VIEW_W, 6, 78);
const BOT_CROWD = crowdDots(98765, 260, VIEW_W, 644, 712);

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawCrowd(ctx, dots, bounce) {
  for (const d of dots) {
    const bob = bounce ? Math.sin(d.x * 0.05 + performance.now() / 180) * 2 : 0;
    ctx.fillStyle = d.c;
    ctx.fillRect(d.x, d.y + bob, 3, 3);
  }
}

function drawPitch(ctx) {
  // Stands.
  ctx.fillStyle = COLORS.stand;
  ctx.fillRect(0, 0, VIEW_W, 86);
  ctx.fillRect(0, 638, VIEW_W, 82);
  drawCrowd(ctx, TOP_CROWD, false);
  drawCrowd(ctx, BOT_CROWD, false);
  // Grass stripes.
  for (let i = 0; i < 10; i++) {
    ctx.fillStyle = i % 2 === 0 ? COLORS.grassA : COLORS.grassB;
    ctx.fillRect(PITCH.x + i * (PITCH.w / 10), PITCH.y, PITCH.w / 10 + 1, PITCH.h);
  }
  // Lines.
  ctx.strokeStyle = COLORS.line;
  ctx.lineWidth = 3;
  ctx.strokeRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
  ctx.beginPath();
  ctx.moveTo(PITCH.x + PITCH.w / 2, PITCH.y);
  ctx.lineTo(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h / 2, 78, 0, Math.PI * 2);
  ctx.stroke();
  // Penalty boxes and arcs, both ends.
  for (const side of [0, 1]) {
    const gx = side === 0 ? PITCH.x : PITCH.x + PITCH.w;
    const dir = side === 0 ? 1 : -1;
    ctx.strokeRect(Math.min(gx, gx + dir * 150), PITCH.y + 108, 150, PITCH.h - 216);
    ctx.strokeRect(Math.min(gx, gx + dir * 62), PITCH.y + 178, 62, PITCH.h - 356);
    ctx.beginPath();
    ctx.arc(gx + dir * 150, PITCH.y + PITCH.h / 2, 62, side === 0 ? -Math.PI / 3 : Math.PI * 2 / 3, side === 0 ? Math.PI / 3 : Math.PI * 4 / 3);
    ctx.stroke();
    // Goal + net.
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.fillRect(gx - (side === 0 ? GOAL.depth : 0), GOAL_Y0, GOAL.depth, GOAL.mouth);
    ctx.strokeStyle = 'rgba(255,255,255,0.95)';
    ctx.lineWidth = 3;
    ctx.strokeRect(gx - (side === 0 ? GOAL.depth : 0), GOAL_Y0, GOAL.depth, GOAL.mouth);
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1;
    for (let ny = GOAL_Y0 + 11; ny < GOAL_Y1; ny += 11) {
      ctx.beginPath(); ctx.moveTo(gx - (side === 0 ? GOAL.depth : 0), ny); ctx.lineTo(gx + (side === 0 ? 0 : GOAL.depth), ny); ctx.stroke();
    }
    for (let nx = 0; nx <= GOAL.depth; nx += 9) {
      ctx.beginPath();
      ctx.moveTo(gx - (side === 0 ? GOAL.depth : 0) + nx, GOAL_Y0);
      ctx.lineTo(gx - (side === 0 ? GOAL.depth : 0) + nx, GOAL_Y1);
      ctx.stroke();
    }
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(gx, GOAL_Y0, 4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(gx, GOAL_Y1, 4, 0, Math.PI * 2); ctx.fill();
  }
  // Corner arcs.
  ctx.strokeStyle = COLORS.line;
  ctx.lineWidth = 3;
  for (const [cx, cy, a0, a1] of [
    [PITCH.x, PITCH.y, 0, Math.PI / 2], [PITCH.x + PITCH.w, PITCH.y, Math.PI / 2, Math.PI],
    [PITCH.x, PITCH.y + PITCH.h, -Math.PI / 2, 0], [PITCH.x + PITCH.w, PITCH.y + PITCH.h, Math.PI, Math.PI * 1.5],
  ]) {
    ctx.beginPath(); ctx.arc(cx, cy, 14, a0, a1); ctx.stroke();
  }
}

function drawPlayers(ctx, m) {
  for (const p of m.players) {
    const team = p.team === 0 ? m.homeTeam : m.awayTeam;
    const sliding = p.slideT > 0;
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath(); ctx.ellipse(p.x + 3, p.y + 9, PLAYER_R, PLAYER_R * 0.4, 0, 0, Math.PI * 2); ctx.fill();
    // Controlled-player ring.
    if (p.isUser) {
      ctx.strokeStyle = COLORS.accent;
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(p.x, p.y, PLAYER_R + 6, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = COLORS.accent;
      ctx.beginPath(); ctx.moveTo(p.x, p.y - PLAYER_R - 14); ctx.lineTo(p.x - 7, p.y - PLAYER_R - 24); ctx.lineTo(p.x + 7, p.y - PLAYER_R - 24); ctx.closePath(); ctx.fill();
    }
    // Kit: circle, trim ring, number.
    ctx.fillStyle = team.primary;
    ctx.beginPath(); ctx.arc(p.x, p.y, PLAYER_R, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = team.trim;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(p.x, p.y, PLAYER_R - 1, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = team.secondary;
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(p.number), p.x, p.y + 0.5);
    if (sliding) {
      ctx.strokeStyle = 'rgba(255,255,255,0.7)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(p.x - p.slideVx * 0.03, p.y - p.slideVy * 0.03); ctx.lineTo(p.x + p.slideVx * 0.05, p.y + p.slideVy * 0.05); ctx.stroke();
    }
    // Low stamina: a small warning tick above the player.
    if (p.isUser && p.stamina < 25) {
      ctx.fillStyle = '#ff5a5a';
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.fillText('!', p.x, p.y - PLAYER_R - 28);
    }
  }
}

function drawBall(ctx, m) {
  const b = m.ball;
  const scale = 1 + b.z / 420;
  // Shadow on the grass, where the ball would land.
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath(); ctx.ellipse(b.x + 2, b.y + 6, 8 * scale, 3.5 * scale, 0, 0, Math.PI * 2); ctx.fill();
  // The ball itself, lifted by its height.
  const by = b.y - b.z * 0.55;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(b.x, by, 8 * scale, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#222';
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(b.x, by, 8 * scale, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#222';
  ctx.beginPath(); ctx.arc(b.x - 2, by - 1, 2.4 * scale, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(b.x + 3.5, by + 2.5, 1.6 * scale, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(b.x + 2, by - 4, 1.6 * scale, 0, Math.PI * 2); ctx.fill();
}

function drawConfetti(ctx, m) {
  for (const c of m.confetti) {
    ctx.globalAlpha = Math.max(0, Math.min(1, c.life));
    ctx.fillStyle = c.color;
    ctx.fillRect(c.x, c.y, c.size, c.size * 0.6);
  }
  ctx.globalAlpha = 1;
}

function drawHUD(ctx, m) {
  const home = m.homeTeam;
  const away = m.awayTeam;
  // Top bar.
  ctx.fillStyle = COLORS.hud;
  ctx.fillRect(0, 0, VIEW_W, 86);
  drawCrowd(ctx, TOP_CROWD, m.crowd > 0.7);
  // Team chips.
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillStyle = home.primary;
  roundRect(ctx, 30, 18, 300, 50, 8); ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText(home.short + '  ' + home.name, 44, 44);
  ctx.fillStyle = away.primary;
  roundRect(ctx, VIEW_W - 330, 18, 300, 50, 8); ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'right';
  ctx.fillText(away.name + '  ' + away.short, VIEW_W - 44, 44);
  // Score + clock in the middle.
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.fillText(m.score[0] + ' - ' + m.score[1], VIEW_W / 2, 34);
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.fillStyle = COLORS.accent;
  ctx.fillText(clockText(m) + '  ·  ' + halfLabel(m), VIEW_W / 2, 62);
  // Tournament round tag.
  if (m.tournament) {
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillStyle = '#cfe3ff';
    ctx.fillText('TOURNAMENT · ' + m.tournament.round, VIEW_W / 2, 80);
  }
  // Commentary strip.
  if (m.comment.t > 0 && m.comment.text) {
    ctx.fillStyle = 'rgba(16,24,32,0.88)';
    ctx.font = 'bold 17px system-ui, sans-serif';
    const w = ctx.measureText(m.comment.text).width + 36;
    roundRect(ctx, (VIEW_W - w) / 2, 648, w, 34, 17); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center';
    ctx.fillText(m.comment.text, VIEW_W / 2, 666);
  }
  // Stamina + shot charge for the controlled player.
  const user = m.players[m.controlled];
  if (user && (m.phase === 'play' || m.phase === 'penalty')) {
    const bx = 30;
    const by = 604;
    ctx.textAlign = 'left';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.fillText('STAMINA', bx, by - 8);
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    roundRect(ctx, bx, by, 170, 12, 6); ctx.fill();
    ctx.fillStyle = user.stamina > 25 ? '#7ed957' : '#ff5a5a';
    roundRect(ctx, bx, by, 170 * (user.stamina / 100), 12, 6); ctx.fill();
    if (m.charging) {
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      ctx.fillText('TEMBAKAN', bx + 190, by - 8);
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      roundRect(ctx, bx + 190, by, 170, 12, 6); ctx.fill();
      ctx.fillStyle = m.charge > 0.7 ? '#ff5a5a' : COLORS.accent;
      roundRect(ctx, bx + 190, by, 170 * m.charge, 12, 6); ctx.fill();
    }
    // Controls are listed on the title screen; the HUD keeps only the bars.
  }
}

function drawGoalBanner(ctx, m) {
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillRect(0, 250, VIEW_W, 130);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = COLORS.accent;
  ctx.font = 'bold 84px system-ui, sans-serif';
  ctx.fillText('GOOOL!', VIEW_W / 2, 300);
  const scorer = m.score[0] > m.score[1] ? m.homeTeam : m.awayTeam;
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText(scorer.name + ' mencetak gol!', VIEW_W / 2, 352);
}

function drawPenaltyOverlay(ctx, m) {
  const pen = m.pens;
  if (!pen) return;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(16,24,32,0.9)';
  roundRect(ctx, VIEW_W / 2 - 320, 100, 640, 66, 12); ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText('ADU PENALTI  ·  ' + m.homeTeam.short + ' ' + pen.score[0] + ' - ' + pen.score[1] + ' ' + m.awayTeam.short, VIEW_W / 2, 122);
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillStyle = '#cfe3ff';
  const kickTeam = pen.turn === 0 ? m.homeTeam : m.awayTeam;
  let hint = 'Ronde ' + pen.round + ' — ' + kickTeam.name + ' menendang';
  if (pen.stage === 'aim' && pen.turn === m.userTeam) hint = 'Klik di dalam gawang untuk mengarahkan tendangan!';
  else if (pen.stage === 'aim') hint = 'Gerakkan mouse untuk menggerakkan kiper...';
  else if (pen.stage === 'flight') hint = '...';
  else if (pen.result) hint = pen.result === 'goal' ? 'GOL!' : 'GAGAL!';
  ctx.fillText(hint, VIEW_W / 2, 150);
  // Kick dots.
  for (let t = 0; t < 2; t++) {
    for (let i = 0; i < 5; i++) {
      const k = pen.kicks.find((kk) => kk.team === t && kk.round === i + 1);
      const x = VIEW_W / 2 - 120 + t * 150 + i * 22;
      const y = 186;
      ctx.fillStyle = k ? (k.scored ? '#7ed957' : '#ff5a5a') : 'rgba(255,255,255,0.35)';
      ctx.beginPath(); ctx.arc(x, y, 7, 0, Math.PI * 2); ctx.fill();
    }
  }
}

function drawCenteredTitle(ctx, title, sub) {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.fillText(title, VIEW_W / 2, 150);
  ctx.fillStyle = COLORS.accent;
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText(sub, VIEW_W / 2, 196);
}

function button(ctx, rect, label, sub, selected, hover) {
  ctx.fillStyle = selected ? COLORS.accent : hover ? '#2c3a48' : '#22303d';
  roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 10); ctx.fill();
  ctx.strokeStyle = selected ? '#fff' : 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 2;
  roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 10); ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = selected ? '#101820' : '#fff';
  ctx.font = 'bold 19px system-ui, sans-serif';
  ctx.fillText(label, rect.x + rect.w / 2, rect.y + (sub ? rect.h / 2 - 10 : rect.h / 2));
  if (sub) {
    ctx.fillStyle = selected ? '#333' : '#b8c6d4';
    ctx.font = '14px system-ui, sans-serif';
    ctx.fillText(sub, rect.x + rect.w / 2, rect.y + rect.h / 2 + 14);
  }
}

function drawTitleScreen(ctx, view) {
  ctx.fillStyle = '#101820';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  drawPitch(ctx);
  ctx.fillStyle = 'rgba(16,24,32,0.78)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  drawCenteredTitle(ctx, MENU_COPY.title, MENU_COPY.subtitle);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#dfe9f2';
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText('8 tim Nusantara · 3 mode · 3 tingkat kesulitan · adu penalti · turnamen', VIEW_W / 2, 232);
  const buttons = [
    { id: 'start', x: VIEW_W / 2 - 160, y: 300, w: 320, h: 64 },
    { id: 'howto', x: VIEW_W / 2 - 160, y: 384, w: 320, h: 64 },
  ];
  button(ctx, buttons[0], '▶  MULAI BERMAIN', null, false, view.hover === 'start');
  button(ctx, buttons[1], 'Cara Bermain', null, view.showHowto, view.hover === 'howto');
  if (view.showHowto) {
    ctx.fillStyle = 'rgba(16,24,32,0.95)';
    roundRect(ctx, VIEW_W / 2 - 330, 470, 660, 180, 12); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = '16px system-ui, sans-serif';
    MENU_COPY.controls.forEach((line, i) => {
      ctx.fillText(line, VIEW_W / 2, 498 + i * 26);
    });
  } else {
    ctx.fillStyle = '#9fb2c4';
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillText('WASD bergerak · klik mouse umpan · tahan Spasi tembak · Shift sprint · X tekel', VIEW_W / 2, 500);
  }
  ctx.fillStyle = '#7c8fa1';
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText('Game orisinal — NUSANTARA STRIKERS · tanpa unduhan, tanpa jaringan', VIEW_W / 2, 690);
  return buttons;
}

function drawSelectScreen(ctx, view) {
  ctx.fillStyle = '#101820';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  drawPitch(ctx);
  ctx.fillStyle = 'rgba(16,24,32,0.82)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  drawCenteredTitle(ctx, 'PILIH TIM & MODE', 'Tim tuan rumah menyerang ke kanan');
  const buttons = [];
  // Team grid: 8 teams in two rows.
  TEAMS.forEach((t, i) => {
    const col = i % 4;
    const row = Math.floor(i / 4);
    const rect = { id: 'team:' + i, x: 120 + col * 272, y: 250 + row * 84, w: 252, h: 68 };
    buttons.push(rect);
    ctx.fillStyle = view.sel.teamIdx === i ? COLORS.accent : '#22303d';
    roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 10); ctx.fill();
    ctx.fillStyle = t.primary;
    ctx.beginPath(); ctx.arc(rect.x + 30, rect.y + 34, 17, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = t.trim; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(rect.x + 30, rect.y + 34, 17, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = view.sel.teamIdx === i ? '#101820' : '#fff';
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.fillText(t.name, rect.x + 56, rect.y + 26);
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillStyle = view.sel.teamIdx === i ? '#333' : '#b8c6d4';
    ctx.fillText('Kec ' + t.speed.toFixed(2) + ' · Tmbk ' + t.shot.toFixed(2) + ' · Stm ' + t.stamina.toFixed(2), rect.x + 56, rect.y + 48);
  });
  // Mode row.
  MENU_COPY.modes.forEach((mode, i) => {
    const rect = { id: 'mode:' + i, x: 120 + i * 360, y: 440, w: 340, h: 64 };
    buttons.push(rect);
    button(ctx, rect, mode.label, mode.desc, view.sel.modeIdx === i, view.hover === rect.id);
  });
  // Difficulty row.
  MENU_COPY.difficulties.forEach((d, i) => {
    const rect = { id: 'diff:' + i, x: 120 + i * 360, y: 524, w: 340, h: 56 };
    buttons.push(rect);
    button(ctx, rect, d.label, d.desc, view.sel.diffIdx === i, view.hover === rect.id);
  });
  // Start button.
  const start = { id: 'play', x: VIEW_W / 2 - 160, y: 606, w: 320, h: 56 };
  buttons.push(start);
  button(ctx, start, '▶  KICK OFF!', null, false, view.hover === 'play');
  return buttons;
}

function drawPauseScreen(ctx, view) {
  drawMatchScene(ctx, view.match);
  ctx.fillStyle = 'rgba(16,24,32,0.75)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 56px system-ui, sans-serif';
  ctx.fillText('JEDA', VIEW_W / 2, 300);
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillStyle = '#cfe3ff';
  ctx.fillText('Tekan P atau klik Lanjut untuk bermain lagi', VIEW_W / 2, 352);
  const buttons = [{ id: 'resume', x: VIEW_W / 2 - 140, y: 400, w: 280, h: 56 }];
  button(ctx, buttons[0], 'Lanjut Bermain', null, false, view.hover === 'resume');
  return buttons;
}

function drawOverScreen(ctx, view) {
  const m = view.match;
  ctx.fillStyle = '#101820';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  drawPitch(ctx);
  ctx.fillStyle = 'rgba(16,24,32,0.85)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  drawConfetti(ctx, m);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  let headline;
  if (m.mode === 'penalties' || m.phase === 'penalty') headline = 'ADU PENALTI SELESAI';
  else if (m.draw) headline = 'HASIL IMBANG';
  else if (m.winner === 0) headline = m.homeTeam.name.toUpperCase() + ' MENANG!';
  else headline = m.awayTeam.name.toUpperCase() + ' MENANG!';
  if (m.tournament && m.tournament.champion) headline = 'JUARA TURNAMEN!';
  if (m.tournament && m.tournament.out) headline = 'TERHENTI DI ' + m.tournament.round;
  ctx.fillStyle = COLORS.accent;
  ctx.font = 'bold 52px system-ui, sans-serif';
  ctx.fillText(headline, VIEW_W / 2, 130);
  // Final score.
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.fillText(m.homeTeam.short + '  ' + m.score[0] + ' - ' + m.score[1] + '  ' + m.awayTeam.short, VIEW_W / 2, 210);
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillStyle = '#cfe3ff';
  ctx.fillText(m.homeTeam.name + ' vs ' + m.awayTeam.name, VIEW_W / 2, 258);
  if (m.pens) {
    ctx.fillText('Adu penalti: ' + m.pens.score[0] + ' - ' + m.pens.score[1], VIEW_W / 2, 286);
  }
  // Stats table.
  const rows = [
    ['Tembakan', m.stats.shots[0], m.stats.shots[1]],
    ['Umpan', m.stats.passes[0], m.stats.passes[1]],
    ['Pelanggaran', m.stats.fouls[0], m.stats.fouls[1]],
    ['Penguasaan bola', Math.round((m.stats.possession[0] / Math.max(1, m.stats.possession[0] + m.stats.possession[1])) * 100) + '%', Math.round((m.stats.possession[1] / Math.max(1, m.stats.possession[0] + m.stats.possession[1])) * 100) + '%'],
  ];
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.fillStyle = '#fff';
  ctx.fillText('STATISTIK PERTANDINGAN', VIEW_W / 2, 330);
  rows.forEach((r, i) => {
    const y = 366 + i * 34;
    ctx.textAlign = 'right';
    ctx.fillStyle = '#fff';
    ctx.fillText(String(r[1]), VIEW_W / 2 - 90, y);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#cfe3ff';
    ctx.fillText(r[0], VIEW_W / 2, y);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#fff';
    ctx.fillText(String(r[2]), VIEW_W / 2 + 90, y);
  });
  const buttons = [
    { id: 'again', x: VIEW_W / 2 - 330, y: 540, w: 300, h: 56 },
    { id: 'menu', x: VIEW_W / 2 + 30, y: 540, w: 300, h: 56 },
  ];
  if (view.tournament && !view.tournament.champion && !view.tournament.out) {
    buttons[0].label = 'Lanjut ke ' + view.tournament.round;
    buttons.push({ id: 'bracket', x: VIEW_W / 2 - 150, y: 612, w: 300, h: 48 });
  }
  button(ctx, buttons[0], buttons[0].label || 'Main Lagi', null, false, view.hover === 'again');
  button(ctx, buttons[1], 'Kembali ke Menu', null, false, view.hover === 'menu');
  if (buttons[2]) button(ctx, buttons[2], 'Lihat Bracket', null, false, view.hover === 'bracket');
  return buttons;
}

function drawBracketScreen(ctx, view) {
  const t = view.tournament;
  const userTeam = view.selTeam;
  ctx.fillStyle = '#101820';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  drawPitch(ctx);
  ctx.fillStyle = 'rgba(16,24,32,0.86)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  drawCenteredTitle(ctx, 'NUSANTARA CUP', t.champion ? 'Sang juara telah lahir!' : t.out ? 'Perjalanan berakhir' : 'Babak ' + t.round + ' menanti');
  const rounds = ['QF', 'SF', 'F'];
  const labels = { QF: 'Perempat Final', SF: 'Semi Final', F: 'Final' };
  const buttons = [];
  rounds.forEach((r, ri) => {
    const x = 150 + ri * 360;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText(labels[r], x + 130, 250);
    const results = t.results.filter((res) => res.round === r);
    const slots = r === 'QF' ? 4 : r === 'SF' ? 2 : 1;
    for (let s = 0; s < slots; s++) {
      const y = 280 + s * 86;
      const res = results[s];
      ctx.fillStyle = res ? '#22303d' : 'rgba(34,48,61,0.5)';
      roundRect(ctx, x, y, 260, 66, 10); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.25)';
      ctx.lineWidth = 2;
      roundRect(ctx, x, y, 260, 66, 10); ctx.stroke();
      ctx.font = '15px system-ui, sans-serif';
      ctx.fillStyle = res ? '#fff' : '#8fa3b5';
      const line1 = res
        ? (res.simulated ? 'Laga lain' : userTeam.short + ' vs Lawan') + '  ' + res.userScore + ' - ' + res.oppScore
        : 'Menunggu hasil...';
      ctx.fillText(line1, x + 130, y + 26);
      ctx.font = '13px system-ui, sans-serif';
      ctx.fillStyle = res ? (res.userWon ? '#7ed957' : '#8fa3b5') : '#8fa3b5';
      ctx.fillText(res ? (res.simulated ? '' : res.userWon ? 'MENANG ✓' : 'KALAH') : '', x + 130, y + 48);
    }
    // Connectors between rounds.
    if (ri < 2) {
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 2;
      for (let s = 0; s < slots; s += 2) {
        const y = 280 + s * 86 + 33;
        ctx.beginPath();
        ctx.moveTo(x + 260, y);
        ctx.lineTo(x + 310, y);
        ctx.lineTo(x + 310, y + 43);
        ctx.lineTo(x + 360, y + 43);
        ctx.stroke();
      }
    }
  });
  const next = t.champion || t.out ? 'menu' : 'next';
  const label = t.champion ? 'Kembali ke Menu' : t.out ? 'Kembali ke Menu' : 'Lanjut ke ' + labels[t.round];
  const btn = { id: next, x: VIEW_W / 2 - 170, y: 600, w: 340, h: 56 };
  buttons.push(btn);
  button(ctx, btn, label, null, false, view.hover === next);
  return buttons;
}

function drawMatchScene(ctx, m) {
  drawPitch(ctx);
  drawPlayers(ctx, m);
  drawBall(ctx, m);
  drawConfetti(ctx, m);
  if (m.phase === 'celebrate') drawGoalBanner(ctx, m);
  if (m.phase === 'penalty') drawPenaltyOverlay(ctx, m);
  if (m.phase === 'setpiece' && m.setPiece) {
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(16,24,32,0.85)';
    ctx.font = 'bold 18px system-ui, sans-serif';
    const names = { throwin: 'Lemparan ke dalam', corner: 'Tendangan sudut', goalkick: 'Tendangan gawang', freekick: 'Tendangan bebas' };
    ctx.fillText(names[m.setPiece.kind] + ' — ' + (m.setPiece.team === 0 ? m.homeTeam.short : m.awayTeam.short), VIEW_W / 2, 120);
  }
  drawHUD(ctx, m);
}

/** Draw the current view. Returns the clickable buttons for this screen. */
export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  return {
    draw(view) {
      ctx.clearRect(0, 0, VIEW_W, VIEW_H);
      ctx.textBaseline = 'middle';
      switch (view.screen) {
        case 'title': return drawTitleScreen(ctx, view);
        case 'select': return drawSelectScreen(ctx, view);
        case 'play': drawMatchScene(ctx, view.match); return [];
        case 'pause': return drawPauseScreen(ctx, view);
        case 'over': return drawOverScreen(ctx, view);
        case 'bracket': return drawBracketScreen(ctx, view);
        default: return [];
      }
    },
  };
}
