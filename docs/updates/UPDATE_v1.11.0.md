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
| `ogre` | Hungry Ogre / Yêu tinh đói bụng | Cooking | 0.72 |
| `goblin` | Clutter Goblin / Yêu tinh bừa bộn | Shopping and General | 0.64 |

**Strengths.** "Midnight" here means the start of each boss day, Monday included. Random picks are seeded from the boss week and the date (or the date and the quest), so both phones agree.

* **Snow Golem: Frost armor.**
    * Each midnight it gains a frost layer, up to 5. Each layer cuts damage by 10%.
    * Any on-time Heavy quest melts every layer first, so that quest hits at full strength.
    * *Counter:* a Heavy quest every day.
* **Dust Dragon: Scale ward.**
    * Each day its shield faces one player: their hits deal ×0.5 and the other player's deal ×1.25.
    * On Monday it faces whoever dealt more damage in the last boss week (in a quiet week or a week with no boss, more on-time base XP; on a tie, the wife). It switches every midnight.
    * A Both quest counts half for each side.
    * *Counter:* the exposed player does more that day.
* **Mold Slime Twins: Sulan and Bulan** (an endurance fight; Twin A is Sulan, Twin B is Bulan, the same names in Vietnamese).
    * Each twin has half the max HP. While both stand, every hit is split evenly between them.
    * A twin's share bigger than its HP just kills it; the rest is lost, as with the goblin's guards.
    * **Sulan** heals Bulan by 20% of Bulan's max HP (never above max) at the end of Monday, Wednesday and Friday. (A heal at the end of Sunday would come after the fight is over.)
    * **Bulan** shields Sulan on Tuesday, Thursday and Saturday: Sulan takes −20%.
    * When one falls, the other **enrages**: it takes −20% from every hit and heals 20% of its own max HP at every midnight.
* **Hungry Ogre: Totems.**
    * Each midnight it raises one totem it doesn't already have, up to 3:
        * **Healing:** +5% of max HP at the end of each day it stands.
        * **Wind:** each hit has a 50% chance to miss, picked from the date and the quest, so undoing a quest and doing it again never changes a miss.
        * **Shield:** −50% damage.
    * Only a Both quest breaks a totem: the oldest, before its hit lands. (Until 2026-12-16 every 6th quest done alone did too; removed so the counter is teamwork.)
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
    * If the new Chronicle starts in that same week, the boss doesn't come back: the Boss screen and Home show when the next one arrives.
* **The next boss's date** skips Mondays inside a planned break.
* **Max HP** × (Chronicle days in the week ÷ 7), from the break already planned when the boss arrives.
* **A usual week** is counted per Chronicle day (damage ÷ Chronicle days × 7), so break days don't make the next boss smaller. Weeks with no Chronicle day are skipped: the usual week comes from the last 4 boss weeks that have one.
* **Reward cards** can't be flipped on break days (section 2, Flow).

#### Win, escape and last hit

* **Recording the result.** The win is recorded by the op that drops the boss to 0, and by `settle` as a safety net, so a quest saved by a v1.10 phone still counts. The record keeps `{ outcome: 'won', at, lastHit }`.
* **Last hit:** whoever finished the quest that dropped the boss to 0 (both players for a Both quest). Twins: the quest that drops the last twin. Kept for the victory replay; the 3rd flip went to the last hitter until 2026-12-22.
* **Most damage** (decided 2026-12-22): whoever dealt more damage up to the winning hit gets a 3rd flip on the reward cards, not the last hitter. Compared as the party plates show it, in whole numbers; both players on a tie (e.g. a fight won by Both quests alone). Recorded with the win (`result.mostDamage`), so it's final like the win. The victory banner says "Most damage: {who}" ("Both" on a tie), and the boss info adds "Whoever deals more damage flips 1 more card (both of you on a tie)."
* **Escape:** settled at the first `settle` after Sunday: `{ outcome: 'escaped' }`, the quiet week, then the level drop. A fight ended early by a break settles as `{ outcome: 'left' }` instead (see Breaks).
* **Push:** the phone whose save records the win (a quest, a changed or undone one, or the days settled; worked out from the saved state, so it also works when both players finish quests at once) calls a new `/api/boss` (modelled on `api/heart.ts`). The server announces only a fresh win stored in `game.raids`, once per boss week, to the other account. The partner gets "{boss} is down! Flip your reward cards." / "{boss} đã gục! Bạn vào lật thẻ thưởng nhé."

#### Shown

* **The Boss screen** (revised 2026-12-15 and 2026-12-16, mobile first): a **Boss** tab in the bottom nav (Home, Quests, Boss, Skills, More; and in the desktop side menu), with a badge counting your reward card flips left. A 16-bit co-op boss fight, inspired by classic party-vs-boss screens, all original art:
    * **The arena** (`BossArena`, a 128×104 pixel stage scaled to the width): the two heroes (the players' avatars, the husband in the back row, the wife in front) face the boss, which towers over them on the right: big, dark and menacing, with burning eyes (idle bob; still with reduced motion or low graphics). Totems, guards, Sulan and the Dragon's shield stand 11+ pixels clear of the heroes.
    * **Header:** the boss's name with an **(i)** (hover or tap, like the other info buttons): its weakness, its strength (with what gets past it, e.g. a Heavy quest melts the frost), and the goal. Rules only: no tips on how to play (decided 2026-12-18) (beat it before Sunday night for reward cards).
    * **Boss lairs** (`BossLair`): each boss fights in its own place. Snow Golem: frozen ruins under an aurora, with falling snow. Dust Dragon: a dusty crypt with torches. Sulan and Bulan: a mouldy cellar with glowing puddles and spores. Hungry Ogre: its den, lit by fire, with hooks and bones. Clutter Goblin: a junk cave with a hanging lantern. Each is a painted 128×104 picture (`assets/lairs/*.png`, 2026-12-22) with a few live touches over it (torch light, snow, dust, dripping slime).
    * **HUD** (redrawn 2026-12-22), above the arena so it never covers the fight: the boss's portrait, name, level and a thick HP bar in tenths with its numbers (Sulan and Bulan get one each, side by side); under it, each player's portrait with their damage this week. A hit leaves a pale trail on the bar that drains after it, so its size can be seen.
    * **Anything that can be drawn is drawn, not written.** A tap (or hover) on a strength explains it in a short line:
        * **Snow Golem:** its frost can be counted at a glance (2026-12-18): it is encased in ice from the feet up, a fifth of its body per layer (all of it at 5), with a jagged white frost line; five snowflakes over its head, one lit per layer; and a frost aura, colder with each layer.
        * **Dust Dragon:** its spiked shield, raised at the height of the hero it faces, with a red shield mark over that hero's head.
        * **Sulan and Bulan:** their names over their heads (over the puddle of one that has fallen), Sulan in green and Bulan in purple, the same colours naming their HP bars in the HUD (2026-12-18); a round blue bubble around Sulan on Bulan's shield days; a green bubble and rising pluses around Bulan on the nights Sulan heals it; a red trembling aura on a twin left alone (enraged); a fallen twin melted into its puddle.
        * **Hungry Ogre:** its skull totems in front of it, floating, glowing and moving (Healing: green light and rising pluses; Wind: a whirl around its head; Shield: a golden ring). The oldest, the next to break, is cracked.
        * **Clutter Goblin:** its guards in a row in front of it, each with its own HP bar.
    * **Under the arena:** the weakness chip and the days left ("Defeated!" once it's beaten).
    * **Hit replay** (`useBossReplay`): opening the screen replays the hits since your last visit (on this device; at most the last 6): the hero who struck lunges, a slash crosses the boss, it flashes white and shakes, sparks fly from the blow, the arena shakes once, and its damage pops up ("Missed!" on a Wind miss), with a hit sound; the HP bar and the strengths move hit by hit. A hit that lands while the screen is open (the partner's quest) replays too. Nothing moves with reduced motion or low graphics.
    * **Night scene** (added 2026-12-22, `nightChanges`, 5 seconds): the first visit of a new day also plays the night before it, once per player and device: it gets dark, a moon crosses the arena, and in the morning what changed shows on the boss (a green glow when it healed, a blue one for a new frost layer, the Dragon's shield, a new totem or new guards dropping in) with an "Overnight" / "Đêm qua" caption, a line per change; the twins' plan for the new day (shield, heal at midnight, or neither) sits under its own "Today" / "Hôm nay" heading, since the heal belongs to the day that ended. It plays in its place among the hits. Not with reduced motion or low graphics, or once the fight is over.
    * **Battle log** (`BattleLog`): this week's hits, newest first: who struck (both avatars for a Both quest), the quest, its day, a sword "x2" on the boss's weakness, the damage or "Missed!". Phones show the latest 5 and "Show all" (no scroll box inside the page).
    * **Layout:** phones, one column (arena, reward cards, battle log); wide screens (lg), the arena and the cards on the left and the battle log beside them, scrolling in its column.
    * **Victory** (decided 2026-12-16): the boss is never flattened or removed while cards are left. On the last hit it flashes white and is knocked back onto the ground (0–600 ms), lands in a 16×16 dust puff and settles into a slumped pose (`*_KO` sprites: the Ogre and Golem sitting, the Dragon flat on its belly, the twins melted into puddles, the Goblin against its tipped-over sack) with dizzy eyes (spirals or X's). Three yellow stars (#FACC15) orbit its head (6 frames), a sweat drop slides (2 frames), and 400 ms after landing a white flag pops up in its hand (3-frame flutter). A "VICTORY!" banner over the heroes, the reward cards under the arena. Opened by a win, the screen starts at the top.
    * **After the cards:** once both players have flipped theirs, the beaten boss slinks off the screen (on screen if you're there) and the arena shows the next boss in the dark: "{boss} was defeated and fled in shame. The next boss arrives on {date}." / "{boss} đã bị đánh bại và tháo chạy trong nhục nhã. Trùm tiếp theo sẽ đến vào {date}." The cards stay until the next boss arrives.
    * **Performance:** the bosses' idle bob is a CSS step animation on one drawing, so a boss's rects never re-render while it idles (an idle arena went from about 7,800 DOM changes in 4 seconds to 16); derived sprites (shadows, the white flash) are made once.
    * **Quiet week, or no boss yet:** the empty arena, with the next boss lurking in the dark as one generic hooded shape with burning eyes (`MYSTERY_BOSS`, the same for every boss, so it gives nothing away; 2026-12-18) and a caption: "{boss} got away. The next boss arrives on {date}." or "The next boss arrives on {date}." Who comes next is a surprise (decided 2026-12-16): captions give only the day, never its name or level, and a shadow's screen-reader label is "The next boss, still in the dark".
    * **During a break:** "No boss raids during the break", and the reward cards if some are still waiting.
* **Home** (`BossBanner`, under the Today card): a slim banner that opens the Boss screen: the boss's picture, name, level, HP bar and days left; knocked out, with "Defeated!" or your flips left, once it's beaten; who comes next (the hooded mystery shape) in a quiet week or once the cards are done. During a break, only if reward cards are waiting. The cabin scene stays as it was.
* **Quest cards:** a sword "x2" chip on quests the boss is weak to, with a tooltip (like the Lucky chip). Not in the Yesterday view.
* **After a quest:** the reward toast adds the hit ("−42 HP"; "Missed!" on a Wind miss) next to a small face of the boss (its own 14×12 icon per boss, the twins share one), so it's clear whose HP it is (2026-12-22).
* **Sprites** (`assets/bossSprites.ts`, revised 2026-12-15 to be scary; every boss, knocked-out pose, totem and shield redrawn 2026-12-22 with more tones, light from the top left and a rim light): the Snow Golem (a hunched giant of stone and ice, a crystal heart, frost eyes and fangs, 64×62), the Dust Dragon (horned and roaring, tattered wings spread, a barbed tail, 74×62), Sulan and Bulan (mould slimes with burning eyes and maws of fangs, 36×34 each), the Hungry Ogre (a rust-red brute with tusks, a bloodied apron and a huge cleaver, 66×64), the Clutter Goblin (long ears, burning eyes, a jagged dagger, a sack of junk, 48×48), a junk-heap guard, 3 skull totems, the Dragon's spiked shield, the frost counter's snowflakes (`FROST_FLAKE`, lit and unlit), the next boss's hooded mystery shape (`MYSTERY_BOSS`), the reward card items and the card back's crest and corners. A darker palette for them (blood, burning eyes, frost glow, slate, mould, bone, dust, soot). Original pixel art, no emoji, every text in EN + VI.
* **Demo** (the **Demo mode** tab, demo only; added 2026-12-18): every demo tool in one place, grouped as Chronicle (Finish this Chronicle, Try a break / End the break now), Boss Raid (Try a boss, Beat this week's boss), Streak Shield (Get a Streak Shield), Wardrobe (Unlock all themes and avatars / Lock them again, which goes back to what was unlocked and worn; added 2026-12-22) and Music (the Christmas songs preview), with Exit demo at the bottom. On phones it's in the More drawer, on wide screens in the side menu; leaving the demo goes back Home. Each tool is one line on wide screens (what it does, then its button at its own width; 2026-12-22), stacked on phones. Settings and the Sound card no longer hold demo tools (the Account card still says it's a demo and can exit it).
    * **"Try a boss"** (added 2026-12-15): pick any boss and level, and this week gets it at full HP (quests already logged this week don't count against it). **"Boss's strength"** (2026-12-22, demo only) sets the state of the boss that's here, at once and for this week: the Snow Golem's frost layers (0–5), who the Dust Dragon's shield faces, the Twins on a heal day, a shield day or enraged (and which one is left), any set of the Hungry Ogre's totems (numbered oldest first), the Clutter Goblin's guards (0–4). Quests then hit it as usual, and the next midnight follows the usual rules. It replaces the day picker.
    * **"Skip to next night"** (added 2026-12-22, `skipDemoNight`): the boss goes through a night at once, by the usual rules (the twins' and the healing totem's heals, a frost layer, the Dragon's shield turning, the twins' next day, a new totem, 2 guards), as often as asked. The Boss screen then opens and plays the night. Only the boss: the date and the quests stay on today. The boss's HP is shown in the panel.
    * **"Beat this week's boss"** fills the week with sample quests until the boss falls; the app then goes to the Boss screen for the victory and the cards.
    * **"Let the boss escape"** (added 2026-12-21, `escapeDemoBoss`): this week's boss (or the one that would come next) becomes last week's boss, not beaten by Sunday (`outcome: 'escaped'`), and this week the quiet week after it. The Boss screen and the Home banner show "{boss} got away. The next boss arrives on {date}.", and the next boss comes a level lower, as after a real escape. Refused on a break day.
    * **"Get a Streak Shield"** (added 2026-12-18, `giveDemoShield`): the player you're playing as gets 1 Streak Shield, plus a 3-day streak on their cheapest quest not done today (sample quests on the last 3 non-break days, rewards as usual) if none of their streaks needs a shield yet, so the Today card offers it at once. Refused on a break day.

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
    result?: { outcome: 'won' | 'escaped' | 'left'; at?: number; lastHit?: CharacterId[]; mostDamage?: CharacterId[] };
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
* **Hungry Ogre, re-checked 2026-12-16:** with only Both quests breaking totems, the same replay at factor 0.98 won only 3 / 2 / 2 / 1 / 1 weeks (levels 1–5): its strength cost about 30% of the damage, against 6–11% for the Golem and Dragon. At **0.72** it wins 6 / 6 / 5 / 3 / 2, the row above, like the Dust Dragon. The other bosses' factors still sit 0.02–0.04 above their measured strength cost, so they stay.
* **The factors** make each boss as hard as a boss with only a weakness: each was tuned on the first 6 weeks so its results over all levels match, and on all 8 they still agree within two wins per level.

---

### 2. 🃏 Boss Reward Cards

#### Flow

1. **Victory:** the first time each player opens the app after the win (the last hitter right away; remembered on the device by boss week), the app goes to the Boss screen (`BossVictoryWatcher`, after other dialogs, once the Wheel has stopped, and after a short pause for the quest's toast): the winning hits replay, then a new chiptune fanfare (`playBossVictory` in `utils/chiptune.ts`) plays as the boss collapses under a "VICTORY!" banner. Still with reduced motion or low graphics.
    * **The cards live on the Boss screen** (decided 2026-12-15), right under the arena, until the next boss arrives, even after every card is turned over.
2. **The grid:** 12 face-down cards, 3 × 4 on phones and 4 × 3 on wider screens (`RewardGrid`, `RewardCard`), on the Boss screen. It's **shared**: one grid for the couple.
    * **Look** (revised 2026-12-15): a high-contrast warm palette on a dark panel (#2B2118 to #1A1410, gold border), so the cards pop; text in ivory (#FFFBEB), headings and the countdown chip in gold and warm orange.
    * **Back:** like an engraved collectible card. A thick bevelled bronze-gold metal frame, flourishes in the corners, a sunburst with a radial glow, and an original winged crest in the middle. A yellow-white glow on hover and focus. Every back is the same, so a back never gives away what's under it (see the open question in section 8).
    * **Front:** a clean parchment card (#FEF3C7 to #FFFBEB) in the same frame, crimson with a warm pulsing aura for high rewards (epic and legendary). Top to bottom: 1–4 rarity pips (common to legendary, so rarity never rests on colour alone); the item's name in its rarity's colour (common green #2F6B2B, rare blue #2F5AA8, epic purple #8A3FB0, legendary rust #9A3412, all 4.5:1 or more); its sprite in a square box with a rarity border, sized to the card, the item filling about two thirds of it at a whole-number pixel scale; the amount in words ("60 gold", "40 XP", "×2"); any extra gold; who took it on a dark ribbon along the bottom ("Random" under an automatic flip). Cards nobody took are greyed once all are turned over (greyer parchment, a grey item, a "Not taken" ribbon), every text still at 4.5:1 or more. No text on a card is smaller than the app's `text-xs`.
    * **Size:** 2:3 cards, 3 a row on phones and 4 wider; the grid is capped at 35rem so cards stay about phone size on a desktop.
    * **Accessibility:** each turned-over card's label says what it holds, its rarity and who took it ("Card 3: 2 Golden Tickets. Legendary. Not taken."). Cards that can't be flipped are `aria-disabled`, not disabled, so they stay in the tab order and the results can be read by keyboard. Each flip is read out ("You got 60 gold!").
    * **Rarity:** legendary: the top prize; epic: Golden, Big gold; rare: Tickets, Gold, Shield; common: Ticket, XP, Small.
    * **Countdown:** "Cards left turn over in 2d 4h", while this week's grid has flips left and next Monday's boss will come.
    * The deck for the boss's level is shuffled with a Fisher–Yates seeded from the week and boss, so reopening the app never reshuffles.
3. **Flips:** 2 each, 3 for whoever dealt the most damage (`flipCardOnState(state, characterId, index, today, now)`: an op never reads the clock itself).
    * A flipped card turns face up for both, with the flipper's name, and its reward is paid right away.
    * If both tap the same card at once, the transaction rejects the second: "Your partner just took that card. Pick another." / "Người ấy vừa lật thẻ này. Chọn thẻ khác nhé." (`raid.error.cardTaken`).
4. **Waiting:** after your flips, the screen says "Waiting for {partner}…" / "Đang chờ {partner}…" and shows their flips live. There's always a partner to wait for: a household can only play once both have joined (`canPlay`), so no boss is beaten before that.
5. **Reveal:** once neither player has flips left, every card turns over, and the ones nobody took are greyed.
6. **Expiry:** when the next boss arrives, any flips left are made at random (seeded from the week and the player, marked `auto`) and the grid is revealed.
    * They're dated that Monday and paid after any Chronicle rollover that day, so their gold counts for the new Chronicle.
    * If nobody opened the app until a later Chronicle, they're dated its Day 1 instead, and during a break they wait for Day 1, so their gold always lands in the running Chronicle.
7. **Break days (v1.10.0):** cards can't be flipped during a break, since they pay gold and XP.
    * A grid still open when a break begins stays open through it: the next boss can only arrive on a Monday that's a Chronicle day, so the cards can be flipped again from Day 1 until then.

* The Boss tab shows a badge with your flips left, and the Home banner says "Flip your cards" until you've used them.

#### The deck

The same 12 cards at every level, with bigger amounts. Tickets and freezes come in whole numbers, so a little gold evens out the rounding.

| Card (copies) | Level 1 | Level 2 | Level 3 | Level 4 | Level 5 |
| --- | --- | --- | --- | --- | --- |
| Top prize (1) | 2 Golden Tickets + 10 gold | 3 Golden Tickets + 15 gold | 4 Golden Tickets + 20 gold | 5 Golden Tickets + 30 gold | 6 Golden Tickets + 35 gold |
| Golden (1) | 1 Golden Ticket + 5 gold | 1 Golden Ticket + 30 gold | 2 Golden Tickets + 10 gold | 2 Golden Tickets + 30 gold | 3 Golden Tickets + 5 gold |
| Big gold (1) | 60 gold | 90 gold | 120 gold | 150 gold | 180 gold |
| Tickets (1) | 2 Normal Tickets + 10 gold | 3 Normal Tickets + 10 gold | 4 Normal Tickets + 10 gold | 5 Normal Tickets + 10 gold | 6 Normal Tickets + 15 gold |
| Gold (2) | 30 gold | 45 gold | 60 gold | 75 gold | 90 gold |
| Ticket (2) | 1 Normal Ticket | 1 Normal Ticket + 10 gold | 2 Normal Tickets + 5 gold | 2 Normal Tickets + 15 gold | 3 Normal Tickets + 10 gold |
| XP (2) | 40 XP | 60 XP | 80 XP | 100 XP | 120 XP |
| Shield (1) | 1 Streak Shield | 1 Streak Shield + 10 gold | 2 Streak Shields | 2 Streak Shields + 10 gold | 3 Streak Shields |
| Small (1) | 5 gold | 5 gold | 10 gold | 10 gold | 15 gold |
| **Average card** | **≈ 31 gold** | **≈ 47 (1.5x)** | **≈ 62 (2x)** | **≈ 78 (2.5x)** | **≈ 93 (3x)** |

* **How the averages are counted:** Normal Ticket ≈ 14.5 gold (its average Wheel prize over the long run with the v1.11 odds and bad-luck protection, simulated; was 17 at the old base jackpot), Golden Ticket ≈ 31.5 (double gold, and a miss, 18.9% of spins, refunds a Normal Ticket; was 37), 2 XP ≈ 1 gold, Streak Shield ≈ 30 (a Streak Freeze would be ≈ 20; a Shield does more).
* **Rebalanced 2026-12-19** for the new Wheel odds: tickets lost about 15% of their value, so the ticket cards now carry some gold, giving each card back what its tickets lost (in steps of 5). Every level is on 1x–3x within 0.04%, and each card stays within about a gold of its old value, so the rarities don't move.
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

* **Using it** (moved 2026-12-18): a "Use Streak Shield (n)" action button on the **Quests** tab, above the search (`StreakShieldAction`), shown while you own one, haven't used one today, and have a streak of 3+ days not done yet today; not in the Yesterday view. Once used, the same spot (and a note on Home's Today card) reads "Shield up: {n} streaks safe today": the ones still not done, so it matches the azure quests; with none left, "Shield up: all your streaks are safe today" / "Đã bật khiên: mọi chuỗi đều an toàn hôm nay".
* **Shown:** the count on the character card's inventory strip, after the Streak Freezes, while you own any (pixel shield, moss green), with a tooltip: "2 Streak Shields: each keeps your streaks of 3+ days for one day, even the ones you skip. Use one on the Quests tab."
    * It always asks first: a confirm dialog lists the streaks it will keep ("Dinner Dishwashing, 12 days") and says it can't be undone ("Once used, it can't be taken back." / "Đã dùng thì không lấy lại được.").
    * "Use Streak Shield" / "Dùng Khiên chuỗi"; done: "Shield up: {n} streaks safe today" / "Đã bật khiên: {n} chuỗi an toàn hôm nay".
* **Rules:**
    * Today only (not in the Yesterday view), one a day, and it can't be taken back once confirmed.
    * Not during a break between Chronicles (v1.10.0): streaks are frozen then anyway.
    * It keeps every streak of yours that was 3+ days long as of yesterday, whatever happens to its quest later that day (reviewed 2026-12-22; it used to leave out quests already done when it went up). It can be used only while at least one of them isn't done yet, and the dialog lists those.

| That day | The streak |
| --- | --- |
| Skipped | Kept, no day added |
| Done, before or after the Shield | Grows and pays as usual |
| Done before the Shield, then undone | Kept, and shown azure again |
| Undone, then done again | Grows, with the same streak gold as the first time |
| Moved to the partner, or done by them | Kept |
| Done by the partner with Tag Team | Kept whole: the cover takes no day off it (the partner is still paid) |
| Missed yesterday, then logged late after the Shield went up | Kept (`refreshShields` adds it) |
| Yesterday's late entry undone | Already broken yesterday: not shown as safe |
| Under 3 days as of yesterday | Not kept |
| Its quest switched off | Kept, and no Freeze is spent for it |

    * Left open past midnight, the dialog spends nothing: "A new day has started. Check your streaks and try again."
    * A kept streak doesn't grow and pays no streak gold that day, like a Freeze; it goes on from the next day.
    * Quests you still do that day count as usual.
    * On a shielded day with nothing done, no Streak Freeze is spent: `streakWouldBreak` sees the shield.
* **Saved:** `game.shieldsUsed: { characterId, date, taskIds }[]`, pruned like freezes (`pruneLogs` in `settle`); the count owned in `game.streakShields`.
* **Streaks:** `buildStreakIndex` takes the used shields, and each (quest, player, date) in one is a kept day with no day off (`kept()`), like a frozen day but per quest; it goes before a Tag Team cover. `taskIds` holds every 3+ day streak as of the day before, done ones too (a done day counts as done first). `refreshShields`, in `applyOp`, adds streaks brought back later that day; it never removes any and never touches past days.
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
* **Fast Learner** (134%) first kept its v1.9 values by choice (16 / 24 / 32 / 40% XP + 0.5 / 1 / 1.5 / 2% per character level); revised 2026-12-19 to 10 / 20 / 30 / 40% XP, see below.
* **Unchanged**, within range: Golden Touch and Gold Interest (127%), Steady Worker (117%), Hall of Fame (113%), Errand Runner, Quick Hands, Seesaw, Heavy Lifter, Speed Cleaner, Master Chef (86–100%).
* **New skills:** Weekend Hero 119% and Weekday Warrior 107% in this window. Over all 9 weeks both give about +17%, so their values stay.
* **Tag Team** is worth almost nothing (15 a week, 9%): a cover only pays when the spouse has a 3+ day streak on that quest and skipped it, which is rare (this count left out quests done together; see the corrected count below). A bigger number can't fix that, so v2.0.0 removes it (decided 2026-12-09), along with a reset of every skill point, so nobody loses the points in it.
* **Who it touches today:** the wife's Laundry Pro (L2: 45% → 50% gold and 60% XP). Neither player has Fortune's Favor or Team Player.
* **Implementation:**
    * `SKILL_POOL` values and tier pip rows.
    * Fortune's Favor: drop its level-up tickets (`fortunesFavorTickets` and the grant in `grantRewards` go). New description: "Gain {{gold}} more gold from spins with {{normalTickets}}." / "Thêm {{gold}} vàng khi quay bằng {{normalTickets}}." (`SkillDescription` fills `{{normalTickets}}` with the ticket tooltip; there's no singular placeholder.)
    * Laundry Pro: XP and gold differ again, so `skill.ironWill.desc` names both: "Gain {{xp}} more XP and {{gold}} more gold from {{target}} quests." (EN + VI).

#### Revised 2026-12-19 and 2026-12-21

| Skill | Draft above | Now |
| --- | --- | --- |
| Tag Team | 25 / 50 / 75 / 100% gold | **40 / 70 / 100 / 130% XP and gold**, no flat bonus (5 gold plus 50 / 70 / 90 / 110% gold on 2026-12-19; done alone, still the partner's streak gold too) |
| Team Player | 30 / 60 / 90 / 120% XP and gold | XP unchanged, gold **40 / 80 / 120 / 160%** |
| Master Chef | 14 / 28 / 42 / 56% | **15 / 30 / 45 / 60%** |
| Speed Cleaner | 8 / 16 / 24 / 32% | gold **10 / 20 / 30 / 40%**, XP 8 / 16 / 24 / 32% as before |
| Seesaw | gold while behind 6 / 12 / 18 / 24%, XP while leading 10 / 20 / 30 / 40% | gold **10 / 20 / 30 / 40%**, XP **8 / 16 / 24 / 32%** |
| Gold Interest | 1 / 2 / 3 / 4% a day, at most 12 / 20 / 28 / 36 gold | **0.5 / 1 / 1.5 / 2%** a day, at most **8 / 16 / 24 / 32** gold |
| Golden Touch | 7 / 14 / 21 / 28% gold | **6 / 12 / 18 / 24%** gold (7 / 12 / 17 / 22% on 2026-12-19) |
| Quick Hands | 15 / 25 / 35 / 45% XP and gold (v1.10) | **12 / 24 / 36 / 48%** XP and gold |
| Fast Learner | 16 / 24 / 32 / 40% XP | **7 / 12 / 17 / 22%** XP (0.5 / 1 / 1.5 / 2% per character level unchanged) |
| Errand Runner | 25 / 40 / 55 / 70% | **20 / 40 / 60 / 80%** |
| Steady Worker | 9 / 18 / 27 / 36% | **8 / 16 / 24 / 32%** |
| Weekend Hero | 12 / 24 / 36 / 48% | **10 / 20 / 30 / 40%** |
| Laundry Pro | XP 30 / 60 / 90 / 120%, gold 25 / 50 / 75 / 100% | **30 / 55 / 80 / 105%** XP and gold |
| Heavy Lifter | XP 15 / 30 / 45 / 60%, gold 20 / 40 / 60 / 80% | **25 / 45 / 65 / 85%** XP and gold |
| Hall of Fame | every 3rd MVP day | every 2nd for two days (2026-12-19), back to **every 3rd** (2026-12-21) |

**Quests** (2026-12-21): Cooking and Heavy quests 5 XP and 5 gold less: Cook Lunch, Cook Dinner and Cook Pet's Food 35 / 35 (were 40 / 40); Vacuum House and Mop House 37 / 37 (42 / 42); Supermarket Shopping 40 / 40 (45 / 45); Clean Bathroom 50 XP / 55 gold (55 / 60). Heavy now starts at **36 XP** (`HEAVY_MIN_XP`, was 41), so none of them falls into Moderate. Saved built-ins still on the v1.10 values move (`V111_REBALANCE`); edited quests stay. Boss damage follows base XP, so for up to 4 weeks (until the usual week catches up) bosses are about 6% harder.

**Streak Freezes and Streak Shields** (2026-12-22):

* **2 Streak Freezes per Chronicle** (was 3), from the running Chronicle on. On the real log (2026-10-05 to 2026-12-02) a day off that would break a 3+ day streak came about twice a month per player, so 2 still cover a usual month.
* **Clearer jobs in the texts** (EN + VI): a Freeze is for a day off (used by itself when no quest is done), a Shield for a busy day (used on the Quests tab to keep the 3+ day streaks not done yet). That busy-day case is the common one: about 10 days a month per player on the same log. The Shield's help under its button adds that Freezes cover days off by themselves.
* **Not changed** (decided 2026-12-22): a Shield used on a day that ends with no quest done still counts as spent (no Freeze is used that day); the suggested refund wasn't taken.
* **Shielded quests on the Quests tab** (2026-12-22): once a Shield is up, every quest it keeps shows it until its player does that quest today.
    * **Row:** an azure ward (a 3px azure rim, a thin white inner line and a soft glow over a light azure tint), drawn under the text (`isolate` on the card, the ward at `-z-10`), so the text keeps its contrast: 4.7:1 or more for every text colour in every theme (the lowest is Cottage's wood-600).
    * **Badge:** a gold-rimmed azure shield on the quest's icon.
    * **No tag:** a "Safe today" tag was tried and removed (2026-12-22): it took too much of the row, and the badge and the chip already say it by shape.
    * **Streak chip:** the shielded player's chip turns azure with a shield instead of the flame (white on azure, 6.7:1); screen readers hear "5-day streak, safe today", and its tooltip adds that a Streak Shield keeps it even if the quest is skipped.
    * **Banner:** "Shield up: n streaks safe today" above the quests becomes a matching deep-azure banner with the same badge (white text, 10:1).
    * **Motion:** a one-off sheen across the row and banner and a pop of the badge when they show. Nothing loops; no motion with reduced motion or low graphics.
    * **Colours:** the azure is the same in every theme, so the Shield always looks like the Shield against the warm cabin palettes.

**One-off effects across the app** (2026-12-22): the Shield's effect, made shared (`components/ui/Glint.tsx`, `.fx-*`).

* **One colour per meaning:** gold = a reward or luck, green = done, violet = a skill grows, crimson = the boss, azure = protected. An icon, a number or words always say it too.
* **Where:**

| Moment | Effect |
| --- | --- |
| A quest is finished | The row glints green and its check stamps in, then it fades while the rows below slide up (1.2 s: 0.9 s to see it, at the Shield's pace, then 0.3 s to leave; was 0.48 s, too quick to notice; it can't be tapped meanwhile, and an undo brings it back at once). The toast glints gold, its coin and the boss damage pop, and "Done today" glints green as the row lands there |
| Every quest is done | The "all done" card is green, with a glint |
| Today's Lucky Quest | A gold ward on its row (a Streak Shield's azure one goes first), with a glint the first time |
| Gold, tickets, Freezes, Shields or XP go up | That slot (or the XP bar) glints and pops; the level badge pops on a new level. Shield icons are azure here too |
| A skill is learned or upgraded | A learned skill lifts off the Unlearned list and flies to its place in the Learned list while the page scrolls with it (about 1 s; scrolling by hand takes over), then takes the focus. The card glints violet, its icon and newest pip pop, and it stays violet for 2.6 s |
| A heart is sent (once a day) | Three hearts fly from the button to the partner's portrait; the beating heart shows there as they land (was: hearts floating up and fading) |
| An avatar is unlocked (once per Chronicle) | It flies from the reward dialog to the portrait in the top bar, which changes as it lands |
| The last boss card is flipped (once per boss, per player) | About a second later, everything that player won flies to the Home tab together. Nothing flies between flips, so the next card can be opened at once |
| Boss banner on Home | A crimson glint for a new boss, a gold one when cards are waiting; the HP bar slides |
| Level-up, Mastery, jackpot | Gold rays burst behind the hero, and the card glints |
| Wheel win, Chronicle reward banner | A gold glint |
| Switching tabs | The page fades in (0.18 s) |

* **Flights are for single moments** (decided 2026-12-22): never for something repeated, such as each card flip, each quest hitting the boss or each Wheel win.
* **Rules:** each plays once and never loops; it's drawn under the text and leaves nothing behind; opening a page doesn't replay a gain, and a "first time" glint plays once per app start.
* **Contrast:** at rest, text on the gold ward and the green card is 5:1 or more in every theme. Coloured text can drop to about 3.4:1 for a split second as the brightest band passes (Cottage and Mushroom, the lowest).
* **Reduced motion and low graphics:** none of it plays, a finished quest leaves at once, and a learned skill's page jumps to its new place, where the violet tint still shows. framer-motion's pop-ups now follow the reduced-motion setting too (they fade instead of moving).
* **Blinking stops:** stars, crowns and trophies blink 4 times, then rest; the Wheel's "Spin" beats softly 3 times instead of blinking on and off for good.

**Wheel of Fortune odds, with bad-luck protection** (2026-12-19):

* The jackpot starts at **0.5%** (was 2%) and a miss at **19.5%** (was 18%); small, normal and big prizes keep 35 / 30 / 15%.
* Each of a player's **own** misses since the last jackpot moves **0.1%** from their miss chance to their jackpot chance: the jackpot at most **20%**, the miss chance at least 0% (both reached after 195 misses). A Golden Ticket miss counts too.
* **Anyone's jackpot resets both players** to 0.5% / 19.5%. The jackpot's gold still grows by 10 on every miss (anyone's) and resets on a jackpot, as before.
* **Saved:** `game.wheelMisses: Record<CharacterId, number>`, a household field outside the characters. A spin draws its roll once and reads it against the player's chances in the state it's saved on (`pickWheelPrize(roll, misses)`).
* **Not shown** (decided 2026-12-19): the odds and the bad-luck protection are developer info only. Nothing in the game, its texts or What's New mentions them; the Wheel's info tooltip still lists the prizes only.
* **Long run** (simulated, two players spinning alike): a jackpot every ~90 spins (was ~50), but a bigger pot when it lands; a spin pays ~14.5 gold on average (was ~18.8), about 23% less. Tickets and Fortune's Favor are worth that much less; the reward-card values and decks were rebalanced for it (Reward Cards, The deck: a Normal Ticket 14.5, a Golden Ticket 31.5).

**Balance at level 1 and level 4** (same method and data as above: both players' real quests from 2026-11-05 to 2026-12-02 with Cooking and Heavy quests at their new values (scaled by ratio, so effort levels and Lucky gold are kept), gold per player per week, 2 XP = 1 gold, a Golden Ticket = 31.5 (the v1.11 card value); each level against its own median: **40** at L1, **155** at L4; sorted by L4, L1 rank in brackets; Fortune's Favor priced at the new Wheel odds' long-run spin):

| # | Skill | L1 gold/week | L1 vs median | L4 gold/week | L4 vs median |
| --- | --- | --- | --- | --- | --- |
| 1 | Errand Runner | 45 | 112% (#1) | 178 | 115% |
| 2 | Fortune's Favor | 43 | 109% (#3) | 173 | 112% |
| 3 | Golden Touch | 42 | 105% (#5) | 167 | 108% |
| 4 | Gold Interest | 40 | 100% (#8) | 161 | 104% |
| 5 | Weekday Warrior | 43 | 108% (#4) | 160 | 104% |
| 6 | Speed Cleaner | 40 | 100% (#7) | 160 | 103% |
| 7 | Quick Hands | 40 | 100% (#9) | 159 | 103% |
| 8 | Steady Worker | 39 | 98% (#11) | 155 | 101% |
| 9 | Team Player | 39 | 97% (#12) | 155 | 100% |
| 10 | Seesaw | 38 | 96% (#13) | 154 | 99% |
| 11 | Weekend Hero | 38 | 94% (#14) | 150 | 97% |
| 12 | Heavy Lifter | 44 | 110% (#2) | 149 | 96% |
| 13 | Laundry Pro | 40 | 101% (#6) | 140 | 91% |
| 14 | Fast Learner | 40 | 99% (#10) | 140 | 91% |
| 15 | Hall of Fame | 34 | 86% (#15) | 137 | 88% |
| 16 | Master Chef | 32 | 80% (#16) | 128 | 83% |
| 17 | Tag Team | 25 | 62% (#17) | 62 | 40% |

* **Tag Team, counted in full** (corrected 2026-12-21): it also pays on quests done **together** while the partner has a 3+ day streak on them, which earlier counts left out. On this log that is about 8 quests a week for the couple (the wife ~5, the husband ~2.5). Counted this way, its earlier values were worth 38% / 24% (v1.10, L1 / L4) and 104% / 38% (5 gold plus 50 / 70 / 90 / 110%). A flat 5 XP and 5 gold on top of today's values was tried (134% / 60%) and dropped (2026-12-21) to keep a skill that v2.0.0 removes simple. Without it Tag Team is the weakest at both levels (62% / 40%).
* **At level 4** every skill but Tag Team sits between 83% and 115% of the median. Laundry Pro's and Heavy Lifter's new L4 (105% and 85%) brings them to 91% and 96%; Golden Touch (24%) and Quick Hands (48%) rise to 108% and 103%.
* **At level 1** no skill is above 112%: Errand Runner (112%) and Heavy Lifter (110%) lead. Heavy Lifter (25% at L1) and Laundry Pro (30%) came down from 154% and 134%, Quick Hands (12%) from 125% to 100%, Golden Touch (6%) from 122% to 105%. Tag Team (62%), Master Chef (80%) and Hall of Fame (86%) start lowest. Base gold also fell (the wife's 1,021 → 956 a week) with the quest changes.
* **Who it touches today:** both players own Golden Touch (wife L4: 28% → 24%, husband L3: 21% → 18%), Quick Hands (both L1: 15% → 12%), Gold Interest (wife L4: 4% → 2%, husband L3: 3% → 1.5%) and Fast Learner (wife L3: 32% → 17%, husband L2: 24% → 12%), with no refund (`SKILL_REFUND_VERSION` stays `1.8.0`; v2.0.0 resets every skill point). The wife's Laundry Pro goes from 45% to 55% (L2).
* **Implementation:** `SKILL_POOL` values. Team Player's and Speed Cleaner's descriptions name both values ("Gain {{xp}} more XP and {{gold}} more gold…"); Laundry Pro, Heavy Lifter and Tag Team name one ("Gain {{xp}} more XP and gold from quests your partner has a 3+ day streak on."). The flat-gold effect field of the 2026-12-19 draft is gone with Tag Team's flat bonus.

---

### 6. 🎨 Theme Polish (added 2026-12-22)

* **One meaning per colour in every theme:** gold for Golden Tickets and rewards, icy blue for Streak Freezes, orange for streaks, crimson for the boss, azure for the Shield. Enchanted Forest's errors are berry red and its gold is gold.
* **Readable everywhere:** celebration titles have a full dark outline, small text is at least 4.5:1, and Mushroom Kingdom's secondary text is a neutral cocoa instead of brick orange.
* **Each theme feels complete:** its own Wheel (red jackpot, darkest slice for a miss), a scene that follows the time of day with one gentle motion (clouds, petals and a butterfly, fireflies, snow), and a matching phone status bar.
* **Not in this version:** redesigning Mushroom Kingdom's scene.
* **Enraged twin and guards redrawn** (2026-12-22): the last twin standing burns (pixel flames around its outline, white-hot eyes, molten cracks, its light on the floor) instead of a red box behind it; the Goblin's guards are small goblins in kitchen clutter (a pot or a bucket for a helmet, a pan lid or a crate lid for a shield), in two ranks so four can be told apart.
* **Vietnamese texts** (added 2026-12-22): every text was reviewed and about 150 rewritten as full sentences that say who does what to whom, starting with the skill descriptions. Fortune's Favor is now "Vòng quay hào phóng" (was "Kiếm vé may mắn"), since it pays spin gold and no tickets. "Theme" is "giao diện", and the Chronicle countdown reads "ngày / giờ / phút".
* **Battle music** (added 2026-12-23): an original boss theme on the Boss tab while the boss stands; the usual music everywhere else, and once the boss is beaten, has escaped or isn't there.

### 7. ✅ Release Checklist

* **Tests:** `tests/v1_11_0.test.mjs`. Not `v1110`: `npm test -- v111` matches file names by substring and would also run it. It covers:
    * **Schedule:** the rotation, winter Golem, quiet week, level up / down, the first boss on 2026-12-28, and catching up missed weeks.
    * **HP:** the usual week, history skipping, the default 500, and the factor × level.
    * **Damage:** weakness, Lucky, Both, late = 0, hearts deal no damage, time order, undo heals, a win is final.
    * **Each strength:** frost and melting; the shield side and Monday pick; twins heal, shield, no spill and enrage; totems (raise, break by Both only, Wind seeded, heal); guards (summon, cap, split, no spill, weakness bypass).
    * **Result:** the win from a quest and from `settle`, last hit (solo, Both), most damage (the extra flip, a tie), escape.
    * **Cards:** the seeded shuffle, flips (2 / 3, taken card, waiting, reveal), auto flips at expiry (after a rollover, dated in the running Chronicle), rewards (tickets, gold and XP kept on the flip and replayed in the race, level-ups, Streak Shields), and deck averages 1x–3x.
    * **Streak Shield:** the streaks it keeps (3+ days as of yesterday), every case in section 3's table and 200 random days, no growth and no streak gold that day, quests still done that day, no Freeze spent on a shielded empty day, one a day, errors.
    * **Weekday Warrior / Weekend Hero:** day split, late entries, Both.
    * **Breaks (v1.10.0):** no boss in a week that starts in a break, a fight ended by a break (`left`, level kept, order goes on, also for a break planned later), partial HP, usual week per Chronicle day, weeks with no Chronicle day skipped, cards closed during a break and open again from Day 1, Streak Shield refused.
    * **Rebalance:** every changed skill and quest value; Fortune's Favor pays no level-up tickets; Tag Team's XP; Hall of Fame every 3rd MVP day; Heavy from 36 XP.
    * **Save and load:** `game.raids`, `game.streakShields`, `game.shieldsUsed` (malformed data dropped); events of an unknown type kept, not dropped.
* **Docs:** AGENT_GUIDE (bosses, cards, Streak Shield, new skills) and README (Boss Raid, Streak Shield).
* **Release:** CHANGELOG, `package.json` version, a What's New entry in `patchNotes.ts` (EN + VI, short and gamer-friendly, Balance split into Skills / Quests), and ROADMAP statuses (Boss Raid, reward cards, Streak Shield, the two skills and the rebalance → Done (v1.11.0)).
* **Release** planned for 2026-12-26 (allowed from 2026-12-23).

---

### 8. ✅ Decisions (answered 2026-12-03)

* **Late quests** deal no damage and don't count toward a usual week, so each boss week is final at Sunday 23:59:59.
* **A win is final:** undoing quests afterwards doesn't bring the boss back.
* **A tie in damage** (as shown, in whole numbers) gives both players a 3rd flip.
* **Hearts** deal no damage: only quests hit the boss.
* **The Dragon's Monday shield**, on a tie, faces the wife.
* **Streak Shield:** today only; a confirmation before it's used; it can't be taken back once used.
* **Answered 2026-12-15:**
    * A dedicated Boss screen replaces the Boss card on Home: a Boss tab plus a slim Home banner. It has a battle log, a hit replay and a lair for each boss (no command bar), and holds the reward cards. The bosses are scary and look powerful. The cabin scene stays as it was.
    * After a win, the app goes to the Boss screen by itself (the first time each player opens it).
    * Every card back is the same: a crimson back would tell which face-down cards hold the best rewards, whoever flips first would take them, and the decks' 1x–3x balance assumes random picks. Crimson frames show on high-reward fronts only.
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
