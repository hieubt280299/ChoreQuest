import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import * as m from './.build/logic.mjs';

// v1.10.0 "Christmas Break": the Christmas Eve theme and Santa-style avatars, their trial (16-25/12), breaks between
// chronicles and Hero Pairs. Named v1_10_0, not v1100: `npm test -- v110` matches by substring.
let passed = 0;
const check = (label, fn) => { fn(); passed += 1; console.log('ok -', label); };
const source = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
let n = 0;
const log = (date, by, taskId = 'beds', extra = {}) => ({
  id: `l${n++}`, taskId, date, completedBy: by, timestamp: Date.parse(`${date}T12:00:00`) + n,
  xpAwarded: { husband: 0, wife: 0 }, goldAwarded: { husband: 0, wife: 0 }, baseXp: 5, baseGold: 5, category: 'general', group: 'quick', ...extra,
});
const withCosmetics = (state, extra) => ({ ...state, cosmetics: { ...state.cosmetics, ...extra } });

// --- Christmas theme and avatars ------------------------------------------------------
check('Christmas Eve theme and the two Santa-style avatars join the locked lists', () => {
  assert.equal(m.THEMES.at(-1), 'christmas');
  assert.equal(m.AVATARS.husband.at(-1), 'toymaker');
  assert.equal(m.AVATARS.wife.at(-1), 'snowfairy');
  for (const lang of ['en', 'vi']) {
    for (const key of ['theme.christmas', 'avatar.toymaker', 'avatar.snowfairy']) assert.ok(m.translations[lang][key], `${lang} ${key}`);
  }
  assert.equal(m.translations.vi['theme.christmas'], 'Đêm Giáng Sinh');
  assert.equal(m.translations.vi['avatar.snowfairy'], 'Tiên tuyết');
});

check('the new sprites fit their grids, use known colours, and are mostly red and white', () => {
  for (const [rows, width] of [[m.HUSBAND_AVATAR_ROWS.toymaker, 16], [m.WIFE_AVATAR_ROWS.snowfairy, 18]]) {
    assert.equal(rows.length, 17);
    for (const row of rows) {
      assert.equal(row.length, width);
      for (const pixel of row) assert.ok(pixel === '.' || m.PIXEL_PALETTE[pixel], `unknown pixel ${pixel}`);
    }
    // Eyes on row 7, so the blink frame works.
    assert.match(rows[7], /FkF/);
    const counts = {};
    for (const pixel of rows.join('')) counts[pixel] = (counts[pixel] ?? 0) + 1;
    assert.ok((counts['8'] ?? 0) + (counts['0'] ?? 0) > rows.join('').replace(/\./g, '').length * 0.4, 'red and white lead');
  }
});

check('the Christmas theme is a reward like the others: the winner may take it, a claimed one is owned', () => {
  const state = m.advanceDays(m.createInitialState('2026-11-26'), '2026-12-26');
  const won = { ...state, prizeHistory: [{ ...state.prizeHistory[0], goldSnapshot: { husband: 10, wife: 5 } }] };
  const offer = m.rewardOffer(won, 'husband');
  assert.ok(offer?.theme, 'themes still locked');
  const claimed = m.claimRewardOnState(won, 'husband', 'theme', 'christmas');
  assert.deepEqual(claimed.cosmetics.themes, ['christmas']);
  const avatar = m.claimRewardOnState(won, 'wife', 'avatar', 'snowfairy');
  assert.equal(avatar.cosmetics.activeAvatar.wife, 'snowfairy');
});

check('the Christmas Eve theme comes with a Christmas wheel: candy-cane rim, snowy night slices', () => {
  assert.equal(m.wheelSkinFor('christmas'), 'christmas');
  for (const theme of ['hearth', 'mushroom', 'cottage', 'forest']) assert.equal(m.wheelSkinFor(theme), 'classic');
  const pixel = (data, x, y) => Array.from(data.slice((y * m.FACE_SIZE + x) * 4, (y * m.FACE_SIZE + x) * 4 + 3)).map((v) => v.toString(16).padStart(2, '0')).join('');
  const rim = (data) => new Set(Array.from({ length: 360 }, (_, deg) => {
    const rad = (deg * Math.PI) / 180;
    return pixel(data, Math.floor(36 + 33 * Math.sin(rad)), Math.floor(36 - 33 * Math.cos(rad)));
  }));
  const classic = rim(m.paintWheelFace('classic'));
  const christmas = rim(m.paintWheelFace('christmas'));
  assert.ok(christmas.has('d8382f') && christmas.has('f4f8fd'), 'red and white stripes');
  assert.ok(!christmas.has('9c6337') && !christmas.has('7a4a2a'), 'no wood');
  assert.ok(classic.has('9c6337') || classic.has('7a4a2a'), 'the classic wheel keeps its wood');
  // Every prize keeps its own slice colour, and labels stay readable (light text on the dark slices).
  const { slices } = m.WHEEL_SKINS.christmas;
  assert.equal(new Set(Object.values(slices).map((slice) => slice.fill)).size, 5);
  assert.equal(slices.normal.text, 'text-parchment-50');
});

check('the wheel face is an image (never a canvas a phone can blank): a valid PNG of exactly the painted pixels', () => {
  for (const skin of ['classic', 'christmas']) {
    const url = m.wheelFaceUrl(skin);
    assert.ok(url.startsWith('data:image/png;base64,'));
    assert.equal(m.wheelFaceUrl(skin), url, 'built once per skin');
    const png = Buffer.from(url.split(',')[1], 'base64');
    assert.deepEqual([...png.subarray(0, 8)], [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    assert.equal(png.readUInt32BE(16), m.FACE_SIZE);
    assert.equal(png.readUInt32BE(20), m.FACE_SIZE);
    // IDAT: inflate (zlib checks the checksum) and drop each row's filter byte.
    const idatAt = png.indexOf('IDAT');
    const raw = inflateSync(png.subarray(idatAt + 4, idatAt + 4 + png.readUInt32BE(idatAt - 4)));
    const stride = m.FACE_SIZE * 4;
    const pixels = Buffer.concat(Array.from({ length: m.FACE_SIZE }, (_, y) => raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1))));
    assert.ok(pixels.equals(Buffer.from(m.paintWheelFace(skin))), skin);
  }
  const wheel = source('src/components/dashboard/WheelOfFortune.tsx');
  assert.doesNotMatch(wheel, /getContext\(/, 'no canvas drawing');
  assert.doesNotMatch(wheel, /\[backface-visibility/, 'no backface-visibility class on the spinning layer');
});

check('the PNG encoder handles images bigger than one deflate block (no 65535-argument call, which Safari refuses)', () => {
  const [width, height] = [160, 120];
  const rgba = new Uint8Array(width * height * 4).map((_, i) => (i * 7) & 0xff);
  const png = Buffer.from(m.encodePng(rgba, width, height));
  const idatAt = png.indexOf('IDAT');
  const raw = inflateSync(png.subarray(idatAt + 4, idatAt + 4 + png.readUInt32BE(idatAt - 4)));
  assert.equal(raw.length, height * (width * 4 + 1));
  assert.ok(raw.length > 0xffff, 'more than one block');
  const stride = width * 4;
  const pixels = Buffer.concat(Array.from({ length: height }, (_, y) => raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1))));
  assert.ok(pixels.equals(Buffer.from(rgba)));
  assert.doesNotMatch(source('src/utils/wheelFace.ts'), /, \.\.\.block\)/, 'no whole block spread into one call');
});

// --- Christmas trial ---------------------------------------------------------------------
check('the trial runs from 16/12 to 25/12, local days', () => {
  assert.equal(m.activeTrial('2026-12-15'), null);
  assert.equal(m.activeTrial('2026-12-16')?.id, 'christmas-2026');
  assert.equal(m.activeTrial('2026-12-25')?.id, 'christmas-2026');
  assert.equal(m.activeTrial('2026-12-26'), null);
  assert.equal(m.lastEndedTrial('2026-12-26')?.id, 'christmas-2026');
  assert.equal(m.lastEndedTrial('2026-12-25'), null);
});

check('during the trial the theme and avatars may be worn, but are never owned', () => {
  const { cosmetics } = m.createInitialState('2026-12-01');
  assert.equal(m.themeAvailable(cosmetics, 'christmas', '2026-12-20'), true);
  assert.equal(m.themeOwned(cosmetics, 'christmas'), false);
  assert.equal(m.themeAvailable(cosmetics, 'forest', '2026-12-20'), false, 'other themes stay locked');
  assert.equal(m.avatarAvailable(cosmetics, 'husband', 'toymaker', '2026-12-20'), true);
  assert.equal(m.avatarAvailable(cosmetics, 'husband', 'snowfairy', '2026-12-20'), false, 'each player their own');
  assert.equal(m.themeAvailable(cosmetics, 'christmas', '2026-12-26'), false);
  assert.equal(m.avatarAvailable(cosmetics, 'wife', 'snowfairy', '2026-12-26'), false);
});

check('the first upkeep of the trial puts both trial avatars on, once', () => {
  const start = m.createInitialState('2026-12-10');
  const equipped = m.applyCosmeticTrials(start, '2026-12-16');
  assert.deepEqual(equipped.cosmetics.activeAvatar, { husband: 'toymaker', wife: 'snowfairy' });
  assert.deepEqual(equipped.cosmetics.trialsEquipped, ['christmas-2026']);
  assert.equal(m.applyCosmeticTrials(equipped, '2026-12-17'), equipped, 'nothing more to do');
  // A player who switches back during the trial isn't switched again.
  const changed = withCosmetics(equipped, { activeAvatar: { husband: 'knight', wife: 'snowfairy' } });
  assert.equal(m.applyCosmeticTrials(changed, '2026-12-18'), changed);
  // Through the daily upkeep too.
  assert.deepEqual(m.advanceDays(start, '2026-12-16').cosmetics.activeAvatar, { husband: 'toymaker', wife: 'snowfairy' });
});

check('after the trial, an unowned trial avatar goes back to the default; an owned one stays', () => {
  const during = m.applyCosmeticTrials(m.createInitialState('2026-12-10'), '2026-12-16');
  const after = m.applyCosmeticTrials(during, '2026-12-26');
  assert.deepEqual(after.cosmetics.activeAvatar, { husband: 'knight', wife: 'mage' });
  const owned = withCosmetics(during, { avatars: { husband: [], wife: ['snowfairy'] } });
  assert.deepEqual(m.applyCosmeticTrials(owned, '2026-12-26').cosmetics.activeAvatar, { husband: 'knight', wife: 'snowfairy' });
  // Not opened during the trial: nothing to put on or take off.
  const untouched = m.createInitialState('2026-12-10');
  assert.equal(m.applyCosmeticTrials(untouched, '2026-12-27'), untouched);
});

check('a save read during the trial keeps the trial avatar; read after it, the default', () => {
  const during = m.applyCosmeticTrials(m.createInitialState('2026-12-10'), '2026-12-16');
  const doc = JSON.parse(JSON.stringify(m.toHouseholdSections(during)));
  assert.deepEqual(m.fromHouseholdDoc(doc, '2026-12-20', false).cosmetics.activeAvatar, { husband: 'toymaker', wife: 'snowfairy' });
  assert.deepEqual(m.fromHouseholdDoc(doc, '2026-12-20', false).cosmetics.trialsEquipped, ['christmas-2026']);
  assert.deepEqual(m.fromHouseholdDoc(doc, '2026-12-26', false).cosmetics.activeAvatar, { husband: 'knight', wife: 'mage' });
});

check('the trial never counts as an unlock in the reward pick', () => {
  const during = m.advanceDays(m.createInitialState('2026-11-20'), '2026-12-21');
  const won = { ...during, prizeHistory: [{ ...during.prizeHistory[0], goldSnapshot: { husband: 10, wife: 5 } }] };
  const offer = m.rewardOffer(won, 'husband');
  assert.ok(offer?.theme && offer.avatar);
  assert.ok(!won.cosmetics.themes.includes('christmas'));
});

check('the Christmas trial plays Jingle Bells and We Wish You a Merry Christmas, at the usual tempo', () => {
  assert.deepEqual(m.activeTrial('2026-12-20').music, ['jingleBells', 'merryChristmas']);
  assert.equal(m.SONGS.brickroad, m.SONG, 'the usual loop is unchanged');
  assert.equal(m.SONG.bpm, 190);
  assert.equal(m.JINGLE_BELLS.bpm, m.SONG.bpm);
  assert.equal(m.MERRY_CHRISTMAS.bpm, m.SONG.bpm);
  // Each time a song ends, the next is picked at random: either may come.
  assert.equal(m.pickSong(['jingleBells', 'merryChristmas'], () => 0), 'jingleBells');
  assert.equal(m.pickSong(['jingleBells', 'merryChristmas'], () => 0.99), 'merryChristmas');
  assert.equal(m.pickSong(['jingleBells', 'merryChristmas'], () => 1), 'merryChristmas', 'never past the end');
  assert.equal(m.pickSong(['brickroad']), 'brickroad');
});

check('We Wish You a Merry Christmas: 24 bars of 3/4 in C, chorus, verse, chorus', () => {
  const song = m.MERRY_CHRISTMAS;
  assert.equal(song.stepsPerBar, 6);
  assert.equal(song.melody.length, 24);
  assert.equal(song.chords.length, 24);
  const steps = m.compileSong(song);
  assert.equal(steps.length, 24 * 6);
  const leads = steps.flat().filter((event) => event.voice === 'lead');
  for (const { midi } of leads) assert.ok(song.scale.includes(midi % 12), 'every note in C major');
  // "(We) wish you a mer-ry": C5 C5 D5 C5 B4, and the last chorus is the first one again.
  assert.deepEqual(leads.slice(0, 5).map((event) => event.midi), [72, 72, 74, 72, 71]);
  assert.deepEqual(song.melody.slice(16), song.melody.slice(0, 8));
  // Each section ends on the pickup "we" / "good" (G4) for the next.
  for (const bar of [7, 15, 23]) assert.match(song.melody[bar], /G4 \.$/);
  assert.equal(steps.flat().filter((event) => event.voice === 'hat').length, 24 * 6, 'sleigh bells on every eighth');
});

check('Jingle Bells: 32 bars in C, verse then chorus', () => {
  const song = m.JINGLE_BELLS;
  assert.equal(song.melody.length, 32);
  assert.equal(song.chords.length, 32);
  const steps = m.compileSong(song);
  assert.equal(steps.length, 32 * 8);
  const leads = steps.flat().filter((event) => event.voice === 'lead');
  for (const { midi } of leads) assert.ok(song.scale.includes(midi % 12), 'every note in C major');
  // The chorus (bar 17 on) opens "Jingle bells, jingle bells": six E5s.
  const chorus = steps.slice(16 * 8).flat().filter((event) => event.voice === 'lead');
  assert.deepEqual(chorus.slice(0, 6).map((event) => event.midi), [76, 76, 76, 76, 76, 76]);
  assert.equal(steps.flat().filter((event) => event.voice === 'hat').length, 32 * 8, 'sleigh bells on every eighth');
});

// --- Breaks between chronicles -----------------------------------------------------------
const chronicle1 = () => m.createInitialState('2026-11-26'); // Chronicle 1: 26/11 - 25/12

check('the option is off by default; a picked start must be 1 to 31 days after the end', () => {
  const state = chronicle1();
  assert.equal(state.chooseNextStart, undefined);
  assert.deepEqual(m.nextStartRange('2026-12-25'), { min: '2026-12-26', max: '2027-01-25' });
  assert.equal(m.setNextStartOnState(state, true, '2026-12-25'), 'chronicle.error.nextStart');
  assert.equal(m.setNextStartOnState(state, true, '2027-01-26'), 'chronicle.error.nextStart');
  const on = m.setNextStartOnState(state, true, '2026-12-29');
  assert.deepEqual(on.nextChronicleStart, { after: 1, date: '2026-12-29' });
  assert.equal(m.pickedNextStart(on), '2026-12-29');
  const off = m.setNextStartOnState(on, false);
  assert.equal(off.chooseNextStart, false);
  assert.equal(m.pickedNextStart(off), null, 'kept but ignored while off');
  assert.equal(m.setNextStartOnState(state, true).chooseNextStart, true, 'on without a date: the day after');
});

check('a new end date keeps the picked next start: as is if it still fits, else moved with the end', () => {
  const picked = m.setNextStartOnState(chronicle1(), true, '2027-01-02'); // a 7-day break: 26/12 - 1/1
  const earlier = m.setEndDateOnState(picked, '2026-12-28');
  assert.equal(earlier.chronicle.endDate, '2026-12-28');
  assert.equal(earlier.chronicle.endsAtMs, m.endOfDayMs('2026-12-28'));
  assert.equal(m.pickedNextStart(earlier), '2027-01-02', 'still fits: kept');
  const later = m.setEndDateOnState(picked, '2027-01-05');
  assert.equal(m.pickedNextStart(later), '2027-01-13', 'past the new end: moved 11 days with it, still a 7-day break');
  assert.equal(m.advanceDays(later, '2027-01-06').chronicle.startDate, '2027-01-13');
  const shorter = m.setEndDateOnState(m.setNextStartOnState(chronicle1(), true, '2027-01-20'), '2026-12-15');
  assert.equal(m.pickedNextStart(shorter), '2027-01-10', 'more than 31 days after the new end: moved back with it');
  // No pick, or a pick for another chronicle: only the end changes.
  assert.equal(m.setEndDateOnState(chronicle1(), '2027-01-05').nextChronicleStart, undefined);
  const stale = { ...chronicle1(), nextChronicleStart: { after: 7, date: '2026-12-29' } };
  assert.deepEqual(m.setEndDateOnState(stale, '2027-01-05').nextChronicleStart, stale.nextChronicleStart);
  assert.match(source('src/context/GameContext.tsx'), /setEndDateOnState\(current, date\)/);
  assert.match(source('src/components/settings/SettingsView.tsx'), /const picked = pickedNextStart\(state\) \?\? ''/, 'Settings shows the date the game will use');
});

check('rollover starts the next chronicle on the picked date; the days between are a break', () => {
  const picked = m.setNextStartOnState(chronicle1(), true, '2026-12-29');
  const rolled = m.advanceDays(picked, '2026-12-26');
  assert.equal(rolled.chronicle.id, 2);
  assert.equal(rolled.chronicle.startDate, '2026-12-29');
  assert.equal(rolled.chronicle.endDate, '2027-01-28', 'one month as usual');
  assert.equal(rolled.prizeHistory[0].chronicleId, 1);
  assert.equal(m.onBreak(rolled, '2026-12-26'), true);
  assert.equal(m.onBreak(rolled, '2026-12-29'), false);
  assert.deepEqual(m.breakRanges(rolled), [{ from: '2026-12-26', to: '2026-12-28' }]);
  // The option stays on; a date for an older chronicle is ignored next time.
  assert.equal(rolled.chooseNextStart, true);
  assert.equal(m.pickedNextStart(rolled), null);
});

check('without a usable pick the next chronicle starts the day after', () => {
  const stale = { ...chronicle1(), chooseNextStart: true, nextChronicleStart: { after: 7, date: '2026-12-29' } };
  assert.equal(m.advanceDays(stale, '2026-12-26').chronicle.startDate, '2026-12-26');
  const off = { ...chronicle1(), chooseNextStart: false, nextChronicleStart: { after: 1, date: '2026-12-29' } };
  assert.equal(m.advanceDays(off, '2026-12-26').chronicle.startDate, '2026-12-26');
});

check('chronicles nobody played in are skipped after the break, and are not breaks', () => {
  const picked = m.setNextStartOnState(chronicle1(), true, '2026-12-29');
  const late = m.advanceDays(picked, '2027-03-10');
  assert.equal(late.chronicle.startDate, '2027-02-28', 'the picked one (29/12 - 28/1), then 29/1 - 27/2, then this one');
  assert.equal(late.chronicle.id, 4);
  assert.deepEqual(m.breakRanges(late), [], 'the result is chronicle 1, the running one is 4');
});

check('older breaks are found in the history', () => {
  const state = {
    ...chronicle1(),
    chronicle: { id: 3, startDate: '2027-02-05', endDate: '2027-03-04', endsAtMs: 0 },
    prizeHistory: [
      { chronicleId: 2, startDate: '2027-01-01', endDate: '2027-01-31' },
      { chronicleId: 1, startDate: '2026-11-26', endDate: '2026-12-25' },
    ],
  };
  assert.deepEqual(m.breakRanges(state), [
    { from: '2027-02-01', to: '2027-02-04' },
    { from: '2026-12-26', to: '2026-12-31' },
  ]);
  assert.equal(m.breakFreezes(state).length, (4 + 6) * 2, 'every break day, for both players');
});

check('moderators can move the start during a break: from tomorrow up to 31 days after the last end', () => {
  const rolled = m.advanceDays(m.setNextStartOnState(chronicle1(), true, '2026-12-29'), '2026-12-26');
  const moved = m.moveBreakStartOnState(rolled, '2027-01-02', '2026-12-26');
  assert.equal(moved.chronicle.startDate, '2027-01-02');
  assert.equal(moved.chronicle.endDate, '2027-02-01');
  assert.equal(moved.chronicle.id, 2);
  assert.equal(m.moveBreakStartOnState(rolled, '2026-12-27', '2026-12-26').chronicle.startDate, '2026-12-27', 'tomorrow');
  assert.equal(m.moveBreakStartOnState(rolled, '2026-12-26', '2026-12-26'), 'chronicle.error.nextStart', 'not today');
  assert.equal(m.moveBreakStartOnState(rolled, '2027-01-26', '2026-12-26'), 'chronicle.error.nextStart', 'too far');
  assert.equal(m.moveBreakStartOnState(chronicle1(), '2026-12-29', '2026-12-10'), 'chronicle.error.noBreak');
});

check('moving the start during a break keeps an end date a moderator set, if it still comes after the new start', () => {
  const rolled = m.advanceDays(m.setNextStartOnState(chronicle1(), true, '2026-12-29'), '2026-12-26');
  const custom = m.setEndDateOnState(rolled, '2027-01-31');
  const moved = m.moveBreakStartOnState(custom, '2027-01-03', '2026-12-26');
  assert.equal(moved.chronicle.startDate, '2027-01-03');
  assert.equal(moved.chronicle.endDate, '2027-01-31', 'custom end kept');
  assert.equal(moved.chronicle.endsAtMs, custom.chronicle.endsAtMs);
  const early = m.setEndDateOnState(rolled, '2026-12-31');
  assert.equal(m.moveBreakStartOnState(early, '2027-01-03', '2026-12-26').chronicle.endDate, '2027-02-02', 'before the new start: one month');
});

check('during a break no start is set two chronicles ahead: only the upcoming one moves', () => {
  const rolled = m.advanceDays(m.setNextStartOnState(chronicle1(), true, '2026-12-29'), '2026-12-26');
  assert.equal(m.setNextStartOnState(rolled, true, '2027-02-05', '2026-12-26'), 'chronicle.error.duringBreak');
  assert.equal(m.setNextStartOnState(rolled, false, undefined, '2026-12-26'), 'chronicle.error.duringBreak');
  // Once the chronicle has started, the option is back.
  assert.equal(m.setNextStartOnState(rolled, true, '2027-02-05', '2026-12-29').nextChronicleStart.after, 2);
  assert.equal(m.translations.vi['chronicle.error.duringBreak'].length > 0, true);
});

check('streaks are kept across a break without spending a Streak Freeze', () => {
  const picked = m.setNextStartOnState(chronicle1(), true, '2026-12-29');
  const played = { ...picked, logs: ['2026-12-23', '2026-12-24', '2026-12-25'].map((date) => log(date, 'husband')) };
  const rolled = m.advanceDays(played, '2026-12-29');
  assert.deepEqual(rolled.freezes, [], 'no freeze on break days');
  const index = m.buildStreakIndex(rolled.logs, undefined, m.streakFreezes(rolled));
  assert.equal(m.streakIfCompletedOn(index, 'beds', 'husband', '2026-12-29'), 4, 'the break bridges it');
  const without = m.buildStreakIndex(rolled.logs, undefined, rolled.freezes);
  assert.equal(m.streakIfCompletedOn(without, 'beds', 'husband', '2026-12-29'), 1);
  // Day 1 with nothing done: a real freeze keeps the streak, as on any chronicle day.
  const dayTwo = m.advanceDays(rolled, '2026-12-30');
  assert.deepEqual(dayTwo.freezes, [{ characterId: 'husband', date: '2026-12-29' }]);
});

check('during a break the daily ticket and a heart give no XP (the ticket still comes)', () => {
  const rolled = m.advanceDays(m.setNextStartOnState(chronicle1(), true, '2026-12-29'), '2026-12-26');
  const ticket = m.claimDailyTicketOnState(rolled, 'husband', '2026-12-26', 1);
  assert.equal(ticket.characters.husband.tickets, rolled.characters.husband.tickets + 1);
  assert.equal(ticket.characters.husband.xp, rolled.characters.husband.xp);
  assert.equal(ticket.events.length, rolled.events.length, 'no XP event');
  const heart = m.sendHeartOnState(rolled, 'wife', '2026-12-26', 1);
  assert.equal(heart.characters.husband.tickets, rolled.characters.husband.tickets + 1);
  assert.equal(heart.characters.wife.xp, rolled.characters.wife.xp);
  // Back on Day 1, XP again.
  assert.ok(m.claimDailyTicketOnState(rolled, 'wife', '2026-12-29', 1).characters.wife.xp > rolled.characters.wife.xp);
});

check('break settings and Hero Pairs bests are saved and loaded', () => {
  const picked = m.setNextStartOnState(chronicle1(), true, '2026-12-29');
  const played = m.saveHeroPairsOnState(picked, 'wife', 41_234, 11, 5);
  const patch = m.householdPatch(chronicle1(), played);
  assert.ok('settings.chooseNextStart' in patch && 'settings.nextChronicleStart' in patch && 'game.heroPairs' in patch);
  const doc = JSON.parse(JSON.stringify(m.toHouseholdSections(played)));
  assert.equal(doc.settings.chooseNextStart, true);
  const back = m.fromHouseholdDoc(doc, '2026-12-10', false);
  assert.equal(back.chooseNextStart, true);
  assert.deepEqual(back.nextChronicleStart, { after: 1, date: '2026-12-29' });
  assert.deepEqual(back.heroPairs, { wife: { bestMs: 41_234, moves: 11, at: 5 } });
  // Malformed data is dropped.
  const bad = m.fromHouseholdDoc({ ...doc, settings: { ...doc.settings, nextChronicleStart: { after: 'x', date: 'soon' } }, game: { ...doc.game, heroPairs: { wife: { bestMs: -1 } } } }, '2026-12-10', false);
  assert.equal(bad.nextChronicleStart, undefined);
  assert.equal(bad.heroPairs, undefined);
});

check('demo: "Try a break" starts a 3-day break, "End the break now" starts the new chronicle today', () => {
  const today = '2026-12-10';
  const broken = m.breakDemoChronicle(m.createInitialState('2026-11-01'), today);
  assert.equal(m.onBreak(broken, today), true);
  assert.equal(broken.chronicle.startDate, m.addDays(today, m.DEMO_BREAK_DAYS));
  assert.equal(broken.prizeHistory[0].chronicleId, broken.chronicle.id - 1);
  const ended = m.endDemoBreak(broken, today);
  assert.equal(ended.chronicle.startDate, today);
  assert.equal(ended.chronicle.id, broken.chronicle.id);
  assert.equal(m.onBreak(ended, today), false);
  assert.equal(m.endDemoBreak(ended, today), 'chronicle.error.noBreak');
});

// --- Hero Pairs ------------------------------------------------------------------------------
check('Hero Pairs: 8 heroes from all 36 avatars, each card twice, with different main colours', () => {
  assert.equal(m.PAIRS_HEROES.length, m.AVATARS.husband.length + m.AVATARS.wife.length);
  for (let seed = 1; seed <= 50; seed += 1) {
    let value = seed;
    const random = () => ((value = (value * 16807) % 2147483647) / 2147483647);
    const { heroes, deck } = m.heroDeck(random);
    assert.equal(heroes.length, 8);
    assert.equal(new Set(heroes.map((hero) => `${hero.characterId}:${hero.avatar}`)).size, 8, 'no hero twice');
    assert.equal(new Set(heroes.map(m.mainColour)).size, 8, 'told apart by colour');
    assert.equal(deck.length, 16);
    for (let pair = 0; pair < 8; pair += 1) assert.equal(deck.filter((item) => item === pair).length, 2);
  }
  // Ranger and Courier exist for both characters, with different art: they're different heroes.
  assert.ok(m.PAIRS_HEROES.some((hero) => hero.characterId === 'husband' && hero.avatar === 'ranger'));
  assert.ok(m.PAIRS_HEROES.some((hero) => hero.characterId === 'wife' && hero.avatar === 'ranger'));
  assert.ok(['red', 'white'].includes(m.mainColour({ characterId: 'husband', avatar: 'toymaker' })), 'Santa: red or white');
  // Shades are grouped: every hero's main colour is a family, never a single palette shade.
  const families = ['brown', 'red', 'white', 'green', 'blue', 'purple', 'yellow', 'orange', 'pink'];
  for (const hero of m.PAIRS_HEROES) assert.ok(families.includes(m.mainColour(hero)), `${hero.characterId}:${hero.avatar}`);
});

check('Hero Pairs: only a better game is saved (faster, or as fast in fewer moves)', () => {
  assert.match(source('src/components/dashboard/HeroPairsModal.tsx'), /if \(newBest\) playLevelUpSFX\(\);\s*else playTaskCompleteSFX\(\);/, 'the fanfare is for a new record only');
  assert.match(source('src/context/GameContext.tsx'), /saveHeroPairsOnState\(stateRef\.current, myCharacter, ms, moves, now\) === stateRef\.current\) return OK;/, 'not a record: no write');
  const state = m.createInitialState('2026-12-10');
  const first = m.saveHeroPairsOnState(state, 'husband', 60_000, 14, 1);
  assert.deepEqual(first.heroPairs.husband, { bestMs: 60_000, moves: 14, at: 1 });
  assert.equal(m.saveHeroPairsOnState(first, 'husband', 61_000, 9, 2), first, 'slower');
  assert.equal(m.saveHeroPairsOnState(first, 'husband', 60_000, 14, 2), first, 'not better');
  assert.equal(m.saveHeroPairsOnState(first, 'husband', 60_000, 12, 3).heroPairs.husband.moves, 12, 'as fast, fewer moves');
  assert.equal(m.saveHeroPairsOnState(first, 'husband', 30_000, 7, 4), first, 'fewer moves than pairs is impossible');
  assert.equal(m.saveHeroPairsOnState(first, 'wife', 90_000, 10, 4).heroPairs.husband.bestMs, 60_000, 'each player their own');
  assert.equal(m.formatMatchTime(42_900), '0:42');
  assert.equal(m.formatMatchTime(65_000), '1:05');
});

// --- Notifications during a break ----------------------------------------------------------
check('no quest reminders during a break; the new chronicle is announced on its picked start', () => {
  const household = {
    memberIds: ['a'],
    members: {},
    chronicle: { id: 3, startDate: '2026-11-26', endDate: '2026-12-25' },
    settings: { chooseNextStart: true, nextChronicleStart: { after: 3, date: '2026-12-29' } },
    game: { characters: { husband: {}, wife: {} }, logs: [] },
  };
  const due = (date, hour) => m.reminders.dueReminder(household, 'husband', {}, { date, hour });
  assert.equal(m.reminders.nextChronicleStart(household), '2026-12-29');
  assert.equal(due('2026-12-27', m.reminders.EVENING_HOUR), null, 'break: no evening reminder');
  assert.equal(due('2026-12-26', m.reminders.MORNING_HOUR), null, 'not the day after any more');
  assert.deepEqual(due('2026-12-29', m.reminders.MORNING_HOUR), { kind: 'newChronicle', key: '4' });
  assert.deepEqual(due('2026-12-29', m.reminders.EVENING_HOUR), { kind: 'evening', key: '2026-12-29' });
  // Already rolled over into the later start: still a break before it.
  const rolled = { ...household, chronicle: { id: 4, startDate: '2026-12-29', endDate: '2027-01-28' } };
  assert.equal(m.reminders.onBreakOn(rolled, '2026-12-27'), true);
  assert.equal(m.reminders.dueReminder(rolled, 'husband', {}, { date: '2026-12-27', hour: m.reminders.EVENING_HOUR }), null);
  // Without the option, as before.
  const plain = { ...household, settings: undefined };
  assert.deepEqual(m.reminders.dueReminder(plain, 'husband', {}, { date: '2026-12-26', hour: m.reminders.MORNING_HOUR }), { kind: 'newChronicle', key: '4' });
  // A malformed date is ignored, as in the app (`pickedNextStart`): the day after, and reminders as usual.
  for (const date of ['2026-12-3', '2026-12-29T00:00', 'soon']) {
    const bad = { ...household, settings: { chooseNextStart: true, nextChronicleStart: { after: 3, date } } };
    assert.equal(m.reminders.nextChronicleStart(bad), '2026-12-26', date);
    assert.equal(m.pickedNextStart({ ...m.createInitialState('2026-11-26'), chooseNextStart: true, nextChronicleStart: { after: 1, date } }), null, date);
  }
});

check('the break and the trial are written up in both languages', () => {
  for (const key of ['break.title', 'break.hint', 'break.error.closed', 'chronicle.chooseNext', 'pairs.title', 'trial.badge', 'trial.christmas.banner', 'trial.christmas.over']) {
    assert.ok(m.translations.en[key] && m.translations.vi[key], key);
  }
  assert.match(source('docs/updates/UPDATE_v1.10.0.md'), /Christmas Trial \(16–25\/12\)/);
  // Reviewed wording (v1.10.0): the Break card invites a mini-game, buttons say just enough.
  assert.match(m.translations.en['break.hint'], /Play a mini-game while you're waiting/);
  assert.equal(m.translations.en['pairs.play'], 'Play');
  assert.equal(m.translations.en['break.previousResults'], 'See previous Chronicle results');
  assert.equal(m.translations.vi['break.previousResults'], 'Xem kết quả Mùa trước');
  assert.equal(m.translations.en['break.ticket'], undefined, 'no ticket button on the Break card');
});

check('device storage never throws: unavailable storage reads as empty and skips writes (cleanup v1.10.0)', () => {
  const real = globalThis.localStorage;
  try {
    // No storage at all (as in Node, or blocked in a browser): reads are null, writes report false, nothing throws.
    delete globalThis.localStorage;
    assert.equal(m.readStorage('k'), null);
    assert.equal(m.writeStorage('k', 'v'), false);
    m.removeStorage('k');
    assert.equal(m.readJson('k'), null);
    // Working storage: values round-trip, and broken JSON reads as missing.
    const store = new Map();
    globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
    assert.equal(m.writeStorage('k', 'v'), true);
    assert.equal(m.readStorage('k'), 'v');
    m.writeStorage('j', JSON.stringify({ a: 1 }));
    assert.deepEqual(m.readJson('j'), { a: 1 });
    m.writeStorage('bad', '{nope');
    assert.equal(m.readJson('bad'), null);
    m.removeStorage('k');
    assert.equal(m.readStorage('k'), null);
    // Full storage: the write fails quietly.
    globalThis.localStorage.setItem = () => { throw new Error('QuotaExceededError'); };
    assert.equal(m.writeStorage('x', 'y'), false);
  } finally {
    if (real === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = real;
  }
  // Only the two readers that guard more than storage keep their own try (the demo loader also parses the game; What's New
  // also lists every key).
  const direct = ['src/context/GameContext.tsx', 'src/utils/seenVersion.ts'];
  for (const file of ['src/hooks/useTheme.ts', 'src/utils/push.ts', 'src/utils/invite.ts', 'src/context/AudioContext.tsx', 'src/components/chronicle/StartupNotices.tsx']) {
    assert.doesNotMatch(source(file), /localStorage\./, file);
  }
  for (const file of direct) assert.match(source(file), /localStorage\./, file);
});

check('the security policy lets the service worker fetch the fonts it caches (a worker fetch is a connection)', () => {
  const headers = JSON.parse(source('vercel.json')).headers.find((rule) => rule.source === '/(.*)').headers;
  const csp = headers.find((header) => header.key === 'Content-Security-Policy-Report-Only').value;
  const connect = csp.split(';').map((part) => part.trim()).find((part) => part.startsWith('connect-src')).split(/\s+/);
  assert.match(source('vite.config.ts'), /fonts\\.\(googleapis\|gstatic\)/, 'the service worker caches Google Fonts');
  assert.ok(connect.includes('https://*.googleapis.com'), 'fonts.googleapis.com (the stylesheets)');
  assert.ok(connect.includes('https://fonts.gstatic.com'), 'fonts.gstatic.com (the font files)');
  assert.match(headers.find((header) => header.key === 'Permissions-Policy').value, /^camera=\(\), microphone=\(\), geolocation=\(\), payment=\(\)$/);
});

check("version and What's New are 1.10.0", () => {
  assert.equal(m.APP_VERSION, '1.10.0');
  assert.equal(JSON.parse(source('package.json')).version, '1.10.0');
  const lock = JSON.parse(source('package-lock.json'));
  assert.equal(lock.version, '1.10.0');
  assert.equal(lock.packages[''].version, '1.10.0');
  const release = m.PATCH_NOTES[0];
  assert.equal(release.version, '1.10.0');
  assert.equal(release.date, '2026-12-09');
  for (const section of Object.values(release.notes)) assert.equal(section.en.length, section.vi.length);
  // The Christmas music and Hero Pairs are surprises for players to find, so What's New doesn't mention them.
  const notes = Object.values(release.notes).flatMap((section) => [...section.en, ...section.vi]).join('\n');
  assert.doesNotMatch(notes, /music|nhạc|Jingle|Merry Christmas|Hero Pairs|Ghép cặp|mini-game|trò chơi/i);
  assert.match(source('CHANGELOG.md'), /## \[1\.10\.0\] - 2026-12-09\r?\n\r?\nSpec: \[UPDATE_v1\.10\.0\.md\]/);
});

console.log(`\n${passed} checks passed`);
