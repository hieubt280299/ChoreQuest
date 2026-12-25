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
  // The boss theme's dark chords in A minor: the flat second, and the major fifth (its G# pulls back home).
  Bb: { bass: ['Bb2', 'F3'] },
  E: { bass: ['E2', 'B2'] },
};

/** A loop the engine can play (see the format above). */
export interface SongData {
  /** Quarter notes per minute. */
  bpm: number;
  /** Steps in a quarter note: 2 (eighths, the default) or 4 (sixteenths). */
  stepsPerBeat?: 2 | 4;
  stepsPerBar: number;
  /** Key, as pitch classes, used to build the harmony voice. */
  scale: readonly number[];
  /** Fraction of a single step a lone note sounds for. */
  articulation: number;
  /**
   * The second square voice, under the lead: a diatonic third below it, or (for keys that borrow notes) the nearest note of
   * the bar's chord at least a minor third below, on notes held for 2 steps or more.
   */
  harmony: 'thirdBelow' | 'chordBelow';
  /** A quiet arpeggio of the bar's chord, one symbol a step: 0 = root, 1 = third, 2 = fifth, 3 = root an octave up, "." = rest. */
  arpPattern?: string;
  /** Triangle bass per bar: R = root, F = fifth, O = root an octave up, "." = rest. */
  bassPattern: string;
  chords: readonly string[];
  melody: readonly string[];
  drums: { kick: readonly number[]; snare: readonly number[]; hat: readonly number[]; fillBars: readonly number[]; fill: readonly number[] };
}

export type SongId = 'brickroad' | 'jingleBells' | 'merryChristmas' | 'bossFight';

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

/**
 * "Monday Menace" (v1.11): an original battle theme for the Boss tab while the boss stands. It has what boss fights usually
 * sound like (fast, minor key, a galloping bass, rolling sixteenths, a dark flat-second chord, a leading note that never
 * rests), but the melody is our own: no existing game music is reproduced. In A minor, so the victory fanfare
 * (`playBossVictory`, A minor rising to C major) resolves it when the boss falls.
 *
 * 32 bars of sixteenths (about 47 s): a stalking riff, the theme, the theme climbing higher, a soaring middle part, and
 * the riff again, building back to the start.
 */
export const BOSS_FIGHT: SongData = {
  bpm: 165,
  stepsPerBeat: 4,
  stepsPerBar: 16,
  // A harmonic minor.
  scale: [9, 11, 0, 2, 4, 5, 8],
  articulation: 0.8,
  harmony: 'chordBelow',
  arpPattern: '0120120120120123',
  bassPattern: 'R.RRR.RRR.RRF.O.',
  chords: [
    'Am', 'Am', 'Bb', 'E',
    'Am', 'F', 'G', 'Am', 'Dm', 'Am', 'Bb', 'E',
    'Am', 'F', 'G', 'Em', 'Dm', 'F', 'E', 'E',
    'F', 'G', 'Em', 'Am', 'Dm', 'G', 'C', 'E',
    'Dm', 'Bb', 'E', 'E',
  ],
  melody: [
    // The boss stalks in.
    'A4 . A4 . A4 C5 - . B4 - . G#4 - . A4 -',
    'A4 . A4 . A4 E5 - . D5 - . C5 - . B4 -',
    'Bb4 . Bb4 . Bb4 F5 - . D5 - . Bb4 - . D5 -',
    'E5 . E5 . E5 G#5 - . E5 - . G#5 - . B5 -',
    // The theme.
    'A5 - - - - - E5 - A5 - B5 - C6 - B5 -',
    'A5 - - - F5 - - - C5 - F5 - A5 - C6 -',
    'B5 - - - - - G5 - D5 - G5 - B5 - D6 -',
    'C6 - B5 - A5 - - - - - . . E5 A5 B5 C6',
    'D6 - - - - - C6 - A5 - - - F5 - A5 -',
    'C6 - - - - - B5 - A5 - - - E5 - C5 -',
    'D5 - - - F5 - - - Bb5 - - - D6 - Bb5 -',
    'B5 - - - G#5 - E5 - B4 C5 D5 E5 F5 G#5 A5 B5',
    // The theme again, climbing higher.
    'C6 - - - - - A5 - C6 - D6 - E6 - D6 -',
    'C6 - - - A5 - - - F5 - A5 - C6 - F6 -',
    'D6 - - - - - B5 - G5 - B5 - D6 - G6 -',
    'E6 - - - - - - - . . B5 - G5 - E5 -',
    'F5 - A5 - D6 - - - C6 - A5 - F5 - D5 -',
    'C6 - - - A5 - F5 - . . A5 . C6 . A5 .',
    'B5 - - - - - - - G#5 - - - B5 - - -',
    'E6 - . E6 . E6 D6 - C6 - B5 - G#5 - B5 -',
    // The heroes push back.
    'A5 - - - - - - - - - C6 - A5 - F5 -',
    'B5 - - - - - - - - - D6 - B5 - G5 -',
    'G5 - - - - - B5 - - - - - E6 - - -',
    'C6 - - - - - - - A5 - B5 - C6 - E6 -',
    'F6 - - - - - E6 - D6 - - - A5 - D6 -',
    'D6 - - - B5 - - - G5 - - - B5 - D6 -',
    'E6 - - - - - D6 - C6 - - - G5 - C6 -',
    'B5 - - - - - - - G#5 - E5 - G#5 - B5 -',
    // The riff returns and builds back to the start.
    'D5 . D5 . D5 F5 - . E5 - . C#5 - . D5 -',
    'Bb4 . Bb4 . Bb4 D5 - . F5 - . Bb5 - . D6 -',
    'E6 - - - D6 - - - B5 - - - G#5 - - -',
    'E5 . G#5 . B5 . G#5 . B5 . D6 . E6 - - -',
  ],
  drums: {
    kick: [0, 6, 8, 11],
    snare: [4, 12],
    hat: [0, 2, 4, 6, 8, 10, 12, 14],
    fillBars: [3, 11, 19, 27, 31],
    fill: [4, 8, 10, 12, 13, 14, 15],
  },
};

export const SONGS: Record<SongId, SongData> = {
  brickroad: SONG,
  jingleBells: JINGLE_BELLS,
  merryChristmas: MERRY_CHRISTMAS,
  bossFight: BOSS_FIGHT,
};

/**
 * The song to play after one ends, from a playlist (a cosmetic trial's songs): picked at random each time, so every day
 * of the trial mixes them. A one-song playlist just loops.
 */
export function pickSong(playlist: readonly SongId[], random: () => number = Math.random): SongId {
  return playlist[Math.min(playlist.length - 1, Math.floor(random() * playlist.length))] ?? 'brickroad';
}
