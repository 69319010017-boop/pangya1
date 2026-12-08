import { ClubDef } from '../types/golf';

export const CLUBS: ClubDef[] = [
  {
    id: '1W',
    nameTh: 'หัวไม้ 1 (ไดรเวอร์)',
    shortName: '1W',
    maxYards: 240,
    loftDeg: 13,
    baseSpin: 0.25,
    roughPenalty: 0.6,
    bunkerPenalty: 0.45,
  },
  {
    id: '2W',
    nameTh: 'หัวไม้ 2',
    shortName: '2W',
    maxYards: 220,
    loftDeg: 15.5,
    baseSpin: 0.3,
    roughPenalty: 0.68,
    bunkerPenalty: 0.5,
  },
  {
    id: '3W',
    nameTh: 'หัวไม้ 3',
    shortName: '3W',
    maxYards: 205,
    loftDeg: 17.5,
    baseSpin: 0.35,
    roughPenalty: 0.72,
    bunkerPenalty: 0.52,
  },
  {
    id: '3I',
    nameTh: 'เหล็ก 3',
    shortName: '3I',
    maxYards: 185,
    loftDeg: 21,
    baseSpin: 0.42,
    roughPenalty: 0.78,
    bunkerPenalty: 0.58,
  },
  {
    id: '5I',
    nameTh: 'เหล็ก 5',
    shortName: '5I',
    maxYards: 165,
    loftDeg: 26,
    baseSpin: 0.5,
    roughPenalty: 0.82,
    bunkerPenalty: 0.62,
  },
  {
    id: '7I',
    nameTh: 'เหล็ก 7',
    shortName: '7I',
    maxYards: 145,
    loftDeg: 32,
    baseSpin: 0.6,
    roughPenalty: 0.86,
    bunkerPenalty: 0.68,
  },
  {
    id: '9I',
    nameTh: 'เหล็ก 9',
    shortName: '9I',
    maxYards: 120,
    loftDeg: 39,
    baseSpin: 0.7,
    roughPenalty: 0.9,
    bunkerPenalty: 0.74,
  },
  {
    id: 'PW',
    nameTh: 'พิทชิ่งเวดจ์',
    shortName: 'PW',
    maxYards: 100,
    loftDeg: 45,
    baseSpin: 0.82,
    roughPenalty: 0.94,
    bunkerPenalty: 0.82,
  },
  {
    id: 'SW',
    nameTh: 'แซนด์เวดจ์',
    shortName: 'SW',
    maxYards: 80,
    loftDeg: 54,
    baseSpin: 0.95,
    roughPenalty: 0.96,
    bunkerPenalty: 0.94,
  },
  {
    id: 'PT',
    nameTh: 'พัตเตอร์',
    shortName: 'PT',
    maxYards: 30,
    loftDeg: 0,
    baseSpin: 0,
    isPutter: true,
    roughPenalty: 0.6,
    bunkerPenalty: 0.4,
  },
];

export function selectRecommendedClub(yardsToPin: number, surface: string): number {
  if (surface === 'green') {
    return CLUBS.findIndex((c) => c.isPutter);
  }
  if (surface === 'bunker') {
    return CLUBS.findIndex((c) => c.id === 'SW');
  }
  // Pick club closest to yardsToPin (with slight preference for 2W around 220-240 downhill)
  let bestIdx = 1; // 2W default at Tee
  let bestDiff = Infinity;
  for (let i = 0; i < CLUBS.length; i++) {
    const c = CLUBS[i];
    if (c.isPutter) continue;
    const diff = Math.abs(c.maxYards - yardsToPin * 0.94);
    if (diff < bestDiff) {
      bestDiff = diff;
      bestIdx = i;
    }
  }
  return bestIdx;
}
