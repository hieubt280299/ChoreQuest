import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import * as m from './.build/logic.mjs';

// v1.10.1: Gold Interest in the Calendar's day log, a learned Gold Interest that always starts the next day, and a skill
// description that says late quests don't count. Named v1_10_1, not v1101: `npm test -- v110` matches by substring.
let passed = 0;
const check = (label, fn) => { fn(); passed += 1; console.log('ok -', label); };
const source = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const D1 = '2026-12-10';
const D2 = '2026-12-11';
const D3 = '2026-12-12';
const SETTLE = { update: (state) => state };
const withChar = (state, id, extra) => ({ ...state, characters: { ...state.characters, [id]: { ...state.characters[id], ...extra } } });
/** What a save and the next snapshot do to a state: Firestore's JSON, then the app's parse (not settled). */
const roundTrip = (state) => m.fromHouseholdDoc(JSON.parse(JSON.stringify(m.toHouseholdSections(state))), undefined, false);
const xpForLevel = (level) => m.XP_CURVE.slice(0, level - 1).reduce((sum, cost) => sum + cost, 0);
let n = 0;
const questOp = (date, by, xp, gold) => ({
  id: `quest-${n++}`,
  update: (current) => {
    const split = { husband: { xp: 0, gold: 0 }, wife: { xp: 0, gold: 0 }, [by]: { xp, gold } };
    const { characters } = m.grantRewards(current.characters, split);
    const log = {
      id: `l${n}`, taskId: 'beds', date, completedBy: by, timestamp: Date.parse(`${date}T20:00:00`),
      xpAwarded: { husband: split.husband.xp, wife: split.wife.xp }, goldAwarded: { husband: split.husband.gold, wife: split.wife.gold },
      baseXp: xp, baseGold: gold, category: 'general', group: 'quick',
    };
    return { ...current, characters, logs: [log, ...current.logs] };
  },
});
const skillOp = (change) => ({ id: `skill-${n++}`, update: (current) => change(current) ?? 'skills.noPoints' });
const household = (husband) => {
  const s = m.createInitialState(D1);
  return withChar({ ...s, chronicle: { ...s.chronicle, id: 3, startDate: '2026-11-26', endDate: '2026-12-25' } }, 'husband', husband);
};
const interestOn = (state, id, date) => state.events.find((event) => event.type === 'interest' && event.characterId === id && event.date === date);

// --- Level up, upgrade Gold Interest, next day ----------------------------------------
check('a quest that levels up, then an upgraded Gold Interest: the next day pays at the new rate and cap', () => {
  let s = household({
    xp: xpForLevel(10) - 5, gold: 1300, ticketLevel: 9, interestOn: D1,
    skills: [{ skillId: 'gold-interest', level: 3 }, { skillId: 'zen-housekeeper', level: 2 }, { skillId: 'gold-doubler', level: 3 }, { skillId: 'quick-hands', level: 1 }],
  });
  s = roundTrip(m.applyOp(s, questOp(D1, 'husband', 10, 20), D1).state);
  assert.equal(m.getLevelFromXp(s.characters.husband.xp), 10, 'leveled up');
  s = roundTrip(m.applyOp(s, skillOp((current) => m.upgradeSkillOnState(current, 'husband', 'gold-interest')), D1).state);
  assert.equal(m.skillLevel(s.characters.husband, 'gold-interest'), 4);
  assert.equal(s.characters.husband.interestOn, D1, 'an upgrade keeps the marker');
  const before = s.characters.husband.gold;
  s = roundTrip(m.applyOp(s, SETTLE, D2).state);
  assert.equal(interestOn(s, 'husband', D2)?.gold, 36, "4% of 1,370 is 55: level 4's cap of 36, not level 3's 28");
  assert.equal(s.characters.husband.gold, before + 36);
});

check('no on-time quest the day before, no interest (the rule, upgrade or not)', () => {
  let s = household({ xp: xpForLevel(10) + 50, gold: 1300, interestOn: D1, skills: [{ skillId: 'gold-interest', level: 3 }] });
  s = roundTrip(m.applyOp(s, skillOp((current) => m.upgradeSkillOnState(current, 'husband', 'gold-interest')), D1).state);
  s = roundTrip(m.applyOp(s, SETTLE, D2).state);
  assert.equal(interestOn(s, 'husband', D2), undefined);
  assert.equal(s.characters.husband.interestOn, D2, 'the day is settled');
});

// --- Learning Gold Interest -------------------------------------------------------------
check('Gold Interest learned late at night starts the next day, even if its save lands after midnight', () => {
  let s = household({ xp: xpForLevel(2), gold: 600, skills: [] });
  s = roundTrip(m.applyOp(s, questOp(D1, 'husband', 5, 10), D1).state);
  // Learned on D1 at 23:59; the transaction runs again at 00:00:05 (a retry): the day it was learned stays D1.
  const learn = skillOp((current) => m.learnSkillOnState(current, 'husband', 'gold-interest', D1));
  s = roundTrip(m.applyOp(s, learn, D1).state);
  assert.equal(s.characters.husband.interestOn, D1);
  s = roundTrip(m.applyOp(s, SETTLE, D2).state);
  assert.equal(interestOn(s, 'husband', D2)?.gold, 6, "1% of the day's 610 gold");
});

check('learning and upgrading refuse what the rules refuse', () => {
  const s = household({ xp: xpForLevel(3), skills: [{ skillId: 'gold-interest', level: 1 }] });
  assert.equal(m.learnSkillOnState(s, 'husband', 'gold-interest', D1), null, 'already learned');
  assert.equal(m.learnSkillOnState(s, 'husband', 'no-such-skill', D1), null, 'unknown skill');
  const full = withChar(s, 'husband', { skills: [{ skillId: 'gold-interest', level: 3 }] });
  assert.equal(m.learnSkillOnState(full, 'husband', 'gold-doubler', D1), null, 'no point left');
  assert.equal(m.upgradeSkillOnState(full, 'husband', 'gold-interest'), null, 'no point left');
  const maxed = withChar(s, 'husband', { xp: xpForLevel(10), skills: [{ skillId: 'gold-interest', level: 4 }] });
  assert.equal(m.upgradeSkillOnState(maxed, 'husband', 'gold-interest'), null, 'maxed');
  assert.equal(m.upgradeSkillOnState(s, 'husband', 'gold-doubler'), null, 'not learned');
  const learned = m.learnSkillOnState(s, 'husband', 'gold-doubler', D1);
  assert.deepEqual(learned.characters.husband.skills.at(-1), { skillId: 'gold-doubler', level: 1 });
  assert.equal(learned.characters.husband.interestOn, undefined, 'only Gold Interest sets the marker');
  assert.equal(m.learnSkillOnState(s, 'husband', 'gold-doubler', D3).characters.wife, s.characters.wife, 'the spouse is untouched');
});

check('the app fixes the learning day before the op is built, and uses the shared helpers', () => {
  const context = source('src/context/GameContext.tsx');
  assert.match(context, /const learnedOn = localDateKey\(\);\s*return changeSkill\(characterId, \(current\) => learnSkillOnState\(current, characterId, skillId, learnedOn\)\);/);
  assert.match(context, /upgradeSkill: \(characterId, skillId\) => changeSkill\(characterId, \(current\) => upgradeSkillOnState\(current, characterId, skillId\)\)/);
  assert.doesNotMatch(context, /interestOn: localDateKey\(\)/);
});

// --- Calendar ---------------------------------------------------------------------------
check('the day log lists Gold Interest as its own entry, at the start of the day', () => {
  const dayLog = source('src/components/calendar/DayLog.tsx');
  assert.match(dayLog, /\| \{ kind: 'interest'; interest: InterestEvent \}/);
  assert.match(dayLog, /event\.type === 'interest' && event\.characterId === id && event\.gold > 0/);
  assert.match(dayLog, /if \(entry\.kind === 'interest'\) \{/);
  assert.match(dayLog, /\{t\('skill\.goldInterest\.name'\)\}/);
  // A day with only interest is still a rest day, and still shows its note under the interest.
  assert.match(dayLog, /if \(date < today && activity\.length === 0\) tags\.push\(\{ key: 'calendar\.tag\.rest'/);
  assert.match(dayLog, /\{activity\.length === 0 && \(/);
  // Interest events are stamped at the day's local midnight, so they sort first.
  const s = withChar(household({ skills: [{ skillId: 'gold-interest', level: 1 }], gold: 500, interestOn: D1 }), 'husband', {});
  const paid = m.applyDailyInterest({ ...s, logs: [questOp(D1, 'husband', 1, 1).update(s).logs[0]] }, D2);
  assert.equal(interestOn(paid, 'husband', D2).timestamp, m.parseDateKey(D2).getTime());
});

check('the Gold Interest description says only on-time quests count, in both languages', () => {
  assert.match(m.translations.en['skill.goldInterest.desc'], /a quest on time/);
  assert.match(m.translations.en['skill.goldInterest.desc'], /done late don't count/);
  assert.match(m.translations.vi['skill.goldInterest.desc'], /nhiệm vụ đúng hạn/);
  assert.match(m.translations.vi['skill.goldInterest.desc'], /làm trễ không được tính/);
  for (const lang of ['en', 'vi']) {
    for (const slot of ['{{values}}', '{{cap}}']) assert.ok(m.translations[lang]['skill.goldInterest.desc'].includes(slot), `${lang} ${slot}`);
  }
});

// --- Release ------------------------------------------------------------------------------
check("version and What's New are 1.10.1", () => {
  assert.equal(m.APP_VERSION, '1.10.1');
  assert.equal(JSON.parse(source('package.json')).version, '1.10.1');
  const lock = JSON.parse(source('package-lock.json'));
  assert.equal(lock.version, '1.10.1');
  assert.equal(lock.packages[''].version, '1.10.1');
  const release = m.PATCH_NOTES[0];
  assert.equal(release.version, '1.10.1');
  assert.match(release.date, /^\d{4}-\d{2}-\d{2}$/);
  assert.ok(release.date > '2026-12-09', 'a patch ships at least a day after 1.10.0');
  for (const section of Object.values(release.notes)) assert.equal(section.en.length, section.vi.length);
  assert.match(source('CHANGELOG.md'), /## \[1\.10\.1\] - \d{4}-\d{2}-\d{2}\r?\n\r?\nSpec: \[UPDATE_v1\.10\.1\.md\]/);
  assert.ok(existsSync(new URL('../docs/updates/UPDATE_v1.10.1.md', import.meta.url)));
});

console.log(`\n${passed} checks passed`);
