[![make.fun](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/sidodadi-dev/soccer-game-01/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/sidodadi-dev/soccer-game-01/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)

# NUSANTARA STRIKERS

Game sepak bola arcade 5 lawan 5, dibuat untuk bounty [Make the best soccer game](https://make.fun/bounty/best-soccer-game-20261207-1600) di make.fun. Semua nama tim, seni, dan suara adalah karya orisinal — delapan klub fiktif Liga Nusantara — dan game berjalan sepenuhnya offline dari file statis, tanpa permintaan jaringan.

## Cara bermain

Buka `game/index.html` lewat server statis apa pun (mis. `node serve.ts` lalu kunjungi http://localhost:8080), atau cukup buka file-nya di desktop Chrome.

- **WASD / Panah** — bergerak
- **Mouse** — arah umpan/tembakan; **klik** — umpan ke rekan setim
- **Tahan Spasi lalu lepas** — tembakan keras (makin lama ditahan, makin keras)
- **Shift** — sprint (menguras stamina)
- **X** — slide tackle
- **P** — jeda · **M** — bisu

## Isi game

- **8 tim selectable** dengan warna dan statistik berbeda (kecepatan, tembakan, stamina): Garuda Merah, Komodo Hitam, Harimau Sumatera, Elang Jawa, Badak Banten, Cendrawasih Papua, Anoa Sulawesi, Orangutan Kalimantan.
- **3 mode**: Quick Match, Tournament (bracket 8 tim: perempat final, semi final, final — seri berlanjut ke extra time lalu adu penalti), dan Penalty Shootout.
- **3 tingkat kesulitan AI** (Amateur / Pro / Legend): rekan setim dan lawan melakukan passing, pressing, positioning, dan kiper yang membaca arah tendangan.
- **Mekanik**: umpan terarah, tembakan charged, sprint + stamina, slide tackle, pelanggaran, tendangan sudut, tendangan gawang, lemparan ke dalam, tendangan bebas, kickoff. Offside dimatikan (arcade).
- **Pertandingan bisa berakhir**: 2 babak × 45 menit (90 detik nyata per babak), extra time, adu penalti, lalu layar akhir dengan statistik lengkap (tembakan, umpan, pelanggaran, penguasaan bola).
- **Feel**: bola memantul dan melambung, tendangan keras, selebrasi gol + confetti, sorakan penonton, komentar teks, dan suara sintetis WebAudio (peluit, tendangan, sorakan) — tanpa file audio.

## Struktur kode

```
game/
  index.html            halaman game
  src/
    main.js             boot + loop utama + alur layar
    config.js           konstanta: lapangan, waktu, tuning
    teams.js            8 tim + formasi 5v5
    physics.js          fisika bola & pemain
    ai.js               AI rekan, lawan & kiper; adu penalti
    match.js            mesin pertandingan, set piece, turnamen
    render.js           semua gambar canvas + HUD + menu + bracket
    input.js            keyboard & mouse
    audio.js            suara sintetis WebAudio
    ui.js               komentar pertandingan & teks menu
    shots.js            staging 4 screenshot dari kode game
```

## Screenshot

`?shot=cover|goal|bracket|final` (dengan `&seed=N`) menampilkan adegan yang sama secara deterministik untuk pengambilan screenshot.

## Lisensi

MIT — lihat `LICENSE`.
