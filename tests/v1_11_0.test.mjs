import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as m from './.build/logic.mjs';

// v1.11.0 "Boss Raid": the Weekly Boss Raid, shared reward cards, Streak Shields, Weekday Warrior and Weekend Hero, and
// a skill rebalance. Named v1_11_0, not v1110: `npm test -- v111` matches file names by substring.
let passed = 0;
const check = (label, fn) => { fn(); passed += 1; console.log('ok -', label); };
const source = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

let n = 0;
/** A quest log; `extra` overrides (baseXp, category, group, lucky, late, timestamp…). */
const log = (date, by, extra = {}) => {
  n += 1;
  return {
    id: `l${n}`, taskId: extra.taskId ?? `t${n}`, date, completedBy: by, timestamp: Date.parse(`${date}T10:00:00`) + n * 1000,
    xpAwarded: { husband: 0, wife: 0 }, goldAwarded: { husband: 0, wife: 0 }, baseXp: 100, baseGold: 10, category: 'general', group: 'main', ...extra,
  };
};
const WEEK = '2026-12-28'; // a Monday (the first boss week)
const day = (offset) => m.addDays(WEEK, offset);
/** A game whose first chronicle started on 2026-12-01 (it runs to 2026-12-31), with these logs and boss weeks. */
const game = (logs = [], raids = [], extra = {}) => ({ ...m.createInitialState('2026-12-01'), logs, raids, ...extra });
const raid = (boss, maxHp = 1000, extra = {}) => ({ week: WEEK, boss, level: 1, maxHp, ...extra });
const close = (actual, expected, label) => assert.ok(Math.abs(actual - expected) < 1e-6, `${label}: ${actual} vs ${expected}`);

// --- Schedule ----------------------------------------------------------------------------------------------------
check('boss weeks run Monday to Sunday', () => {
  assert.equal(m.weekStart('2026-12-28'), WEEK);
  assert.equal(m.weekStart('2027-01-03'), WEEK, 'Sunday belongs to the week before');
  assert.equal(m.weekStart('2027-01-04'), '2027-01-04');
});

check('rotation: Dust Dragon → Twins → Ogre → Goblin; in winter the Snow Golem joins at the front', () => {
  assert.equal(m.nextBossAfter(null, '2026-12-28'), 'golem', 'winter starts with the Golem');
  assert.equal(m.nextBossAfter(null, '2027-03-01'), 'dragon');
  assert.equal(m.nextBossAfter('golem', '2027-01-04'), 'dragon');
  assert.equal(m.nextBossAfter('dragon', '2027-01-11'), 'twins');
  assert.equal(m.nextBossAfter('twins', '2027-01-18'), 'ogre');
  assert.equal(m.nextBossAfter('ogre', '2027-01-25'), 'goblin');
  assert.equal(m.nextBossAfter('goblin', '2027-02-01'), 'golem', 'February is winter');
  assert.equal(m.nextBossAfter('goblin', '2027-03-01'), 'dragon', 'no Golem in March');
  assert.equal(m.nextBossAfter('goblin', '2027-11-29'), 'dragon', 'a week starting in November is not winter');
});

check('the first boss: the Snow Golem on 2026-12-28 at level 1; a newer household on the first Monday after it began', () => {
  const settled = m.advanceDays(game(), '2026-12-28');
  assert.equal(settled.raids.length, 1);
  assert.deepEqual({ ...settled.raids[0], maxHp: undefined }, { week: WEEK, boss: 'golem', level: 1, maxHp: undefined });
  assert.equal(m.advanceDays(game(), '2026-12-27').raids.length, 0, 'nothing before');
  assert.equal(m.firstBossWeek(m.createInitialState('2027-03-03')), '2027-03-08');
  assert.equal(m.firstBossWeek(m.createInitialState('2027-03-08')), '2027-03-15', 'the first Monday after, not the day it began');
});

check('beaten: the next boss comes one level higher (5 stays 5); escaped: a quiet week, then one level lower', () => {
  assert.equal(m.levelAfter({ level: 2, result: { outcome: 'won' } }), 3);
  assert.equal(m.levelAfter({ level: 5, result: { outcome: 'won' } }), 5);
  assert.equal(m.levelAfter({ level: 3, result: { outcome: 'escaped' } }), 2);
  assert.equal(m.levelAfter({ level: 1, result: { outcome: 'escaped' } }), 1);
  assert.equal(m.levelAfter({ level: 3, result: { outcome: 'left' } }), 3, 'a boss that left keeps the level');
  // An escape: no quests at all for the Golem's week.
  const start = { ...game(), raids: [{ week: WEEK, boss: 'golem', level: 3, maxHp: 500 }] };
  const quiet = m.advanceDays(start, '2027-01-05');
  assert.equal(quiet.raids[1].result.outcome, 'escaped');
  assert.deepEqual(quiet.raids[0], { week: '2027-01-04', rest: true });
  const after = m.advanceDays(quiet, '2027-01-11');
  assert.equal(after.raids[0].boss, 'dragon', 'the order goes on from where it was');
  assert.equal(after.raids[0].level, 2);
});

check('catching up: missed weeks are settled one by one', () => {
  const settled = m.advanceDays(game(), '2027-01-20');
  // Golem (escaped) → quiet week → Dragon (escaped) → quiet week.
  assert.deepEqual(settled.raids.map((item) => [item.week, item.boss ?? 'rest', item.level ?? null, item.result?.outcome ?? null]), [
    ['2027-01-18', 'rest', null, null],
    ['2027-01-11', 'dragon', 1, 'escaped'],
    ['2027-01-04', 'rest', null, null],
    [WEEK, 'golem', 1, 'escaped'],
  ]);
  assert.equal(m.advanceDays(settled, '2027-01-20'), settled, 'settled once');
});

// --- HP --------------------------------------------------------------------------------------------------------------
check('usual week: the average of the last 4 boss weeks, with this boss\'s weakness, Lucky and Both, not its strength', () => {
  assert.equal(m.usualWeek(game(), 'dragon', WEEK), 500, 'no quests yet: 500');
  const logs = [
    log(day(-7), 'wife', { baseXp: 100 }), // week of 12-21: 100
    log(day(-14), 'husband', { baseXp: 100, category: 'cleaning' }), // 12-14: weak ×2 = 200
    log(day(-21), 'both', { baseXp: 100, lucky: true }), // 12-07: ×2 ×1.5 = 300
    log(day(-28), 'wife', { baseXp: 400 }), // 11-30: 400
    log(day(-35), 'wife', { baseXp: 9999 }), // a 5th week back: not counted
  ];
  close(m.usualWeek(game(logs), 'dragon', WEEK), (100 + 200 + 300 + 400) / 4, 'average');
  close(m.usualWeek(game(logs.slice(0, 2)), 'dragon', WEEK), 150, 'weeks before the first quest are skipped');
  const late = [log(day(-7), 'wife', { baseXp: 100 }), log(day(-6), 'wife', { baseXp: 500, late: true })];
  close(m.usualWeek(game(late), 'golem', WEEK), 100, 'late quests don\'t count');
});

check('max HP = round(75% × usual week × factor × level HP), fixed when the boss arrives', () => {
  const state = game([log(day(-7), 'wife', { baseXp: 1000 })]);
  for (const boss of ['golem', 'dragon', 'twins', 'ogre', 'goblin']) {
    m.BOSS_LEVEL_HP.forEach((share, index) => {
      // The log is a General quest: the goblin's weakness, so it counts double there.
      const usual = 1000 * (boss === 'goblin' ? 2 : 1);
      assert.equal(m.bossMaxHp(state, boss, index + 1, WEEK), Math.round(0.75 * usual * m.BOSS_FACTOR[boss] * share), `${boss} L${index + 1}`);
    });
  }
  assert.deepEqual(m.BOSS_FACTOR, { golem: 0.92, dragon: 0.92, twins: 0.7, ogre: 0.72, goblin: 0.64 }, 'the Ogre at 0.72 since only Both quests break its totems');
});

// --- Damage ----------------------------------------------------------------------------------------------------------
check('damage = base XP × 2 on the weakness × 2 Lucky × 1.5 Both; late quests and hearts deal none', () => {
  assert.equal(m.bossDamage({ baseXp: 40, category: 'cleaning', completedBy: 'wife' }, 'dragon'), 80);
  assert.equal(m.bossDamage({ baseXp: 40, category: 'general', lucky: true, completedBy: 'both' }, 'dragon'), 120);
  assert.equal(m.bossDamage({ baseXp: 40, group: 'heavy', completedBy: 'husband' }, 'golem'), 80, 'the Golem is weak to Heavy quests');
  assert.equal(m.bossDamage({ baseXp: 40, category: 'general', completedBy: 'husband' }, 'goblin'), 80, 'Shopping and General');
  const lateLog = log(day(0), 'wife', { late: true });
  const fight = m.bossFight(game([lateLog]), raid('dragon'), day(1));
  assert.equal(fight.hp, 1000);
  assert.equal(fight.hits[lateLog.id], undefined);
  const withHeart = { ...game(), hearts: [{ id: 'h', from: 'wife', to: 'husband', date: day(0), timestamp: 1 }] };
  assert.equal(m.bossFight(withHeart, raid('dragon'), day(1)).hp, 1000);
});

check('a killing blow on a last sliver of HP shows 1 damage, not 0', () => {
  // A last sliver (the Dragon's ward, the Shield totem and the Ogre's heal leave fractions): HP shows rounded up, as 1.
  const first = log(day(0), 'wife', { baseXp: 50 }); // General: the Goblin's weakness, ×2 = 100, straight to it
  const last = log(day(0), 'husband', { baseXp: 50 });
  const fight = m.bossFight(game([first, last]), raid('goblin', 100.4), day(0));
  assert.equal(fight.hits[first.id].damage, 100);
  assert.equal(fight.hits[last.id].damage, 1, 'the sliver shows 1');
  assert.equal(fight.defeated, true);
  // HP shows rounded up and never "-0": a sliver reads 1, a beaten boss 0.
  assert.equal(m.shownHp(0.4), 1);
  assert.ok(Object.is(m.shownHp(0), 0) && Object.is(m.shownHp(-1e-9), 0), 'no negative zero');
  assert.equal(m.shownHp(368), 368);
});

check('hits land day by day, then in time order; an undo heals the boss; a Fix moves the damage', () => {
  const heavy = log(day(1), 'wife', { group: 'heavy', baseXp: 50, timestamp: Date.parse(`${day(1)}T09:00:00`) });
  const plain = log(day(1), 'husband', { baseXp: 100, timestamp: Date.parse(`${day(1)}T08:00:00`) });
  // Tuesday: 2 frost layers; the plain quest lands first (−20%), then the heavy one melts the frost.
  const fight = m.bossFight(game([heavy, plain]), raid('golem'), day(2));
  close(fight.hits[plain.id].damage, 80, 'plain');
  close(fight.hits[heavy.id].damage, 100, 'heavy');
  // A wrong clock can't move a hit to another day: a Tuesday log stamped on Monday still lands on Tuesday.
  const early = log(day(1), 'wife', { baseXp: 100, timestamp: Date.parse(`${day(0)}T01:00:00`) });
  close(m.bossFight(game([early]), raid('golem'), day(2)).hits[early.id].damage, 80, 'Tuesday frost');
  const undone = m.bossFight(game([heavy]), raid('golem'), day(2));
  assert.ok(undone.hp > fight.hp, 'undo heals');
  const fixed = m.bossFight(game([{ ...plain, completedBy: 'wife' }]), raid('golem'), day(2));
  assert.equal(fixed.damageBy.husband, 0);
  assert.ok(fixed.damageBy.wife > 0);
});

// --- Strengths -------------------------------------------------------------------------------------------------------
check('Snow Golem: a frost layer each midnight (max 5), −10% each; a Heavy quest melts them first', () => {
  const logs = [
    log(day(0), 'husband', { baseXp: 100 }), // frost 1: 90
    log(day(1), 'husband', { group: 'heavy', baseXp: 50 }), // frost 2 → melted: 100
    log(day(1), 'wife', { baseXp: 100 }), // frost 0: 100
    log(day(2), 'wife', { baseXp: 100 }), // frost 1: 90
  ];
  const fight = m.bossFight(game(logs), raid('golem'), day(2));
  close(fight.hp, 1000 - 90 - 100 - 100 - 90, 'hp');
  assert.equal(fight.frost, 1);
  assert.equal(m.bossFight(game(), raid('golem'), day(6)).frost, 5, 'up to 5');
});

check('Dust Dragon: the shield faces last week\'s top damage dealer on Monday (tie: the wife), then switches daily', () => {
  assert.equal(m.bossFight(game(), raid('dragon'), day(0)).shieldFaces, 'wife', 'a tie faces the wife');
  const lastWeek = [log(day(-7), 'husband', { baseXp: 300 }), log(day(-6), 'wife', { baseXp: 100 })];
  const mon = log(day(0), 'husband', { baseXp: 100 });
  const tue = log(day(1), 'husband', { baseXp: 100 });
  const both = log(day(1), 'both', { baseXp: 100 });
  const fight = m.bossFight(game([...lastWeek, mon, tue, both]), raid('dragon'), day(1));
  close(fight.hits[mon.id].damage, 50, 'shielded Monday');
  close(fight.hits[tue.id].damage, 125, 'exposed Tuesday');
  // A Both quest counts half for each side: 150 base → 75 × 1.25 (husband, exposed) + 75 × 0.5 (wife, shielded).
  close(fight.hits[both.id].damage, Math.round(75 * 1.25 + 75 * 0.5), 'both');
  assert.equal(fight.shieldFaces, 'wife');
});

check('Mold Slime Twins: hits split, A heals B (Mon/Wed/Fri nights), B shields A (Tue/Thu/Sat), no spill, enrage', () => {
  const half = 200;
  const mon = log(day(0), 'wife', { baseXp: 100 }); // 50 each: A 150, B 150; Monday night: B +40 → 190
  const fight1 = m.bossFight(game([mon]), raid('twins', 400), day(1));
  close(fight1.twins.a, 150, 'A');
  close(fight1.twins.b, 190, 'B healed by 20% of its max');
  assert.equal(fight1.twinShield, true, 'Tuesday: B shields A');
  // Tuesday: A takes −20%. A 400-XP hit kills B (200), A takes 160; the rest is lost.
  const big = log(day(1), 'wife', { baseXp: 400 });
  const enraged = log(day(1), 'husband', { baseXp: 25 }); // A alone: −20% → 20
  const wed = log(day(2), 'wife', { baseXp: 100 }); // Wednesday midnight: A +40; hit 80
  const fight2 = m.bossFight(game([big, enraged, wed]), raid('twins', 400), day(1));
  close(fight2.twins.b, 0, 'B down');
  close(fight2.twins.a, half - 160 - 20, 'A enraged');
  assert.equal(fight2.hits[big.id].damage, 360);
  const fight3 = m.bossFight(game([big, enraged, wed]), raid('twins', 400), day(2));
  // Wednesday: A 20 + 40 (enrage heal) = 60, the 80 hit kills it.
  assert.equal(fight3.defeated, true);
  assert.deepEqual(fight3.lastHit, ['wife']);
  assert.equal(fight3.hits[wed.id].damage, 60);
});

check('Hungry Ogre: a new totem each midnight (max 3); only Both quests break the oldest; Wind seeded', () => {
  assert.equal(m.bossFight(game(), raid('ogre'), day(0)).totems.length, 1);
  const three = m.bossFight(game(), raid('ogre'), day(4)).totems;
  assert.deepEqual([...three].sort(), ['healing', 'shield', 'wind']);
  const before = m.bossFight(game(), raid('ogre'), day(2)).totems;
  const both = log(day(2), 'both', { baseXp: 10 });
  assert.deepEqual(m.bossFight(game([both]), raid('ogre'), day(2)).totems, before.slice(1), 'Both breaks the oldest');
  // Quests done alone never break a totem, however many.
  const solos = Array.from({ length: 12 }, () => log(day(0), 'wife', { baseXp: 1 }));
  assert.equal(m.bossFight(game(solos), raid('ogre'), day(0)).totems.length, 1, 'solo quests leave the totem standing');
  assert.equal(m.SOLO_TOTEM_BREAK, undefined, 'no solo rule');
  // Wind: a miss is picked from the day and the quest, the same on every device.
  const wind = ['2027-01-04', '2027-01-11', '2027-01-18', '2027-01-25', '2027-02-01', '2027-02-08']
    .map((week) => ({ week, totems: m.bossFight(game(), { ...raid('ogre'), week }, week).totems }))
    .find((item) => item.totems[0] === 'wind');
  assert.ok(wind, 'a week whose first totem is Wind');
  for (let index = 0; index < 8; index += 1) {
    const hit = log(wind.week, 'husband', { baseXp: 100 });
    const fight = m.bossFight(game([hit]), { ...raid('ogre'), week: wind.week }, wind.week);
    assert.equal(!!fight.hits[hit.id].missed, m.seededUnit(`${wind.week}|${hit.taskId}|wind`) < 0.5);
    assert.equal(fight.hits[hit.id].damage, fight.hits[hit.id].missed ? 0 : 100);
    // Undone and done again (a new log, a later time, or by the other player): it hits or misses the same.
    const again = log(wind.week, 'wife', { baseXp: 100, taskId: hit.taskId });
    const redo = m.bossFight(game([again]), { ...raid('ogre'), week: wind.week }, wind.week);
    assert.deepEqual(redo.hits[again.id], fight.hits[hit.id], 'an undo never re-rolls a miss');
  }
  // About half the quests miss, on any day.
  const misses = Array.from({ length: 2000 }, (_, index) => m.seededUnit(`${m.addDays(wind.week, index % 7)}|quest${index}|wind`) < m.WIND_MISS_CHANCE).filter(Boolean).length;
  assert.ok(misses > 900 && misses < 1100, `${misses} of 2000 miss`);
});

check('Hungry Ogre: the Shield totem halves damage, the Healing totem heals 5% of max HP each night', () => {
  const weeks = Array.from({ length: 30 }, (_, index) => m.addDays('2027-01-04', 7 * index));
  const first = (totem) => weeks.find((week) => m.bossFight(game(), { ...raid('ogre'), week }, week).totems[0] === totem);
  const shieldWeek = first('shield');
  const hit = log(shieldWeek, 'husband', { baseXp: 100 });
  assert.equal(m.bossFight(game([hit]), { ...raid('ogre'), week: shieldWeek }, shieldWeek).hits[hit.id].damage, 50);
  const healWeek = first('healing');
  const blow = log(healWeek, 'husband', { baseXp: 200 });
  close(m.bossFight(game([blow]), { ...raid('ogre'), week: healWeek }, m.addDays(healWeek, 1)).hp, 1000 - 200 + 50, 'healed');
});

check('Clutter Goblin: 2 guards each midnight (max 4, 4–6% each); hits split, no spill; weakness hits go straight to it', () => {
  const mon = m.bossFight(game(), raid('goblin'), day(0));
  assert.equal(mon.guards.length, 2);
  for (const guard of mon.guards) assert.ok(guard.hp >= 40 && guard.hp <= 60 && guard.max === guard.hp, `guard ${guard.hp}`);
  assert.equal(m.bossFight(game(), raid('goblin'), day(3)).guards.length, 4, 'capped at 4');
  const split = log(day(0), 'wife', { baseXp: 30, category: 'cleaning' });
  const fight = m.bossFight(game([split]), raid('goblin'), day(0));
  close(fight.hp, 990, 'a third to the goblin');
  fight.guards.forEach((guard, index) => {
    close(guard.hp, mon.guards[index].hp - 10, `guard ${index}`);
    assert.equal(guard.max, mon.guards[index].max, 'a guard keeps its max HP for its HP bar');
  });
  const weak = log(day(0), 'wife', { baseXp: 50, category: 'shopping' });
  close(m.bossFight(game([weak]), raid('goblin'), day(0)).hp, 900, 'weakness bypasses the guards');
  const crush = log(day(0), 'wife', { baseXp: 300, category: 'laundry' });
  const crushed = m.bossFight(game([crush]), raid('goblin'), day(0));
  assert.equal(crushed.guards.length, 0, 'guards die');
  close(crushed.hp, 900, 'the goblin takes only its share: the rest is lost');
});

// --- Result ----------------------------------------------------------------------------------------------------------
check('the win is recorded by the quest that drops the boss (via settle), with the last hit; a win is final', () => {
  const kill = log(day(2), 'both', { baseXp: 1000 });
  const before = game([log(day(0), 'wife', { baseXp: 10 })], [raid('dragon', 100)]);
  assert.equal(m.advanceDays(before, day(2)).raids[0].result, undefined);
  const won = m.advanceDays({ ...before, logs: [kill, ...before.logs] }, day(2));
  assert.equal(won.raids[0].result.outcome, 'won');
  assert.equal(won.raids[0].result.at, kill.timestamp);
  assert.deepEqual(won.raids[0].result.lastHit, ['husband', 'wife'], 'a Both quest: both players');
  // The Dragon's shield faces the wife on Monday and Wednesday (half damage), so the husband's side of the Both quest hits harder.
  assert.deepEqual(won.raids[0].result.mostDamage, ['husband'], 'kept with the win: who dealt the most by then');
  const undone = m.advanceDays({ ...won, logs: won.logs.filter((item) => item.id !== kill.id) }, day(3));
  assert.equal(undone.raids[0].result.outcome, 'won', 'undoing afterwards doesn\'t bring it back');
  const solo = m.advanceDays(game([log(day(0), 'husband', { baseXp: 999 })], [raid('dragon', 100)]), day(0));
  assert.deepEqual(solo.raids[0].result.lastHit, ['husband']);
});

check('a win stays a win on screen when a winning quest is undone: 0 HP, no night, no more hits', () => {
  for (const boss of ['golem', 'dragon', 'twins', 'ogre', 'goblin']) {
    const first = log(day(1), 'wife', { baseXp: 60 });
    const kill = log(day(1), 'both', { baseXp: 9000, group: 'heavy' });
    const won = m.advanceDays(game([kill, first], [raid(boss, 400)]), day(1));
    assert.equal(won.raids[0].result.outcome, 'won', boss);
    // The winning quest undone, then another one done.
    const later = log(day(2), 'wife', { baseXp: 60 });
    const undone = m.advanceDays({ ...won, logs: [later, first] }, day(2));
    const { fight } = m.currentBossFight(undone, day(2));
    assert.deepEqual([fight.defeated, fight.over, fight.hp], [true, true, 0], boss);
    if (boss === 'twins') assert.deepEqual([fight.twins.a, fight.twins.b], [0, 0]);
    assert.ok(fight.hits[first.id] && !fight.hits[later.id], `${boss}: the battle log keeps the hits up to the win`);
    assert.equal(m.bossHitFor(undone, later, day(2)), null, `${boss}: the toast shows no hit on a beaten boss`);
    // A win nobody touched is the same as before.
    assert.deepEqual(m.currentBossFight(won, day(1)).fight, m.bossFight(won, won.raids[0], day(1)), boss);
  }
  // A boss still standing is never made to look beaten.
  assert.equal(m.currentBossFight(game([log(day(0), 'wife')], [raid('golem')]), day(0)).fight.defeated, false);
  assert.match(source('src/components/raid/useBossReplay.ts'), /const undone = fight\.defeated && !bossFight\(state, raid, day\)\.defeated;/);
});

check('the extra card flip goes to whoever dealt the most damage, not the last hit; both on a tie', () => {
  // Golem, 1,000 HP: the wife deals 540 on Monday (1 frost layer), the husband finishes the last 460 on Tuesday.
  const logs = [log(day(1), 'husband', { baseXp: 999 }), log(day(0), 'wife', { baseXp: 600 })];
  const won = m.advanceDays(game(logs, [raid('golem', 1000)]), day(1)).raids[0];
  assert.deepEqual(won.result.lastHit, ['husband']);
  assert.deepEqual(won.result.mostDamage, ['wife']);
  assert.deepEqual([m.flipsLeft(won, 'wife'), m.flipsLeft(won, 'husband')], [3, 2], 'the extra flip is the wife\'s');
  // Compared as shown (whole numbers): 50.4 and 49.6 read 50 and 50, a tie, so both get it.
  assert.deepEqual(m.mostDamage({ husband: 50.4, wife: 49.6 }), ['husband', 'wife']);
  assert.deepEqual(m.mostDamage({ husband: 50.6, wife: 49.4 }), ['husband']);
  // The Golem splits a Both hit evenly (the Dragon wouldn't: its shield halves one side).
  const tie = m.advanceDays(game([log(day(0), 'both', { baseXp: 5000 })], [raid('golem', 100)]), day(0)).raids[0];
  assert.deepEqual(tie.result.mostDamage, ['husband', 'wife'], 'a Both quest alone: a tie');
  assert.deepEqual([m.flipsLeft(tie, 'wife'), m.flipsLeft(tie, 'husband')], [3, 3]);
  // A win recorded before mostDamage was kept: its last hitter keeps the extra flip.
  assert.equal(m.flipsLeft(raid('dragon', 100, { result: { outcome: 'won', at: 1, lastHit: ['husband'] } }), 'husband'), 3);
  for (const language of ['en', 'vi']) assert.ok(m.translations[language]['raid.victory.mostDamage'] && !m.translations[language]['raid.victory.lastHit']);
  assert.match(m.translations.en['raid.info.goal'], /Whoever deals more damage flips 1 more card/);
});

check('settle records a win a v1.10 phone saved; advanceDays is the same object when nothing is due', () => {
  const state = m.advanceDays(game([], [raid('golem', 100)]), day(1));
  assert.equal(m.advanceDays(state, day(1)), state);
  const saved = { ...state, logs: [log(day(1), 'wife', { baseXp: 500, group: 'heavy' })] };
  assert.equal(m.advanceDays(saved, day(1)).raids[0].result.outcome, 'won');
});

check('the quest toast shows the hit', () => {
  const hit = log(day(0), 'wife', { baseXp: 40, category: 'cleaning' });
  const state = game([hit], [raid('dragon')]);
  assert.deepEqual(m.bossHitFor(state, hit, day(0)), { boss: 'dragon', damage: 40 }, 'weak ×2, shielded ×0.5');
  assert.equal(m.bossHitFor(game([hit]), hit, day(0)), null, 'no boss, no hit');
  // The boss's face says whose HP it is, with its name for screen readers.
  assert.match(source('src/components/tasks/QuestToast.tsx'), /<BossFace boss=\{reward\.bossHit\.boss\} \/>/);
  assert.match(source('src/components/raid/BossArt.tsx'), /BOSS_FACES: Record<BossId, Sprite>[\s\S]*?title=\{t\(`boss\.\$\{boss\}`/);
});

check('a learned skill flies to the Learned list, lights up and takes the focus; it just jumps there with motion off', () => {
  const view = source('src/components/skills/SkillsView.tsx');
  assert.match(view, /const flight = prepareFlight\(cardOf\(skillId\)\);\s*if \(unlockSkill\(characterId, skillId\)\.ok\)/, 'copied before it leaves its list');
  assert.match(view, /setArriving\(null\);\s*lightUp\(skillId\);[\s\S]*?cardOf\(skillId\)\?\.focus\(\{ preventScroll: true \}\)/);
  const flight = source('src/hooks/useCardFlight.ts');
  assert.match(flight, /prefersReducedMotion\(\) \|\| getQuality\(\) === 'low'/);
  assert.match(flight, /useEffect\(\(\) => \(\) => stop\.current\(\), \[\]\)/, 'leaving the page removes the flying copy');
  assert.match(flight, /\['wheel', 'touchmove', 'keydown'\]/, 'scrolling by hand takes over');
});

// --- Breaks (v1.10) --------------------------------------------------------------------------------------------------
// Chronicle 1 ends on Thursday 2026-12-31; the next starts on Thursday 2027-01-07 (a break from Friday to Wednesday).
const withBreak = (state) => ({ ...state, chooseNextStart: true, nextChronicleStart: { after: 1, date: '2027-01-07' } });

check('the next boss is announced for the Monday it really comes, also with a break planned', () => {
  // A break from 1 to 6 January: the Monday in it has no boss.
  const planned = m.settle(withBreak(game()), '2026-12-24');
  assert.equal(m.upcomingBoss(planned, '2026-12-24').week, WEEK, 'the first boss, before the break');
  const beaten = m.settle(withBreak(game([log(day(0), 'both', { baseXp: 9000 })])), day(1));
  assert.equal(beaten.raids[0].result.outcome, 'won');
  const next = m.upcomingBoss(beaten, day(1));
  assert.equal(next.week, '2027-01-11', 'not 4 January, a break day');
  const arrived = m.settle(beaten, '2027-01-11').raids[0];
  assert.deepEqual([arrived.week, arrived.boss, arrived.level], [next.week, next.boss, next.level]);
  // Without a break: next Monday.
  const usual = m.settle(game([log(day(0), 'both', { baseXp: 9000 })]), day(1));
  assert.equal(m.upcomingBoss(usual, day(1)).week, '2027-01-04');
});

check('a boss that left for a short break is gone when the new Chronicle starts that same week', () => {
  // The Chronicle ends on Thursday 31 December, the next one starts on Saturday 2 January.
  const short = { ...game([log(day(0), 'wife')]), chooseNextStart: true, nextChronicleStart: { after: 1, date: '2027-01-02' } };
  const before = m.settle(short, '2026-12-31');
  assert.equal(m.currentBossFight(before, '2026-12-31').fight.over, false, 'it stands on the last day');
  const back = m.settle(before, '2027-01-02');
  assert.equal(back.raids[0].result.outcome, 'left');
  assert.equal(m.currentBossFight(back, '2027-01-02'), null, 'no boss to fight: the next one is announced');
  assert.equal(m.upcomingBoss(back, '2027-01-02').week, '2027-01-04');
});

check('no boss raids during a break: a fight ends before it, and a week that starts in one has no boss', () => {
  const state = withBreak(game());
  assert.equal(m.fightLastDay(state, WEEK), '2026-12-31');
  assert.equal(m.isBreakDay(state, '2027-01-04'), true);
  // HP × Chronicle days ÷ 7: Monday to Thursday.
  const full = m.bossMaxHp(game([log(day(-7), 'wife', { baseXp: 1000 })]), 'golem', 1, WEEK);
  const short = m.bossMaxHp(withBreak(game([log(day(-7), 'wife', { baseXp: 1000 })])), 'golem', 1, WEEK);
  assert.equal(short, Math.round((0.75 * 1000 * 0.92 * 4) / 7));
  assert.ok(short < full);
  // The Golem isn't beaten by Thursday: it leaves (no escape, level kept), the break week has no boss, the order goes on.
  const settled = m.advanceDays(withBreak(game([], [{ ...raid('golem', 500), level: 3 }])), '2027-01-12');
  assert.deepEqual(settled.raids.map((item) => [item.week, item.boss, item.level, item.result?.outcome ?? null]), [
    ['2027-01-11', 'dragon', 3, null],
    [WEEK, 'golem', 3, 'left'],
  ]);
});

check('a break planned after the boss arrived still ends the fight early', () => {
  const arrived = m.advanceDays(game(), WEEK);
  assert.equal(m.fightLastDay(arrived, WEEK), day(6));
  const later = m.advanceDays(withBreak(arrived), '2027-01-02');
  assert.equal(later.raids[0].result.outcome, 'left');
});

check('a usual week is counted per Chronicle day; weeks with no Chronicle day are skipped', () => {
  // A break from 2027-01-01 to 01-13: the week of 01-04 is all break; the weeks of 12-28 and 01-11 have 4 Chronicle days.
  const logs = [log('2026-12-28', 'wife', { baseXp: 400 }), log('2026-12-21', 'wife', { baseXp: 700 })];
  const state = { ...game(logs), chooseNextStart: true, nextChronicleStart: { after: 1, date: '2027-01-14' } };
  close(m.usualWeek(state, 'dragon', '2027-01-18'), (0 + (400 / 4) * 7 + 700) / 3, 'per Chronicle day, the all-break week skipped');
});

// --- Reward cards ----------------------------------------------------------------------------------------------------
// A won boss; `lastHit` stands in for who gets the extra flip (a result without `mostDamage` gives it to the last hitter).
const wonRaid = (lastHit = ['wife'], extra = {}) => raid('dragon', 100, { result: { outcome: 'won', at: 1, lastHit }, ...extra });

check('the deck: 12 cards, the same at every level with bigger amounts; averages 1x to 3x (±1%)', () => {
  const average = (level) => m.BOSS_DECKS[level - 1].reduce((sum, card) => sum + m.cardGoldValue(card.reward), 0) / 12;
  for (const level of [1, 2, 3, 4, 5]) {
    assert.equal(m.BOSS_DECKS[level - 1].length, 12);
    const ratio = average(level) / average(1);
    assert.ok(Math.abs(ratio - (1 + 0.5 * (level - 1))) <= 0.01 * (1 + 0.5 * (level - 1)), `L${level}: ${ratio}`);
  }
  close(Math.round(average(1)), 31, 'level 1 ≈ 31 gold');
  // v1.11: tickets are worth what the new Wheel odds pay over the long run; the ticket cards carry gold to make up for it.
  assert.equal(m.CARD_GOLD_VALUE.tickets, 14.5);
  assert.equal(m.CARD_GOLD_VALUE.goldenTickets, 31.5);
  assert.deepEqual(m.BOSS_DECKS[0].find((card) => card.kind === 'top').reward, { goldenTickets: 2, gold: 10 });
  assert.deepEqual(m.BOSS_DECKS[4].find((card) => card.kind === 'tickets').reward, { tickets: 6, gold: 15 });
});

check('the grid is shuffled from the week and the boss: reopening never reshuffles', () => {
  const deck = m.cardDeck(wonRaid());
  assert.deepEqual(m.cardDeck(wonRaid()), deck);
  assert.notDeepEqual(m.cardDeck({ ...wonRaid(), week: '2027-01-04' }).map((card) => card.kind), deck.map((card) => card.kind));
  const kinds = (cards) => cards.map((card) => card.kind).sort();
  assert.deepEqual(kinds(deck), kinds(m.BOSS_DECKS[0]));
});

check('flips: 2 each, 3 for the top damage dealer; a card already taken is refused; every card turns over at the end', () => {
  let state = game([], [wonRaid(['wife'])]);
  assert.equal(m.flipsLeft(state.raids[0], 'wife'), 3);
  assert.equal(m.flipsLeft(state.raids[0], 'husband'), 2);
  state = m.flipCardOnState(state, 'wife', 0, day(1), 1);
  assert.equal(m.flipCardOnState(state, 'husband', 0, day(1), 2), 'raid.error.cardTaken');
  for (const [who, index] of [['wife', 1], ['wife', 2], ['husband', 3]]) state = m.flipCardOnState(state, who, index, day(1), 3);
  assert.equal(m.flipCardOnState(state, 'wife', 5, day(1), 4), 'raid.error.noFlips');
  assert.equal(m.gridRevealed(state.raids[0]), false, 'waiting for the husband');
  state = m.flipCardOnState(state, 'husband', 4, day(1), 5);
  assert.equal(m.gridRevealed(state.raids[0]), true);
  assert.equal(m.openGrid(state), state.raids[0], 'still open to look at until the next boss');
  assert.equal(m.flipCardOnState(game([], [raid('dragon')]), 'wife', 0, day(1), 1), 'raid.error.noCards');
});

check('rewards: tickets, Golden Tickets, Streak Shields as they are; gold and XP like a quest, kept on the flip', () => {
  const base = game([], [wonRaid()]);
  const deck = m.cardDeck(base.raids[0]);
  for (const [index, card] of deck.entries()) {
    const next = m.flipCardOnState(base, 'wife', index, day(1), 99);
    const before = base.characters.wife;
    const after = next.characters.wife;
    const flip = next.raids[0].flips[0];
    assert.equal(after.tickets - before.tickets, card.reward.tickets ?? 0, card.kind);
    assert.equal(after.goldenTickets - before.goldenTickets, card.reward.goldenTickets ?? 0, card.kind);
    assert.equal(next.streakShields.wife, card.reward.shields ?? 0, card.kind);
    assert.equal(flip.gold ?? 0, card.reward.gold ?? 0, card.kind);
    assert.equal(flip.xp ?? 0, card.reward.xp ?? 0, card.kind);
    assert.equal(after.xp - before.xp, card.reward.xp ?? 0, card.kind);
    assert.equal(after.gold - before.gold, card.reward.gold ?? 0, `${card.kind} (no level-up at 40 XP)`);
    assert.deepEqual({ by: flip.by, date: flip.date, at: flip.at }, { by: 'wife', date: day(1), at: 99 });
  }
});

check('XP cards pay owed XP first, and a level-up pays its gold, replayed by the gold race', () => {
  const xpIndex = m.cardDeck(wonRaid()).findIndex((card) => card.kind === 'xp');
  const almost = m.XP_CURVE[0] - 10;
  let state = game([], [wonRaid()]);
  state = { ...state, characters: { ...state.characters, wife: { ...state.characters.wife, xp: almost } } };
  const flipped = m.flipCardOnState(state, 'wife', xpIndex, day(1), Date.parse(`${day(1)}T12:00:00`));
  assert.equal(m.getLevelFromXp(flipped.characters.wife.xp), 2);
  assert.equal(flipped.characters.wife.gold, m.STANDARD_LEVEL_GOLD, 'level-up gold');
  const result = { startDate: '2026-12-01', endDate: '2026-12-31' };
  const race = m.goldRace(result, flipped.logs, [...flipped.events, ...m.cardEvents(flipped.raids)], { husband: 0, wife: flipped.characters.wife.xp });
  assert.ok(m.raceMatchesGold(race, { husband: 0, wife: flipped.characters.wife.gold }));
  const goldIndex = m.cardDeck(wonRaid()).findIndex((card) => card.kind === 'bigGold');
  const rich = m.flipCardOnState(game([], [wonRaid()]), 'husband', goldIndex, day(1), 5);
  const race2 = m.goldRace(result, [], m.cardEvents(rich.raids), { husband: 0, wife: 0 });
  assert.equal(race2.husband.at(-1), 60, 'card gold in the race');
  assert.equal(m.goldRace(result, [], [], { husband: 0, wife: 0 }).husband.at(-1), 0, 'without the cards it would not match');
});

check('when the next boss arrives, flips left are made at random (seeded, auto) and paid', () => {
  const state = m.flipCardOnState(game([], [wonRaid(['husband'])]), 'husband', 0, day(1), 1);
  const next = m.advanceDays(state, '2027-01-04');
  assert.deepEqual([next.raids[0].boss, next.raids[0].level], ['twins', 2], 'the next boss, one level higher');
  const grid = next.raids[1];
  assert.equal(m.gridRevealed(grid), true);
  const auto = grid.flips.filter((flip) => flip.auto);
  assert.equal(auto.length, 2 + 2);
  for (const flip of auto) assert.equal(flip.date, '2027-01-04');
  assert.equal(new Set(grid.flips.map((flip) => flip.index)).size, grid.flips.length, 'no card twice');
  assert.deepEqual(m.advanceDays(state, '2027-01-04').raids[1].flips, grid.flips, 'the same on every device');
  assert.equal(m.openGrid(next), null, 'the old grid closes');
});

check('auto flips after a rollover are dated in the running chronicle', () => {
  // Chronicle 1 now ends on Tuesday 2027-01-05, and the next boss arrived on Monday 01-04 (still chronicle 1). Nobody
  // opens the app until 01-13: the flips are dated Day 1 of chronicle 2, where their gold now counts.
  const state = m.setEndDateOnState(game([], [wonRaid(['wife'])]), '2027-01-05');
  const next = m.advanceDays(state, '2027-01-13');
  assert.equal(next.chronicle.startDate, '2027-01-06');
  const grid = next.raids.find((item) => item.week === WEEK);
  assert.equal(grid.flips.length, 5);
  for (const flip of grid.flips) assert.equal(flip.date, '2027-01-06');
  const gold = grid.flips.reduce((sum, flip) => sum + (flip.gold ?? 0), 0);
  const race = m.goldRace({ startDate: next.chronicle.startDate, endDate: '2027-01-13' }, next.logs, [...next.events, ...m.cardEvents(next.raids)], {
    husband: next.characters.husband.xp, wife: next.characters.wife.xp,
  });
  assert.ok(m.raceMatchesGold(race, { husband: next.characters.husband.gold, wife: next.characters.wife.gold }), `race ${gold}`);
});

check('cards can\'t be flipped during a break, and wait for Day 1', () => {
  const won = withBreak(game([], [wonRaid()]));
  const onBreak = m.advanceDays(won, '2027-01-02');
  assert.equal(m.flipCardOnState(onBreak, 'wife', 0, '2027-01-02', 1), 'break.error.closed');
  assert.ok(m.openGrid(onBreak), 'still open');
  const dayOne = m.advanceDays(onBreak, '2027-01-07');
  assert.equal(typeof m.flipCardOnState(dayOne, 'wife', 0, '2027-01-07', 2), 'object', 'Day 1: flips again');
});

// --- Streak Shield ---------------------------------------------------------------------------------------------------
const TODAY = '2027-01-14';
const streakGame = (extra = {}) => {
  const base = m.advanceDays(m.createInitialState('2027-01-07'), TODAY);
  const logs = [-3, -2, -1].map((offset) => log(m.addDays(TODAY, offset), 'wife', { taskId: 'dishes' }));
  return { ...base, logs, tasks: [{ id: 'dishes', nameKey: 'task.dishes', xp: 10, gold: 10, category: 'cooking', group: 'main', enabled: true }], ...extra };
};

check('Streak Shield: keeps every 3+ day streak not done yet today; one a day; can\'t be used without one', () => {
  const state = streakGame();
  assert.deepEqual(m.shieldableStreaks(state, 'wife', TODAY), [{ taskId: 'dishes', days: 3 }]);
  assert.equal(m.shieldStreaksOnState(state, 'wife', TODAY), 'shield.error.none');
  const owned = { ...state, streakShields: { husband: 0, wife: 2 } };
  const used = m.shieldStreaksOnState(owned, 'wife', TODAY);
  assert.deepEqual(used.shieldsUsed, [{ characterId: 'wife', date: TODAY, taskIds: ['dishes'] }]);
  assert.equal(used.streakShields.wife, 1);
  assert.equal(m.shieldStreaksOnState(used, 'wife', TODAY), 'shield.error.usedToday');
  assert.equal(m.shieldStreaksOnState({ ...owned, logs: [] }, 'wife', TODAY), 'shield.error.nothingToKeep');
  assert.equal(m.shieldStreaksOnState(owned, 'husband', TODAY), 'shield.error.none');
});

check('a kept streak doesn\'t grow that day and goes on from the next; no Streak Freeze is spent on a shielded day', () => {
  const owned = { ...streakGame(), streakShields: { husband: 0, wife: 1 } };
  const used = m.shieldStreaksOnState(owned, 'wife', TODAY);
  const tomorrow = m.addDays(TODAY, 1);
  const index = m.streakIndexOf(used);
  assert.equal(m.currentStreak(index, 'dishes', 'wife', tomorrow).days, 3, 'kept, not grown');
  assert.equal(m.streakIfCompletedOn(index, 'dishes', 'wife', tomorrow), 4, 'goes on');
  assert.equal(m.currentStreak(m.streakIndexOf(owned), 'dishes', 'wife', tomorrow).days, 0, 'without it: broken');
  const settledWith = m.settleStreakFreezes({ ...used, freezesSettledOn: m.addDays(TODAY, -1) }, TODAY);
  assert.equal(settledWith.freezes.length, 0, 'no Freeze spent');
  const settledWithout = m.settleStreakFreezes({ ...owned, freezesSettledOn: m.addDays(TODAY, -1) }, TODAY);
  assert.equal(settledWithout.freezes.length, 1, 'a Freeze without the shield');
});

// Every real action goes through `applyOp`; these are the changes an undo, a Fix and a completion make to the logs.
const shieldAct = (state, update, today = TODAY) => {
  const result = m.applyOp(state, { id: `op${Math.random()}`, update }, today);
  assert.ok(result.ok, result.error);
  return result.state;
};
const raiseShield = (state, id = 'wife', today = TODAY) => shieldAct(state, (current) => m.shieldStreaksOnState(current, id, today), today);
const addLog = (state, entry) => shieldAct(state, (current) => ({ ...current, logs: [entry, ...current.logs] }));
const undo = (state, entry) => shieldAct(state, (current) => ({ ...current, logs: current.logs.filter((item) => item.id !== entry.id) }));
const fix = (state, entry, by, extra = {}) =>
  shieldAct(state, (current) => ({ ...current, logs: current.logs.map((item) => (item.id === entry.id ? { ...item, completedBy: by, ...extra } : item)) }));
const daysOn = (state, taskId, date, id = 'wife') => m.currentStreak(m.streakIndexOf(state), taskId, id, date).days;
const TOMORROW = m.addDays(TODAY, 1);
/** The wife has a 3-day streak on dishes and on mop, and owns a shield. */
const twoStreaks = () => {
  const state = streakGame({ streakShields: { husband: 0, wife: 1 }, freezesSettledOn: m.addDays(TODAY, -1) });
  const mop = [-3, -2, -1].map((offset) => log(m.addDays(TODAY, offset), 'wife', { taskId: 'mop' }));
  return { ...state, logs: [...state.logs, ...mop], tasks: [...state.tasks, { ...state.tasks[0], id: 'mop' }] };
};

check('Streak Shield: a quest done before the shield, then undone, is kept; done again, it counts as usual', () => {
  const done = log(TODAY, 'wife', { taskId: 'mop' });
  const before = addLog(twoStreaks(), done);
  assert.deepEqual(m.shieldableStreaks(before, 'wife', TODAY).map((streak) => streak.taskId), ['dishes'], 'the dialog lists what is left to do');
  const up = raiseShield(before);
  assert.deepEqual(m.shieldedStreaks(up, 'wife', TODAY).map((streak) => streak.taskId), ['dishes']);
  assert.equal(daysOn(up, 'mop', TOMORROW), 4, 'done: it grew');
  const undone = undo(up, done);
  assert.deepEqual(m.shieldedStreaks(undone, 'wife', TODAY).map((streak) => streak.taskId), ['dishes', 'mop'], 'azure again, and counted');
  assert.equal(daysOn(undone, 'mop', TOMORROW), 3, 'left undone: kept, not grown');
  assert.equal(m.streakIfCompletedOn(m.streakIndexOf(undone), 'mop', 'wife', TODAY), 4, 'done again: the same streak gold as the first time');
  const again = addLog(undone, log(TODAY, 'wife', { taskId: 'mop' }));
  assert.equal(daysOn(again, 'mop', TOMORROW), 4);
  assert.equal(again.streakShields.wife, 0, 'one shield spent, whatever happens after');
  // Every quest undone: still nothing breaks, and no Freeze goes.
  const next = m.settle(undone, TOMORROW);
  assert.equal(next.freezes.length, 0);
  assert.equal(daysOn(next, 'dishes', TOMORROW), 3);
});

check('Streak Shield: a quest done after the shield and undone goes back to kept', () => {
  const done = log(TODAY, 'wife', { taskId: 'dishes' });
  const up = addLog(raiseShield(twoStreaks()), done);
  assert.equal(daysOn(up, 'dishes', TOMORROW), 4);
  assert.deepEqual(m.shieldedStreaks(up, 'wife', TODAY).map((streak) => streak.taskId), ['mop']);
  assert.equal(daysOn(undo(up, done), 'dishes', TOMORROW), 3);
  const all = addLog(up, log(TODAY, 'wife', { taskId: 'mop' }));
  assert.deepEqual(m.shieldedStreaks(all, 'wife', TODAY), [], 'everything done: nothing left to keep');
});

check('Streak Shield: a quest moved to the partner (or done by them) is kept, and Tag Team takes no day off it', () => {
  const mine = log(TODAY, 'both', { taskId: 'mop' });
  const up = raiseShield(addLog(twoStreaks(), mine));
  assert.equal(daysOn(fix(up, mine, 'husband'), 'mop', TOMORROW), 3, 'moved to the partner');
  const covered = fix(up, mine, 'husband', { coveredFor: 'wife' });
  assert.equal(daysOn(covered, 'mop', TOMORROW), 3, 'Tag Team: the shield already keeps it whole');
  // The best streak of the Chronicle agrees: 3 days, kept on the shielded day, then a 4th.
  const later = { ...covered, logs: [log(TOMORROW, 'wife', { taskId: 'mop' }), ...covered.logs] };
  assert.equal(m.longestStreak(m.streakIndexOf(later), 'wife'), 4);
  // Without a shield a cover still costs a day.
  const plain = fix(addLog(twoStreaks(), mine), mine, 'husband', { coveredFor: 'wife' });
  assert.equal(daysOn(plain, 'mop', TOMORROW), 2);
});

check('Streak Shield: a streak brought back by a late quest after the shield went up is kept too', () => {
  const base = twoStreaks();
  const lateMop = base.logs.find((item) => item.taskId === 'mop' && item.date === m.addDays(TODAY, -1));
  const missed = { ...base, logs: [...base.logs.filter((item) => item !== lateMop), log(m.addDays(TODAY, -4), 'wife', { taskId: 'mop' })] };
  const up = raiseShield(missed);
  assert.deepEqual(up.shieldsUsed[0].taskIds, ['dishes'], 'mop was missed yesterday');
  const late = addLog(up, { ...lateMop, late: true });
  assert.deepEqual(m.shieldedStreaks(late, 'wife', TODAY).map((streak) => streak.taskId), ['dishes', 'mop']);
  assert.equal(daysOn(late, 'mop', TOMORROW), 4, 'kept');
  // The late quest undone: that streak is gone again, and nothing shows as safe for it.
  const gone = undo(late, lateMop);
  assert.deepEqual(m.shieldedStreaks(gone, 'wife', TODAY).map((streak) => streak.taskId), ['dishes']);
  assert.equal(daysOn(gone, 'mop', TOMORROW), 0);
});

check('Streak Shield: runs under 3 days aren\'t kept; switched-off quests are, and cost no Freeze', () => {
  const base = twoStreaks();
  const short = { ...base, logs: base.logs.filter((item) => !(item.taskId === 'mop' && item.date === m.addDays(TODAY, -3))) };
  const done = log(TODAY, 'wife', { taskId: 'mop' });
  const undone = undo(raiseShield(addLog(short, done)), done);
  assert.equal(daysOn(undone, 'mop', TOMORROW), 0, '2 days before today: not a streak yet');
  const off = { ...base, tasks: base.tasks.map((task) => (task.id === 'mop' ? { ...task, enabled: false } : task)) };
  const up = raiseShield(off);
  assert.deepEqual(m.shieldedStreaks(up, 'wife', TODAY).map((streak) => streak.taskId), ['dishes'], 'not shown while it is off');
  const next = m.settle(up, TOMORROW);
  assert.equal(next.freezes.length, 0, 'no Freeze on a shielded day');
  assert.equal(daysOn(next, 'mop', TOMORROW), 3);
});

check('Streak Shield: whatever order the day goes in, no 3+ day streak is lost, and only today\'s shield changes', () => {
  const random = m.seededRandom(20261222);
  const pick = (items) => items[Math.floor(random() * items.length)];
  for (let round = 0; round < 200; round += 1) {
    let state = twoStreaks();
    const old = { characterId: 'wife', date: m.addDays(TODAY, -9), taskIds: ['beds'] };
    state = { ...state, shieldsUsed: [old] };
    let used = false;
    for (let step = 0; step < 10; step += 1) {
      const todays = state.logs.filter((item) => item.date === TODAY);
      const open = ['dishes', 'mop'].filter((id) => !todays.some((item) => item.taskId === id));
      const action = pick(['do', 'undo', 'fix', 'shield']);
      if (action === 'do' && open.length > 0) state = addLog(state, log(TODAY, pick(['wife', 'husband', 'both']), { taskId: pick(open) }));
      if (action === 'undo' && todays.length > 0) state = undo(state, pick(todays));
      if (action === 'fix' && todays.length > 0) {
        const by = pick(['wife', 'husband', 'both']);
        state = fix(state, pick(todays), by, { coveredFor: by === 'husband' ? 'wife' : undefined });
      }
      if (action === 'shield' && !used && m.shieldableStreaks(state, 'wife', TODAY).length > 0) {
        state = raiseShield(state);
        used = true;
      }
    }
    if (!used) continue;
    const next = m.settle(state, TOMORROW);
    for (const id of ['dishes', 'mop']) {
      const did = state.logs.some((item) => item.date === TODAY && item.taskId === id && item.completedBy !== 'husband');
      assert.equal(daysOn(next, id, TOMORROW), did ? 4 : 3, `round ${round} ${id}`);
    }
    assert.equal(next.freezes.length, 0);
    assert.equal(next.streakShields.wife, 0);
    assert.deepEqual(next.shieldsUsed[0], old, 'past days stay as they were');
  }
});

check('Streak Shield: the banner and Home count what is left to keep; a dialog left open past midnight spends nothing', () => {
  for (const file of ['src/components/tasks/StreakShieldAction.tsx', 'src/components/dashboard/TodayCard.tsx']) {
    assert.match(source(file), /safe === 0 \? t\('shield\.doneAll'\) : safe === 1 \? t\('shield\.doneOne'\) : t\('shield\.done', \{ count: safe \}\)/, file);
  }
  assert.match(source('src/context/GameContext.tsx'), /if \(date !== today\) \{\s*setToday\(date\);\s*return fail\('shield\.error\.newDay'\);/);
  for (const key of ['shield.doneAll', 'shield.error.newDay']) assert.ok(m.translations.en[key] && m.translations.vi[key], key);
});

check('Streak Shield: refused during a break; saved and loaded with the household', () => {
  const state = withBreak(game([], [], { streakShields: { husband: 1, wife: 0 } }));
  assert.equal(m.shieldStreaksOnState(m.advanceDays(state, '2027-01-02'), 'husband', '2027-01-02'), 'break.error.closed');
});

// --- Weekday Warrior and Weekend Hero ----------------------------------------------------------------------------
check('Weekday Warrior (Mon–Fri) and Weekend Hero (Sat–Sun): XP and gold by the quest\'s own day', () => {
  const skill = (id) => m.SKILL_POOL.find((item) => item.id === id);
  assert.deepEqual(skill('weekday-warrior').effect, { kind: 'day_of_week', days: [1, 2, 3, 4, 5], xp: [0.07, 0.13, 0.2, 0.26], gold: [0.07, 0.13, 0.2, 0.26] });
  assert.deepEqual(skill('weekend-hero').effect, { kind: 'day_of_week', days: [6, 0], xp: [0.1, 0.2, 0.3, 0.4], gold: [0.1, 0.2, 0.3, 0.4] }, 'revised 2026-12-21');
  const s = m.createInitialState('2027-01-04');
  const chars = { ...s.characters, wife: { ...s.characters.wife, skills: [{ skillId: 'weekday-warrior', level: 4 }, { skillId: 'weekend-hero', level: 4 }] } };
  const base = { xp: 100, gold: 100, category: 'general', group: 'main' };
  const on = (date, by = 'wife') => m.computeRewardBreakdown(base, by, chars, m.SKILL_POOL, {}, {}, date).wife;
  close(on('2027-01-04').xp, 126, 'Monday');
  close(on('2027-01-08').gold, 126, 'Friday');
  close(on('2027-01-09').xp, 140, 'Saturday');
  close(on('2027-01-10').gold, 140, 'Sunday');
  close(on('2027-01-09', 'both').xp, 70, 'Both: on the base share');
  close(m.computeRewardBreakdown(base, 'wife', chars, m.SKILL_POOL).wife.xp, 100, 'no date, no bonus');
  // A late entry belongs to its own day (yesterday, Sunday): late rules on top, 0 XP and half gold.
  const late = m.lateRewardBreakdown(m.computeRewardBreakdown(base, 'wife', chars, m.SKILL_POOL, {}, {}, '2027-01-10')).wife;
  assert.deepEqual([late.xp, late.gold], [0, 70]);
  assert.match(source('src/context/GameContext.tsx'), /partnerStreaks\(index, entry\.taskId, completer, entry\.date\),\r?\n\s+entry\.date,/);
  for (const language of ['en', 'vi']) {
    for (const key of ['skill.weekdayWarrior.name', 'skill.weekdayWarrior.desc', 'skill.weekendHero.name', 'skill.weekendHero.desc']) {
      assert.ok(m.translations[language][key], `${language} ${key}`);
    }
  }
  assert.equal(m.translations.vi['skill.weekdayWarrior.name'], 'Chiến binh ngày thường');
  assert.equal(m.translations.vi['skill.weekendHero.name'], 'Anh hùng cuối tuần');
  assert.deepEqual(m.SKILL_FILTERS.filter((filter) => m.matchesSkillFilter(skill('weekend-hero'), filter)), ['all', 'general']);
});

// --- Rebalance -------------------------------------------------------------------------------------------------------
check('rebalance (final, 2026-12-21): every changed skill, Hall of Fame every 3rd MVP day, Cooking and Heavy quests -5', () => {
  const skill = (id) => m.SKILL_POOL.find((item) => item.id === id);
  const both = (id) => [skill(id).effect.xp, skill(id).effect.gold];
  assert.deepEqual(skill('fortunes-favor').effect, { kind: 'spin_gold', gold: [0.2, 0.4, 0.6, 0.8] });
  assert.equal(m.fortunesFavorTickets, undefined);
  assert.deepEqual(both('iron-will'), [[0.3, 0.55, 0.8, 1.05], [0.3, 0.55, 0.8, 1.05]], 'Laundry Pro');
  assert.deepEqual(both('team-player'), [[0.3, 0.6, 0.9, 1.2], [0.4, 0.8, 1.2, 1.6]], 'Team Player');
  assert.deepEqual(skill('synergistic-streak').effect, { kind: 'spouse_streak', xp: [0.4, 0.7, 1, 1.3], gold: [0.4, 0.7, 1, 1.3] }, 'Tag Team: XP too, no flat bonus');
  assert.deepEqual(both('master-chef'), [[0.15, 0.3, 0.45, 0.6], [0.15, 0.3, 0.45, 0.6]], 'Master Chef');
  assert.deepEqual(both('speed-cleaner'), [[0.08, 0.16, 0.24, 0.32], [0.1, 0.2, 0.3, 0.4]], 'Speed Cleaner');
  assert.deepEqual([skill('seesaw').effect.gold, skill('seesaw').effect.xp], [[0.1, 0.2, 0.3, 0.4], [0.08, 0.16, 0.24, 0.32]], 'Seesaw');
  assert.deepEqual([skill('gold-interest').effect.values, skill('gold-interest').effect.caps], [[0.005, 0.01, 0.015, 0.02], [8, 16, 24, 32]], 'Gold Interest');
  assert.deepEqual(skill('gold-doubler').effect.gold, [0.06, 0.12, 0.18, 0.24], 'Golden Touch');
  assert.deepEqual(both('quick-hands'), [[0.12, 0.24, 0.36, 0.48], [0.12, 0.24, 0.36, 0.48]], 'Quick Hands');
  assert.deepEqual(both('shop-savvy'), [[0.2, 0.4, 0.6, 0.8], [0.2, 0.4, 0.6, 0.8]], 'Errand Runner');
  assert.deepEqual(both('steady-worker'), [[0.08, 0.16, 0.24, 0.32], [0.08, 0.16, 0.24, 0.32]], 'Steady Worker');
  assert.deepEqual(both('raid-master'), [[0.25, 0.45, 0.65, 0.85], [0.25, 0.45, 0.65, 0.85]], 'Heavy Lifter');
  assert.deepEqual(both('weekend-hero'), [[0.1, 0.2, 0.3, 0.4], [0.1, 0.2, 0.3, 0.4]], 'Weekend Hero');
  assert.deepEqual(skill('zen-housekeeper').effect, { kind: 'all', xp: [0.07, 0.12, 0.17, 0.22], xpPerCharacterLevel: [0.005, 0.01, 0.015, 0.02] }, 'Fast Learner: per character level unchanged');
  assert.equal(m.HALL_OF_FAME_EVERY, 3, 'Hall of Fame: back to every 3rd MVP day');
  assert.deepEqual(skill('hall-of-fame').effect.values, [1, 2, 3, 4]);
  for (const language of ['en', 'vi']) assert.match(m.translations[language]['skill.hallOfFame.desc'], language === 'en' ? /every 3rd/ : /mỗi 3 ngày/);
  // Tag Team: its XP and gold bonus, plus the partner's streak gold done alone.
  const tagTeam = m.computeRewardBreakdown({ xp: 40, gold: 50, category: 'general', group: 'quick' }, 'husband', { ...m.createInitialState(day(0)).characters, husband: { ...m.createInitialState(day(0)).characters.husband, skills: [{ skillId: 'synergistic-streak', level: 1 }] } }, m.SKILL_POOL, {}, { husband: 4 }).husband;
  close(tagTeam.gold, 50 * 1.4 + m.streakBonusGold(4), 'Tag Team L1 gold');
  close(tagTeam.xp, 40 * 1.4, 'Tag Team L1 XP');
  // Descriptions: one value when XP and gold match (Laundry Pro, Heavy Lifter, Tag Team), both when they differ.
  for (const language of ['en', 'vi']) {
    for (const key of ['skill.teamPlayer.desc', 'skill.speedCleaner.desc']) assert.match(m.translations[language][key], /\{\{xp\}\}.*\{\{gold\}\}/, key);
    for (const key of ['skill.ironWill.desc', 'skill.raidMaster.desc', 'skill.synergy.desc']) assert.doesNotMatch(m.translations[language][key], /\{\{gold\}\}/, key);
    assert.match(m.translations[language]['skill.fortunesFavor.desc'], /\{\{normalTickets\}\}/);
    assert.doesNotMatch(m.translations[language]['skill.fortunesFavor.desc'], /\{\{values\}\}/);
  }
  assert.equal(m.SKILL_REFUND_VERSION, '1.8.0', 'no refund');
  // Quests: Cooking and Heavy 5 XP and 5 gold less; Heavy now starts at 36 XP, so none of them turns Moderate.
  const quest = (id) => { const { xp, gold, group } = m.DEFAULT_TASKS.find((t) => t.id === id); return [xp, gold, group]; };
  assert.deepEqual(['cookLunch', 'cooking', 'cookPetFood', 'vacuum', 'grocery', 'mop', 'bathroom'].map(quest), [
    [35, 35, 'main'], [35, 35, 'main'], [35, 35, 'main'], [37, 37, 'heavy'], [40, 40, 'heavy'], [37, 37, 'heavy'], [50, 55, 'heavy'],
  ]);
  assert.equal(m.HEAVY_MIN_XP, 36);
  for (const task of m.DEFAULT_TASKS) assert.equal(m.groupForXp(task.xp), task.group, `${task.id} stays in its group`);
  // Saved built-ins on the v1.10 values move; edited ones stay.
  for (const [id, from] of [['cooking', [40, 40, 'main']], ['vacuum', [42, 42, 'heavy']], ['grocery', [45, 45, 'heavy']], ['bathroom', [55, 60, 'heavy']]]) {
    const moved = m.rebalanceTask({ id, xp: from[0], gold: from[1], group: from[2] });
    assert.deepEqual([moved.xp, moved.gold, moved.group], quest(id), id);
  }
  const edited = { id: 'cooking', xp: 40, gold: 45, group: 'main' };
  assert.deepEqual([m.rebalanceTask(edited).xp, m.rebalanceTask(edited).gold], [35, 35], 'v1.0 values go all the way');
  const custom = { id: 'cooking', xp: 41, gold: 40, group: 'main' };
  assert.equal(m.rebalanceTask(custom), custom, 'an edited quest is left alone');
});

// --- Save and load ---------------------------------------------------------------------------------------------------
check('boss weeks, Streak Shields owned and used are saved in new fields and load back; malformed ones are dropped', () => {
  const flipped = m.flipCardOnState(game([], [wonRaid()]), 'wife', 0, day(1), 7);
  const state = { ...flipped, streakShields: { husband: 2, wife: 0 }, shieldsUsed: [{ characterId: 'husband', date: day(1), taskIds: ['a'] }] };
  const doc = m.toHouseholdSections(state);
  assert.deepEqual(doc.game.raids, state.raids);
  const loaded = m.fromHouseholdDoc(doc, day(1), false);
  assert.deepEqual(loaded.raids, state.raids);
  assert.deepEqual(loaded.streakShields, state.streakShields);
  assert.deepEqual(loaded.shieldsUsed, state.shieldsUsed);
  const patch = m.householdPatch(game(), state);
  for (const path of ['game.raids', 'game.streakShields', 'game.shieldsUsed']) assert.ok(path in patch, path);
  assert.ok(!('game.characters.husband' in m.householdPatch(state, { ...state, raids: [] })), 'raids never ride on a character');
  const messy = {
    ...doc,
    game: {
      ...doc.game,
      raids: [
        { week: 'soon', boss: 'golem', level: 1, maxHp: 5 },
        { week: WEEK, boss: 'kraken', level: 1, maxHp: 5 },
        { week: WEEK, boss: 'golem', level: 9, maxHp: 5 },
        { week: '2027-01-04', rest: true },
        { week: WEEK, boss: 'golem', level: 2, maxHp: 50, result: { outcome: 'won', lastHit: ['wife', 'cat'], mostDamage: ['husband', 'dog'] }, flips: [{ index: 99, by: 'wife', at: 1, date: WEEK }, { index: 3, by: 'wife', at: 1, date: WEEK, gold: 30 }] },
      ],
      streakShields: { husband: -1, wife: 2.7 },
      shieldsUsed: [{ characterId: 'cat', date: WEEK, taskIds: [] }, { characterId: 'wife', date: WEEK, taskIds: ['x', 7] }],
    },
  };
  const clean = m.fromHouseholdDoc(messy, day(1), false);
  assert.deepEqual(clean.raids, [
    { week: '2027-01-04', rest: true },
    { week: WEEK, boss: 'golem', level: 2, maxHp: 50, result: { outcome: 'won', lastHit: ['wife'], mostDamage: ['husband'] }, flips: [{ index: 3, by: 'wife', at: 1, date: WEEK, gold: 30 }] },
  ]);
  assert.deepEqual(clean.streakShields, { husband: 0, wife: 2 });
  assert.deepEqual(clean.shieldsUsed, [{ characterId: 'wife', date: WEEK, taskIds: ['x'] }]);
});

check('events of a type this version doesn\'t know are kept; card events are never stored', () => {
  const shop = { id: 'buy-1', type: 'shop', characterId: 'wife', date: WEEK, timestamp: 1, gold: -20 };
  const card = { id: 'card-1', type: 'card', characterId: 'wife', date: WEEK, timestamp: 1, gold: 20, xp: 0 };
  const doc = m.toHouseholdSections(game());
  const loaded = m.fromHouseholdDoc({ ...doc, game: { ...doc.game, events: [shop, card] } }, day(1), false);
  assert.deepEqual(loaded.events, [shop]);
});

check('the Boss Raid has every text in English and Vietnamese', () => {
  const keys = Object.keys(m.translations.en).filter((key) => /^(boss|raid|shield)\./.test(key) || key === 'settings.demoBoss');
  assert.ok(keys.length > 60);
  for (const key of keys) assert.ok(m.translations.vi[key], `vi ${key}`);
  assert.equal(m.translations.en['raid.error.cardTaken'], 'Your partner just took that card. Pick another.');
  assert.equal(m.translations.vi['raid.error.cardTaken'], 'Người ấy vừa lật thẻ này. Chọn thẻ khác nhé.');
  assert.equal(m.translations.vi['shield.noUndo'], 'Đã dùng thì không lấy lại được.');
  assert.deepEqual(['golem', 'dragon', 'twins', 'ogre', 'goblin'].map((boss) => m.translations.vi[`boss.${boss}`]), [
    'Người tuyết', 'Rồng bụi', 'Song sinh nấm mốc', 'Yêu tinh đói bụng', 'Yêu tinh bừa bộn',
  ]);
});

check('boss sprites fit their grids and use the shared palette', () => {
  const sprites = source('src/assets/bossSprites.ts');
  const blocks = [...sprites.matchAll(/export const (\w+): Sprite = \[([\s\S]*?)\];/g)];
  assert.deepEqual(blocks.map((block) => block[1]), [
    'GOLEM', 'DRAGON', 'TWIN_A', 'TWIN_B', 'TWIN_A_RAGE', 'TWIN_B_RAGE', 'OGRE', 'GOBLIN', 'GUARD_POT', 'GUARD_BUCKET', 'TOTEM_HEALING', 'TOTEM_WIND', 'TOTEM_SHIELD', 'WARD',
    'ITEM_TICKET', 'ITEM_GOLDEN_TICKET', 'ITEM_XP', 'ITEM_SHIELD', 'CARD_CREST', 'CARD_FILIGREE',
    'GOLEM_KO', 'DRAGON_KO', 'TWIN_A_KO', 'TWIN_B_KO', 'OGRE_KO', 'GOBLIN_KO',
    'MYSTERY_BOSS', 'FROST_FLAKE', 'FROST_FLAKE_OFF',
    'ICON_GOLEM', 'ICON_DRAGON', 'ICON_TWINS', 'ICON_OGRE', 'ICON_GOBLIN',
  ]);
  const rows = (name) => [...blocks.find((block) => block[1] === name)[2].matchAll(/'([^']*)'/g)].map((row) => row[1]);
  for (const [name] of blocks.map((block) => [block[1]])) {
    const grid = rows(name);
    assert.equal(new Set(grid.map((row) => row.length)).size, 1, `${name}: rows of one width`);
    for (const pixel of grid.join('')) assert.ok(pixel === '.' || m.PIXEL_PALETTE[pixel], `${name}: unknown pixel ${pixel}`);
  }
  // Big and menacing: a boss towers over the heroes (avatars are 17 pixels tall); the twins are two, each twice as tall.
  for (const name of ['GOLEM', 'DRAGON', 'OGRE']) assert.ok(rows(name).length >= 3 * 17 + 9, `${name} is ${rows(name).length} tall`);
  assert.ok(rows('GOBLIN').length >= 2.5 * 17, 'the goblin');
  for (const name of ['TWIN_A', 'TWIN_B']) assert.ok(rows(name).length >= 2 * 17, name);
  // Burning eyes: every boss has glowing pixels (red, frost or toxic).
  for (const name of ['GOLEM', 'DRAGON', 'TWIN_A', 'TWIN_B', 'OGRE', 'GOBLIN']) assert.match(rows(name).join(''), /[UI(Yq]/, name);
  // Who comes next: one hooded shape for every boss, dark but for its burning eyes, as big as a boss.
  assert.match(rows('MYSTERY_BOSS').join(''), /U/);
  assert.deepEqual([...new Set(rows('MYSTERY_BOSS').join('').replace(/\./g, ''))].sort(), ['D', 'I', 'U', '['].sort());
  assert.ok(rows('MYSTERY_BOSS').length >= 3 * 17, 'it towers like a boss');
  // The frost counter: a 7x7 snowflake, lit and unlit.
  assert.deepEqual([rows('FROST_FLAKE').length, rows('FROST_FLAKE')[0].length, rows('FROST_FLAKE_OFF').length], [7, 7, 7]);
  // Knocked out: lower than standing (slumped on the ground), and dizzy (no burning eyes left).
  for (const [ko, standing] of [['GOLEM_KO', 'GOLEM'], ['DRAGON_KO', 'DRAGON'], ['OGRE_KO', 'OGRE'], ['GOBLIN_KO', 'GOBLIN'], ['TWIN_A_KO', 'TWIN_A'], ['TWIN_B_KO', 'TWIN_B']]) {
    assert.ok(rows(ko).length < rows(standing).length, `${ko} lies lower`);
    assert.doesNotMatch(rows(ko).join(''), /U/, `${ko}: no burning red eyes`);
  }
  // Enraged: the same size as the calm twin (names and tips stay put), eyes and cracks burning; one 4-frame fire fits both.
  for (const twin of ['TWIN_A', 'TWIN_B']) {
    assert.deepEqual([rows(`${twin}_RAGE`).length, rows(`${twin}_RAGE`)[0].length], [rows(twin).length, rows(twin)[0].length]);
    assert.ok(rows(`${twin}_RAGE`).join('').replace(/[^U]/g, '').length > 40, `${twin} burns`);
  }
  // The guards: two designs of one size, eyes burning under the helmet.
  assert.deepEqual([rows('GUARD_POT').length, rows('GUARD_POT')[0].length], [rows('GUARD_BUCKET').length, rows('GUARD_BUCKET')[0].length]);
  for (const name of ['GUARD_POT', 'GUARD_BUCKET']) assert.match(rows(name).join(''), /U/, name);
  // Its props: three stars orbiting (6 frames), a sweat drop (2), a white flag (3), a 16x16 dust puff (4).
  const frameCount = (name) => (sprites.match(new RegExp(`export const ${name}: Sprite\\[\\] = \\[([\\s\\S]*?)\\n\\];`))[1].match(/^  \[$/gm) ?? []).length;
  assert.deepEqual(['KO_STARS', 'KO_SWEAT', 'KO_FLAG', 'KO_DUST', 'RAGE_FLAMES'].map(frameCount), [6, 2, 3, 4, 4]);
  assert.equal(m.PIXEL_PALETTE['{'], '#facc15', 'the stars are bright yellow');
  assert.match(sprites, /export const KO_ANCHORS = \{\n  golem: \{ head: \[/);
});

check('victory: the beaten boss stays knocked out, dizzy, with a white flag, until the cards are done, then crawls away', () => {
  const arena = source('src/components/raid/BossArena.tsx');
  const view = source('src/components/raid/BossView.tsx');
  const css = source('src/index.css');
  // Knocked back (600 ms), a dust puff, the flag 400 ms later; stars, a sweat drop and the flag loop.
  assert.match(arena, /export const KO_KNOCK_MS = 600;/);
  assert.match(arena, /export const KO_FLAG_DELAY_MS = 400;/);
  assert.match(arena, /className="raid-fx raid-knockback"/);
  assert.match(arena, /<DustPuff /);
  assert.match(arena, /frames=\{KO_STARS\}\s+fps=\{6\}/);
  assert.match(arena, /frames=\{KO_SWEAT\} fps=\{2\}/);
  assert.match(arena, /frames=\{KO_FLAG\} fps=\{4\}/);
  assert.match(arena, /if \(beaten\) return <KnockedOut koKey=\{boss\}/, 'never flattened or gone while cards are left');
  assert.doesNotMatch(css, /boss-collapse/, 'the old squash is gone');
  // Once both players have flipped their cards, it crawls away and the arena shows who comes next.
  assert.match(view, /const cardsDone = beaten && !!rewardGrid && rewardGrid\.week === live\?\.raid\.week && gridRevealed\(rewardGrid\);/);
  assert.match(view, /const boss = live\?\.raid\.boss && !gone \? live\.raid\.boss : null;/);
  assert.match(arena, /className=\{leaving \? 'raid-fx raid-crawl' : undefined\}/);
  // The idle bob is CSS (a boss's drawing never re-renders while it idles); all of it stops with reduced motion.
  assert.match(arena, /className="raid-fx raid-bob"/);
  assert.doesNotMatch(arena, /bob\(/, 'no two-frame sprite bob');
  assert.match(css, /@media \(prefers-reduced-motion: reduce\) \{[^}]*\.raid-bob,[^}]*\.raid-knockback,[^}]*\.raid-settle,[^}]*\.raid-flag-pop,[^}]*\.raid-crawl,[^}]*\{\s*animation: none;/);
  for (const key of ['raid.left', 'raid.info.weakness', 'raid.info.goal', 'raid.log.showAll']) assert.ok(m.translations.en[key] && m.translations.vi[key], key);
  // Who comes next is a surprise: captions tell only the day it arrives, never its name or level.
  for (const lang of ['en', 'vi']) {
    for (const key of ['raid.left', 'raid.quiet', 'raid.upcoming']) {
      const text = m.translations[lang][key];
      assert.match(text, /\{\{date\}\}/, `${lang} ${key}`);
      assert.doesNotMatch(text, /\{\{(next|level)\}\}/, `${lang} ${key}`);
    }
  }
  assert.match(m.translations.en['raid.left'], /defeated/, 'the boss leaves beaten, not just crawling off');
  assert.match(source('src/components/raid/BossArt.tsx'), /aria-label=\{shadow \? t\('raid\.nextBoss'\)/, 'a shadow keeps its name to itself');
  // Vietnamese: a totem is a "vật tổ".
  const vi = Object.entries(m.translations.vi).filter(([key]) => key.startsWith('raid.'));
  assert.ok(vi.some(([, text]) => text.includes('vật tổ') || text.includes('Vật tổ')));
  assert.deepEqual(vi.filter(([, text]) => /cột|tô-tem/i.test(text)).map(([key]) => key), []);
});

check('Boss screen layout: room between heroes and minions, an (i) for the boss, the battle log beside the arena on wide screens', () => {
  const arena = source('src/components/raid/BossArena.tsx');
  const view = source('src/components/raid/BossView.tsx');
  // The wife (front row, 16 wide) ends at x 39; totems, guards, Sulan and the Dragon's shield start 11+ pixels further.
  assert.match(arena, /wife: \{ x: 23, feet: 101 \}/);
  assert.match(arena, /const totemBox = \(index: number\) => place\(TOTEM_HEALING, 60 \+ index \* 13, 102\);/);
  assert.match(arena, /const guardBox = \(index: number\) => place\(guardSprite\(index\), 66 \+ index \* 15, index % 2 \? 100 : 103\);/);
  // An enraged twin burns (4 frames shown in turn by CSS, one still frame when nothing may move).
  assert.match(arena, /\{enraged && <RageFire box=\{box\} \/>\}/);
  assert.match(source('src/index.css'), /\.raid-flame:first-child \{\s*opacity: 1;/);
  assert.doesNotMatch(source('src/index.css') + arena, /raid-shake/);
  assert.match(arena, /place\(TWIN_SPRITES\[0\], 70, TWIN_FEET\.sulan\)/);
  // The (i) next to the boss's name, with its weakness, strength, counter and goal, for every boss.
  assert.match(view, /<BossInfo boss=\{boss\} level=\{live\?\.raid\.level\} \/>/);
  for (const boss of ['golem', 'dragon', 'twins', 'ogre', 'goblin']) {
    assert.ok(m.translations.en[`raid.info.${boss}.strength`] && m.translations.vi[`raid.info.${boss}.strength`], boss);
    // Rules only, no tips on how to play.
    assert.equal(m.translations.en[`raid.info.${boss}.counter`], undefined, `${boss}: no tip line`);
    assert.doesNotMatch(m.translations.en[`raid.info.${boss}.strength`], /so do|each day, let|finish it|do one/i, boss);
    assert.doesNotMatch(m.translations.vi[`raid.info.${boss}.strength`], /hãy|nên /i, boss);
  }
  // Wide screens: two columns, the battle log beside the arena; phones: one column, the log shows 5 and "Show all".
  assert.match(view, /lg:grid lg:grid-cols-\[minmax\(0,3fr\)_minmax\(17rem,2fr\)\]/);
  const log = source('src/components/raid/BattleLog.tsx');
  assert.match(log, /const PHONE_ROWS = 5;/);
  assert.match(log, /lg:max-h-\[min\(70vh,40rem\)\] lg:overflow-y-auto/);
});

check('the arena shows what can be counted: the next boss unknown, the twins named, the Golem\'s frost as ice', () => {
  const arena = source('src/components/raid/BossArena.tsx');
  const art = source('src/components/raid/BossArt.tsx');
  // The next boss: the same hooded shape for every boss, in the empty arena and on the Home banner.
  assert.match(arena, /<BossSprite sprite=\{MYSTERY_BOSS\} box=\{place\(MYSTERY_BOSS, 92\)\} \/>/);
  assert.match(art, /if \(shadow\) return \[MYSTERY_BOSS\];/);
  assert.doesNotMatch(art, /shadowOf/, 'no boss-shaped shadows left');
  // Sulan and Bulan: their names over their heads and on their HP bars, in their own colours.
  assert.match(arena, /const TWIN_COLOR = \{ sulan: '#a6c23a', bulan: '#c39bf0' \};/);
  assert.match(arena, /\{boss === 'twins' && fight && !beaten && <TwinNames fight=\{fight\} \/>\}/);
  assert.match(arena, /\(\['sulan', 'bulan'\] as const\)\.map\(\(id\) => \(\s*<div key=\{id\}[^>]*>\s*<p [^>]*style=\{\{ color: TWIN_COLOR\[id\] \}\}/);
  // The Snow Golem: ice creeps up from its feet, a fifth per frost layer, and five snowflakes light up over its head.
  assert.match(art, /const edge = height - \(\(height - top\) \* layers\) \/ 5/);
  assert.match(arena, /\{body\(frostedOf\(sprite, frost\), box, /);
  assert.match(arena, /sprite=\{index < frost \? FROST_FLAKE : tintOf\(FROST_FLAKE_OFF, /);
});

check('push: the save that records the win tells the partner, whatever the action', () => {
  const add = (item) => ({ id: item.id, update: (state) => ({ ...state, logs: [item, ...state.logs] }) });
  const start = m.settle(game([], [raid('golem', 200)]), day(0));
  // Both players finish a quest at the same moment: each screen still shows a standing boss...
  const mine = add(log(day(0), 'husband', { baseXp: 130 }));
  const yours = add(log(day(0), 'wife', { baseXp: 130 }));
  const seen = [mine, yours].map((op) => m.applyOp(start, op, day(0)).state);
  assert.deepEqual(seen.map((after) => m.newlyWon(start, after)), [false, false], 'neither screen shows the win');
  // ...and the second save, on top of the first, records the win once.
  const first = m.applyOp(start, mine, day(0)).state;
  const second = m.applyOp(first, yours, day(0)).state;
  assert.deepEqual([m.newlyWon(start, first), m.newlyWon(first, second), m.newlyWon(second, second)], [false, true, false]);
  // Changing who did a quest can win too (a Both quest hits 1.5 times as hard).
  const solo = log(day(0), 'wife', { baseXp: 160 });
  const before = m.settle(game([solo], [raid('golem', 200)]), day(0));
  const changed = m.applyOp(before, { id: 'change', update: (state) => ({ ...state, logs: [{ ...solo, completedBy: 'both' }] }) }, day(0)).state;
  assert.equal(before.raids[0].result, undefined);
  assert.equal(m.newlyWon(before, changed), true);
  // One place tells the partner: `save`, with what `commitOp` compared with the server's state.
  const service = source('src/services/firestoreServices.ts');
  assert.match(service, /return \{ \.\.\.result, bossWon: newlyWon\(server, result\.state\) \};/);
  assert.match(service, /return \{ \.\.\.result, bossWon: newlyWon\(base, result\.state\) \};/);
  const context = source('src/context/GameContext.tsx');
  assert.match(context, /else if \(result\.bossWon\) void notifyPartnerOfBoss\(\);/);
  assert.equal(context.match(/notifyPartnerOfBoss\(\)/g).length, 1);
});

check('push: a fresh win is announced to the partner once per boss week', () => {
  const now = Date.parse('2026-12-30T20:00:00');
  const household = (raids) => ({ memberIds: ['a', 'b'], members: {}, chronicle: {}, game: { characters: {}, raids } });
  assert.deepEqual(m.reminders.freshBossWin(household([{ week: WEEK, boss: 'golem', result: { outcome: 'won', at: now - 1000 } }]), now), { week: WEEK, boss: 'golem' });
  assert.equal(m.reminders.freshBossWin(household([{ week: WEEK, boss: 'golem', result: { outcome: 'won', at: now - 2 * 86_400_000 } }]), now), null, 'too old');
  assert.equal(m.reminders.freshBossWin(household([{ week: WEEK, boss: 'golem' }]), now), null, 'not beaten');
  // The win carries the winner's phone time: a clock that runs fast still tells the partner.
  for (const fast of [30_000, 5 * 60_000, 2 * 3_600_000]) {
    assert.equal(m.reminders.freshBossWin(household([{ week: WEEK, boss: 'golem', result: { outcome: 'won', at: now + fast } }]), now)?.week, WEEK, `${fast} ms fast`);
  }
  assert.equal(m.reminders.freshBossWin(household([{ week: '2027-01-04', rest: true }, { week: WEEK, boss: 'golem', result: { outcome: 'won', at: now } }]), now)?.boss, 'golem');
  assert.deepEqual(m.reminders.bossMessage('vi', 'dragon'), { title: 'Rồng bụi đã gục! ⚔️', body: 'Bạn vào lật thẻ thưởng nhé.', tag: 'boss', url: '/' });
  assert.equal(m.reminders.bossMessage('en', 'twins').title, 'Mold Slime Twins is down! ⚔️');
  const api = source('api/boss.ts');
  assert.match(api, /push\.lastBoss/);
  assert.match(api, /partnerOf\(household, uid\)/);
});

// --- Demo: Try a boss ------------------------------------------------------------------------------------------
check('demo "Try a boss": any boss at any level this week, at full HP even after this week\'s quests', () => {
  const logs = [
    log(day(0), 'wife', { baseXp: 60, category: 'cleaning' }),
    log(day(0), 'both', { baseXp: 40, group: 'heavy' }),
    log(day(1), 'husband', { baseXp: 80, category: 'laundry' }),
    log(day(1), 'wife', { baseXp: 50, category: 'shopping' }),
  ];
  for (const boss of ['golem', 'dragon', 'twins', 'ogre', 'goblin']) {
    for (const level of [1, 3, 5]) {
      // This week already had a beaten boss: the new one replaces it.
      const state = game(logs, [{ ...raid('golem', 50), result: { outcome: 'won', at: 1, lastHit: ['wife'] } }]);
      const next = m.tryDemoBoss(state, day(1), boss, level);
      const tried = next.raids[0];
      assert.deepEqual([tried.week, tried.boss, tried.level, tried.result], [WEEK, boss, level, undefined], `${boss} L${level}`);
      assert.equal(next.raids.filter((item) => item.week === WEEK).length, 1, 'one boss this week');
      const full = m.bossMaxHp(state, boss, level, WEEK);
      const fight = m.bossFight(next, tried, day(1));
      assert.ok(Math.abs(fight.hp - full) < 1, `${boss} L${level}: ${fight.hp} left of ${full}`);
      assert.ok(fight.damageBy.husband + fight.damageBy.wife > 0, 'this week\'s quests still hit it');
    }
  }
  const onBreak = m.advanceDays(withBreak(game()), '2027-01-02');
  assert.equal(m.tryDemoBoss(onBreak, '2027-01-02', 'ogre', 2), 'break.error.closed');
});

/** This week's boss in the demo, its strength set by hand at `at` on Tuesday; `logs` are quests of that day. */
const AT = Date.parse(`${day(1)}T12:00:00`);
const setTo = (boss, strength, { logs = [], state = m.tryDemoBoss(game(logs), day(1), boss, 1), at = AT } = {}) => m.setDemoStrength(state, day(1), at, strength);
const fightOn = (state, date = day(1)) => m.bossFight(state, state.raids[0], date);
const after = (minutes, by, extra = {}) => log(day(1), by, { baseXp: 20, category: 'none', group: 'main', timestamp: AT + minutes * 60_000, ...extra });
const withLogs = (state, ...logs) => ({ ...state, logs: [...logs, ...state.logs] });

check('demo strengths: Snow Golem frost 0–5, melted by a Heavy quest, one more the next night', () => {
  for (let frost = 0; frost <= 5; frost += 1) {
    const state = setTo('golem', { frost });
    assert.equal(fightOn(state).frost, frost);
    const hit = after(1, 'wife');
    close(fightOn(withLogs(state, hit)).hits[hit.id].damage, Math.round(20 * (1 - 0.1 * frost)), `${frost} layers`);
    assert.equal(fightOn(state, day(2)).frost, Math.min(5, frost + 1), 'midnight as usual');
    assert.equal(fightOn(withLogs(state, after(1, 'wife', { group: 'heavy' }))).frost, 0);
  }
});

check('demo strengths: the Dust Dragon\'s shield faces whoever is picked, then turns at midnight', () => {
  for (const [faces, other] of [['husband', 'wife'], ['wife', 'husband']]) {
    const state = setTo('dragon', { faces });
    const [shielded, exposed] = [after(1, faces), after(2, other)];
    const fight = fightOn(withLogs(state, shielded, exposed));
    assert.equal(fight.shieldFaces, faces);
    assert.equal(fight.hits[shielded.id].damage, 10);
    assert.equal(fight.hits[exposed.id].damage, 25);
    assert.equal(fightOn(state, day(2)).shieldFaces, other);
  }
});

check('demo strengths: the Twins on a heal day, a shield day, or enraged with either one left', () => {
  const base = m.tryDemoBoss(game(), day(1), 'twins', 1);
  const half = base.raids[0].maxHp / 2;
  const hit = after(1, 'wife');
  // Heal day (Tuesday is a shield day by itself): both take the same, and Bulan heals at midnight.
  const heal = withLogs(setTo('twins', { twins: 'heal' }, { state: base }), hit);
  assert.deepEqual([fightOn(heal).twinHeal, fightOn(heal).twinShield], [true, false]);
  close(fightOn(heal).twins.b, half - 10);
  close(fightOn(heal, day(2)).twins.b, half, 'healed');
  // Shield day: Sulan takes 20% less, nobody heals.
  const shield = withLogs(setTo('twins', { twins: 'shield' }, { state: base }), hit);
  assert.deepEqual([fightOn(shield).twinHeal, fightOn(shield).twinShield], [false, true]);
  close(fightOn(shield).twins.a, half - 8);
  close(fightOn(shield, day(2)).twins.b, half - 10, 'no heal');
  // Enraged: one left, 20% less damage, healing itself at midnight.
  for (const [left, gone] of [['a', 'b'], ['b', 'a']]) {
    const state = withLogs(setTo('twins', { twins: left === 'a' ? 'sulan' : 'bulan' }, { state: base }), hit);
    const fight = fightOn(state);
    assert.equal(fight.twins[gone], 0);
    close(fight.twins[left], half - 16);
    close(fight.hp, half - 16);
    assert.equal(fight.defeated, false);
    close(fightOn(state, day(2)).twins[left], half);
    // Back to a heal day after a hit: the fallen twin is up again.
    const back = m.setDemoStrength(state, day(1), AT + 5 * 60_000, { twins: 'heal' });
    close(fightOn(back).twins[gone], half);
    close(fightOn(back).twins[left], half - 16, 'the hit stays');
  }
});

check('demo strengths: any set of the Ogre\'s totems, the oldest broken first; the Goblin with 0–4 guards', () => {
  const all = ['healing', 'wind', 'shield'];
  const sets = [[], ...all.map((item) => [item]), ['healing', 'wind'], ['healing', 'shield'], ['wind', 'shield'], all, ['shield', 'wind', 'healing']];
  for (const totems of sets) {
    const state = setTo('ogre', { totems });
    assert.deepEqual(fightOn(state).totems, totems);
    assert.deepEqual(fightOn(withLogs(state, after(1, 'both'))).totems, totems.slice(1), 'a Both quest breaks the oldest');
    if (!totems.includes('wind')) {
      const hit = after(1, 'wife');
      assert.equal(fightOn(withLogs(state, hit)).hits[hit.id].damage, totems.includes('shield') ? 10 : 20);
    }
    assert.equal(fightOn(state, day(2)).totems.length, Math.min(3, totems.length + 1));
  }
  for (let guards = 0; guards <= 4; guards += 1) {
    const state = setTo('goblin', { guards });
    const fight = fightOn(state);
    assert.equal(fight.guards.length, guards);
    assert.ok(fight.guards.every((guard) => guard.hp === guard.max && guard.hp > 0));
    assert.equal(fightOn(state, day(2)).guards.length, Math.min(4, guards + 2));
  }
});

check('demo: "Skip to next night" puts the boss through a night by the usual rules, as often as asked; the day stays', () => {
  const skip = (state, minutes) => m.skipDemoNight(state, day(1), AT + minutes * 60_000);
  // The Golem: a frost layer a night, 5 at most. Later quests meet the new strength; earlier hits stay.
  let golem = withLogs(setTo('golem', { frost: 3 }), after(1, 'wife'));
  const before = fightOn(golem);
  golem = skip(golem, 2);
  assert.equal(fightOn(golem).frost, 4);
  assert.deepEqual(fightOn(golem).hits, before.hits);
  assert.equal(fightOn(skip(skip(golem, 3), 4)).frost, 5);
  assert.equal(fightOn(golem, day(2)).frost, 5, 'the real midnight still comes');
  // A pick right before a night is kept (the night built on it); one after it can be replaced.
  const picked = m.setDemoStrength(skip(setTo('golem', { frost: 1 }), 1), day(1), AT + 120_000, { frost: 0 });
  assert.equal(fightOn(picked).frost, 0);
  assert.equal(m.setDemoStrength(picked, day(1), AT + 180_000, { frost: 2 }).raids[0].demo.length, 3);
  // The Dragon's shield turns each night.
  const dragon = setTo('dragon', { faces: 'wife' });
  assert.deepEqual([fightOn(skip(dragon, 1)).shieldFaces, fightOn(skip(skip(dragon, 1), 2)).shieldFaces], ['husband', 'wife']);
  // The twins: Sulan heals Bulan, then Wednesday's heal day, Thursday's shield day…; an enraged one heals itself.
  const twins = withLogs(setTo('twins', { twins: 'heal' }), after(1, 'wife', { baseXp: 60 }));
  const hurt = fightOn(twins);
  const healed = fightOn(skip(twins, 2));
  assert.ok(healed.twins.b > hurt.twins.b);
  close(healed.twins.a, hurt.twins.a);
  close(healed.hp, healed.twins.a + healed.twins.b, 'the total follows');
  assert.deepEqual([healed.twinHeal, healed.twinShield], [true, false]);
  assert.deepEqual([fightOn(skip(skip(twins, 2), 3)).twinHeal, fightOn(skip(skip(twins, 2), 3)).twinShield], [false, true]);
  const rage = withLogs(setTo('twins', { twins: 'bulan' }), after(1, 'wife', { baseXp: 60 }));
  assert.ok(fightOn(skip(rage, 2)).twins.b > fightOn(rage).twins.b);
  assert.equal(fightOn(skip(rage, 2)).twins.a, 0);
  // The Ogre: the healing totem heals and one more rises. The Goblin: 2 more guards, 4 at most.
  const ogre = withLogs(setTo('ogre', { totems: ['healing'] }), after(1, 'wife', { baseXp: 60 }));
  assert.ok(fightOn(skip(ogre, 2)).hp > fightOn(ogre).hp);
  assert.equal(fightOn(skip(ogre, 2)).totems.length, 2);
  assert.deepEqual([1, 2, 3].map((nights) => {
    let state = setTo('goblin', { guards: 0 });
    for (let night = 1; night <= nights; night += 1) state = skip(state, night);
    return fightOn(state).guards.length;
  }), [2, 4, 4]);
  // Kept by the demo's save; refused without a boss or once the fight is over; demo only.
  assert.equal(m.parseGameState(JSON.parse(JSON.stringify(golem)), day(1), false, true).raids[0].demo.at(-1).night, true);
  assert.equal(m.skipDemoNight({ ...game(), raids: [{ week: WEEK, rest: true }] }, day(1), AT), 'raid.error.noBoss');
  assert.equal(m.skipDemoNight(m.beatDemoBoss(setTo('golem', { frost: 0 }), day(1)), day(1), AT), 'raid.error.over');
  assert.match(source('src/context/GameContext.tsx'), /skipDemoNight: \(\) =>\s*demo\s*\?/);
});

check('the night scene: what a night did to the boss, a line each; the demo button opens the Boss screen to play it', () => {
  const night = (state, minutes = 2) => m.nightChanges(fightOn(state), fightOn(m.skipDemoNight(state, day(1), AT + minutes * 60_000)));
  assert.deepEqual(night(setTo('golem', { frost: 3 })), [{ kind: 'frost' }]);
  assert.deepEqual(night(setTo('golem', { frost: 5 })), [], '5 layers at most');
  assert.deepEqual(night(setTo('dragon', { faces: 'wife' })), [{ kind: 'shield', faces: 'husband' }]);
  assert.deepEqual(night(setTo('goblin', { guards: 1 })), [{ kind: 'guards', count: 2 }]);
  assert.deepEqual(night(setTo('goblin', { guards: 4 })), []);
  const ogre = night(withLogs(setTo('ogre', { totems: ['healing'] }), after(1, 'wife', { baseXp: 60 })));
  assert.deepEqual(ogre.map((change) => change.kind), ['heal', 'totem']);
  assert.ok(ogre[0].hp > 0);
  const twins = night(withLogs(setTo('twins', { twins: 'heal' }), after(1, 'wife', { baseXp: 60 })));
  assert.deepEqual(twins.map((change) => change.who ?? change.kind), ['bulan', 'twinHeal']);
  // Last night's heal and today's shield are two days: they never share a heading.
  assert.deepEqual(twins.map(m.isToday), [false, true]);
  const shieldDay = night(setTo('twins', { twins: 'heal' }), 2);
  assert.ok(shieldDay.every((change) => change.kind !== 'heal'), 'Bulan at full HP: nothing to heal');
  const rage = night(withLogs(setTo('twins', { twins: 'bulan' }), after(1, 'wife', { baseXp: 60 })));
  assert.deepEqual(rage.map((change) => change.who ?? change.kind), ['bulan'], 'an enraged twin only heals itself');
  // Played in its place among the hits: the first visit of a new day, or a night skipped to in the demo. Once.
  const replay = source('src/components/raid/useBossReplay.ts');
  assert.match(replay, /if \(sameWeek && nightDay < day\)/);
  assert.match(replay, /writeStorage\(nightKey, `\$\{raid\.week\}\|\$\{day\}\|\$\{nightAt\}`\)/);
  assert.match(source('src/components/demo/DemoTryBoss.tsx'), /if \(result\.ok\) onWatch\(\);/);
  // The scene's length is the same in the script and in the styles; everything new stands still with reduced motion.
  const css = source('src/index.css');
  assert.match(replay, /export const NIGHT_MS = 5000;/);
  for (const name of ['night', 'moon']) assert.match(css, new RegExp(`px-raid-${name} 5s linear both`), name);
  const still = css.slice(css.indexOf('  .raid-flame,'), css.indexOf('animation: none', css.indexOf('  .raid-flame,')));
  for (const name of ['drip', 'burst', 'spark', 'night', 'moon', 'nightglow', 'drop', 'sprout']) assert.ok(still.includes(`.raid-${name},`), name);
  for (const language of ['en', 'vi']) {
    for (const key of ['title', 'heal', 'frost', 'shield', 'totem', 'guards', 'today', 'twinShield', 'twinHeal', 'twinRest', 'nothing']) assert.ok(m.translations[language][`raid.night.${key}`], `${language} ${key}`);
  }
});

check('the calendar shows each day\'s MVP: their portrait in their colour, and their name for screen readers', () => {
  const view = source('src/components/calendar/CalendarView.tsx');
  assert.match(view, /const mvp = dayMvp\(dayLogs, date\);/);
  assert.match(view, /\{mvp && <MvpPortrait id=\{mvp\} \/>\}/);
  assert.match(view, /mvp \? ` · MVP: \$\{name\(mvp\)\}` : ''/);
  assert.match(view, /t\('calendar\.legendMvp'\)/);
});

check('demo strengths: earlier hits stay as they were; unused picks leave no trace; demo only', () => {
  const early = log(day(1), 'wife', { baseXp: 20, category: 'none', timestamp: AT - 60_000 });
  const plain = m.tryDemoBoss(game([early]), day(1), 'golem', 1);
  const set = setTo('golem', { frost: 5 }, { state: plain });
  assert.deepEqual(fightOn(set).hits[early.id], fightOn(plain).hits[early.id]);
  close(fightOn(set).hp, fightOn(plain).hp);
  // Several tries in a row keep only the last; one a quest followed is kept.
  const again = m.setDemoStrength(set, day(1), AT + 1000, { frost: 2 });
  assert.equal(again.raids[0].demo.length, 1);
  const hit = after(1, 'wife');
  const later = m.setDemoStrength(withLogs(again, hit), day(1), AT + 120_000, { frost: 0 });
  assert.equal(later.raids[0].demo.length, 2);
  assert.equal(fightOn(later).hits[hit.id].damage, 16, 'hit at 2 layers');
  // Bringing a boss again starts from the day's own strength.
  assert.equal(m.tryDemoBoss(later, day(1), 'golem', 1).raids[0].demo, undefined);
  // Nothing to set without a boss, or once it's beaten.
  assert.equal(m.setDemoStrength({ ...game(), raids: [{ week: WEEK, rest: true }] }, day(1), AT, { frost: 1 }), 'raid.error.noBoss');
  assert.equal(m.setDemoStrength(game([], [{ ...raid('golem', 50), result: { outcome: 'won', at: 1 } }]), day(1), AT, { frost: 1 }), 'raid.error.over');
  // Kept in the demo's save (malformed values dropped), never in a household's.
  const saved = JSON.parse(JSON.stringify(later));
  assert.deepEqual(m.parseGameState(saved, day(1), false, true).raids[0].demo, later.raids[0].demo);
  assert.equal(m.parseGameState(saved, day(1), false).raids[0].demo, undefined);
  saved.raids[0].demo = [{ at: 1, date: day(1), frost: 9, guards: -1, totems: ['wind', 'wind', 'fire'], twins: 'x', faces: 'cat' }, { frost: 1 }];
  assert.deepEqual(m.parseGameState(saved, day(1), false, true).raids[0].demo, [{ at: 1, date: day(1), totems: ['wind'] }]);
  assert.match(source('src/context/GameContext.tsx'), /setDemoStrength: \(strength\) =>\s*demo\s*\?/);
  // The day picker is gone; the settings sit under "Bring this boss", next to "Beat this week's boss".
  const panel = source('src/components/demo/DemoTryBoss.tsx');
  for (const use of ['tryDemoBoss(boss, level)', 'setDemoStrength(strength)', 'beatDemoBoss()', 'escapeDemoBoss()']) assert.ok(panel.includes(`show(${use})`), use);
  assert.doesNotMatch(panel, /className="w-full"/, 'no button across the whole card on wide screens');
  for (const file of ['src/context/GameContext.tsx', 'src/components/demo/DemoTryBoss.tsx', 'src/components/raid/BossView.tsx']) {
    assert.doesNotMatch(source(file), /bossDay|previewBossDay|demoDay/, file);
  }
  for (const language of ['en', 'vi']) {
    for (const key of ['demoBossPick', 'demoLevelPick', 'demoTryBossStart', 'demoStrength', 'demoStrengthOf', 'demoHp', 'demoNight', 'demoNightHint', 'demoStrengthNone', 'demoFrost', 'demoFaces', 'demoTwins', 'demoTwins.heal', 'demoTwins.shield', 'demoTwins.enraged', 'demoTwinLeft', 'demoTotems', 'demoTotemsHint']) {
      assert.ok(m.translations[language][`settings.${key}`], `${language} ${key}`);
    }
    assert.equal(m.translations[language]['settings.demoBossDay'], undefined);
  }
});

check('Vietnamese: every skill says who gets what, compared to whom; themes are "giao diện"; both languages take the same values', () => {
  const { en, vi } = m.translations;
  for (const skill of m.SKILL_POOL) assert.match(vi[skill.descriptionKey], /[Bb]ạn /, skill.descriptionKey);
  assert.match(vi['skill.seesaw.desc'], /ít vàng hơn hoặc bằng người ấy.*nhiều vàng hơn người ấy/);
  assert.deepEqual(Object.entries(vi).filter(([, text]) => /chủ đề/i.test(text)).map(([key]) => key), []);
  // The Chronicle countdown names its units in the player's language.
  assert.deepEqual(['dashboard.unitDays', 'dashboard.unitHours', 'dashboard.unitMinutes'].map((key) => vi[key]), ['ngày', 'giờ', 'phút']);
  assert.doesNotMatch(source('src/components/dashboard/ChronicleHeader.tsx'), /digit\(\w+, '/);
  const values = (text) => [...new Set(text.match(/\{\{\w+\}\}/g) ?? [])].sort().join();
  for (const key of Object.keys(en)) assert.equal(values(vi[key]), values(en[key]), key);
  // Fortune's Favor stopped giving tickets in v1.11.
  assert.doesNotMatch(en['skills.normalTicketHelp'] + vi['skills.normalTicketHelp'], /Fortune's Favor|Vòng quay hào phóng/);
  // It pays spin gold, not tickets, since v1.11: its Vietnamese name no longer promises any.
  assert.equal(vi['skill.fortunesFavor.name'], 'Vòng quay hào phóng');
});

// --- The Boss screen ---------------------------------------------------------------------------------------------
check('the Boss screen: a Boss tab, a banner on Home, the cabin scene left as it was', () => {
  assert.match(source('src/components/auth/Navigation.tsx'), /const PRIMARY: AppView\[\] = \['dashboard', 'tasks', 'boss', 'skills'\];/);
  assert.match(source('src/App.tsx'), /view === 'boss' && <BossView /);
  assert.match(source('src/components/dashboard/DashboardView.tsx'), /<BossBanner onOpen=\{\(\) => onNavigate\('boss'\)\} \/>/);
  assert.doesNotMatch(source('src/components/dashboard/CabinScene.tsx'), /[Bb]oss/, 'no boss in the cabin scene');
  for (const language of ['en', 'vi']) assert.ok(m.translations[language]['nav.boss'], language);
  assert.equal(m.translations.vi['nav.boss'], 'Trùm');
});

check('the arena draws each strength, with a short tooltip; nothing the arena shows is also written out', () => {
  const arena = source('src/components/raid/BossArena.tsx');
  for (const key of ['raid.tip.frost', 'raid.tip.ward', 'raid.tip.twinsShield', 'raid.tip.twinsHeal', 'raid.tip.twinsEnraged', 'raid.tip.totemBreak', 'raid.tip.guards']) {
    assert.ok(arena.includes(`'${key}'`), key);
  }
  assert.match(arena, /Each guard's own HP bar/);
  assert.match(arena, /The oldest totem, the next to break, is cracked/);
  assert.equal(Object.keys(m.translations.en).filter((key) => key.startsWith('raid.strength.')).length, 0);
  // Each boss in its own lair.
  const lair = source('src/components/raid/BossLair.tsx');
  for (const name of ['FrozenRuins', 'DustCrypt', 'MoldCellar', 'OgreDen', 'JunkCave', 'EmptyArena']) assert.match(lair, new RegExp(`function ${name}\\(`), name);
});

check('the Boss screen replays new hits, shows the battle log and the reward cards, and the victory after a win', () => {
  const view = source('src/components/raid/BossView.tsx');
  assert.match(view, /useBossReplay\(/);
  assert.match(view, /<RewardGrid grid=\{rewardGrid\} \/>/);
  assert.match(view, /<BattleLog /);
  const replay = source('src/components/raid/useBossReplay.ts');
  assert.match(replay, /export const MAX_REPLAY = 6;/);
  assert.match(replay, /prefersReducedMotion\(\) \|\| getQuality\(\) === 'low'/, 'no replay with reduced motion or low graphics');
  // After a win, each player is taken to the Boss screen once (remembered on the device by boss week).
  const watcher = source('src/components/raid/BossVictoryWatcher.tsx');
  assert.match(watcher, /victory\.current\(\)/);
  // Not while the Wheel turns: no screen opens then, and the victory would count as seen.
  assert.match(watcher, /if \(otherDialog \|\| wheelBusy \|\| !week/);
  assert.match(watcher, /\[otherDialog, wheelBusy, week, key, activeCharacter, canActAs\]/);
  assert.match(source('src/App.tsx'), /setBossCelebrate\(true\);\s*setView\('boss'\);/);
});

check('the next level shows only while the upgrade button or the pips are hovered or tapped, and never hides under a bubble', () => {
  const view = source('src/components/skills/SkillsView.tsx');
  const picker = source('src/components/skills/SkillPickerModal.tsx');
  for (const file of [view, picker]) {
    assert.match(file, /showNext=\{next\.showNext\}/);
    assert.match(file, /onPreview=\{next\.setPips\}/);
    assert.match(file, /<UpgradePreview onShow=\{next\.setButton\}>/);
  }
  // On a phone, tapping Upgrade opens the dialog, which shows both values.
  assert.match(source('src/components/skills/SkillConfirm.tsx'), /level=\{choice\.level\} showNext /);
  // The bubble goes above by default; below when asked and there's room, else above again.
  const area = { width: 400, height: 800, top: 60, bottom: 740 };
  const at = (top, prefer) => m.placeBubble({ top, bottom: top + 20, left: 50, right: 150 }, { width: 200, height: 80 }, area, 'left', prefer).side;
  assert.deepEqual([at(400), at(400, 'below'), at(700, 'below'), at(70)], ['above', 'below', 'above', 'below']);
});

check('the boss theme: an original 32-bar battle song in A minor, its harmony always in the chord', () => {
  const song = m.BOSS_FIGHT;
  assert.equal(m.SONGS.bossFight, song);
  assert.deepEqual([song.bpm, song.stepsPerBeat, song.melody.length, song.chords.length], [165, 4, 32, 32]);
  const steps = m.compileSong(song);
  assert.equal(steps.length, 32 * 16);
  assert.deepEqual(m.chordTones('Am'), [9, 0, 4]);
  assert.deepEqual(m.chordTones('Bb'), [10, 2, 5]);
  steps.forEach((events, step) => {
    const tones = m.chordTones(song.chords[Math.floor(step / 16)]);
    const lead = events.find((event) => event.voice === 'lead');
    for (const { voice, midi } of events) {
      if (voice === 'harmony' || voice === 'arp') assert.ok(tones.includes(midi % 12), `${voice} at step ${step}`);
      if (voice === 'harmony') assert.ok(lead.midi - midi >= 3 && lead.midi - midi <= 9, 'under the lead');
    }
    if (step % 16 === 0) assert.ok(tones.includes(lead.midi % 12), `bar ${step / 16 + 1} opens on its chord`);
  });
  const count = (voice) => steps.flat().filter((event) => event.voice === voice).length;
  assert.ok(count('kick') === 32 * 4 && count('arp') === 32 * 16 && count('bass') === 32 * 11);
  // The other songs sound as before: no arpeggio.
  assert.equal(m.compileSong(m.SONG).flat().filter((event) => event.voice === 'arp').length, 0);
});

check('the boss theme plays only on the Boss tab while the boss stands; the usual music goes on where it was', () => {
  const view = source('src/components/raid/BossView.tsx');
  assert.match(view, /const standing = !!live && \(frame \? !shownBeaten : !live\.fight\.over\);/);
  assert.match(view, /setBossMusic\(standing\);\s*return \(\) => setBossMusic\(false\);/);
  assert.match(source('src/context/AudioContext.tsx'), /bossMusic \? \['bossFight'\] : \(songPreview \?\? activeTrial\(today\)\?\.music \?\? \['brickroad'\]\)/);
  const engine = new m.ChiptuneEngine();
  engine.step = 8 * 5 + 3;
  engine.setPlaylist(['bossFight']);
  assert.deepEqual([engine.songId, engine.step], ['bossFight', 0]);
  engine.step = 200;
  engine.setPlaylist(['brickroad']);
  assert.deepEqual([engine.songId, engine.step], ['brickroad', 40], 'from the bar it was at');
  engine.setPlaylist(['bossFight']);
  assert.equal(engine.step, 0, 'the battle always starts with its riff');
  // A trial's song goes on too, not a new random one.
  engine.setPlaylist(['jingleBells', 'merryChristmas']);
  const song = engine.songId;
  engine.step = engine.songData.stepsPerBar * 3;
  engine.setPlaylist(['bossFight']);
  engine.setPlaylist(['jingleBells', 'merryChristmas']);
  assert.deepEqual([engine.songId, engine.step], [song, engine.songData.stepsPerBar * 3]);
});

check('the twins are Sulan and Bulan', () => {
  for (const language of ['en', 'vi']) {
    assert.equal(m.translations[language]['raid.twinA'], 'Sulan');
    assert.equal(m.translations[language]['raid.twinB'], 'Bulan');
  }
  assert.match(m.translations.en['raid.tip.twinsShield'], /Bulan shields Sulan/);
});

check('reward cards: a dark panel, one ornate back for every card, rarity-coloured fronts, crimson frames for high rewards', () => {
  assert.match(source('src/components/raid/RewardGrid.tsx'), /<section className="raid-panel/);
  const card = source('src/components/raid/RewardCard.tsx');
  // A back never gives away what's under it.
  assert.match(card, /<span className="rc-glow rc-frame-gold absolute inset-0/);
  assert.match(card, /high \? 'rc-frame-crimson' : 'rc-frame-gold'/);
  assert.match(card, /rc-front-dim/, 'cards nobody took are greyed');
  const { CARD_RARITY } = m;
  assert.equal(CARD_RARITY, undefined, 'a UI constant, not game logic');
  const css = source('src/index.css');
  for (const rule of ['.rc-frame-gold', '.rc-frame-crimson', '.rc-back', '.rc-front', '.raid-panel']) assert.ok(css.includes(rule), rule);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\) \{\s*\.raid-float,[\s\S]*?\.rc-aura \{\s*animation: none;/);
  assert.match(css, /\.raid-panel \{\s*background: linear-gradient\(180deg, #2b2118 0%, #1a1410 100%\);/);
});

check('reward cards are readable: big text, an item sized to the card, rarity beyond colour, labels for screen readers', () => {
  const card = source('src/components/raid/RewardCard.tsx');
  const grid = source('src/components/raid/RewardGrid.tsx');
  // No text under 12px on a card, and the amount in words (not a 9px corner badge).
  assert.doesNotMatch(card, /text-\[(?:[0-9]|1[01])px\]/, 'no text under 12px');
  assert.match(card, /text-base font-extrabold leading-tight text-\[#2b1a12\]">\{amount\}/);
  // The item fills about two thirds of a box sized to the card, at a whole-number scale.
  assert.match(card, /new ResizeObserver/);
  assert.match(card, /Math\.floor\(\(size \* 0\.68\) \/ longest\)/);
  // Rarity pips (1 to 4) and the rarity in the label; colours at 4.5:1 or more.
  assert.match(card, /RARITY_PIPS: Record<Rarity, number> = \{ common: 1, rare: 2, epic: 3, legendary: 4 \}/);
  assert.match(card, /common: '#2f6b2b', rare: '#2f5aa8', epic: '#8a3fb0', legendary: '#9a3412'/);
  assert.match(grid, /raid\.cards\.cardUp', \{ n: index \+ 1, reward, rarity: t\(`raid\.rarity\.\$\{CARD_RARITY\[card\.kind\]\}`\), owner \}/);
  assert.match(grid, /raid\.cards\.takenRandom' : 'raid\.cards\.takenBy'/);
  // Cards nobody took stay readable; turned-over cards stay focusable; a flip is read out.
  assert.doesNotMatch(card, /bg-black\//, 'no dark overlay over the text');
  assert.match(card, /aria-disabled=\{disabled\}/);
  assert.doesNotMatch(card, /\sdisabled=\{disabled\}/, 'never the disabled attribute: it drops the card from the tab order');
  assert.match(source('src/index.css'), /\.rc-card:not\(\[aria-disabled='true'\]\):hover \.rc-glow/);
  assert.match(grid, /<p className="sr-only" aria-live="polite">\s*\{announce\}/);
  // On a desktop the grid stays about phone-card size.
  assert.match(grid, /mx-auto grid w-full max-w-\[35rem\] grid-cols-3/);
  for (const key of ['raid.cards.notTaken', 'raid.cards.takenBy', 'raid.cards.takenRandom', 'raid.cards.youGot', 'raid.rarity.common', 'raid.rarity.legendary']) {
    assert.ok(m.translations.en[key] && m.translations.vi[key], key);
  }
});

check('demo "Let the boss escape": this week\'s boss is last week\'s escaped boss, this week is quiet, the next boss a level lower', () => {
  const today = day(9); // Wednesday of the second boss week
  const week = m.weekStart(today);
  const tried = m.tryDemoBoss(game(), today, 'ogre', 3);
  const escaped = m.escapeDemoBoss(tried, today);
  assert.deepEqual(escaped.raids[0], { week, rest: true }, 'a quiet week');
  assert.deepEqual([escaped.raids[1].week, escaped.raids[1].boss, escaped.raids[1].level, escaped.raids[1].result], [m.addDays(week, -7), 'ogre', 3, { outcome: 'escaped' }]);
  assert.equal(m.raidThisWeek(escaped, today).rest, true);
  assert.equal(m.latestBossWeek(escaped.raids).boss, 'ogre', 'the caption names the boss that got away');
  assert.deepEqual([m.upcomingBoss(escaped, today).level, m.upcomingBoss(escaped, today).week], [2, m.addDays(week, 7)], 'next Monday, a level lower');
  assert.equal(m.openGrid(escaped), null, 'no reward cards');
  assert.equal(m.advanceDays(escaped, today), escaped, 'settled as it is');
  // With no boss this week, the boss that would come next escapes.
  const plain = m.escapeDemoBoss(game(), today);
  assert.equal(plain.raids[0].rest, true);
  assert.equal(plain.raids[1].result.outcome, 'escaped');
  // Not during a break; demo only, on the Demo mode tab.
  assert.equal(m.escapeDemoBoss(m.advanceDays(withBreak(game()), '2027-01-02'), '2027-01-02'), 'break.error.closed');
  assert.match(source('src/context/GameContext.tsx'), /escapeDemoBoss: \(\) =>\s*demo\s*\? done\(commit\(\{ id: newOpId\(\), update: \(current\) => escapeDemoBoss\(current, localDateKey\(\)\) \}\)\.result\)\s*: fail\('household\.error\.notAllowed'\)/);
  for (const key of ['settings.demoEscape']) assert.ok(m.translations.en[key] && m.translations.vi[key], key);
});

check('demo "Get a Streak Shield": a shield for the player, and a 3-day streak if none needs one yet', () => {
  const today = day(3); // Thursday of the first boss week
  const base = game();
  const given = m.giveDemoShield(base, today, 'wife');
  assert.equal(m.shieldsOwned(given, 'wife'), 1);
  assert.equal(m.shieldsOwned(given, 'husband'), 0, 'only the player playing');
  // A 3-day streak on one quest, ending yesterday, so the shield has something to keep today.
  const sample = given.logs.filter((log) => log.id.startsWith('demo-shield-wife-'));
  assert.deepEqual(sample.map((log) => log.date).sort(), [day(0), day(1), day(2)]);
  assert.equal(new Set(sample.map((log) => log.taskId)).size, 1);
  assert.ok(sample.every((log) => log.completedBy === 'wife'));
  const keep = m.shieldableStreaks(given, 'wife', today);
  assert.ok(keep.length >= 1 && keep[0].days >= 3, JSON.stringify(keep));
  // Again: one more shield, no more sample quests (a streak already needs one).
  const again = m.giveDemoShield(given, today, 'wife');
  assert.equal(m.shieldsOwned(again, 'wife'), 2);
  assert.equal(again.logs.length, given.logs.length);
  // Then the shield can be used as usual.
  const used = m.shieldStreaksOnState(given, 'wife', today);
  assert.equal(typeof used, 'object');
  assert.equal(m.shieldsOwned(used, 'wife'), 0);
  // Not during a break (shields can't be used then).
  assert.equal(m.giveDemoShield(m.advanceDays(withBreak(game()), '2027-01-02'), '2027-01-02', 'wife'), 'break.error.closed');
  // Demo only, on the Demo mode tab.
  assert.match(source('src/context/GameContext.tsx'), /getDemoShield: \(\) =>\s*demo\s*\? done\(commit\(\{ id: newOpId\(\), update: \(current\) => giveDemoShield\(current, localDateKey\(\), myCharacter\) \}\)\.result\)\s*: fail\('household\.error\.notAllowed'\)/);
  assert.match(source('src/components/demo/DemoView.tsx'), /<DemoShield \/>/);
  // Used from the Quests tab (any player, before or after their first skill); the count shows on the character card.
  const today2 = source('src/components/dashboard/TodayCard.tsx');
  assert.doesNotMatch(today2, /shield\.useCount|activateStreakShield/, 'not on the Today card any more');
  assert.match(today2, /t\('shield\.doneOne'\)/, 'Home still says when a shield is up');
  const tasks = source('src/components/tasks/TasksView.tsx');
  assert.match(tasks, /\{!showingYesterday && <StreakShieldAction \/>\}/);
  const action = source('src/components/tasks/StreakShieldAction.tsx');
  assert.match(action, /const offer = canActAs\(activeCharacter\) && shields > 0 && !usedToday && keepable\.length > 0;/);
  assert.match(action, /<Modal open=\{open\} onClose=\{\(\) => setOpen\(false\)\} title=\{t\('shield\.confirmTitle'\)\}>/, 'it always asks first');
  const card = source('src/components/dashboard/CharacterCard.tsx');
  assert.match(card, /\{shields > 0 && \(\s*<InventoryItem label=\{shieldLabel\} amount=\{shields\} tone="azure">/);
  // Five slots (with big counts) don't fit one row on a phone: each is a slot of its own, and they wrap.
  assert.match(card, /<div className="flex flex-wrap gap-x-2\.5 gap-y-3">/);
  assert.match(card, /wrapperClassName="px-slot inline-flex h-10"/);
  assert.doesNotMatch(card, /divide-x-2/, 'no single strip that runs off the card');
  for (const key of ['shield.tooltip', 'shield.tooltipOne']) {
    assert.ok(m.translations.en[key] && m.translations.vi[key], key);
    assert.match(m.translations.en[key], /Quests tab/);
  }
  for (const key of ['settings.demoShield', 'settings.demoShieldHint', 'settings.demoShieldDone']) assert.ok(m.translations.en[key] && m.translations.vi[key], key);
});

check('demo "Unlock all themes and avatars": everything can be worn, and locking undoes it exactly', () => {
  const today = '2026-12-28'; // after the Christmas trial
  const base = { ...game(), cosmetics: { ...game().cosmetics, themes: ['forest'], avatars: { husband: ['monk'], wife: [] }, activeAvatar: { husband: 'monk', wife: 'mage' } } };
  const on = m.setDemoUnlock(base, true, 'forest', today);
  for (const theme of m.THEMES) assert.ok(m.themeAvailable(on.cosmetics, theme, today), theme);
  for (const id of ['husband', 'wife']) for (const avatar of m.AVATARS[id]) assert.ok(m.avatarAvailable(on.cosmetics, id, avatar, today), avatar);
  assert.deepEqual([on.cosmetics.themes, on.cosmetics.avatars], [base.cosmetics.themes, base.cosmetics.avatars], 'nothing is really unlocked');
  assert.equal(m.setDemoUnlock(on, true, 'cottage', today), on, 'already on: what was worn before is kept');
  // Wearing a locked avatar survives the daily upkeep and a reload of the demo.
  const wearing = { ...on, cosmetics: { ...on.cosmetics, activeAvatar: { husband: 'sailor', wife: 'captain' } } };
  const stored = JSON.parse(JSON.stringify(m.advanceDays(wearing, today)));
  const reloaded = m.parseGameState(stored, today, true, true);
  assert.deepEqual(reloaded.cosmetics.activeAvatar, { husband: 'sailor', wife: 'captain' });
  assert.deepEqual(reloaded.cosmetics.demoUnlock, on.cosmetics.demoUnlock);
  const off = m.setDemoUnlock(reloaded, false, 'mushroom', today);
  assert.deepEqual(off.cosmetics, base.cosmetics, 'back to exactly what it was');
  // An avatar that's still unlocked stays on; one earned meanwhile is kept.
  const earned = { ...on, cosmetics: { ...on.cosmetics, avatars: { husband: ['monk'], wife: ['baker'] }, activeAvatar: { husband: 'knight', wife: 'baker' } } };
  assert.deepEqual(m.setDemoUnlock(earned, false, 'forest', today).cosmetics.activeAvatar, { husband: 'knight', wife: 'baker' });
  // Never in a household: a save that carries it loads without it, with nothing extra to wear.
  const household = m.parseGameState(stored, today);
  assert.equal(household.cosmetics.demoUnlock, undefined);
  assert.deepEqual(household.cosmetics.activeAvatar, { husband: 'knight', wife: 'mage' });
  assert.match(source('src/context/GameContext.tsx'), /setDemoUnlock: \(on, theme\) =>\s*demo\s*\?/);
  assert.match(source('src/components/demo/DemoView.tsx'), /<DemoWardrobe \/>/);
  for (const key of ['settings.demoUnlock', 'settings.demoUnlockHint', 'settings.demoLock', 'settings.demoLockHint']) assert.ok(m.translations.en[key] && m.translations.vi[key], key);
});

check('the Demo mode tab: every demo tool in one place, only in demo mode', () => {
  const nav = source('src/components/auth/Navigation.tsx');
  assert.match(nav, /\{ id: 'demo', icon: Gamepad, label: 'nav\.demo', demoOnly: true \}/);
  assert.match(nav, /return items\.filter\(\(item\) => !item\.demoOnly \|\| demoMode\);/);
  assert.doesNotMatch(nav, /\{items\.map|\{items\s*\.filter/, 'both navs use the filtered list');
  const app = source('src/App.tsx');
  assert.match(app, /\{view === 'demo' && demoMode && <DemoView onWatchBoss=\{\(\) => setView\('boss'\)\} \/>\}/);
  assert.match(app, /if \(!demoMode && view === 'demo'\) setViewState\('dashboard'\);/, 'leaving the demo goes back Home');
  const view = source('src/components/demo/DemoView.tsx');
  for (const tool of ['FinishDemoChronicle', 'DemoBreak', 'DemoTryBoss', 'DemoShield', 'ChristmasMusicPreview']) assert.match(view, new RegExp(`<${tool} `), tool);
  // Every tool on one line: its button at its own width on wide screens, never across the whole card.
  assert.doesNotMatch(source('src/components/demo/DemoTools.tsx'), /w-full/);
  // Nothing demo-only is left in Settings or the sound card (the account card still says it's a demo and can exit it).
  const settings = source('src/components/settings/SettingsView.tsx');
  assert.doesNotMatch(settings, /DemoTryBoss|FinishDemoChronicle|DemoBreak|DemoBoss|DemoShield/);
  assert.doesNotMatch(source('src/components/settings/AudioSettingsCard.tsx'), /previewChristmasMusic|demoMode/);
  for (const key of ['nav.demo', 'demo.title', 'demo.chronicle', 'demo.boss', 'demo.shield', 'demo.music']) assert.ok(m.translations.en[key] && m.translations.vi[key], key);
});

check('own spin: while the wheel turns, the ticket is spent but the gold, a Golden miss\'s Normal Ticket back and the jackpot stay hidden', () => {
  const base = m.createInitialState(day(0));
  let s = { ...base, wheel: { jackpotBonus: 40 }, characters: { ...base.characters, wife: { ...base.characters.wife, tickets: 0, goldenTickets: 2, gold: 100 } } };
  const meta = (id) => ({ id, date: day(0), timestamp: 1, spinMs: 5000 });
  const miss = m.spinOnState(s, 'wife', 'none', meta('g1')); // Golden miss: a Normal Ticket back, +10 pot
  assert.deepEqual([miss.state.characters.wife.tickets, miss.state.characters.wife.goldenTickets, miss.state.wheel.jackpotBonus], [1, 1, 50]);
  const turning = m.withoutSpins(miss.state, ['g1'], { keepSpentTicket: true });
  assert.equal(turning.characters.wife.goldenTickets, 1, 'the Golden Ticket is gone at once');
  assert.equal(turning.characters.wife.tickets, 0, 'the Normal Ticket back waits for the wheel to stop');
  assert.equal(turning.wheel.jackpotBonus, 40, 'and so does the bigger pot');
  assert.equal(turning.events.length, 0, 'and the log entry');
  const win = m.spinOnState(miss.state, 'wife', 'big', meta('g2')); // Golden win: 2x gold
  const turningWin = m.withoutSpins(win.state, ['g2'], { keepSpentTicket: true });
  assert.deepEqual([turningWin.characters.wife.gold, turningWin.characters.wife.goldenTickets, turningWin.characters.wife.tickets], [100, 0, 1], 'the gold waits; the ticket is spent');
  // The spouse's screen still undoes the whole spin, ticket included.
  assert.equal(m.withoutSpins(win.state, ['g2']).characters.wife.goldenTickets, 1);
  // Held in the same render as the save, shown when the wheel stops (with a timed fallback).
  const context = source('src/context/GameContext.tsx');
  assert.match(context, /setTurningSpins\(\(current\) => \(\{ \.\.\.current, \[spinId\]: Number\.POSITIVE_INFINITY \}\)\);\s+const \{ result, saved \} = commit\(/);
  assert.match(context, /Object\.keys\(turningSpins\), \{ keepSpentTicket: true \}/);
  assert.match(source('src/components/dashboard/WheelOfFortune.tsx'), /const finish = \(\) => \{[\s\S]*?revealSpin\(spin\.id\);[\s\S]*?setResult\(spin\)/);
});

check('Streak Freezes: 2 per Chronicle; Freeze and Shield texts each name their job (a day off, a busy day)', () => {
  assert.equal(m.STREAK_FREEZES_PER_CHRONICLE, 2, 'was 3');
  const en = m.translations.en;
  const vi = m.translations.vi;
  for (const key of ['freeze.tooltip', 'freeze.tooltipOne']) {
    assert.match(en[key], /For a day off: if you do no quests/, key);
    assert.match(vi[key], /Dành cho ngày nghỉ/, key);
  }
  for (const key of ['shield.tooltip', 'shield.tooltipOne', 'shield.help']) {
    assert.match(en[key], /For a busy day: .*3\+ day streaks you can’t get to today/, key);
    assert.match(vi[key], /Dành cho ngày bận/, key);
  }
  assert.match(en['shield.help'], /On a day off, Streak Freezes keep your streaks by themselves/);
  const quests = m.PATCH_NOTES[0].notes.quests;
  assert.ok(quests.en.includes('Streak Freezes: 2 per Chronicle instead of 3.') && quests.vi.includes('Đóng băng chuỗi: 2 lần mỗi Mùa thay vì 3.'));
});

check('shielded quests: an azure ward under the text, a shield badge and an azure streak chip; one-off motion', () => {
  const card = source('src/components/tasks/TaskCard.tsx');
  assert.match(card, /const warded = !done && shieldedBy\.length > 0;/, 'only quests still to do');
  assert.match(card, /warded \|\| golden \|\| stamped \? 'isolate' : ''/);
  assert.match(card, /className="shield-ward shield-sheen pointer-events-none absolute inset-0 -z-10 overflow-hidden"/, 'the ward sits under the text');
  assert.doesNotMatch(card, /safeToday|shield-tag/, 'no tag: the badge and the chip already say it');
  assert.match(card, /prev\.shieldedBy\.join\(\) === next\.shieldedBy\.join\(\)/, 'the memoized row updates when a shield goes up');
  const view = source('src/components/tasks/TasksView.tsx');
  assert.match(view, /shieldedToday\.get\(id\)\?\.has\(task\.id\) && streaks\[index\]\.days >= STREAK_MIN_DAYS && !streaks\[index\]\.doneToday/, 'until its player does the quest');
  const badge = source('src/components/tasks/StreakBadge.tsx');
  assert.match(badge, /if \(shielded\) \{[\s\S]*?<Icon as=\{Shield\}[\s\S]*?t\('shield\.chip'/);
  assert.match(source('src/components/tasks/StreakShieldAction.tsx'), /className="shield-banner shield-sheen/);
  const css = source('src/index.css');
  assert.match(css, /@media \(prefers-reduced-motion: reduce\) \{\s*\.shield-sheen::after \{\s*animation: none;/);
  assert.doesNotMatch(css, /shield-[a-z]+ \{[^}]*infinite/, 'nothing loops');
  for (const language of ['en', 'vi']) {
    for (const key of ['shield.chip', 'shield.chipHelp']) assert.ok(m.translations[language][key], `${language} ${key}`);
  }
  assert.equal(m.translations.en['shield.chip'].replace('{{days}}', 5), '5-day streak, safe today');
});

check('one-off effects: one colour per meaning, played once under the text, off with reduced motion or low graphics', () => {
  const css = source('src/index.css');
  const effects = css.slice(css.indexOf('.fx-glint {'), css.indexOf('Low graphics quality'));
  assert.doesNotMatch(effects, /infinite/, 'nothing loops');
  for (const tone of ['gold', 'moss', 'arcane', 'azure', 'crimson']) assert.match(effects, new RegExp(`\\.fx-${tone} \\{`), tone);
  const reduced = effects.slice(effects.lastIndexOf('@media (prefers-reduced-motion: reduce)'));
  for (const name of ['fx-glint', 'fx-glint::after', 'fx-pop', 'fx-burst', 'fx-beckon', 'view-in']) assert.ok(reduced.includes(`.${name}`), name);
  // With its animation off, a glint is invisible.
  assert.match(css, /\.fx-glint \{[^}]*opacity: 0;/);
  assert.match(css, /\.px-blink \{\s*animation: px-blink 1s steps\(1\) 4;/, 'blinking stops within 5 seconds');
  // framer-motion follows the reduced-motion setting too.
  assert.match(source('src/main.tsx'), /<MotionConfig reducedMotion="user">/);
  // Pages fade by opacity only: a transform would trap their fixed toasts and dialogs.
  assert.match(css, /@keyframes view-in \{\s*from \{\s*opacity: 0;\s*\}\s*\}/);
  assert.match(source('src/components/ui/Glint.tsx'), /const \[rises, setRises\] = useState\(0\)/, 'nothing plays just by opening a page');
  // A finished quest is stamped, then leaves; it can't be tapped meanwhile, and leaves at once with motion off.
  const view = source('src/components/tasks/TasksView.tsx');
  assert.match(view, /if \(prefersReducedMotion\(\) \|\| getQuality\(\) === 'low'\) return;\s*setStamped/);
  assert.match(view, /if \(splitDone\) return !done \|\| stamped\.has\(task\.id\);/);
  const card = source('src/components/tasks/TaskCard.tsx');
  assert.match(card, /leaving \? 'pointer-events-none' : ''/);
  // Slow enough to see: the glint (1 s) and the check are seen before the row fades; an undo meanwhile brings it back at once.
  const stay = Number(card.match(/QUEST_LEAVE_MS = (\d+);/)[1]);
  assert.ok(stay >= 1000 && stay <= 1500, `${stay} ms`);
  assert.match(card, /<Glint tone="moss" slow \/>/);
  assert.match(css, /\.fx-slow,\s*\.fx-slow::after \{\s*animation-duration: 1000ms;/);
  assert.match(view, /const justDone = !!log && stamped\.has\(task\.id\);/);
  assert.match(card, /prev\.stamped === next\.stamped &&\s*prev\.leaving === next\.leaving/);
  assert.match(card, /const golden = lucky && !done && !warded;/);
});

check('flights are for single moments: a heart, a new avatar, and all boss prizes once after the last flip', () => {
  const fly = source('src/utils/flyTo.ts');
  assert.match(fly, /prefersReducedMotion\(\) \|\| getQuality\(\) === 'low'/);
  assert.match(fly, /if \(from\.length === 0 \|\| !place\(\)\) \{\s*land\(\);/, 'nothing waits for a flight that never starts');
  assert.match(source('src/index.css'), /\.fly-item \{[^}]*pointer-events: none;/, 'never takes a tap');
  // Between flips nothing flies, so the next card can be opened right away.
  const grid = source('src/components/raid/RewardGrid.tsx');
  assert.match(grid, /if \(result\.ok && mine === 1\) sendHome\(/);
  assert.equal(grid.match(/sendHome\(/g).length, 1);
  assert.equal(source('src/components/auth/Navigation.tsx').match(/data-nav=\{item\.id\}/g).length, 2, 'the bottom bar and the side menu');
  // The heart and the top bar's portrait change as the flight lands.
  assert.match(source('src/components/dashboard/CharacterCard.tsx'), /\{heart && !heartFlying && <ReceivedHearts/);
  assert.match(source('src/components/cosmetics/RewardPickerModal.tsx'), /holdPortrait\(\{ id: me, avatar: worn \}\);\s*flyTo\([\s\S]*?\(\) => holdPortrait\(null\)\)/);
});

check('Wheel bad-luck protection: each own miss moves 0.1% from a miss to the jackpot (max 20%), anyone\'s jackpot resets both', () => {
  const odds = (misses) => Object.fromEntries(m.wheelOdds(misses).map((entry) => [entry.prize, entry.weight]));
  assert.deepEqual(odds(0), { small: 35, normal: 30, big: 15, jackpot: 0.5, none: 19.5 });
  assert.deepEqual(odds(1), { small: 35, normal: 30, big: 15, jackpot: 0.6, none: 19.4 });
  assert.deepEqual(odds(25), { small: 35, normal: 30, big: 15, jackpot: 3, none: 17 });
  assert.deepEqual(odds(195), { small: 35, normal: 30, big: 15, jackpot: 20, none: 0 }, 'the caps, together');
  assert.deepEqual(odds(500), odds(195), 'never past them');
  // The roll is read against the player's own chances.
  assert.equal(m.pickWheelPrize(0.806, 0), 'none', 'past the 0.5% jackpot slice (0.800–0.805)');
  assert.equal(m.pickWheelPrize(0.806, 10), 'jackpot', 'inside it at 1.5% (0.800–0.815)');
  // Each player's own misses only; a jackpot (anyone's) resets both.
  let misses = { husband: 0, wife: 0 };
  misses = m.nextWheelMisses('none', 'wife', misses);
  misses = m.nextWheelMisses('none', 'wife', misses);
  misses = m.nextWheelMisses('small', 'wife', misses);
  misses = m.nextWheelMisses('none', 'husband', misses);
  assert.deepEqual(misses, { husband: 1, wife: 2 });
  assert.deepEqual(m.nextWheelMisses('jackpot', 'husband', misses), { husband: 0, wife: 0 });
  // A spin counts it in the game (a Golden Ticket miss too), and it's saved and loaded back.
  const base = game();
  const ready = { ...base, characters: { ...base.characters, wife: { ...base.characters.wife, tickets: 1, goldenTickets: 1 } } };
  const golden = m.spinOnState(ready, 'wife', 'none', { id: 's1', date: day(0), timestamp: 1 }).state;
  const normal = m.spinOnState(golden, 'wife', 'none', { id: 's2', date: day(0), timestamp: 2 }).state;
  assert.deepEqual(normal.wheelMisses, { husband: 0, wife: 2 });
  assert.equal(m.wheelMissesOf(normal, 'wife'), 2);
  const doc = m.toHouseholdSections(normal);
  assert.deepEqual(doc.game.wheelMisses, { husband: 0, wife: 2 });
  assert.deepEqual(m.fromHouseholdDoc(JSON.parse(JSON.stringify(doc)), undefined, false).wheelMisses, { husband: 0, wife: 2 });
  assert.deepEqual(m.fromHouseholdDoc({ ...JSON.parse(JSON.stringify(doc)), game: { ...doc.game, wheelMisses: undefined } }, undefined, false).wheelMisses, { husband: 0, wife: 0 }, 'older saves: none yet');
  // The spin rolls once and reads the prize against the saved state.
  assert.match(source('src/context/GameContext.tsx'), /const prize = pickWheelPrize\(roll, wheelMissesOf\(current, characterId\)\);/);
  // Developer info only: the odds and the bad-luck rule never show in the game (the Wheel, its texts, What's New).
  assert.doesNotMatch(source('src/components/dashboard/WheelOfFortune.tsx'), /wheelOdds|wheelMissesOf|WHEEL_LUCK_STEP|WHEEL_JACKPOT_MAX/);
  for (const language of ['en', 'vi']) {
    const texts = Object.entries(m.translations[language]).filter(([key]) => key.startsWith('wheel.')).map(([, text]) => text).join(' ');
    assert.doesNotMatch(texts, /%|0[.,]5|bad luck|xui|cơ hội/i, `${language}: no odds in the Wheel's texts`);
    const notes = JSON.stringify(m.PATCH_NOTES[0]).toLowerCase();
    assert.doesNotMatch(notes, /jackpot chance|bad.luck|0\.5%|0,5%|cơ hội trúng/, `${language}: not in What's New`);
  }
});

// --- Themes: one meaning per colour, readable everywhere -----------------------------------

const THEME_FILES = {
  hearth: 'src/index.css',
  mushroom: 'src/themes/mushroom/theme.css',
  cottage: 'src/themes/cottage/theme.css',
  forest: 'src/themes/forest/theme.css',
  christmas: 'src/themes/christmas/theme.css',
};
const paletteOf = (theme) => Object.fromEntries([...source(THEME_FILES[theme]).matchAll(/--c-([\w-]+): (\d+) (\d+) (\d+)/g)].map(([, name, ...rgb]) => [name, rgb.map(Number)]));
const hexRgb = (hex) => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));
const luminance = (rgb) => rgb.map((v) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4)).reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
const contrast = (a, b) => {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
};
const cssColor = (selector, property = 'color') => {
  const block = source('src/index.css').split(`\n${selector} {`)[1].split('}')[0];
  return hexRgb(block.match(new RegExp(`(?:^|\\n)\\s*${property}: (#[0-9a-f]{6})`))[1]);
};

check('gold, streak, ice and boss colours are the same in every theme, and readable on its light cards', () => {
  for (const theme of Object.keys(THEME_FILES)) {
    const palette = paletteOf(theme);
    for (const ink of ['.gold-ink', '.ice-ink', '.streak-ink', '.boss-ink']) {
      for (const card of ['parchment-50', 'parchment-100', 'parchment-200']) {
        const ratio = contrast(cssColor(ink), palette[card]);
        assert.ok(ratio >= 4.5, `${theme} ${ink} on ${card}: ${ratio.toFixed(2)}`);
      }
    }
    // The themes only change palettes and frames, never these colours.
    if (theme !== 'hearth') assert.doesNotMatch(source(THEME_FILES[theme]), /gold-ink|ice-ink|streak-ink|boss-ink|gold-fill|streak-fill|boss-fill/);
  }
  for (const fill of ['.gold-fill', '.streak-fill', '.boss-fill']) {
    assert.ok(contrast(cssColor(fill, 'background-color'), cssColor(fill)) >= 4.5, fill);
  }
  assert.match(source('src/components/dashboard/CharacterCard.tsx'), /ice-ink[^>]*>\s*<Icon as=\{Snowflake\}/);
  assert.match(source('src/components/tasks/TaskCard.tsx'), /boss-fill/);
  for (const file of ['dashboard/CharacterCard', 'tasks/LevelUpModal', 'cosmetics/RewardPickerModal', 'chronicle/ChronicleAwards']) {
    assert.doesNotMatch(source(`src/components/${file}.tsx`), /text-ember-/, `${file}: rewards don't follow the theme's accent`);
  }
});

check('celebration titles have a full dark outline; small labels read on every theme', () => {
  for (const file of ['tasks/LevelUpModal', 'tasks/MasteryCelebration', 'dashboard/WheelOfFortune']) {
    assert.match(source(`src/components/${file}.tsx`), /px-title px-title-win|px-title-win/, file);
    assert.doesNotMatch(source(`src/components/${file}.tsx`), /px-title[^"`]*text-flame-300/, file);
  }
  assert.ok(contrast(cssColor('.px-title-win'), hexRgb('#2b1a12')) >= 7);
  // Christmas darkens small labels on its orange card; Mushroom's secondary text is a neutral cocoa, not brick orange.
  const christmas = paletteOf('christmas');
  assert.ok(contrast(christmas['wood-700'], christmas['ember-300']) >= 4.5);
  assert.match(source(THEME_FILES.christmas), /\.px-panel-ember :is\(\.text-wood-600, \.text-moss-700\)/);
  const mushroom = paletteOf('mushroom');
  const cocoa = hexRgb(source(THEME_FILES.mushroom).match(/\.text-wood-800\) \{\s*color: (#[0-9a-f]{6})/)[1]);
  assert.ok(Math.max(...cocoa) - Math.min(...cocoa) < 48, 'neutral');
  for (const card of ['parchment-100', 'parchment-200', 'parchment-300', 'ember-300', 'moss-200']) assert.ok(contrast(cocoa, mushroom[card]) >= 4.5, card);
});

check('every theme has its own Wheel: red jackpot, dark miss, readable labels', () => {
  const skins = Object.keys(THEME_FILES).map((theme) => [theme, m.wheelSkinFor(theme)]);
  assert.equal(new Set(skins.map(([, skin]) => skin)).size, 5);
  for (const [theme, skin] of skins) {
    const palette = paletteOf(theme);
    const { slices } = m.WHEEL_SKINS[skin];
    for (const [prize, { fill, text }] of Object.entries(slices)) {
      const ratio = contrast(hexRgb(fill), palette[text.replace('text-', '')]);
      assert.ok(ratio >= 4.5, `${theme} ${prize}: ${ratio.toFixed(2)}`);
    }
    const [red, green, blue] = hexRgb(slices.jackpot.fill);
    assert.ok(red > green * 1.8 && red > blue * 1.5, `${theme}: the jackpot is red`);
    const darkest = Object.entries(slices).sort(([, a], [, b]) => luminance(hexRgb(a.fill)) - luminance(hexRgb(b.fill)))[0][0];
    assert.equal(darkest, 'none', `${theme}: a miss is the darkest slice`);
  }
});

check('every scene follows the time of day, moves gently, and stops with reduced motion', () => {
  assert.deepEqual([0, 4, 5, 7, 8, 16, 17, 19, 20, 23].map(m.phaseFor), ['night', 'night', 'dawn', 'dawn', 'day', 'day', 'dusk', 'dusk', 'night', 'night']);
  for (const theme of ['mushroom', 'cottage', 'forest']) assert.match(source(`src/themes/${theme}/index.tsx`), /phaseFor\(hour\)/, theme);
  for (const [theme, motion] of [['mushroom', 'cloud-drift'], ['cottage', 'petal'], ['cottage', 'butterfly'], ['forest', 'firefly'], ['christmas', 'snowfall']]) {
    const css = source(THEME_FILES[theme]);
    assert.match(source(`src/themes/${theme}/index.tsx`), new RegExp(`className="${motion}`), `${theme} ${motion}`);
    assert.match(css.split('@media (prefers-reduced-motion: reduce)')[1], new RegExp(`\\.${motion}\\b[^}]*animation: none`), `${motion} stops`);
  }
  // The fireflies' own paths are set with :nth-child, so the stop rule has to be as specific.
  assert.match(source(THEME_FILES.forest), /\.firefly:nth-child\(n\) \{\s*animation: none/);
});

check('the cabin scene fills its frame', () => {
  for (const file of ['dashboard/DashboardView', 'auth/AuthScreen']) {
    const panel = source(`src/components/${file}.tsx`).match(/px-panel px-panel-wood p-1">\s*<CabinScene[^>]*/);
    assert.ok(panel, file);
    assert.doesNotMatch(panel[0], /max-w-/, file);
  }
  // Wider than the stage: it keeps its height and shows the side scenery, which every theme draws.
  assert.match(source('src/components/dashboard/CabinScene.tsx'), /viewBox=\{`\$\{SCENE_LEFT\} 0 \$\{SCENE_FULL_W\} \$\{H\}`\}/);
  for (const theme of Object.keys(THEME_FILES)) {
    const scene = source(`src/themes/${theme}/index.tsx`);
    assert.match(scene, /SCENE_FULL_W as FULL_W/, theme);
    assert.doesNotMatch(scene, /w=\{W\}|width=\{W\}/, `${theme}: backgrounds span the sides too`);
  }
});

check("the phone's status bar matches the top bar in every theme", () => {
  const bars = source('src/themes/index.ts').split('STATUS_BAR')[1].split('};')[0];
  for (const theme of Object.keys(THEME_FILES)) {
    const bar = hexRgb(bars.match(new RegExp(`${theme}: '(#[0-9a-f]{6})'`))[1]);
    const palette = paletteOf(theme);
    const board = { mushroom: hexRgb('#883000'), cottage: palette['wood-800'] }[theme] ?? palette['wood-700'];
    assert.deepEqual(bar, board, theme);
  }
  assert.match(source('src/hooks/useTheme.ts'), /paintStatusBar\(STATUS_BAR\[theme\]\)/);
  assert.match(source('src/themes/cottage/theme.css'), /\.raid-banner,/, "Cottage's boss banner is rounded too");
});

check("version, What's New and CHANGELOG are 1.11.0", () => {
  assert.equal(m.APP_VERSION, '1.11.0');
  assert.equal(JSON.parse(source('package.json')).version, '1.11.0');
  const lock = JSON.parse(source('package-lock.json'));
  assert.equal(lock.version, '1.11.0');
  assert.equal(lock.packages[''].version, '1.11.0');
  const release = m.PATCH_NOTES[0];
  assert.equal(release.version, '1.11.0');
  assert.equal(release.date, '2026-12-26');
  for (const section of Object.values(release.notes)) assert.equal(section.en.length, section.vi.length);
  assert.deepEqual(Object.keys(release.notes), ['skills', 'quests', 'fixes'], 'balance split into Skills and Quests');
  // The new features are cards, each said in a sentence or two, in both languages.
  assert.deepEqual(release.highlights.map((item) => item.icon), ['boss', 'shield', 'skills', 'themes']);
  const newSkills = release.highlights.find((item) => item.icon === 'skills');
  assert.deepEqual([newSkills.title, newSkills.skills, newSkills.text], [{ en: 'New skills', vi: 'Kỹ năng mới' }, ['weekday-warrior', 'weekend-hero'], undefined]);
  for (const id of newSkills.skills) assert.ok(m.SKILL_POOL.some((skill) => skill.id === id), id);
  for (const { title, text } of release.highlights.filter((item) => !item.skills)) {
    for (const language of ['en', 'vi']) assert.ok(title[language].length <= 35 && text[language].length <= 125 && /\.$/.test(text[language]), title[language]);
  }
  assert.match(source('src/components/settings/PatchNotesModal.tsx'), /<Highlights items=\{highlights\} \/>/);
  assert.doesNotMatch(source('src/components/settings/PatchNotesModal.tsx'), /font-arcade/, 'the pixel font has no Vietnamese letters');
  // Buffs and nerfs; a change that's stronger one way and weaker another is "Adjusted" / "Điều chỉnh".
  for (const line of release.notes.skills.en) assert.match(line, /^(Buff|Nerf|Adjusted): /);
  for (const line of release.notes.skills.vi) assert.match(line, /^((Tăng|Giảm) sức mạnh|Điều chỉnh): /);
  assert.doesNotMatch(JSON.stringify(release.notes), /Hall of Fame|Đỉnh cao phong độ/, 'Hall of Fame is unchanged from v1.10');
  assert.match(source('CHANGELOG.md'), /## \[1\.11\.0\] - 2026-12-26\r?\n\r?\nSpec: \[UPDATE_v1\.11\.0\.md\]/);
});

console.log(`${passed} checks passed`);
