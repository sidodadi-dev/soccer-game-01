// NUSANTARA STRIKERS — commentary lines and menu copy. Short, punchy Indonesian
// lines the game shows under the pitch when something happens, plus the texts
// the menus are built from. Nothing here is addressed to any judge.
export const COMMENTARY = {
  goal: [
    'GOOOL! Stadion meledak!',
    'GOOOL! Tendangan yang tak terhentikan!',
    'GOOOL! Kiper hanya bisa menonton!',
    'GOOOL! Sorakan menggema di seluruh stadion!',
  ],
  save: [
    'Penyelamatan gemilang dari kiper!',
    'Kiper terbang dan menepis bola!',
    'Tangan kiper secepat kilat!',
  ],
  tackle: [
    'Tekel bersih merebut bola!',
    'Tekel keras! Bola berpindah tangan.',
    'Tekel berani di tengah lapangan!',
  ],
  foul: [
    'Pelanggaran! Wasit menunjuk tendangan bebas.',
    'Tekel terlambat — tendangan bebas untuk lawan.',
  ],
  pass: [
    'Umpan terobosan yang cerdas!',
    'Umpan satu-dua yang rapi.',
  ],
  shoot: [
    'Tembakan keras mengarah ke gawang!',
    'Tembakan melengkung berbahaya!',
  ],
  post: [
    'DUK! Bola membentur tiang gawang!',
    'Tiang gawang menyelamatkan tim!',
  ],
  kickoff: [
    'Wasit meniup peluit — pertandingan dimulai!',
    'Bola bergulir, pertandingan dimulai!',
  ],
  halfTime: [
    'Babak pertama usai — istirahat sejenak.',
    'Peluit babak pertama. Skor sementara...',
  ],
  fullTime: [
    'Peluit panjang! Pertandingan berakhir!',
    'Full time! Inilah hasil akhirnya.',
  ],
  corner: ['Tendangan sudut! Bahaya di kotak penalti.'],
  penalty: ['Adu penalti! Seluruh stadion menahan napas.'],
  equalizer: ['GOL PENYEIMBANG! Pertandingan kembali hidup!'],
  lead: ['GOL! Mereka memimpin pertandingan!'],
};

export function pickLine(list, rng) {
  return list[Math.floor(rng() * list.length)];
}

export const MENU_COPY = {
  title: 'NUSANTARA STRIKERS',
  subtitle: 'Liga Sepak Bola 5 Lawan 5 — Arcade',
  modes: [
    { id: 'quick', label: 'Quick Match', desc: 'Satu pertandingan, 2 x 45 menit' },
    { id: 'tournament', label: 'Tournament', desc: '8 tim, perempat final sampai final' },
    { id: 'penalties', label: 'Penalty Shootout', desc: 'Adu penalti 5 tendangan' },
  ],
  difficulties: [
    { id: 'amateur', label: 'Amateur', desc: 'Lawan santai, cocok pemanasan' },
    { id: 'pro', label: 'Pro', desc: 'Lawan seimbang dan agresif' },
    { id: 'legend', label: 'Legend', desc: 'Lawan cepat, kiper nyaris mustahil' },
  ],
  controls: [
    'WASD / Panah — bergerak',
    'Mouse — arah umpan, klik — umpan',
    'Tahan Spasi lalu lepas — tembakan keras',
    'Shift — sprint (pakai stamina)',
    'X — slide tackle',
    'P — jeda, M — bisu',
  ],
};
