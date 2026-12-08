// NUSANTARA STRIKERS — the eight selectable clubs of the Nusantara League.
// Every club is an original name with its own kit colours and a stat profile:
// speed (how fast its players run), shot (how hard its shots fly) and stamina
// (how long its players can sprint). Stats sit around 1.0 and shape the match.
import { PITCH } from './config.js';
export const TEAMS = [
  {
    id: 'garuda', name: 'Garuda Merah', short: 'GRD', city: 'Jakarta',
    primary: '#d21f2b', secondary: '#ffffff', trim: '#ffd23f',
    speed: 1.02, shot: 1.05, stamina: 1.0,
    motto: 'Sayap merah tak pernah lelah.',
  },
  {
    id: 'komodo', name: 'Komodo Hitam', short: 'KMD', city: 'Labuan Bajo',
    primary: '#1d2b1d', secondary: '#7ed957', trim: '#ffffff',
    speed: 0.97, shot: 1.08, stamina: 1.06,
    motto: 'Gigitan sekali, gol berkali-kali.',
  },
  {
    id: 'harimau', name: 'Harimau Sumatera', short: 'HMS', city: 'Medan',
    primary: '#f07d00', secondary: '#1d1d1d', trim: '#ffffff',
    speed: 1.09, shot: 0.98, stamina: 0.95,
    motto: 'Lari seperti harimau memburu.',
  },
  {
    id: 'elang', name: 'Elang Jawa', short: 'ELJ', city: 'Bandung',
    primary: '#1e5fd6', secondary: '#ffffff', trim: '#ffd23f',
    speed: 1.0, shot: 1.0, stamina: 1.08,
    motto: 'Dari ketinggian, kami melihat gol.',
  },
  {
    id: 'badak', name: 'Badak Banten', short: 'BDB', city: 'Serang',
    primary: '#6b5b95', secondary: '#f2f2f2', trim: '#ffd23f',
    speed: 0.94, shot: 1.1, stamina: 1.04,
    motto: 'Kuat menahan, keras menendang.',
  },
  {
    id: 'cendrawasih', name: 'Cendrawasih Papua', short: 'CDR', city: 'Jayapura',
    primary: '#0e9b8a', secondary: '#ffd23f', trim: '#ffffff',
    speed: 1.06, shot: 1.02, stamina: 0.98,
    motto: 'Seindah burung surga, setajam serangan.',
  },
  {
    id: 'anoa', name: 'Anoa Sulawesi', short: 'ANO', city: 'Makassar',
    primary: '#8a5a2b', secondary: '#ffffff', trim: '#7ed957',
    speed: 0.98, shot: 0.96, stamina: 1.12,
    motto: 'Tanduk kecil, stamina raksasa.',
  },
  {
    id: 'orangutan', name: 'Orangutan Kalimantan', short: 'ORG', city: 'Pontianak',
    primary: '#2f6b2f', secondary: '#ffd23f', trim: '#ffffff',
    speed: 0.95, shot: 1.04, stamina: 1.1,
    motto: 'Tenang di hutan, ganas di kotak penalti.',
  },
];

/** Formation slots for a 5-a-side team, as fractions across the pitch (attacking right). */
export const FORMATION = [
  { role: 'GK', x: 0.045, y: 0.5, number: 1 },
  { role: 'DF', x: 0.26, y: 0.26, number: 2 },
  { role: 'DF', x: 0.26, y: 0.74, number: 3 },
  { role: 'MF', x: 0.5, y: 0.5, number: 8 },
  { role: 'FW', x: 0.72, y: 0.5, number: 9 },
];

/** Home spot of a formation slot for the team attacking the given side. */
export function formationSpot(slot, attackRight) {
  const fx = attackRight ? slot.x : 1 - slot.x;
  return {
    x: PITCH.x + fx * PITCH.w,
    y: PITCH.y + slot.y * PITCH.h,
  };
}
