// "Brickroad Bounce": an original ChoreQuest loop in the style of classic NES platformer overworld
// themes (fast, bouncy, staccato; two square-wave voices, a triangle bass and noise percussion only).
// The melody is our own; no existing game music is reproduced. Synthesized live by utils/chiptune.ts,
// so there is no audio file to license, download or break.
//
// Each bar is 8 eighth-note steps. Melody tokens: a note (e.g. "C6", "F#5"), "-" to hold the previous
// note, "." for a rest. Chords drive the bass; drums use step indexes within a bar.
//
// Seasonal songs (v1.10) play during a cosmetic trial (`CosmeticTrial.music`). They may only use melodies in the
// public domain (traditional carols, or composers who died long ago), always in our own chiptune arrangement: never
// a copyrighted song ("Jingle Bell Rock", "Rudolph", "Last Christmas"...) or another game's music.

export interface ChordShape {
  /** Bass root and fifth (octave 2-3). */
  bass: [root: string, fifth: string];
}

export const CHORDS: Record<string, ChordShape> = {
  C: { bass: ['C3', 'G3'] },
  F: { bass: ['F2', 'C3'] },
  G: { bass: ['G2', 'D3'] },
  Am: { bass: ['A2', 'E3'] },
  Dm: { bass: ['D3', 'A3'] },
  Em: { bass: ['E2', 'B2'] },
  // V of V (the D7 in "Jingle Bells" in C).
  D: { bass: ['D3', 'A3'] },
};

/** A loop the engine can play (see the format above). */
export interface SongData {
  /** Quarter notes per minute (a step is an eighth). */
  bpm: number;
  stepsPerBar: number;
  /** Key, as pitch classes, used to build the harmony voice. */
  scale: readonly number[];
  /** Fraction of a single step a lone note sounds for. */
  articulation: number;
  harmony: 'thirdBelow';
  /** Triangle bass per bar: R = root, F = fifth, O = root an octave up, "." = rest. */
  bassPattern: string;
  chords: readonly string[];
  melody: readonly string[];
  drums: { kick: readonly number[]; snare: readonly number[]; hat: readonly number[]; fillBars: readonly number[]; fill: readonly number[] };
}

export type SongId = 'brickroad' | 'jingleBells' | 'merryChristmas';

export const SONG: SongData = {
  bpm: 190,
  stepsPerBar: 8,
  /** Key used to build the harmony voice (C major). */
  scale: [0, 2, 4, 5, 7, 9, 11],
  /** Fraction of a single step a lone note sounds for: short and bouncy. */
  articulation: 0.55,
  /** Second square voice a diatonic third below the lead, NES style. */
  harmony: 'thirdBelow' as const,
  /**
   * Triangle bass per bar: R = root, F = fifth, O = root an octave up, "." = rest.
   * A syncopated 3+3+2 (calypso / tresillo) bounce.
   */
  bassPattern: 'R..F..O.',
  // A: I - I - IV - V, I - vi - ii - V. B: IV - V - iii - vi, ii - V - I - I.
  chords: ['C', 'C', 'F', 'G', 'C', 'Am', 'Dm', 'G', 'F', 'G', 'Em', 'Am', 'Dm', 'G', 'C', 'C'],
  melody: [
    'C5 . E5 G5 . E5 G5 .',
    'C6 . . B5 A5 . G5 .',
    'A5 . F5 A5 . C6 . .',
    'B5 . A5 G5 . D5 . .',
    'E5 . G5 C6 . G5 E5 .',
    'A5 . . G5 E5 . C5 .',
    'D5 . F5 A5 . F5 D5 .',
    'G5 . . . B5 . D6 .',
    'C6 . A5 . F5 A5 . C6',
    'D6 . B5 . G5 B5 . D6',
    'E6 . D6 B5 . G5 . .',
    'C6 . B5 A5 . E5 . .',
    'F5 . A5 . D6 . C6 B5',
    'A5 . G5 . F5 . D5 .',
    'E5 G5 C6 . G5 E5 C5 .',
    'C5 . . . . . G4 .',
  ],
  drums: {
    // Noise channel only (the triangle bass carries the low end, as on the NES).
    kick: [] as number[],
    snare: [2, 6],
    hat: [0, 1, 3, 4, 5, 7],
    /** Bars (0-based) ending a phrase get a snare roll. */
    fillBars: [7, 15],
    fill: [4, 5, 6, 7],
  },
};

/**
 * "Jingle Bells" (James Lord Pierpont, 1857; public domain), our own chiptune arrangement in C for the Christmas trial:
 * the verse ("Dashing through the snow"), then the chorus. Sleigh bells on every eighth, an oom-pah bass. Seasonal
 * songs keep the usual loop's tempo, so the switch never jars.
 */
export const JINGLE_BELLS: SongData = {
  bpm: SONG.bpm,
  stepsPerBar: 8,
  scale: [0, 2, 4, 5, 7, 9, 11],
  articulation: 0.55,
  harmony: 'thirdBelow',
  bassPattern: 'R.F.R.F.',
  chords: [
    // Verse
    'C', 'C', 'C', 'F', 'Dm', 'G', 'G', 'C', 'C', 'C', 'C', 'F', 'Dm', 'G', 'G', 'C',
    // Chorus
    'C', 'C', 'C', 'C', 'F', 'C', 'D', 'G', 'C', 'C', 'C', 'C', 'F', 'C', 'G', 'C',
  ],
  melody: [
    // Dashing through the snow, in a one-horse open sleigh,
    'G4 . E5 . D5 . C5 .',
    'G4 - - - - . G4 G4',
    'G4 . E5 . D5 . C5 .',
    'A4 - - - - - - .',
    // o'er the fields we go, laughing all the way.
    'A4 . F5 . E5 . D5 .',
    'B4 - - - - - - .',
    'G5 . G5 . F5 . D5 .',
    'E5 - - - - - - .',
    // Bells on bobtail ring, making spirits bright,
    'G4 . E5 . D5 . C5 .',
    'G4 - - - - - - .',
    'G4 . E5 . D5 . C5 .',
    'A4 - - - - . A4 .',
    // what fun it is to ride and sing a sleighing song tonight!
    'A4 . F5 . E5 . D5 .',
    'G5 . G5 . G5 . G5 .',
    'A5 . G5 . F5 . D5 .',
    'C5 - - . G5 - - .',
    // Jingle bells, jingle bells, jingle all the way,
    'E5 . E5 . E5 - - .',
    'E5 . E5 . E5 - - .',
    'E5 . G5 . C5 . D5 .',
    'E5 - - - - - - .',
    // oh what fun it is to ride in a one-horse open sleigh, hey!
    'F5 . F5 . F5 - - F5',
    'F5 . E5 . E5 . E5 E5',
    'E5 . D5 . D5 . E5 .',
    'D5 - - . G5 - - .',
    // Jingle bells, jingle bells, jingle all the way,
    'E5 . E5 . E5 - - .',
    'E5 . E5 . E5 - - .',
    'E5 . G5 . C5 . D5 .',
    'E5 - - - - - - .',
    // oh what fun it is to ride in a one-horse open sleigh!
    'F5 . F5 . F5 - - F5',
    'F5 . E5 . E5 . E5 E5',
    'G5 . G5 . F5 . D5 .',
    'C5 - - - - - - .',
  ],
  drums: {
    kick: [],
    snare: [2, 6],
    // Sleigh bells.
    hat: [0, 1, 2, 3, 4, 5, 6, 7],
    fillBars: [15, 31],
    fill: [4, 5, 6, 7],
  },
};

/**
 * "We Wish You a Merry Christmas" (traditional English carol; public domain), our own chiptune arrangement in C for the
 * Christmas trial, in 3/4 (6 eighths a bar): the chorus, "Good tidings we bring", then the chorus again. Each phrase ends
 * on the pickup "we" / "good" for the next. Sleigh bells, an oom-pah-pah waltz bass, the usual loop's tempo.
 */
export const MERRY_CHRISTMAS: SongData = {
  bpm: SONG.bpm,
  stepsPerBar: 6,
  scale: [0, 2, 4, 5, 7, 9, 11],
  articulation: 0.55,
  harmony: 'thirdBelow',
  bassPattern: 'R.F.F.',
  chords: [
    // We wish you a Merry Christmas...
    'C', 'F', 'D', 'G', 'Em', 'Am', 'G', 'C',
    // Good tidings we bring...
    'C', 'G', 'G', 'C', 'Am', 'Em', 'G', 'C',
    // We wish you a Merry Christmas...
    'C', 'F', 'D', 'G', 'Em', 'Am', 'G', 'C',
  ],
  melody: [
    // (We) wish you a merry Christmas, we wish you a merry Christmas, we wish you a merry Christmas
    'C5 . C5 D5 C5 B4',
    'A4 . A4 . A4 .',
    'D5 . D5 E5 D5 C5',
    'B4 . G4 . G4 .',
    'E5 . E5 F5 E5 D5',
    // and a happy New Year! Good
    'C5 . A4 . G4 G4',
    'A4 . D5 . B4 .',
    'C5 - - - G4 .',
    // tidings we bring to you and your kin, good tidings for Christmas and a happy New Year! We
    'C5 . C5 . C5 .',
    'B4 - - - B4 .',
    'C5 . B4 . A4 .',
    'G4 - - - D5 .',
    'E5 . D5 . C5 .',
    'G5 . G4 . G4 G4',
    'A4 . D5 . B4 .',
    'C5 - - - G4 .',
    // wish you a merry Christmas... and a happy New Year! (We)
    'C5 . C5 D5 C5 B4',
    'A4 . A4 . A4 .',
    'D5 . D5 E5 D5 C5',
    'B4 . G4 . G4 .',
    'E5 . E5 F5 E5 D5',
    'C5 . A4 . G4 G4',
    'A4 . D5 . B4 .',
    'C5 - - - G4 .',
  ],
  drums: {
    kick: [],
    snare: [2, 4],
    // Sleigh bells.
    hat: [0, 1, 2, 3, 4, 5],
    fillBars: [7, 15, 23],
    fill: [3, 4, 5],
  },
};

export const SONGS: Record<SongId, SongData> = { brickroad: SONG, jingleBells: JINGLE_BELLS, merryChristmas: MERRY_CHRISTMAS };

/**
 * The song to play after one ends, from a playlist (a cosmetic trial's songs): picked at random each time, so every day
 * of the trial mixes them. A one-song playlist just loops.
 */
export function pickSong(playlist: readonly SongId[], random: () => number = Math.random): SongId {
  return playlist[Math.min(playlist.length - 1, Math.floor(random() * playlist.length))] ?? 'brickroad';
}
