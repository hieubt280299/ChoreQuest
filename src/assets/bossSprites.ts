// Weekly Boss Raid pixel art (v1.11): original sprites drawn for ChoreQuest, in the shared palette (assets/sprites.ts).
// Each is a list of rows; '.' is transparent. Bosses get an idle bob (`bob`), still with reduced motion or low graphics.

import type { Sprite } from './sprites';

export const GOLEM: Sprite = [
  '........!w!.........',
  '.......!?w?!........',
  '.....kkk!?!kkk......',
  '....k000000000kk....',
  '...k00000000000k....',
  '...k00k0000k000k....',
  '...k0k!k00k!k00k....',
  '...k00k0000k000k....',
  '...k?0000000000k....',
  '...k?00kkkkk00?k....',
  '....k?0000000??k....',
  '..kkkk???????kkkk...',
  '.k0000kkkkkkk0000k..',
  'k00?000000000000?0k.',
  'k0?00000?00?00000?0k',
  'k0?0kk0000000kk00?0k',
  '.kkk.k00000000k.kkk.',
  '....k0?000000?0k....',
  '....k00?kkkk?00k....',
  '...kk000k..k000kk...',
  '...kkkkkk..kkkkkk...',
];

export const DRAGON: Sprite = [
  'k......................k',
  'kk....................kk',
  'kGk...kk........kk...kGk',
  'kgGk..kGk......kGk..kGgk',
  'kggGk..kgk....kgk..kGggk',
  'kgggGk.kggkkkkggk.kGgggk',
  '.kgggGkkggggggggkkGgggk.',
  '..kgggkggggggggggkgggk..',
  '...kggkgggYkkYgggkggk...',
  '....kkkggggkkggggkkk....',
  '.....kggggggggggggk.....',
  '......kkgg<kk<ggkk......',
  '.....kggkkkkkkkkggk.....',
  '....kggccccccccccggk....',
  '...kggccccccccccccggk...',
  '...kgcccccwwwwcccccgk...',
  '...kgcccccwwwwccccck.kk.',
  '...kggcccccccccccckgkgk.',
  '....kgccccggggccccgk.kgk',
  '.....kgGkkkkkkkkGgkk.kk.',
  '....kGGGk......kGGGk....',
  '....kkkkk......kkkkk....',
];

export const TWIN_A: Sprite = [
  '....kkkk....',
  '..kk++++kk..',
  '.k+++&++++k.',
  'k++++++++&+k',
  'k+kk+++kk++k',
  'k+kw+++kw++k',
  'k++++++++++k',
  'k+&++kk+++&k',
  'k+++++++++=k',
  '.k=+++++==k.',
  '..kk====kk..',
  '....kkkk....',
];

export const TWIN_B: Sprite = [
  '....kkkk....',
  '..kkeeeekk..',
  '.keeee&eeeek',
  'keeeeeeeeeek',
  'kekkeeeekkek',
  'kekweeeekwek',
  'keeeeeeeeeek',
  'ke&eekkeee&k',
  'keeeeeeeee!k',
  '.k!eeeee!!k.',
  '..kk!!!!kk..',
  '....kkkk....',
];

export const OGRE: Sprite = [
  '.......kkkkkk.......',
  '.....kkHHHHHHkk.....',
  '....kHHHHHHHHHHk....',
  '...kHHkkHHHHkkHHk...',
  '...kHHkYkHHkYkHHk...',
  '...kHHHkHHHHkHHHk...',
  '..kHHHHHHffHHHHHHk..',
  '..kHHkkkkkkkkkkHHk..',
  '..kHHkCkCkkCkCkHHk..',
  '..kHHkkRRRRRRkkHHk..',
  '...kHHkkkkkkkkHHk...',
  '.kkkHHHHHHHHHHHHkkk.',
  'k|kHHHHHHHHHHHHHHkHk',
  'k|kHHHHhhhhhhHHHHkHk',
  'k|kHHHhhhhhhhhHHHkHk',
  'kSkHHHhhhhhhhhHHHkkk',
  '.k.kHHHhhhhhhHHHk...',
  '...kLLLLLLLLLLLLk...',
  '...kHHHk....kHHHk...',
  '...kkkkk....kkkkk...',
];

export const GOBLIN: Sprite = [
  '..k..........k..',
  '.k+k..kkkk..k+k.',
  '.k++kk++++kk++k.',
  '..k+++++++++++k.',
  '...k+kk+++kk+k..',
  '...k+kYk+kYk+k..',
  '...k+++++++++k..',
  '....k++kkkk++k..',
  '.kk.k+kCkCk+k...',
  'k66kkk+++++kkkk.',
  'k6668kk=====kBBk',
  'k6648k==+==+kBbk',
  '.k888k=====+kBBk',
  '..kkk.k=====kkk.',
  '......k++k++k...',
  '......kkk.kkk...',
];

export const GUARD: Sprite = [
  '.kkkkkk.',
  'kLLLLLLk',
  'kL:LL:Lk',
  'klLLLLlk',
  'kLkLLkLk',
  'kLLLLLLk',
  'klllllLk',
  '.kLk.kLk',
  '.kkk.kkk',
];

export const TOTEM_HEALING: Sprite = [
  '..kkk..',
  '.k+++k.',
  'k++w++k',
  'k+www+k',
  'k++w++k',
  '.k+++k.',
  '..kBk..',
  '..kBk..',
  '..kbk..',
  '..kBk..',
  '.kkkkk.',
];

export const TOTEM_WIND: Sprite = [
  '..kkk..',
  '.k???k.',
  'k?!!!?k',
  'k???!?k',
  'k?!!??k',
  '.k???k.',
  '..kBk..',
  '..kBk..',
  '..kbk..',
  '..kBk..',
  '.kkkkk.',
];

export const TOTEM_SHIELD: Sprite = [
  '.kkkkk.',
  'kSSSSSk',
  'kSwSSsk',
  'kSSSSsk',
  '.kSSsk.',
  '..kSk..',
  '..kBk..',
  '..kBk..',
  '..kbk..',
  '..kBk..',
  '.kkkkk.',
];

export const FROST: Sprite = [
  '.................!..',
  '..!..............?!.',
  '.!?!................',
  '..!.................',
  '....................',
  '................!...',
  '...............!?!..',
  '................!...',
  '.!..................',
  '!?!.................',
  '.!..................',
  '....................',
  '.................!..',
  '................!w!.',
  '.................!..',
  '....................',
  '..!.................',
  '.!w!............!...',
  '..!............!?!..',
  '................!...',
  '....................',
];

/** Two frames of an idle bob: the sprite, then the same one pixel lower (one blank row added below). */
export function bob(rows: Sprite): Sprite[] {
  const blank = '.'.repeat(rows[0].length);
  return [[...rows, blank], [blank, ...rows]];
}
