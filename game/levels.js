// Level table for Lentera Labirin: each level is larger, holds more locked
// doors, and the lantern light reaches less far, so later mazes are harder
// for a stated reason (more route choices, more key detours, less foresight).
export const LEVELS = [
  { name: 'Gerbang Bambu', cols: 13, rows: 9, doors: 1, lantern: 5.5, seed: 1201 },
  { name: 'Loreng Batu', cols: 15, rows: 11, doors: 2, lantern: 5.0, seed: 2407 },
  { name: 'Sumur Tua', cols: 17, rows: 11, doors: 2, lantern: 4.5, seed: 3613 },
  { name: 'Akar Gelap', cols: 19, rows: 13, doors: 3, lantern: 4.0, seed: 4829 },
  { name: 'Menara Kabut', cols: 21, rows: 13, doors: 3, lantern: 3.6, seed: 6041 },
  { name: 'Jantung Lentera', cols: 23, rows: 15, doors: 4, lantern: 3.2, seed: 7253 },
];

export function levelConfig(index) {
  const base = LEVELS[Math.min(index, LEVELS.length - 1)];
  if (index < LEVELS.length) return { ...base, index };
  // Beyond the table: keep growing gently so a long run never ends flat.
  const extra = index - LEVELS.length + 1;
  return {
    name: `Lorong Tak Bernama ${extra}`,
    cols: base.cols + extra * 2,
    rows: base.rows + extra,
    doors: base.doors + 1,
    lantern: Math.max(2.6, base.lantern - extra * 0.2),
    seed: base.seed + extra * 977,
    index,
  };
}
