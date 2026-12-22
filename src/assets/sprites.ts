// Hand-made pixel art. Each sprite is a list of rows; every character is one pixel looked up in PIXEL_PALETTE
// ('.' = transparent). Keep rows of a sprite the same width.

export const PIXEL_PALETTE: Record<string, string> = {
  k: '#2b1a12', // outline / ink
  w: '#fff4d6', // hot white / highlight
  F: '#f2c29b', // skin
  f: '#d9936a', // skin shade
  // knight
  S: '#d6dbe3',
  s: '#9aa3b2',
  d: '#5f6878',
  R: '#c0412f',
  r: '#7e2a21',
  Y: '#f7c548',
  y: '#b7791f',
  B: '#7a4a2a',
  b: '#4a2c1a',
  // mage
  P: '#8a5a9c',
  p: '#5a3566',
  A: '#c0562c',
  a: '#7a3420',
  O: '#ffe08a',
  o: '#f39a3d',
  W: '#9c6337',
  // fire
  Q: '#ffd166',
  E: '#f39a3d',
  X: '#d9502f',
  x: '#8f2f22',
  // stone
  g: '#9a8a74',
  G: '#6b5d4d',
  // cat (also bone and cream cloth)
  C: '#f4efe6',
  c: '#bdb3a4',
  // avatar outfits (see avatarSprites.ts)
  H: '#4f7a3a',
  h: '#2f4f24',
  L: '#8a5a34',
  l: '#5a3a20',
  '1': '#3b2a1e',
  '2': '#6b4226',
  '3': '#c8743a',
  '4': '#f2d16b',
  '5': '#e6e6e6',
  '6': '#2f5aa8',
  '7': '#1f3a6e',
  '8': '#d8382f',
  '9': '#8a1f1a',
  '0': '#f7f7f2',
  '#': '#bfc4cc',
  '@': '#5b5f66',
  '+': '#3f8f3a',
  '=': '#26592a',
  '*': '#f2c23a',
  '%': '#c99a3e',
  '&': '#9b59b6',
  '$': '#5e2f7a',
  '~': '#ff9a3c',
  '^': '#b85c12',
  '<': '#e86fa8',
  '>': '#a33a72',
  '?': '#9fd3ea',
  '!': '#4a90b8',
  ':': '#d9b38c',
  ';': '#a07850',
  '/': '#8b5a2b',
  '|': '#a0a8b0',
  'e': '#4fb3a6',
  'i': '#f4a6c0',
  // Boss Raid (v1.11): darker, menacing colours for the bosses.
  'D': '#140c16', // deepest shadow
  'I': '#ffe28a', // glow core
  'J': '#4a1e10', // dried blood / dark rust
  'K': '#8a3a1a', // rust (ogre skin)
  'M': '#2e1a33', // dark plum
  'N': '#55305e', // plum
  'T': '#a3121f', // blood
  'U': '#ff3b2f', // burning eyes
  'V': '#3c4a5c', // slate
  'Z': '#1f2a38', // deep slate
  'j': '#d6f1fb', // ice highlight
  'm': '#2f3d1a', // mould dark
  'n': '#56702a', // mould
  'q': '#a6c23a', // toxic green
  't': '#e9dfc4', // bone, teeth
  'u': '#86745c', // dust
  'v': '#54473a', // dust dark
  'z': '#2a221c', // soot
  '(': '#6fd6ff', // frost glow
  ')': '#1c7fa8', // frost deep
  '[': '#3b2a52', // wing membrane dark
  ']': '#6a4f86', // wing membrane
  '-': '#c8b89a', // dust light
  // The bosses' in-between tones: each material is a ramp of seven, dark to light.
  'α': '#141c28',
  'β': '#2e3a4b',
  'γ': '#55677c',
  'δ': '#7b8ea3',
  'ε': '#a9bccc',
  'ζ': '#0f4a6b',
  'η': '#35a8d6',
  'θ': '#a9e8ff',
  'λ': '#ffffff',
  'μ': '#3e332a',
  'ξ': '#6e5d4a',
  'π': '#a8957a',
  'ρ': '#1e1430',
  'σ': '#2c1f42',
  'φ': '#523c6c',
  'ψ': '#8a6ba8',
  'Γ': '#1b2410',
  'Δ': '#42561f',
  'Θ': '#7a9a2f',
  'Λ': '#d4e86a',
  'Ξ': '#1c0f20',
  'Π': '#42244a',
  'Σ': '#7a4a86',
  'Φ': '#9a6ab0',
  'Ψ': '#c39bf0',
  'Ω': '#2c100a',
  'б': '#6a2b14',
  'г': '#ab5528',
  'д': '#e89a5a',
  'ж': '#1a2d14',
  'з': '#3f6530',
  'и': '#6f9c3a',
  'й': '#3f2816',
  'л': '#724a2a',
  'п': '#b0804e',
  'ф': '#1c1613',
  'ц': '#3b4048',
  'ч': '#808790',
  '{': '#facc15', // KO stars (the victory scene)
};

export type Sprite = readonly string[];

export const KNIGHT: Sprite[] = [
  [
    '......RRr.......',
    '.....RRRRr......',
    '....kkkkkkkk....',
    '...kSSSSSSssk...',
    '...kSSSSSSssk...',
    '...kddddddddk...',
    '...kdFFFFFFdk...',
    '...kdFkFFkFdk...',
    '...kdFFFFffdk...',
    '...kSSSSSSssk...',
    '....kkkkkkkk....',
    '..kRRSSYYSsRRk..',
    '..kRSSSYYSSsRk..',
    '..kFSSSSSSSsFk..',
    '..kkBBByBBBBkk..',
    '...kdsskkssdk...',
    '...kkkk..kkkk...',
  ],
];
// Blink frame: eyes closed.
KNIGHT.push(KNIGHT[0].map((row, i) => (i === 7 ? '...kdFfFFfFdk...' : row)));

export const MAGE: Sprite[] = [
  [
    '........kkk....kk.',
    '.......kPPk...kOOk',
    '......kPPPpk..kOok',
    '.....kPPPPpk...kk.',
    '....kPPPPPPpk..W..',
    '..kYYYYYYYYYYk.W..',
    '...kkAAAAAAAkk.W..',
    '...kAFFFFFFFAk.W..',
    '...kAFkFFFkFAk.W..',
    '...kAFFFfFFFAk.W..',
    '...kaAFFFFFAak.W..',
    '...kakkPPPkkak.W..',
    '..kPPPPPYPPPPPkF..',
    '..kpPPPPYPPPPpkW..',
    '..kpPPPPYPPPPpkW..',
    '..kppPPPYPPPppkW..',
    '...kkkkkkkkkkk.W..',
  ],
];
MAGE.push(MAGE[0].map((row, i) => (i === 8 ? '...kAFfFFFfFAk.W..' : row)));

const LOGS = ['..bBBBXQQXBBBb..', '..gbbBBBBBBbbg..', '.gGgBBbbbbBBgGg.', '..gGgGgGgGgGgG..'];

export const FIRE: Sprite[] = [
  [
    '.......X........',
    '......XEX.......',
    '......XEX...X...',
    '.....XEQEX..XX..',
    '..X..XEQEX.XEX..',
    '..XX.XQQQEXXEX..',
    '..XEXQQwQQEEX...',
    '...XEQQwwQQEX...',
    '...XEQwwwwQEX...',
    '....XQQwwQQX....',
    ...LOGS,
  ],
  [
    '........X.......',
    '........XX......',
    '...X...XEX......',
    '..XX...XEEX.....',
    '..XEX.XEQEX..X..',
    '...XEXXEQQEX.XX.',
    '...XEEQQwQQEXX..',
    '...XEQQwwQQEX...',
    '...XEQwwwwQEX...',
    '....XQQwwQQX....',
    ...LOGS,
  ],
  [
    '......X.........',
    '......XX....X...',
    '.....XEX...XEX..',
    '.....XEEX..XEX..',
    '.X...XEQEX..X...',
    '.XX..XQQQEX.X...',
    '..XEXQQwQQEEXX..',
    '...XEQQwwQQEX...',
    '...XEQwwwwQEX...',
    '....XQQwwQQX....',
    ...LOGS,
  ],
];

export const COIN: Sprite[] = [
  ['..kkkk..', '.kQQQYk.', 'kQQwQQYk', 'kQwQQQYk', 'kQQQQQYk', 'kQQQQYyk', '.kyyyyk.', '..kkkk..'],
  ['...kk...', '..kQYk..', '.kQwQYk.', '.kQQQYk.', '.kQQQYk.', '.kQQYyk.', '..kyyk..', '...kk...'],
  ['...kk...', '...Yk...', '...Yk...', '...Yk...', '...Yk...', '...yk...', '...yk...', '...kk...'],
  ['...kk...', '..kYQk..', '.kYQwQk.', '.kYQQQk.', '.kYQQQk.', '.kyYQQk.', '..kyyk..', '...kk...'],
];

export const CAT: Sprite[] = [
  [
    '..k...k..........',
    '.kCk.kCk.........',
    '.kCCkCCkkkkk.....',
    'kCCCCCCCCCCCk....',
    'kCkkCCCCCcCCCk...',
    'kCCCCCCCCccCCCkk.',
    '.kkkkkkkkkkkkcCCk',
    '.............kkk.',
  ],
  [
    '..k...k..........',
    '.kCk.kCk.........',
    '.kCCkCCkkkkk.....',
    'kCCCCCCCCCCCk....',
    'kCkkCCCCCcCCCk.kk',
    'kCCCCCCCCccCCCkCk',
    '.kkkkkkkkkkkkkkk.',
    '.................',
  ],
];

// Small props for the hearth scene.
export const CANDLE: Sprite[] = [
  ['.Q.', 'QEQ', '.w.', 'kwk', 'kwk', 'kwk', 'kyk'],
  ['..Q', '.EQ', '.w.', 'kwk', 'kwk', 'kwk', 'kyk'],
];

export const POTION: Sprite[] = [['.kk.', '.bb.', 'kPPk', 'kPwk', 'kPPk', '.kk.']];

export const HEART: Sprite[] = [['.XX.XX.', 'XwXXXXX', 'XXXXXXX', '.XXXXX.', '..XXX..', '...X...']];

/** A sprite plus its blink frame (eyes on `eyeRow` closed). */
export function withBlink(rows: readonly string[], eyeRow: number): Sprite[] {
  return [rows, rows.map((row, index) => (index === eyeRow ? row.replace(/(?<=F)k(?=F)/g, 'f') : row))];
}
