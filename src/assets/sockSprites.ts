import type { Sprite } from './sprites';

// Sock Match (v1.10): eight pixel socks, one shape in eight colourways (palette in sprites.ts). In each template row,
// C is the cuff, M the main colour and P the pattern.
const SOCK: Sprite = [
  '.kkkk...',
  '.kCCk...',
  '.kMMk...',
  '.kPMk...',
  '.kMPk...',
  '.kPMk...',
  '.kMMkkk.',
  '.kMMMMMk',
  '.kMPMPMk',
  '..kkkkk.',
];

/** [cuff, main, pattern] palette characters, one per design (0-7). */
const COLOURWAYS: [string, string, string][] = [
  ['0', '8', '0'], // red, white stripes
  ['4', '6', '4'], // blue, yellow
  ['8', '+', '0'], // green, white, red cuff
  ['0', '<', '>'], // pink
  ['0', '*', '~'], // gold and orange
  ['7', '?', '0'], // sky blue
  ['0', '&', 'i'], // purple, pink dots
  ['8', '5', '@'], // grey, red cuff
];

/** Letters naming the designs for screen readers ("sock C"). */
export const SOCK_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];

export const SOCKS: Sprite[] = COLOURWAYS.map(([cuff, main, pattern]) =>
  SOCK.map((row) => row.replace(/C/g, cuff).replace(/M/g, main).replace(/P/g, pattern)),
);
