# UPDATE v1.11.0 Specification

Minor version, "Boss Raid": the Weekly Boss Raid with shared reward cards, Streak Shields, two new skills (Weekday Warrior, Weekend Hero), and a skill rebalance. No skill point refund (`SKILL_REFUND_VERSION` stays `1.8.0`).

* **Release:** 2026-12-26 (allowed from 2026-12-23, two weeks after v1.10.0 on 2026-12-09).
* **First boss:** the Snow Golem, on Monday 2026-12-28 (unless that Monday is a break day between Chronicles; see Breaks).
* **Backward compatible:** all new household data lives in new fields (`game.raids`, `game.streakShields`, `game.shieldsUsed`), never on the characters or in `game.events`, so a phone still on v1.10 can't drop it when it saves.
    * v1.10 drops event types it doesn't know when it loads (`parseEvents`), and every spin saves `game.events` whole, so a new event type would be erased. That's why card rewards are kept on the flips (section 2).
    * A v1.10 phone would still pay a quest without the new skills or Streak Shields, wouldn't record a boss win (a v1.11 phone's `settle` does), and could spend a Streak Freeze on a shielded day. Automatic updates (v1.7.1) move it to v1.11 on its next launch or resume.
* **Forward compatible:** v1.11's `parseEvents` keeps events of a type it doesn't know (the UI ignores them) instead of dropping them, so a later minor version, such as the v2.1 item shop, can add one without this problem.

---

### 1. 🐉 Weekly Boss Raid

A boss arrives each Monday at 00:00 and must be beaten by Sunday 23:59:59 (local time, like every date key). Every on-time quest either player finishes hits it.

#### Schedule

* **Rotation:** Dust Dragon → Mold Slime Twins → Hungry Ogre → Clutter Goblin, repeating.
* **Winter** (a boss week starting in December, January or February): the Snow Golem joins at the front: Golem → Dragon → Twins → Ogre → Goblin.
* **The first boss** is the Snow Golem on 2026-12-28, at level 1 (if that Monday is a break day, the first Monday after it that's a Chronicle day). A household created later meets its first boss on the first Monday after its first Chronicle began (the day it was created: `createdAt` isn't in the game state), at level 1, starting from the front of the season's order.
* **Beaten:** the next boss arrives the next Monday, one level higher (5 stays 5).
* **Escaped:** no boss next Monday (a quiet week). The boss after that comes one level lower (1 stays 1). The order goes on from where it was.
* **Catching up:** if nobody opens the app for a while, `settle` goes through the missed weeks one by one (each boss won from the quest logs, or escaped), so the level and the order come out as if the app had been opened every day.

#### Level and HP

| Boss level | 1 | 2 | 3 | 4 | 5 |
| --- | --- | --- | --- | --- | --- |
| HP | 100% | 112.5% | 125% | 137.5% | 150% |
| Reward cards (average card) | 1x | 1.5x | 2x | 2.5x | 3x |

* **Max HP** = round(75% × *usual week* × boss factor × level HP), fixed when the boss arrives.
* **Usual week:** the average damage the couple's on-time quests of the last 4 boss weeks (Monday–Sunday, quiet weeks included) would have dealt to **this** boss. It counts this boss's weakness, Lucky Quests and Both quests, but not its strength.
    * Weeks before the household's first quest are skipped.
    * With no full week yet, a usual week is 500.
    * This way a boss weak to a chore the couple does a lot is no easier, and skills and builds don't change the HP.

#### Damage

* A quest's damage = its `baseXp` (already scaled by Effort level) × 2 if the boss is weak to it × 2 if it's the Lucky Quest × 1.5 if done Both.
* **Late quests deal no damage** and don't count toward a usual week, so a week is final at midnight on Sunday (the same reason Gold Interest counts on-time quests only).
* **Only quests hit the boss.** Hearts, Wheel spins and other daily actions deal no damage.
* **Hits land day by day** (`log.date`), **then in time order** (`timestamp`), so a phone with a wrong clock can't move a hit to another day's strength. The boss's state is worked out from the week's quest logs each time (`bossFight(state, week)`). So both phones always agree, an undo heals the boss, and a Fix (re-assign) moves the damage to the other player.
* **A win is final:** once the boss reaches 0 HP the win is recorded. Undoing quests afterwards doesn't bring it back.

#### The roster

| Boss | EN / VI | Weak to | Factor |
| --- | --- | --- | --- |
| `golem` | Snow Golem / Người tuyết (winter only) | Heavy quests | 0.92 |
| `dragon` | Dust Dragon / Rồng bụi | Cleaning | 0.92 |
| `twins` | Mold Slime Twins / Song sinh nấm mốc | Laundry | 0.70 |
| `ogre` | Hungry Ogre / Yêu tinh đói bụng | Cooking | 0.98 |
| `goblin` | Clutter Goblin / Yêu tinh bừa bộn | Shopping and General | 0.64 |

**Strengths.** "Midnight" here means the start of each boss day, Monday included. Random picks are seeded from the boss week and the date (or the log id), so both phones agree.

* **Snow Golem: Frost armor.**
    * Each midnight it gains a frost layer, up to 5. Each layer cuts damage by 10%.
    * Any on-time Heavy quest melts every layer first, so that quest hits at full strength.
    * *Counter:* a Heavy quest every day.
* **Dust Dragon: Scale ward.**
    * Each day its shield faces one player: their hits deal ×0.5 and the other player's deal ×1.25.
    * On Monday it faces whoever dealt more damage in the last boss week (in a quiet week or a week with no boss, more on-time base XP; on a tie, the wife). It switches every midnight.
    * A Both quest counts half for each side.
    * *Counter:* the exposed player does more that day.
* **Mold Slime Twins: Twins** (an endurance fight).
    * Each twin has half the max HP. While both stand, every hit is split evenly between them.
    * A twin's share bigger than its HP just kills it; the rest is lost, as with the goblin's guards.
    * **Twin A** heals B by 20% of B's max HP (never above max) at the end of Monday, Wednesday and Friday. (A heal at the end of Sunday would come after the fight is over.)
    * **Twin B** shields A on Tuesday, Thursday and Saturday: A takes −20%.
    * When one falls, the other **enrages**: it takes −20% from every hit and heals 20% of its own max HP at every midnight.
* **Hungry Ogre: Totems.**
    * Each midnight it raises one totem it doesn't already have, up to 3:
        * **Healing:** +5% of max HP at the end of each day it stands.
        * **Wind:** each hit has a 50% chance to miss, picked from the log id.
        * **Shield:** −50% damage.
    * A Both quest breaks the oldest totem before its hit lands. So does every 6th quest done alone this week (counting from Monday).
    * *Counter:* a Both quest early each day.
* **Clutter Goblin: Guards** (an endurance fight).
    * Each midnight it calls 2 guards, up to 4 standing. Each has 4–6% of the goblin's max HP (seeded).
    * Each hit is split evenly between the goblin and the standing guards.
    * A guard's share bigger than its HP just kills it; the rest is lost.
    * Weakness hits (Shopping, General) go straight to the goblin.

#### Breaks between Chronicles (v1.10.0)

**No boss raids during a break** (decided 2026-12-09): a boss is never there on a break day.

* **A boss arrives only on a Monday that's a Chronicle day.** A week that starts in a break has no boss. It's neither a win nor an escape, and the level and the order wait for the next boss.
* **A break that begins during a boss week ends the fight** on the Chronicle's last day. A boss not beaten by then just leaves (`outcome: 'left'`): no win and no escape, so the level stays and the order goes on.
    * This also covers a break planned after the boss arrived.
* **Max HP** × (Chronicle days in the week ÷ 7), from the break already planned when the boss arrives.
* **A usual week** is counted per Chronicle day (damage ÷ Chronicle days × 7), so break days don't make the next boss smaller. Weeks with no Chronicle day are skipped: the usual week comes from the last 4 boss weeks that have one.
* **Reward cards** can't be flipped on break days (section 2, Flow).

#### Win, escape and last hit

* **Recording the result.** The win is recorded by the op that drops the boss to 0, and by `settle` as a safety net, so a quest saved by a v1.10 phone still counts. The record keeps `{ outcome: 'won', at, lastHit }`.
* **Last hit:** whoever finished the quest that dropped the boss to 0 (both players for a Both quest). They get a 3rd flip on the reward cards. Twins: the quest that drops the last twin.
* **Escape:** settled at the first `settle` after Sunday: `{ outcome: 'escaped' }`, the quiet week, then the level drop. A fight ended early by a break settles as `{ outcome: 'left' }` instead (see Breaks).
* **Push:** the phone that records the win (the last hitter's, or the one whose `settle` records it) calls a new `/api/boss` (modelled on `api/heart.ts`). The server announces only a fresh win stored in `game.raids`, once per boss week, to the other account. The partner gets "{boss} is down! Flip your reward cards." / "{boss} đã gục! Lật thẻ thưởng nào."

#### Shown

* **Boss card** (`BossCard`, Home, under the Today card):
    * The boss's pixel sprite (idle bob; still with reduced motion or low graphics), name, level chip and an HP bar with numbers. The twins show two bars; the goblin shows guard pips.
    * The weakness chip.
    * Today's strength in one line, for example:
        * "Shield faces Anh today: Em hits harder"
        * "Frost ×3: −30%. A Heavy quest melts it"
        * "Totems: Wind, Shield. A Both quest breaks the oldest"
        * "4 guards standing"
    * Each player's damage this week, and the days left.
    * **Quiet week:** "{boss} got away. Next boss Monday: {name}, level {n}."
    * **Beaten:** "Defeated!", with a "Flip your cards" button while you have flips left.
* **Quest cards:** a sword "x2" chip on quests the boss is weak to, with a tooltip (like the Lucky chip). Not in the Yesterday view.
* **After a quest:** the reward toast adds the hit ("−42 HP"; "Missed!" on a Wind miss).
* **Sprites:** 5 bosses, 2 twins, a guard, 3 totem icons and a frost overlay. Original pixel art, no emoji, every text in EN + VI.
* **Demo** (Settings, demo only):
    * **"Try a boss"** (added 2026-12-15): pick any boss and level, and this week gets it at full HP (quests already logged this week don't count against it). A day picker shows the fight as on any day of this week, to check how each strength builds up (frost, totems and guards each midnight; the Dragon's daily side; the Twins' heal and shield days). Quests logged still count for today.
    * **"Beat this week's boss"** fills the week with sample quests until the boss falls and opens the cards.

#### Saved data

* **`game.raids: RaidWeek[]`**, newest first, the last 18 kept: as long as the quest logs (120 days), so a Chronicle's gold race can still replay its card flips.
* `householdPatch` and `toHouseholdSections` add `'game.raids'`, `'game.streakShields'` and `'game.shieldsUsed'`; `fromHouseholdDoc` drops malformed entries.

  ```ts
  type BossId = 'golem' | 'dragon' | 'twins' | 'ogre' | 'goblin';
  interface RaidWeek {
    week: string;                // Monday's date key
    rest?: true;                 // a quiet week after an escape (no boss fields)
    boss?: BossId;
    level?: 1 | 2 | 3 | 4 | 5;
    maxHp?: number;
    result?: { outcome: 'won' | 'escaped' | 'left'; at?: number; lastHit?: CharacterId[] };
    // Each flip keeps the day and the gold and XP it paid, for the gold race (section 2).
    flips?: { index: number; by: CharacterId; at: number; date: string; gold?: number; xp?: number; auto?: true }[];
  }
  ```

* **Created by `settle`** (`advanceDays`, after the Chronicle rollover) on the first open of each boss week. Strength state (frost, shield side, twins, totems, guards) is never stored; `bossFight` works it out from the week's quest logs.

#### Balance check (real data)

The household's 8 full weeks of play (2026-10-05 to 2026-11-29, export of 2026-12-03, Lucky Quests included) were replayed against each boss: the real quest order, Both quests, late entries and who did what. As in the app, each fight's HP comes from the 4 weeks before it, so the first week, with no history, is left out.

| Wins out of 7 weeks | Level 1 | Level 2 | Level 3 | Level 4 | Level 5 |
| --- | --- | --- | --- | --- | --- |
| Snow Golem | 6 | 6 | 6 | 5 | 3 |
| Dust Dragon | 6 | 6 | 5 | 4 | 2 |
| Mold Slime Twins | 6 | 6 | 6 | 4 | 2 |
| Hungry Ogre | 6 | 6 | 5 | 3 | 2 |
| Clutter Goblin | 7 | 6 | 6 | 4 | 3 |
| **All bosses** | **89%** | **86%** | **80%** | **57%** | **34%** |

* **Level 1** is beaten in every usual week. The only miss is the household's weakest week (26/10: 811 on-time base XP against about 1,200 usually), which is meant to let a boss escape.
* **Level 5** takes a strong week (about 1 week in 3), so the couple will usually move between levels 3 and 5.
* **Base 75%:** the first check (70%, on the 6 weeks to 15/11) used one average over all weeks. With HP taken from the 4 weeks before each fight, as the app does, 70% let level 5 win half the time, because the household's play has grown over these weeks. At 80%, level 5 wins only 1 week in 5.
* **The factors** make each boss as hard as a boss with only a weakness: each was tuned on the first 6 weeks so its results over all levels match, and on all 8 they still agree within two wins per level.

---

### 2. 🃏 Boss Reward Cards

#### Flow

1. **Victory:** each player sees a victory screen (`RewardCardsModal`, opened by `BossVictoryWatcher`) the first time they open the app after the win (the last hitter right away; remembered on the device by boss week): a new chiptune fanfare (`playBossVictory` in `utils/chiptune.ts`) and the boss falling. It's still with reduced motion or low graphics.
    * **It never closes by itself** (decided 2026-12-09). The victory screen and the grid stay until closed, and the Boss card reopens them any time until the next boss arrives, even after every card is turned over.
2. **The grid:** 12 face-down pixel cards, 3 × 4 on phones and 4 × 3 on wider screens (in `RewardCardsModal`, built on v1.10.0's `MatchCard`). It's **shared**: one grid for the couple.
    * The deck for the boss's level is shuffled with a Fisher–Yates seeded from the week and boss, so reopening the app never reshuffles.
3. **Flips:** 2 each, 3 for a last hitter (`flipCardOnState(state, characterId, index, today, now)`: an op never reads the clock itself).
    * A flipped card turns face up for both, with the flipper's name, and its reward is paid right away.
    * If both tap the same card at once, the transaction rejects the second: "Your partner just took that card. Pick another." / "Người ấy vừa lật thẻ này. Chọn thẻ khác nhé." (`raid.error.cardTaken`).
4. **Waiting:** after your flips, the screen says "Waiting for {partner}…" / "Đang chờ {partner}…" and shows their flips live. There's always a partner to wait for: a household can only play once both have joined (`canPlay`), so no boss is beaten before that.
5. **Reveal:** once neither player has flips left, every card turns over, and the ones nobody took are dimmed.
6. **Expiry:** when the next boss arrives, any flips left are made at random (seeded from the week and the player, marked `auto`) and the grid is revealed.
    * They're dated that Monday and paid after any Chronicle rollover that day, so their gold counts for the new Chronicle.
    * If nobody opened the app until a later Chronicle, they're dated its Day 1 instead, and during a break they wait for Day 1, so their gold always lands in the running Chronicle.
7. **Break days (v1.10.0):** cards can't be flipped during a break, since they pay gold and XP.
    * A grid still open when a break begins stays open through it: the next boss can only arrive on a Monday that's a Chronicle day, so the cards can be flipped again from Day 1 until then.

* The Boss card keeps a "Flip your cards" button while you have flips left, then "See the reward cards", until the next boss arrives.

#### The deck

The same 12 cards at every level, with bigger amounts. Tickets and freezes come in whole numbers, so a little gold evens out the rounding.

| Card (copies) | Level 1 | Level 2 | Level 3 | Level 4 | Level 5 |
| --- | --- | --- | --- | --- | --- |
| Top prize (1) | 2 Golden Tickets | 3 Golden Tickets | 4 Golden Tickets | 5 Golden Tickets | 6 Golden Tickets |
| Golden (1) | 1 Golden Ticket | 1 Golden Ticket + 20 gold | 2 Golden Tickets | 2 Golden Tickets + 20 gold | 3 Golden Tickets |
| Big gold (1) | 60 gold | 90 gold | 120 gold | 150 gold | 180 gold |
| Tickets (1) | 2 Normal Tickets | 3 Normal Tickets | 4 Normal Tickets | 5 Normal Tickets | 6 Normal Tickets |
| Gold (2) | 30 gold | 45 gold | 60 gold | 75 gold | 90 gold |
| Ticket (2) | 1 Normal Ticket | 1 Normal Ticket + 10 gold | 2 Normal Tickets | 2 Normal Tickets + 10 gold | 3 Normal Tickets |
| XP (2) | 40 XP | 60 XP | 80 XP | 100 XP | 120 XP |
| Shield (1) | 1 Streak Shield | 1 Streak Shield + 10 gold | 2 Streak Shields | 2 Streak Shields + 10 gold | 3 Streak Shields |
| Small (1) | 5 gold | 5 gold | 10 gold | 10 gold | 15 gold |
| **Average card** | **≈ 31 gold** | **≈ 47 (1.5x)** | **≈ 62 (2x)** | **≈ 78 (2.5x)** | **≈ 94 (3x)** |

* **How the averages are counted:** Normal Ticket ≈ 17 gold (its average Wheel prize at the base jackpot), Golden Ticket ≈ 37, 2 XP ≈ 1 gold, Streak Shield ≈ 30 (a Streak Freeze would be ≈ 20; a Shield does more).
* **`BOSS_DECKS`** in `constants/gameRules.ts`; a unit test checks each level's average against 1x–3x (±1%).
* **Luck is part of it**, as with the Wheel: gold cards add to the player's Chronicle gold and so to the split, about 10 gold per flip at level 1.

#### Paying the rewards

* **Tickets:** onto the character's `tickets` / `goldenTickets`.
* **Gold and XP:** through `grantRewards`, like a quest's. The gold goes onto the character's `gold` and counts for the Chronicle running on the flip's date. Owed XP is paid back first, and level-ups pay as usual.
    * **Kept on the flip, not as events:** each flip records what it paid (`gold`, `xp`). A new `card` event, or an `xp` event with a new source, would be dropped by a v1.10 phone when it loads and erased by its next save of `game.events`.
    * `goldRace` and the Chronicle snapshot (`snapshotChronicle`) replay the flips from `game.raids`, or the race won't end at the final gold and `raceMatchesGold` hides the chart.
* **Streak Shields:** onto `game.streakShields: Record<CharacterId, number>`, kept until used, across Chronicles (see section 3). They're kept outside the characters so a v1.10 phone can't drop them.

---

### 3. 🛡️ Streak Shield (Khiên chuỗi)

An **active** Streak Freeze, won only from reward cards. You use it on a busy day when you'll skip some quests, and it keeps every streak of 3+ days you don't finish that day. Regular Streak Freezes stay as they are: automatic, and only for a day with nothing done.

| | Streak Freeze | Streak Shield |
| --- | --- | --- |
| How you get it | 3 per Chronicle each | Reward cards, kept until used |
| When it works | By itself, on a day you did nothing | When you use it, on any day |
| What it keeps | All your streaks | Your streaks of 3+ days not done that day |

* **Using it:** a "Use Streak Shield" button on the Today card (pixel shield icon, count owned), shown while you own one, haven't used one today, and have a streak of 3+ days not done yet today.
    * It always asks first: a confirm dialog lists the streaks it will keep ("Dinner Dishwashing, 12 days") and says it can't be undone ("Once used, it can't be taken back." / "Đã dùng thì không lấy lại được.").
    * "Use Streak Shield" / "Dùng Khiên chuỗi"; done: "Shield up: {n} streaks safe today" / "Đã bật khiên: {n} chuỗi an toàn hôm nay".
* **Rules:**
    * Today only (not in the Yesterday view), one a day, and it can't be taken back once confirmed.
    * Not during a break between Chronicles (v1.10.0): streaks are frozen then anyway.
    * The quests it keeps are fixed when it's used: every streak of yours that is 3+ days long and not done yet today (a Both quest counts for you).
    * A kept streak doesn't grow and pays no streak gold that day, like a Freeze; it goes on from the next day.
    * Quests you still do that day count as usual.
    * On a shielded day with nothing done, no Streak Freeze is spent: `streakWouldBreak` sees the shield.
* **Saved:** `game.shieldsUsed: { characterId, date, taskIds }[]`, pruned like freezes (`pruneLogs` in `settle`); the count owned in `game.streakShields`.
* **Streaks:** `buildStreakIndex` takes the used shields, and each (quest, player, date) in one is a kept day with no day off (`kept()`), like a frozen day but per quest.
* **Op:** `shieldStreaksOnState(state, characterId, today)` (not `use…`, which reads as a React hook). Errors: `shield.error.none`, `shield.error.usedToday`, `shield.error.nothingToKeep`, and `break.error.closed` on a break day.

---

### 4. 📅 New Skills: Weekday Warrior and Weekend Hero

| Skill | Id | Days | Level 1 | Level 2 | Level 3 | Level 4 |
| --- | --- | --- | --- | --- | --- | --- |
| Weekday Warrior (Chiến binh ngày thường) | `weekday-warrior` | Mon–Fri | +7% | +13% | +20% | +26% |
| Weekend Hero (Anh hùng cuối tuần) | `weekend-hero` | Sat–Sun | +12% | +24% | +36% | +48% |

* **XP and gold** on every quest done on those days, as a percent of the quest's base share, like other quest skills.
* **The day** is the quest's date (`log.date`), so a late entry counts for the day it belongs to (late rules still apply: 0 XP, half gold).
* **Balance (real data):** weekdays hold 65% of the household's base XP. At level 4, each skill comes to about +17% XP and gold over a whole week, the same as Steady Worker at level 4 (+36% on Moderate quests, which are 47% of the XP).
* **Implementation:** new effect kind `day_of_week` with `days: number[]` (`getDay()` of the local date, `parseDateKey(log.date)`: `[1, 2, 3, 4, 5]` / `[6, 0]`) and `xp` / `gold` levels, handled in `applySkillBonuses` (which then needs the quest's date) / `computeRewardBreakdown`.
* Under the **General** filter chip. Icons: pixelarticons calendar variants (`weekday`, `weekend` keys).
* **Descriptions:**
    * "Gain {{xp}} more XP and gold from quests done Monday to Friday." / "Thêm {{xp}} kinh nghiệm và vàng cho nhiệm vụ làm từ thứ Hai đến thứ Sáu."
    * "Gain {{xp}} more XP and gold from quests done on Saturday and Sunday." / "Thêm {{xp}} kinh nghiệm và vàng cho nhiệm vụ làm vào thứ Bảy và Chủ nhật."

---

### 5. ⚖️ Skill Rebalance

Values only, no refund. v2.0.0 turns 4 skills into hero innates, removes Tag Team and resets every skill point, so this pass only fixes the outliers.

**How it was ranked:** each skill at level 4, on both players' real quests from 2026-11-05 to 2026-12-02 (export of 2026-12-03), with v1.9 values. The value is its gold per week, counting 2 XP as 1 gold, a Normal Ticket as 17 and a Golden Ticket as 37. Outliers are more than 30% above or 20% below the median (153 a week).

| Skill | Value at L4 (% of median) | v1.9 | v1.11.0 | After |
| --- | --- | --- | --- | --- |
| Fortune's Favor | 230 (150%) | 2 Normal Tickets per level-up; spin gold +20 / 40 / 60 / 80% | **no tickets per level-up**; spin gold +20 / 40 / 60 / 80% unchanged | ≈ 136% |
| Laundry Pro | 119 (78%) | 25 / 45 / 65 / 85% XP and gold | gold **25 / 50 / 75 / 100%**, XP **30 / 60 / 90 / 120%** | ≈ 97% |
| Team Player | 86 (56%) | 20 / 40 / 60 / 80% XP and gold | **30 / 60 / 90 / 120%** | ≈ 84% |

* **Why they were out of line:**
    * **Fortune's Favor:** each player spins about twice a day (the daily ticket and a heart), so its spin bonus is most of its value. Without the level-up tickets it's still the strongest skill (136%), and reward-card tickets will add spins (about +10% at boss level 3). Kept at this by choice; recheck after a month of v1.11.
    * **Team Player:** only 13% of quests are done Both. It also helps against the Hungry Ogre now.
* **Fast Learner** (134%) keeps its v1.9 values by choice: 16 / 24 / 32 / 40% XP + 0.5 / 1 / 1.5 / 2% per character level.
* **Unchanged**, within range: Golden Touch and Gold Interest (127%), Steady Worker (117%), Hall of Fame (113%), Errand Runner, Quick Hands, Seesaw, Heavy Lifter, Speed Cleaner, Master Chef (86–100%).
* **New skills:** Weekend Hero 119% and Weekday Warrior 107% in this window. Over all 9 weeks both give about +17%, so their values stay.
* **Tag Team** is worth almost nothing (15 a week, 9%): a cover only pays when the spouse has a 3+ day streak on that quest and skipped it, which is rare. A bigger number can't fix that, so v2.0.0 removes it (decided 2026-12-09), along with a reset of every skill point, so nobody loses the points in it.
* **Who it touches today:** the wife's Laundry Pro (L2: 45% → 50% gold and 60% XP). Neither player has Fortune's Favor or Team Player.
* **Implementation:**
    * `SKILL_POOL` values and tier pip rows.
    * Fortune's Favor: drop its level-up tickets (`fortunesFavorTickets` and the grant in `grantRewards` go). New description: "Gain {{gold}} more gold from spins with {{normalTickets}}." / "Thêm {{gold}} vàng khi quay bằng {{normalTickets}}." (`SkillDescription` fills `{{normalTickets}}` with the ticket tooltip; there's no singular placeholder.)
    * Laundry Pro: XP and gold differ again, so `skill.ironWill.desc` names both: "Gain {{xp}} more XP and {{gold}} more gold from {{target}} quests." (EN + VI).

---

### 6. ✅ Release Checklist

* **Tests:** `tests/v1_11_0.test.mjs`. Not `v1110`: `npm test -- v111` matches file names by substring and would also run it. It covers:
    * **Schedule:** the rotation, winter Golem, quiet week, level up / down, the first boss on 2026-12-28, and catching up missed weeks.
    * **HP:** the usual week, history skipping, the default 500, and the factor × level.
    * **Damage:** weakness, Lucky, Both, late = 0, hearts deal none, time order, undo heals, a win is final.
    * **Each strength:** frost and melting; the shield side and Monday pick; twins heal, shield, no spill and enrage; totems (raise, break by Both and every 6th solo, Wind seeded, heal); guards (summon, cap, split, no spill, weakness bypass).
    * **Result:** the win from a quest and from `settle`, last hit (solo, Both), escape.
    * **Cards:** the seeded shuffle, flips (2 / 3, taken card, waiting, reveal), auto flips at expiry (after a rollover, dated in the running Chronicle), rewards (tickets, gold and XP kept on the flip and replayed in the race, level-ups, Streak Shields), and deck averages 1x–3x.
    * **Streak Shield:** the streaks it keeps (3+ days, not done today), no growth and no streak gold that day, quests still done that day, no Freeze spent on a shielded empty day, one a day, errors.
    * **Weekday Warrior / Weekend Hero:** day split, late entries, Both.
    * **Breaks (v1.10.0):** no boss in a week that starts in a break, a fight ended by a break (`left`, level kept, order goes on, also for a break planned later), partial HP, usual week per Chronicle day, weeks with no Chronicle day skipped, cards closed during a break and open again from Day 1, Streak Shield refused.
    * **Rebalance:** Fortune's Favor pays no level-up tickets; Laundry Pro's split XP and gold; Team Player.
    * **Save and load:** `game.raids`, `game.streakShields`, `game.shieldsUsed` (malformed data dropped); events of an unknown type kept, not dropped.
* **Docs:** AGENT_GUIDE (bosses, cards, Streak Shield, new skills) and README (Boss Raid, Streak Shield).
* **Release:** CHANGELOG, `package.json` version, a What's New entry in `patchNotes.ts` (EN + VI, short and gamer-friendly, Balance split into Skills / Quests), and ROADMAP statuses (Boss Raid, reward cards, Streak Shield, the two skills and the rebalance → Done (v1.11.0)).
* **Release** planned for 2026-12-26 (allowed from 2026-12-23).

---

### 7. ✅ Decisions (answered 2026-12-03)

* **Late quests** deal no damage and don't count toward a usual week, so each boss week is final at Sunday 23:59:59.
* **A win is final:** undoing quests afterwards doesn't bring the boss back.
* **A Both quest that lands the last hit** gives both players a 3rd flip.
* **Hearts** deal no damage: only quests hit the boss.
* **The Dragon's Monday shield**, on a tie, faces the wife.
* **Streak Shield:** today only; a confirmation before it's used; it can't be taken back once used.
* **Answered 2026-12-09:**
    * Each player sees the victory screen, not only the first to open the app.
    * No boss raids during a break: a boss arrives only on a Monday that's a Chronicle day, and a break ends a fight early, with the boss leaving (no win, no escape).
    * The victory screen and the reward cards never close by themselves, and can be reopened from the Boss card any time until the next boss arrives.
* **Calls made while writing, no answer needed:**
    * The first boss of a household created later.
    * ~~The grid turning over at once when the partner hasn't joined.~~ Dropped while building: a household only plays once both have joined (`canPlay`), so no boss is beaten before that.
* **Spec review, 2026-12-09** (checked against the v1.10.0 code; no answer needed):
    * Card gold and XP are kept on the flips instead of a new `card` event, because a v1.10 phone would erase it. v1.11 keeps unknown event types from now on.
    * Weeks with no Chronicle day don't count toward a usual week.
    * Smaller fixes: missed weeks are caught up, hits are ordered by day and then by time, the Twins don't heal at the end of Sunday (the fight is over by then), and the Dragon's Monday pick covers a week with no boss. Also corrected: the first-boss wording, the flip op's arguments, the `/api/boss` checks, and the Fortune's Favor placeholder.
* **For v2.0.0, confirmed** (recorded in ROADMAP):
    * The hero is saved on each quest log.
    * A late entry uses the hero on when it's logged.
    * Unlocking an avatar doesn't put it on.
    * One free change when v2.0.0 arrives.
    * The 24 hours are checked against server time in the Firestore rules.
    * Tag Team is removed (2026-12-09).
    * Every skill point is reset once, for both players, not only the points in the 4 skills that become innates (2026-12-09).
