# Changelog

All notable changes to ChoreQuest are listed here, newest first. Each version matches an `UPDATE_vX.Y.Z.md` spec in [docs/updates/](docs/updates/).

## [1.11.0] - 2026-12-26

Spec: [UPDATE_v1.11.0.md](docs/updates/UPDATE_v1.11.0.md)

### Added

- **Weekly Boss Raid** (`utils/bossRaid.ts`, `constants/bosses.ts`): a boss arrives each Monday and must be beaten by Sunday night; every on-time quest hits it.
  - **Schedule:** Dust Dragon → Mold Slime Twins → Hungry Ogre → Clutter Goblin, with the Snow Golem at the front in winter (a boss week starting in December–February). The first boss is the Snow Golem on 2026-12-28; a household created later meets its first boss on the first Monday after its first Chronicle began. Beaten: the next boss is one level higher (max 5). Escaped: a quiet week, then one level lower. `settle` catches up missed weeks one by one.
  - **HP:** round(75% × usual week × boss factor × level HP (100–150%)), fixed when the boss arrives. Boss factors: Golem 0.92, Dragon 0.92, Twins 0.70, Ogre 0.72, Goblin 0.64 (replayed on the household's real weeks). The usual week is the damage the couple's on-time quests of the last 4 boss weeks would have dealt to this boss (weakness, Lucky Quests and Both quests, not its strength), per Chronicle day × 7; 500 before a full week of play.
  - **Damage:** base XP × 2 on the boss's weakness × 2 for the Lucky Quest × 1.5 done Both. Late quests and hearts deal no damage. Hits land day by day, then in time order. Nothing about the fight is stored: `bossFight` works it out from the week's quest logs, so both phones agree, an undo heals the boss and a Fix moves the damage. A win is final: the boss stays beaten at 0 HP, and later quests don't hit it, also if a quest that won it is undone.
  - **Strengths:** Snow Golem (frost layers, −10% each, melted by a Heavy quest), Dust Dragon (a shield facing one player a day: ×0.5 / ×1.25), Mold Slime Twins (split hits, A heals B Mon/Wed/Fri nights, B shields A Tue/Thu/Sat, the survivor enrages), Hungry Ogre (Healing, Wind and Shield totems; only Both quests break the oldest; Wind misses are seeded from the date and the quest, so an undo never re-rolls one), Clutter Goblin (2 guards a night, up to 4; hits split, no spill; weakness hits go straight to it). Random picks are seeded, so both phones agree.
  - **Breaks (v1.10.0):** no boss raids during a break. A boss arrives only on a Monday that's a Chronicle day; a break that begins during a boss week ends the fight, and a boss not beaten by then leaves (`left`: no win, no escape). HP × Chronicle days ÷ 7.
  - **The Boss screen** (`BossView`, a **Boss** tab in the bottom nav and the side menu, with a badge for reward card flips left), mobile first: a 16-bit co-op boss fight. In the arena (`BossArena`, a 128×104 pixel stage) the two heroes face the boss, which towers over them in its own lair (`BossLair`: frozen ruins, a dusty crypt, a mouldy cellar, the Ogre's den, a junk cave). A HUD shows each player's damage this week and the boss's HP. Each strength is drawn, with a short tooltip on tap or hover: the Golem's frost aura and pips, the Dragon's shield raised toward the hero it faces, Sulan's bubble and Bulan's heal, the Ogre's floating skull totems (the oldest cracked), the Goblin's guards with their own HP bars. Hits since your last visit replay (`useBossReplay`: the hero lunges, the boss flashes and shakes, the damage pops up, a hit sound), a battle log lists the week's hits (`BattleLog`), and a beaten boss is knocked back onto the ground and stays humbled (`*_KO` sprites: slumped, dizzy eyes, orbiting stars, a sweat drop, a white flag) under a "VICTORY!" banner, with the reward cards right under it, until both players have flipped their cards; then it flees in shame. A quiet week (or a week whose boss has left) shows the next boss in the dark as one hooded shape with burning eyes (`MYSTERY_BOSS`, the same for every boss); who it is stays a surprise (captions give only the day it arrives). Sulan and Bulan wear their names over their heads (green and purple, as on their HUD bars); the Snow Golem is encased in ice from the feet up, a fifth per frost layer, under five snowflakes that light up one per layer. The (i) lists rules only, no tips. An (i) next to the boss's name explains it (`BossInfo`); on wide screens the battle log sits beside the arena. Motion stops with reduced motion or low graphics; the idle bob is CSS, so a boss never re-renders while it idles.
  - **Boss art, lairs, HUD and effects redrawn** (2026-12-22): every boss, knocked-out pose, totem and shield with fuller shading; painted lairs (`assets/lairs`); a boss-bar HUD above the arena (portrait, thick HP bar in tenths with a damage trail, party damage under it); sparks, a burst and one shake of the arena on each hit; round shadows and glows instead of boxes. The screen no longer shows the end of the fight for a moment before the replay.
  - **Night scene** (`utils/bossNight.ts`, `useBossReplay`): the first visit of a day plays the night before it once, with an "Overnight" caption saying what it did to the boss.
  - **Home banner** (`BossBanner`) under the Today card: the boss, its HP and days left, or "Defeated!" with your flips left, or who comes next; it opens the Boss screen. Quest cards get a sword "x2" chip on the boss's weakness (not in the Yesterday view), and the quest toast shows the hit ("−42 HP", "Missed!").
  - **Sprites** (`assets/bossSprites.ts`): original, menacing pixel art for the 5 bosses (the Golem, Dragon and Ogre over 60 pixels tall, three times a hero), Sulan and Bulan, a guard, 3 skull totems and the Dragon's shield, with a darker palette (blood, burning eyes, frost glow, slate, mould, bone, dust, soot).
  - **Battle music** ("Monday Menace", `BOSS_FIGHT` in `constants/chiptuneSong.ts`): an original 47-second loop in A minor at 165 BPM, on the Boss tab only while the boss stands. When it falls, escapes or leaves, or you leave the tab, the usual music goes on from where it was (`setBossMusic`, `ChiptuneEngine.setPlaylist`).
  - **Push:** the phone whose save records a win (`newlyWon` in `commitOp`) calls `POST /api/boss` (`api/boss.ts`, modelled on `/api/heart`): only a fresh win stored in `game.raids` is announced, once per boss week (`push.lastBoss`), to the partner: "{boss} is down! Flip your reward cards."
  - **Demo mode tab** (`DemoView`, `components/demo/`, demo only, in the More drawer and the side menu): every demo tool in one place, moved out of Settings and the Sound card. "Try a boss" brings any boss at any level this week at full HP, and "Boss's strength" sets the strength of the boss that's here: frost layers, who the shield faces, the Twins' heal day, shield day or enraged one, totems, guards (`tryDemoBoss`, `setDemoStrength`, `RaidWeek.demo`, `DemoTryBoss`); "Skip to next night" (`skipDemoNight`) puts it through a night by the usual rules and opens the Boss screen to play it, the date staying; "Beat this week's boss" (`beatDemoBoss`) beats it for the victory screen and the cards; "Let the boss escape" (`escapeDemoBoss`) makes this week's boss last week's escaped boss, for the quiet week after an escape; "Get a Streak Shield" (`giveDemoShield`) gives the player a shield and, if needed, a 3-day streak to keep; "Unlock all themes and avatars" (`setDemoUnlock`, `cosmetics.demoUnlock`) lets everything in the Wardrobe be worn, and "Lock them again" undoes it; plus Finish this Chronicle, Try a break and the Christmas music preview. The Today card offers a Streak Shield in a new player's "First steps" too.
- **Boss reward cards** (`utils/bossCards.ts`, `RewardGrid`, `RewardCard`, `BossVictoryWatcher`), on the Boss screen: a beaten boss opens one shared grid of 12 face-down cards (3 × 4 on phones, 4 × 3 wider), shuffled from the week and the boss. A dark panel with ornate bronze-gold card backs, the same for every card (sunburst, winged crest, corner flourishes), and parchment fronts made to be read on a phone: 1–4 rarity pips and the item's name in its rarity's colour (all at 4.5:1 or more), the item in a box sized to the card (it fills about two thirds of it, at a whole-number pixel scale), the amount in words ("60 gold", "×2"), who took it on a ribbon, crimson frames with an aura for high rewards, and a countdown to the automatic flips. Cards nobody took are greyed with a "Not taken" ribbon, their text still readable. On wide screens the grid stays about phone size. Each turned-over card's screen-reader label gives its reward, rarity and owner; cards that can't be flipped stay focusable (`aria-disabled`); each flip is read out ("You got 60 gold!"). Each player flips 2, and whoever dealt the most damage 3 (`mostDamage`, recorded with the win and compared as shown, in whole numbers; both players on a tie); a flip pays at once. The victory banner names them ("Most damage: …"), and the boss info states the rule. "Waiting for {partner}…" until both are done, then every card turns over and the ones nobody took are greyed. A card the partner just took is refused (`raid.error.cardTaken`).
  - **Victory:** the first time each player opens the app after a win (remembered on the device by boss week; after other dialogs), it goes to the Boss screen: the winning hits replay, then a new chiptune fanfare (`playBossVictory`) as the boss collapses. The cards stay on the Boss screen until the next boss arrives.
  - **The deck** (`BOSS_DECKS`): the same 12 cards at every level with bigger amounts, worth about 31 gold a card at level 1 and 1.5x–3x that at levels 2–5 (Golden and Normal Tickets, gold, XP, Streak Shields). Valued with `CARD_GOLD_VALUE`: a Normal Ticket 14.5 and a Golden Ticket 31.5, their long-run Wheel worth with the new odds (were 17 and 37); the ticket cards carry 5–35 gold to make up for it, so each card keeps about its old value.
  - **Paying:** tickets and Streak Shields as they are; gold and XP through `grantRewards` (owed XP first, level-ups as usual). Each flip keeps what it paid (`gold`, `xp`), and the gold race and the Chronicle snapshot replay flips from `game.raids` (`cardEvents`): a new event type would be erased by a v1.10 phone's next save.
  - **Expiry:** when the next boss arrives, flips left are made at random (seeded, `auto`), dated that Monday (or Day 1 of the running Chronicle if that Monday belonged to an earlier one), after any rollover. No flips during a break.
- **Streak Shield** (_Khiên chuỗi_, `utils/streakShield.ts`): an active Streak Freeze from reward cards, kept until used across Chronicles (`game.streakShields`). "Use Streak Shield" on the Quests tab (`StreakShieldAction`, above the search) asks first (the streaks it keeps, and that it can't be undone), then keeps every 3+ day streak that day, whatever happens to its quest: skipped, undone after it was finished (even before the Shield went up), moved to the partner, covered by Tag Team or brought back by a late entry (`game.shieldsUsed`, `shieldStreaksOnState`, `refreshShields`). A kept streak doesn't grow that day and goes on from the next; quests still done count as usual; no Streak Freeze is spent on a shielded day. Today only, one a day, not during a break. The count owned shows on the character card's inventory strip, with a tooltip.
- **New skills:** Weekday Warrior (_Chiến binh ngày thường_, +7/13/20/26% XP and gold Monday to Friday) and Weekend Hero (_Anh hùng cuối tuần_, +10/20/30/40% on Saturday and Sunday), by the quest's own day (`day_of_week`, `log.date`), so a late entry counts for its day. General filter chip.
- **Forward compatible:** `parseEvents` keeps events of a type it doesn't know instead of dropping them.

### Changed

- **Skill rebalance** (no refund):
  - Fortune's Favor: no more 2 Normal Tickets per level-up (`fortunesFavorTickets`, `LevelUpReward.tickets` and the level-up card's ticket row are gone); spin gold +20/40/60/80% unchanged. New kind `spin_gold`.
  - Laundry Pro 30/55/80/105% XP and gold (was 25/45/65/85%); Heavy Lifter 25/45/65/85% XP and gold (was XP 15/30/45/60%, gold 20/40/60/80%); both descriptions name one value.
  - Team Player: XP 30/60/90/120%, gold 40/80/120/160% (was 20/40/60/80% both); its description names both.
  - Tag Team: 40/70/100/130% XP and gold (was 25/50/75/100% gold, no XP) on quests the partner has a 3+ day streak on, done alone or together; done alone it still pays the partner's streak gold. Its description names one value.
  - Master Chef 15/30/45/60% (was 14/28/42/56%); Speed Cleaner gold 10/20/30/40% (was 8/16/24/32%), XP unchanged, so its description names both; Seesaw's gold while behind 10/20/30/40% (was 6/12/18/24%), its XP while leading 8/16/24/32% (was 10/20/30/40%); Errand Runner 20/40/60/80% (was 25/40/55/70%); Steady Worker 8/16/24/32% (was 9/18/27/36%); Weekend Hero 10/20/30/40% (new in v1.11; first drafted at 12/24/36/48%).
  - Gold Interest 0.5/1/1.5/2% a day (was 1/2/3/4%), at most 8/16/24/32 gold (was 12/20/28/36); Golden Touch 6/12/18/24% gold (was 7/14/21/28%); Quick Hands 12/24/36/48% XP and gold (was 15/25/35/45%); Fast Learner 7/12/17/22% XP (was 16/24/32/40%), its 0.5/1/1.5/2% per character level unchanged.
- **Streak Freezes:** 2 per player per Chronicle (`STREAK_FREEZES_PER_CHRONICLE`, was 3), from the running Chronicle on (Freezes already used count against the 2).
- **Shielded quests stand out** (`TaskCard`, `StreakBadge`, `.shield-*` in `index.css`): once a Shield is up, each quest it keeps (until its player does it) gets an azure ward over the row (drawn under the text, so contrast stays 4.7:1 or more in every theme), a gold-rimmed shield badge on its icon, and the player's streak chip turns azure with a shield instead of the flame ("5-day streak, safe today"). The "Shield up" line above the quests becomes a matching azure banner. A one-off sheen and pop when they show; nothing loops, and no motion with reduced motion or low graphics.
- **One-off effects across the app** (`components/ui/Glint.tsx`, `.fx-*` in `index.css`), one colour per meaning (gold reward or luck, green done, violet skill, crimson boss, azure protected): a finished quest is stamped and slides out instead of vanishing (it can't be tapped meanwhile); the quest toast, inventory slots, XP bar, level badge, learned or upgraded skills, boss banner, Wheel wins and the reward banner glint; the Lucky Quest has a gold ward; the "all done" card is green; level-up, Mastery and the jackpot get a burst of rays; pages fade in. Each plays once, under the text; none with reduced motion or low graphics.
- **What's New** shows a release's new features as cards with an icon and a "New" tag (`highlights` in `patchNotes.ts`), above the balance changes and fixes.
- **Skill descriptions** show only your current level ("Gain 45% more XP…"). The next level ("45% → 60%") appears while you hover or tap the Upgrade button or the level pips (`NextLevelPreview`), and in the upgrade dialog. The pips' bubble opens below, so it doesn't cover the description.
- **Learning a skill** (`hooks/useCardFlight.ts`): its card flies from the Unlearned to the Learned list, the page scrolling with it, then lights up violet and takes the focus. With reduced motion or low graphics the page jumps there instead.
- **Three more flights** (`utils/flyTo.ts`), for single moments only: a heart to the partner's portrait (replaces the burst), a newly unlocked avatar to the top bar's portrait (`useHeldPortrait` keeps the old one until it lands), and everything won on boss cards to the Home tab once, after the player's last flip. They never take a tap, and don't play with reduced motion or low graphics.
- **Calendar:** each day shows its MVP's portrait, edged in their colour (`MvpPortrait`, `dayMvp`), with a legend entry and the name in the day's screen-reader label.
- **Boss faces** (`BossFace`, `ICON_*` in `bossSprites.ts`): the quest toast shows this week's boss next to its damage (`bossHitFor` also returns the boss).
- **Calmer, more accessible motion:** `px-blink` stops after 4 blinks, the Wheel's "Spin" no longer blinks on and off, and framer-motion follows the system's reduced-motion setting (`MotionConfig`).
- **Themes: one meaning per colour, readable everywhere:**
  - Golden Tickets and rewards are gold, Streak Freezes icy blue, streaks orange and the boss crimson in all five themes (`.gold-ink`, `.ice-ink`, `.streak-ink`, `.boss-ink` and the `-fill` chips in `index.css`), at least 4.5:1 on light cards. Enchanted Forest's errors and badges are berry red (were brown), its gold is firefly gold (was lime), and its active cards are a soft gold (were cyan).
  - Celebration titles ("Level up!", Mastery, Wheel wins) share one gold style with a full dark outline (`.px-title-win`). Christmas Eve darkens small labels on its orange cards.
  - Mushroom Kingdom: secondary text is a neutral cocoa (was brick orange, which looked like a warning), the page's clouds are a soft blue and page titles have a full outline.
- **A Wheel for every theme** (`WHEEL_SKINS`): Mushroom, Cottage and Forest get their own, next to the classic and Christmas ones. In all of them the jackpot is red and a miss is the darkest slice; the classic and Christmas jackpot reds are a little deeper, so their labels read.
- **Livelier scenes:** Mushroom Kingdom, Whimsical Cottage and Enchanted Forest follow the time of day (dawn, day, dusk, night: `phaseFor`), with drifting clouds, falling petals and a butterfly, and wandering fireflies. Still with reduced motion or low graphics.
- **The cabin scene fills its frame** on Home and the sign-in screen. On wide screens it keeps its height and shows more of the place on both sides (`SCENE_SIDE`): a bookshelf and a clock, more hills, a garden fence and a well, deeper forest, or pines and a lamp post.
- **The phone's status bar** matches the theme's top bar (`STATUS_BAR`), and Cottage's boss banner has rounded corners.
- **Freeze and Shield texts** (EN + VI) each name their job: a Streak Freeze is for a day off ("For a day off: if you do no quests, one is used by itself…"), a Streak Shield for a busy day ("For a busy day: use one on the Quests tab to keep the 3+ day streaks you can't get to today."); the Shield's help under its button adds that Freezes cover days off by themselves.
- **Quest rebalance:** Cooking quests 35 XP / 35 gold (were 40 / 40); Heavy quests 5 less: Vacuum House and Mop House 37 / 37, Supermarket Shopping 40 / 40, Clean Bathroom 50 / 55. Heavy now starts at 36 XP (`HEAVY_MIN_XP`, was 41), so none of them turns Moderate. Saved built-ins on the v1.10 values move (`V111_REBALANCE` in `rebalanceTask`); edited quests stay.
- **Wheel of Fortune odds, with bad-luck protection:** the jackpot now starts at 0.5% and a miss at 19.5% (were 2% and 18%; `WHEEL_PRIZES` weights are percents). Each of a player's own misses since the last jackpot moves 0.1% from their miss chance to their jackpot chance, up to 20% (`WHEEL_LUCK_STEP`, `WHEEL_JACKPOT_MAX`; the miss chance can't go below 0). Anyone's jackpot resets both players. The counts live in a new household field `game.wheelMisses` (`wheelOdds`, `pickWheelPrize`, `nextWheelMisses`); a spin draws its roll once and reads it against the state it's saved on. Developer info only: the odds and the bad-luck protection are never shown in the game or in What's New. Long run (simulated): a jackpot every ~90 spins instead of ~50, about 14.5 gold per spin instead of 18.8.
- **Vietnamese texts reviewed:** about 150 texts (every skill description, bosses, Wheel, quests, breaks, account, push notifications, What's New) are now full sentences with a clear subject and object. "Theme" is "giao diện" everywhere, and the Chronicle countdown on Home reads "ngày / giờ / phút" (it showed D / H / M).
- **Fortune's Favor** is "Vòng quay hào phóng" in Vietnamese (was "Kiếm vé may mắn"): it gives more gold from spins, not tickets.
- **Normal Ticket help** (EN + VI) no longer says Fortune's Favor gives tickets; it names your partner's heart instead.
- `applySkillBonuses` and `computeRewardBreakdown` take the quest's date (day-of-week skills).
- New household fields `game.raids`, `game.streakShields`, `game.shieldsUsed` (in `householdPatch`), never on the characters, so a phone still on v1.10 can't drop them.
- The Lucky Quest's hash moved to `utils/seed.ts`, shared with the boss's seeded picks (same results).

### Fixed

- **The Wheel of Fortune gave its result away on the spinner's own screen.** The spin is saved before the wheel turns, so a Golden Ticket miss's Normal Ticket back and a win's gold showed in the counts while it was still spinning. Now the spinner's screen keeps the outcome hidden until the wheel stops (`turningSpins` in `GameContext`, `withoutSpins(…, { keepSpentTicket: true })`): the ticket used is gone at once, and the gold, the ticket back, the jackpot and the log entry show with the result card (`revealSpin`), or once the wheel would have stopped if it never says so.

## [1.10.1] - 2026-12-12

Spec: [UPDATE_v1.10.1.md](docs/updates/UPDATE_v1.10.1.md)

### Changed

- **Gold Interest in the Calendar's day log** (`DayLog`): each payout is its own entry (the skill's name, the player and the gold), at the head of the day since interest is paid at its start (events are stamped at local midnight). Before, it only showed inside the bonus badge's tooltip, so it was easy to miss. The badge still sums wheel and interest gold for the day.
  - A day with only interest is still tagged a rest day and keeps its note ("No quests logged…" / "Nothing logged yet today…") under the interest, since interest comes from the day before.
- **Gold Interest description** (EN + VI) now says the quest must be finished on time and that yesterday's quests done late don't count, matching the rule since v1.9.
- **Maintenance:** learning and upgrading a skill are pure helpers (`learnSkillOnState`, `upgradeSkillOnState` in `utils/skills.ts`), tested directly; `settleMvpDays`' comment said every 5th MVP day pays Hall of Fame, it's every 3rd (`HALL_OF_FAME_EVERY`).

### Fixed

- **Gold Interest could start a day late.** Learning it read the clock inside the op, which can run again after midnight (a save that lands late, a transaction retry), so a skill learned at 23:59 could get the next day as its start and skip that day's interest. The day it's learned is now fixed when the player taps (`learnedOn`), like every other op's clock. A regression test also covers the reported flow (a quest that levels up, the upgrade, the next day, through the save round trip): the next day pays at the new rate and cap.

## [1.10.0] - 2026-12-09

Spec: [UPDATE_v1.10.0.md](docs/updates/UPDATE_v1.10.0.md)

### Added

- **Christmas Eve theme** (`christmas`, `src/themes/christmas`): a snowed-in log cabin with glowing windows, a wreath and string lights, a snowman, a decorated pine with a gold star and presents, stars and a moon at night, and falling snow (`.snowfall`, off with reduced motion or low graphics). Pine-green boards with gold stars on a starry winter night. Added to the locked themes the Chronicle winner picks from.
  - Gold race colours: husband #B8323F (berry red), wife #7A5CB8 (plum), checked with the data-viz palette validator against parchment-50 #FFFCF7 (CVD ΔE 19.3, normal ΔE 20.9, both ≥ 3:1). The pine green stays out of the chart: red against green is the classic colour-blind clash.
- **Christmas wheel** (`utils/wheelFace.ts`): with the Christmas Eve theme the Wheel of Fortune has snow, pine, gold and berry slices, snowy night-sky miss slices and a candy-cane rim (`WHEEL_SKINS`, `wheelSkinFor`). The face is painted by a pure `paintWheelFace(skin)`; other themes keep the classic wooden wheel.
- **Christmas avatars**, dressed like Santa in red and white: Toymaker (`toymaker`, _Thợ làm đồ chơi_: beard, belt with a gold buckle, gift sack) and Snow Fairy (`snowfairy`, _Tiên tuyết_: hooded cape with fur trim, mittens, candy-cane wand). Appended to the locked avatars.
- **Cosmetic trials** (`COSMETIC_TRIALS`, `utils/trials.ts`): the Christmas Eve theme and both Christmas avatars are free for both players from 2026-12-16 to 2026-12-25.
  - **Put on once:** the first daily upkeep of the trial puts both trial avatars on (`applyCosmeticTrials`, recorded in `cosmetics.trialsEquipped`); each device switches to the trial theme the first time it opens during the trial (`useTrialTheme`, a per-household flag on the device). Players can change at any time.
  - **Afterwards:** an unowned trial avatar goes back to the default (upkeep, and on load); the theme falls back to Cozy Hearth (`useTheme`), with the choice kept for a later unlock. Owned items stay. The trial never counts as an unlock in the reward pick.
  - **Music:** every day of the trial, the background music is "Jingle Bells" (James Lord Pierpont, 1857) and "We Wish You a Merry Christmas" (traditional), both public domain, in a random order: a random one first, then a random pick each time a song ends (`pickSong`). Our own chiptune arrangements in C at the usual loop's 190 BPM with sleigh-bell hats: `JINGLE_BELLS` (32 bars of 4/4, oom-pah bass) and `MERRY_CHRISTMAS` (24 bars of 3/4, oom-pah-pah bass). A trial names its songs (`CosmeticTrial.music`); `AudioProvider` checks the date each minute and calls `ChiptuneEngine.setPlaylist`. The demo can preview them from Settings → Sound ("Preview Christmas music", `songPreview`, not saved). `compileSong` now takes the song to compile; compiled songs are cached. Left out of What's New: a surprise for players to find.
  - **Shown:** a Home banner (`TrialBanner`, hideable per device), "Trial · until 25/12" badges in the Wardrobe (`Tile` `badge`), and a one-time notice after the trial for devices that saw it (`StartupNotices`).
- **Breaks between Chronicles** (`utils/chronicleBreak.ts`): a moderator option, off by default, to start the next Chronicle on a later day (Settings → Chronicle).
  - Saved as `settings.chooseNextStart` and `settings.nextChronicleStart: { after, date }`, keyed by the Chronicle it follows instead of cleared after use: only moderators may change settings, and either player may save the rollover. The date must be 1 to 31 days after the end (`nextStartRange`); otherwise the next Chronicle starts the day after.
  - Rollover (`applyChronicleRollover`) starts the next Chronicle on the picked date; periods nobody played in are skipped after it. During the break a moderator can move the start (from tomorrow, `moveBreakStartOnState`); the option itself is hidden and refused then (`chronicle.error.duringBreak`), so a start is only ever set one Chronicle ahead.
  - **End date changes** (`setEndDateOnState`): a picked start that still fits after the new end date is kept; otherwise it moves with the end, so the break keeps its length instead of silently disappearing. Moving the start during a break keeps an end date a moderator set if it still comes after the new start (otherwise one month, as usual).
  - Break days are worked out from the Chronicle and its history (`breakRanges`, consecutive ids only), never stored.
  - **During a break:** quests (Quests tab greyed, `QuestsClosed`), spins and late entries are refused (`break.error.closed`); streaks are kept as if frozen without spending a Streak Freeze (`streakFreezes` adds break days when building streaks); no Gold Interest, MVP days or Freezes; the daily ticket and hearts still give tickets but no XP. Home shows a Break card (`BreakCard`) with a live countdown, Hero Pairs ("Play") and "See previous Chronicle results"; the Chronicle banner is hidden and the wheel says when it opens.
  - Notifications: no 9 PM quest reminder on break days, and the new-Chronicle morning reminder comes on the picked start (`nextChronicleStart`, `onBreakOn` in `api/_lib/reminders.ts`).
  - Demo: Settings → "Try a break" (`breakDemoChronicle`, a 3-day break), then "End the break now" (`endDemoBreak`, the new Chronicle starts today).
- **Hero Pairs** (_Ghép cặp anh hùng_; `HeroPairsModal`, `utils/heroPairs.ts`): a memory game during a break, 16 cards hiding 8 pairs of heroes, the game's own avatars (unlocked or not), against the clock. Each game picks 8 of the 36 avatars with different main outfit colours (`heroDeck`, `mainColour`), so no new art is needed. Each player's best (fastest, then fewest moves) is saved in `game.heroPairs` and shown on the Break card; only a new record plays the level-up fanfare. No rewards. Cards use a reusable `MatchCard` (no flip animation with reduced motion). Left out of What's New: a surprise for players to find. A new game turns every card face down before the heroes change (`CARD_FLIP_MS`), so the next game's heroes never show.

### Changed

- "Yesterday's quests" opens only when yesterday belongs to the running Chronicle (not on its first day, nor during or right after a break).
- History shows nothing for a Chronicle that hasn't started yet.
- **Phone top bar** fits on every phone: the "ChoreQuest" wordmark shows only from 480px wide, the demo's two characters share one compact switch (`ProfileSwitcher`), and the Download button left the phone top bar (still in the More drawer, the desktop side menu, Settings and on the sign-in screen; the `icon` variant of `InstallButton` is gone).
- **Maintenance** (repo audit, `.tmp/repo-audit-v1.10.0.md`):
  - One home for the character helpers: `CHARACTER_IDS`, `spouseOf` and `recipientsOf` (`constants/characters.ts`) replace 38 copies of the husband/wife list, 8 of "the other player" and 3 of the reward recipients rule.
  - One Firebase error-code reader (`utils/errorCode.ts`) replaces `firestoreCode` and `authErrorCode`.
  - Removed code only the tests used: `computeRewardSplit` (its tests now build the split themselves, without an argument it ignored) and `isBreakDay`.
  - `@types/node` is a declared devDependency (the API's type-check needed it but only got it through other packages).
  - `npm audit fix`: `websocket-driver` 0.8.3 (the only critical advisory; it never reached the browser), plus `fast-xml-parser` and `gaxios` within range. 19 advisories remain that need major Firebase upgrades.
  - Device storage goes through `utils/storage.ts` (`readStorage`, `writeStorage`, `removeStorage`, `readJson`), which never throws: 30 hand-written try/catch blocks in 13 files are gone, each with the same fallback as before. The demo save loader and the What's New check keep their own, since they guard more than storage.
  - Short UI timers ("Copied!", the skill button's cool-down) use `useLater` (`hooks/useLater.ts`): cleared when the screen closes, and a quick second tap no longer ends early.
  - The wheel's "spins already seen" set forgets spins that left the log, so it can't grow while the app stays open.
  - Final review: a Hero Pairs game that isn't a record writes nothing; the push server reads a picked start only in the `YYYY-MM-DD` form the app accepts, so both agree on break days; `encodePng` copies each deflate block with a loop instead of spreading it into one call (a full 65535-byte block is past Safari's argument limit; today's face is a third of that).
  - The version specs (`UPDATE_v0.1.0.md` … `UPDATE_v1.11.0.md`) moved from the repository root to `docs/updates/`, with the CHANGELOG, ROADMAP, README, AGENT_GUIDE and test links updated.
  - A report-only Content-Security-Policy (`vercel.json`): browsers log anything that a real policy would block, so the policy can be checked before it's enforced. It blocks nothing. `connect-src` allows `fonts.gstatic.com`: the service worker fetches the font files itself to cache them, and in a worker that counts as a connection (found on the preview: one report per font file).
  - Security headers on every response (`vercel.json`): `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: SAMEORIGIN` (Firebase sign-in uses an iframe on our own domain) and a `Permissions-Policy` turning off camera, microphone, location and payment.

### Fixed

- **Wheel of Fortune face sometimes blank on phones** (only the numbers showed, the wheel still spun): the face was painted once on a `<canvas>`, whose pixels mobile browsers may drop (memory pressure, the app in the background) without repainting. It's now an `<img>`: the face is encoded once per skin as a small PNG data URL (`wheelFaceUrl`, `encodePng` in `utils/wheelFace.ts`, about 21 KB, cached). The spinning layer also lost its rounded clip and `backface-visibility`, which make rotating layers flicker or vanish on some phones (the image is already round).

## [1.9.0] - 2026-11-25

Spec: [UPDATE_v1.9.0.md](docs/updates/UPDATE_v1.9.0.md)

### Added

- **Richer Chronicle results** (`ChronicleSummaryModal`):
  - **Shown:**
    - Awards: quest champions, Streak Master, most MVP days, most hearts.
    - The winning margin.
    - Quests done together.
    - Each player's gold change since the last Chronicle.
    - Lucky Quests caught.
    - A **gold race chart** (`GoldRaceChart`): both players' gold day by day, with a tap/hover crosshair and a screen-reader table. Its colors follow the theme (`--chart-husband` / `--chart-wife`), each pair validated for color-blind and normal-vision separation on that theme.
  - **Reopen** any past Chronicle's results from History ("See results").
  - **Demo:** "Finish this Chronicle" in Settings plays a sample month and ends it, to try the results right away (`finishDemoChronicle`). The sample month is the whole Chronicle (from 0 gold) and replaces an earlier run's days, so running it again doesn't count those quests twice.
  - **The race always agrees with the results:** a race that doesn't end at each player's final gold is never saved or shown (`raceMatchesGold`).
  - **Saved at rollover:** `totalQuests`, `lucky` and `goldByDay` in the Chronicle snapshot. The race (`goldRace`) is rebuilt from quests, spins, interest and level-up gold, and matches the final gold exactly.
- **Winning matters more:**
  - A "Champion" crown on the winner's character card for the whole next Chronicle (`reigningChampions`).
  - A lasting Chronicle wins count (`Character.chronicleWins`, back-filled for older saves).
  - The winner now picks a new theme **or 2 Golden Tickets** (`WINNER_GOLDEN_TICKETS`, `claimRewardOnState`). Only the tickets are offered once every theme is unlocked.
    - Rewards have their own dialog (`RewardPickerModal`), apart from the Wardrobe, listing only what can be taken: the winner's "pick one" (locked themes, "OR", 2 Golden Tickets) and the locked avatars. The loser sees only avatars; with every theme unlocked, the winner sees only the tickets and avatars.
    - Claiming a theme reads "Take {theme} as your prize".
    - The Wardrobe only switches themes and avatars, with a "Choose reward" shortcut while a reward is waiting.
- **What's New:** "Balance adjustments" can have **Skills** and **Quests** sub-sections (`skills` / `quests` notes, `BALANCE_PARTS`).
- **Lucky Quest of the Day** (`utils/lucky.ts`):
  - One enabled quest a day, the same for both players, picked from the date (`luckyQuestId`). Once it's done, it stays the day's pick even if quests are turned on or off.
  - Done on time, it pays double base gold, before skills, streaks and the Both split (`luckyBase`). The log stores `lucky` and the doubled base.
  - Shown as a "★ x2" chip on the quest (with its gold doubled) and a row on the Today card. Late quests are never lucky.
- **"Get the app" button**: a big banner under the title on the sign-in screen (download icon that hops every 2 s, one line on what installing gives, full-width green button), plus buttons on the phone top bar, the desktop side menu, the More drawer and Settings (`InstallButton`, which `InstallAppCard` now uses too).
  - Opens the browser's own install dialog where there is one (`beforeinstallprompt`).
  - Otherwise opens a 1–3 step guide for the device and browser (`InstallGuideModal`, `utils/installGuide.ts`): iPhone / iPad Share → Add to Home Screen, Android browser menu, Chrome and Edge menus on computers, Safari 17+ Add to Dock. Firefox and older Safari are told to switch to Chrome or Edge.
  - In-app browsers (Zalo, Facebook, Messenger, Instagram) first get "open in Safari / Chrome".
  - Hidden inside the installed app (`isInstalledApp`, now exported from `utils/pwaMode.ts`) and after `appinstalled`.
- **New skill: Seesaw** (_Bập bênh_, effect kind `gold_position`, General filter).
  - Before each quest's rewards it compares Chronicle gold with the spouse's. Behind or tied: +6 / 12 / 18 / 24% gold. Leading: +10 / 20 / 30 / 40% XP instead.
  - Decided inside `computeRewardBreakdown` from the stored gold, so both phones agree. Late rules apply as usual, each owner of a Both quest checks their own side, and undo takes back the stored amounts.

### Changed

- **Skill rebalance** (no refund; `SKILL_REFUND_VERSION` stays `1.8.0`):

  | Skill | v1.8 | v1.9 |
  | --- | --- | --- |
  | Gold Interest | 2 / 3 / 4 / 5%, cap 15 / 30 / 45 / 60 | 1 / 2 / 3 / 4%, cap 12 / 20 / 28 / 36, active days only |
  | Fortune's Favor | 1 / 2 / 3 / 4 Normal Tickets per Chronicle and per level-up | 2 per level-up at every level, none per Chronicle |
  | Fast Learner | 30 / 45 / 60 / 75% XP + 1% per character level | 16 / 24 / 32 / 40% + 0.5 / 1 / 1.5 / 2% per character level |
  | Quick Hands | 10 / 20 / 30 / 40% | 15 / 25 / 35 / 45% |
  | Errand Runner | 15 / 30 / 45 / 60% | 25 / 40 / 55 / 70% |
  | Laundry Pro | XP 20–50%, gold 20–80% | 25 / 45 / 65 / 85% both |
  | Heavy Lifter | XP 10–40%, gold 20–50% | XP 15 / 30 / 45 / 60%, gold 20 / 40 / 60 / 80% |
  | Master Chef | 9 / 18 / 27 / 36% | 14 / 28 / 42 / 56% |
  | Team Player | 15 / 30 / 45 / 60% | 20 / 40 / 60 / 80% |
  | Steady Worker | 10 / 15 / 20 / 25% | 9 / 18 / 27 / 36% |
  | Golden Touch | 6 / 12 / 18 / 24% gold | 7 / 14 / 21 / 28% gold |
  | Tag Team | 15 / 30 / 45 / 60% gold | 25 / 50 / 75 / 100% gold |

  - **Gold Interest, active days only** (`applyDailyInterest`): a day pays only if the player finished an on-time quest (alone or Both) the day before. Late quests don't count, since they can be logged after the day was settled.
  - **Fortune's Favor** no longer gives tickets at a new Chronicle (`applyChronicleRollover`).
  - **Fast Learner:** `xpPerCharacterLevel` is now per skill level. Its tier pips show it as its own row, and half percents show one decimal (`formatPercent`).
  - Laundry Pro's description names its now-equal XP and gold bonus once.
- **Quest rebalance** (`V19_REBALANCE`; saved built-ins on the v1.8 values move, edited quests stay):
  - Laundry quests +2 gold: Wash Clothes and Collect Dried Clothes 8 / 10, Hang / Dry Clothes 10 / 12, Change Bed Sheets 13 / 17.
  - Quests with 30+ gold −5 gold, but never below their XP: dishwashing 28 / 28, cooking 40 / 40, Supermarket Shopping 45 / 45, Mop House 42 / 42, Clean Bathroom 55 / 60. Vacuum House stays 42 / 42.
- **Streak gold = streak length:** days 3–10 pay 3–10 gold, then 10 a day (was Fibonacci up to 21; `STREAK_BONUS_GOLD`). Tag Team's cover run-down follows: 10, 9, 8 … 3.
- **Fix an entry** (`canManageLog`):
  - Either player can now undo or re-assign any entry, whoever did or logged it.
  - Today's entries can be fixed, and so can yesterday's late entries while the late window is open; yesterday's on-time entries stay locked. The Yesterday view shows Fix on late entries and stays available while there are any.
  - Fixing no longer refuses when a level's skill points are spent: the player keeps the level and owes the missing XP (`Character.xpDebt`, `revokeRewards`). For example, level 7 with 10 XP losing 20 XP becomes level 7 with −10 XP.
  - New XP pays the debt first (`grantRewards`). The text shows negative XP; bars and level rings show it as empty (`characterXpProgress`).
- **Level curve** (`XP_CURVE`): every level from 2 to 30 needs more XP, e.g. level 2 250 (was 230), level 10 1,225 (was 810), level 30 8,000 (was 7,500). Level 30 now takes 66,600 XP in total (was 54,120).
  - Saved XP moves to the new curve once per household (`rescaleXp`, `convertXp`), keeping each player's level and progress through it; no level-up rewards come from it.
  - The move is recorded (`GameState.xpRescale`) so a gold race across it still matches the final gold.
- **XP for daily actions:** +3 XP for claiming the daily ticket (`DAILY_TICKET_XP`) and +3 XP to the sender of a heart (`HEART_SENT_XP`), given like quest XP (debt first, level-ups pay) and recorded as `xp` events (`BonusXpEvent`) that the gold race replays.
- **Tests:** older suites now read skill and quest values from the code instead of pinning v1.8 numbers; the new values are pinned in `tests/v190.test.mjs`.

## [1.8.1] - 2026-11-17

Spec: [UPDATE_v1.8.1.md](docs/updates/UPDATE_v1.8.1.md)

### Fixed

- **Stale data in the installed app after it comes back to the screen.** Android froze the installed app in the background, and Firestore's live connection could die there without the SDK noticing. The screen then kept old data, such as a partner's heart or a jackpot that had grown, until the app was closed and reopened.
  - Now, coming back after 5+ seconds away (or from the back/forward cache) restarts the connection (`services/firestoreResume.ts`), which fetches the latest data at once.
  - A save still in progress finishes first.
- **A spouse's spin no longer spoils its own result.** The spin is saved before the spinner's wheel starts turning, so the partner's screen used to show the result at once: the jackpot reset to 500 or grew by 10, and the spinner's gold, tickets, payout share and day log changed.
  - Now the partner's screen holds a fresh spin back until the spinner's wheel has stopped (`withoutSpins`, `GameContext`).
  - Each spin records how long its wheel turns (`spinMs`) and the jackpot before it (`jackpotBefore`).
  - Only spins that arrive while their wheel may still be turning are held (judged by when they were made, allowing 5 s of clock difference); one seen later, e.g. on coming back to the app, shows at once. Spins from before this version wait for the longest spin (about 11 s).
- **Tooltips no longer look cut off.** A bubble always sat above everything else, but its frame was the same as a card's, so when its edge landed right on a card's edge the two frame lines merged and the bubble looked cut off. This always happened to the Chronicle info icon in Settings, which sits just under the card title.
  - Bubbles now have a pointer at the middle of their trigger (`placeTail`) and a light 2px outline (`.px-tooltip`), so they always read as lying on top.
  - The gap to the trigger is 16px, for the pointer (`BUBBLE_GAP`, `BUBBLE_TAIL`). A bubble aligned to a small trigger such as an info icon reaches a little past its edge, so the pointer sits under its middle.
  - A bubble sits next to the trigger button itself, which can be taller than its wrapper.
  - A bubble whose trigger scrolls out of sight (under a bar, or out of a list or dialog) is hidden until the trigger is back (`anchorInView`), instead of floating over the bar.
  - Checked in the demo: all 123 tooltip openings across every page, each with its trigger mid-screen, under the top bar and above the bottom navigation, at phone and desktop sizes in both languages. Each bubble is on screen, uncovered and points at its trigger.
- **A very busy household can't fill up its save.** Quest logs, events, hearts and freezes were kept for 120 days however many there were, so a household with many custom quests (or a very long Chronicle) could approach Firestore's 1 MiB document limit, after which nothing would save. Each list now also keeps at most about 1,500 entries, dropping whole oldest days first (`pruneLogs`, `MAX_LOG_ENTRIES`). A month-long Chronicle makes far fewer, so normal households see no change.

### Changed

- **Friendlier push notifications** (`api/_lib/reminders.ts`): every message is rewritten in warmer, more natural English and Vietnamese, short enough for a lock screen.
  - The heart notification no longer mentions the Normal Ticket (the app shows it).
  - A partner without a custom name is "Your husband" / "Your wife" in English.
  - The new Chronicle message leads with the fresh race instead of "gold is back to 0".
- **Release cadence written down** (AGENT_GUIDE "Versioning & Release Cadence", README):
  - Versions follow semver, and each waits a minimum time after the previous release: a major 3 months, a minor 2 weeks, a patch 1 day.
  - A version's date is the day it's merged into `main`, so 1.8.0's date is now 2026-11-05, the day it was merged.
- **Unused code removed:** the month-based helpers left from before Chronicles (`monthKey`, `msUntilNextMonth`, `monthLabel`), the old 50/50 `splitRewards` (replaced by `computeRewardBreakdown`), the unused `HouseholdCodeDoc` / `UserProfileDoc` types and the unused `.no-scrollbar` class (the installed app's `pwa-mobile` rule does the same job).

### Security

- **Sturdier reminder notifications** (`api/reminders.ts`, `api/_lib/server.ts`):
  - A device saved with unusual data can no longer stop the hourly reminders of the players after it. Its id is written as a path segment (`FieldPath`), never parsed as a dotted path, and a device or player that fails is logged and skipped.
  - Notifications only go to browser push services (Google, Mozilla, Apple and Windows; `isPushEndpoint`), and a send gives up after 10 seconds.
  - Players are read 200 at a time, each page with its own household cache, so the run's memory stays flat as more players turn notifications on.
  - The cron secret is compared in constant time.
- **Heart notifications only reach the partner** (`api/heart.ts`): the partner is the other account in the household's `memberIds` (`partnerOf`), which only ever lists accounts that joined themselves. A uid written inside a member entry is no longer trusted, so a hand-made household can't aim a heart notification at another account.
- **Local credentials stay out of deploys:** a new `.vercelignore` keeps a Firebase service account key, `.env` files and scratch files out of `vercel` CLI uploads. The functions read the key from the `FIREBASE_SERVICE_ACCOUNT` environment variable, so no key file belongs in the project folder.
- **Build tools updated:** Vite 5.4 → 6.4.5 and esbuild 0.21 → 0.25.12, which fix the known dev-server issues (files outside the project readable through `npm run dev`, cross-origin requests to the dev server). The app's bundle is unchanged.
  - The Firebase SDKs stay where they are for now. firebase-admin 14 needs Node 22. Newer Firebase client releases made the app fail to start: the client packages picked up a second copy of the Firebase core that firebase-admin installs. They also add 14–67 kB (gzipped) to the download. Their open advisories (undici, gRPC) only affect Node, not the browser.

## [1.8.0] - 2026-11-05

Spec: [UPDATE_v1.8.0.md](docs/updates/UPDATE_v1.8.0.md)

### Added

- **Hearts:**
  - A Send heart button on the partner's Home card, once a day per player, with no dialog: just a burst of pixel hearts.
  - The partner gets **1 Normal Ticket**, a toast and a Today card note (the toast waits while a dialog is open). The Calendar day log lists hearts.
  - All day, the card of a player who got a heart shows a beating heart with two small ones floating up on the avatar, for both players. Tap it to see who sent it.
  - The Chronicle summary shows each player's hearts and who got the most. The archive has a Hearts received row and a "Most hearts" award.
- **Streak Freezes:**
  - Each player gets 3 per Chronicle, not carried over.
  - At the end of a day with nothing done, one is used, but only if a streak of 3+ days would otherwise break. The frozen day keeps the streaks without adding to them. Quests done late the next morning don't count as doing something that day, though they keep their own streak.
  - Shown as a snowflake count on each character card, a Today card note the day after, and a tag on the Calendar day. Longest streaks in the archive bridge frozen days.
- **Notifications** (one row of Settings → Display, households only):
  - **Hearts:** your partner is notified when you send one (`api/heart`).
  - **Evening reminder:** at 9 PM local time, if you've done no quest today.
  - **New Chronicle:** at 8 AM on Day 1.
  - The reminders run hourly from Vercel Cron (`api/reminders`: one daily job per hour, within the free plan), and each device gets them at its own local time.
  - Web Push with VAPID. Subscriptions are kept on the player's `users/{uid}` document. iPhones need the Home Screen app.
  - The row only shows until notifications are on; the device's own settings turn them off. Signing out unsubscribes the device, and a device saved twice is notified once.
  - Setup steps are in the README under "Notifications".
- **Tier pip tooltips:** hovering or tapping a skill's level bars lists its values at all 4 levels, with the current one highlighted ("XP gain: 10% / 20% / 30% / 40%").
- **One-time skill point refund:** every learned skill is unlearned once per household, so players can choose again with the new values. A dialog after What's New tells each player who had skills, with a Pick skills button.

### Changed

- **Skill rebalance:**

  | Skill | Now |
  | --- | --- |
  | Gold Interest | 2/3/4/5%, capped at 15/30/45/60 gold a day (was 100 at every level) |
  | Fortune's Favor | +20/40/60/80% spin gold |
  | Speed Cleaner | 8/16/24/32% XP and gold |
  | Master Chef | 9/18/27/36% XP and gold |
  | Laundry Pro | 20/30/40/50% XP and 20/40/60/80% gold |
  | Quick Hands | 10/20/30/40% gold (XP unchanged) |
  | Heavy Lifter | 20/30/40/50% gold, now with 10/20/30/40% XP |
  | Team Player | 15/30/45/60% XP and gold |
  | Fast Learner | 30/45/60/75% XP (+1% per character level kept) |
  | Hall of Fame | pays at every **3rd** MVP day (was every 5th) |

  Golden Touch and Steady Worker are unchanged.
- **Skill descriptions** name exactly what each skill boosts: Heavy Lifter now mentions its XP, and equal XP and gold bonuses are written once ("Gain 8% more XP and gold…"). Fortune's Favor, Gold Interest and Tag Team read shorter.
- **The Wardrobe button left Settings.** It's still in the top bar, the More drawer and the desktop menu.
- **Shop Savvy is now Errand Runner** (_Việc vặt_): 15/30/45/60% XP and gold on Shopping **and General** quests. Its filter chip stays Shopping.
- **Synergistic Streak is now Tag Team** (_Tiếp sức_): +15/30/45/60% gold, no XP, on quests the spouse has a 3+ day streak on. Done alone, it also pays the spouse's current streak bonus gold and keeps the spouse's streak going, one day shorter, so covering the same quest every day runs the streak down (21, 13, 8… gold) instead of farming it. A late completion keeps the streak but pays no streak gold. It no longer rewards breaking the spouse's streak.
- **Mop House:** 42 XP / 45 gold (was 45 / 50). Saved quests still on the old values move; edited ones are kept.
- `vercel.json`: the app fallback no longer catches `/api/*`, and the reminder crons were added. The service worker leaves `/api/*` to the network and loads `push-sw.js`, which shows notifications and opens the app when one is tapped.

## [1.7.2] - 2026-11-03

Spec: [UPDATE_v1.7.2.md](docs/updates/UPDATE_v1.7.2.md)

### Added

- **Roadmap:** [ROADMAP.md](ROADMAP.md) keeps ideas for future versions, to revise and pick from.

### Fixed

- **Tooltips are never covered or cut off.** Bubbles used to be drawn inside their card, so whether they showed on top depended on how the browser layered neighbouring cards. On a phone, the Calendar day's bonus gold tip (interest and wheel) could end up under the calendar. A bubble near the top of the screen also went under the top bar, and one in a dialog could be cut off by its scroll area.
  - Every bubble is now drawn at the top level of the page, above everything (`ui/FloatingBubble`). It sits above its trigger, or below when there's no room above (clear of the top bar and the phone navigation), stays inside the screen and follows its trigger while scrolling (`utils/placeBubble`).
  - This covers the `Tooltip` component, the skill tips on character cards (`SkillChip` now uses `Tooltip`) and icon-button labels (`IconButton`).
  - The old layering workaround (`.tooltip-host`, raising a card with an open tooltip) and `hooks/useViewportClamp` are gone.
- **Tooltips open on the first tap.** A phone reports hover and focus on a tap, which opened the bubble just before the tap's click closed it again, so it took two taps. Only a real mouse hover and keyboard focus open a bubble now. A tap toggles it, and a mouse click no longer closes a bubble you're hovering.
- **Icon-button labels** hide once the button is pressed, so a label can't hang over the dialog the button opens.

## [1.7.1] - 2026-11-03

Spec: [UPDATE_v1.7.1.md](docs/updates/UPDATE_v1.7.1.md)

### Added

- **Automatic updates:** an installed app now switches to a new version by itself, without being closed and reopened.
  - **The cause:** a downloaded version waited for every window to close, because nothing told the service worker to take over.
  - It looks for updates on launch, when brought back to the screen, when back online and every 30 minutes.
  - Once nothing is in progress (no action still saving, no dialog open, no field being typed in, wheel not spinning), the app tells the new version to take over and reloads into it. In the background, only a save in progress holds it back. Other open tabs of the app wait for the same.
  - The build publishes `version.json`, which the app fetches without caching. If its version differs and the service worker hasn't taken over within 20 seconds, the app reloads once for that version (`utils/appUpdate.ts`).
- **About section in Settings:** the app version and What's New moved out of Account into their own section.

### Changed

- **"Group" is now "Task size"** (Vietnamese: "Mức việc") for Quick, Moderate and Heavy tasks, in the quest editor, the Filter dialog's "Group by" options, Quest configuration and the skill filter chips. "Complexity" was considered, but these sizes are about how much work a chore is, not how hard it is to work out. The skill filter that said "By effort" now says "Task size" too, so it no longer clashes with effort levels (Light / Normal / Heavy). Code names (`group`, `TaskGroup`) are unchanged.

### Fixed

- **Wheel labels** face their slice again, top towards the rim and bottom towards the hub, as before 1.7.0. 1.7.0 had flipped the lower half to read upright while resting, but labels then turned upside down as they passed the pointer.
- **Skill filters** with nothing left to learn are hidden; one that empties falls back to All. With only All left, there are no chips.
- **Skill descriptions** that can't be upgraded where they appear (the Home skill tips and your partner's skills) show only the current level, not "current → next".

## [1.7.0] - 2026-11-01

Spec: [UPDATE_v1.7.0.md](docs/updates/UPDATE_v1.7.0.md)

### Added

- **Today card on Home:** quests done, streaks at risk, the daily ticket, tickets to spin and skill points, each one tap away. New players see a short First steps checklist there instead.
- **Invite links:** "Share link" uses the phone's share sheet, or copies the link. Opening it fills in the code on the join screen, even after signing up first.
- **Skill filters:** chips for Cleaning, Cooking, Laundry, Shopping, By effort and General.
- **Calendar legend:** explains the player dots, quest count, crown and flag.
- **Offline badge:** shows when you're offline in a household, so you know your actions will sync later.
- **Show/hide password** on every password field.
- **Wardrobe** is now in the More drawer, the desktop menu and Settings, and the avatar shortcut has a shirt icon.
- **Suggested rewards:** picking a Group on a new quest fills in its usual XP and gold, until you type your own.

### Changed

- **One-tap quests:** the check button completes a quest for you straight away, and a short notice shows the reward with **Undo** and **Change** (who did it). Quests with effort levels and late quests still open the dialog, and level-ups still get their card.
- **Shorter quest list:** compact rows with the action on the right, about half the old height. Finished quests collapse into "Done today (n)", and the page shows "3/21 done today".
- **Filter button:** sort, group and show moved into a dialog next to the search box. A dot marks non-default filters.
- **Edit mode:** a pencil at the top reveals New quest and each quest's editor, so the list stays clean.
- **Colours:** Complete is green, and red is kept for destructive actions. Done rows are quiet, with a bar in the colour of who did the quest.
- **Home on phones:** Today comes first, your own card comes before your partner's, and the cabin scene no longer repeats names and levels. The subtitle now shows today's quests and gold (it used to show the Chronicle's gold total).
- **Skills:** cards show level 1's value, or current → next, instead of all four levels.
- **Wheel:** with no tickets it folds to a small row, and it can still be opened. Labels on the lower half turn over, so 15 no longer reads "ST".
- **Spending a skill point** now shows what it buys and asks first, because points can't be taken back.
- **Onboarding on phones:** "I have a code" and "Create new" show one card at a time. An invite link opens on joining.
- **Quieter Play demo** on the sign-in screen.
- **Vietnamese level badge** reads "Cấp". "XP" stays only in tight numeric tags, like "G" for gold.
- The Calendar page is titled "Calendar" in English, matching its tab.

### Fixed

- **Numbers:** Handjet's zero looked like an 8. Digits now use Jersey 20, loaded as a digits-only subset.
- **Dialogs:** Escape now closes them, keyboard focus stays inside and returns afterwards, and tapping outside no longer discards the quest, rename or delete forms.
- **Tap targets:** buttons and fields are at least 44px tall, and small icons have a 44px tap area.
- **Calendar:** month labels no longer overflow or get cut off, day numbers are larger, and today's label is readable.
- **Contrast in every theme:** green buttons are darker (they were too pale in Whimsical Cottage and Enchanted Forest), and tab labels, count badges, the calendar's quest counts, streak text and the empty ticket count are easier to read.
- **Zero rows** are gone from the reward preview.
- The stray "·" before "Last done" in History, and missing screen-reader names on the info buttons.
- "Every quest is done" now appears with no grouping too.

## [1.6.0] - 2026-11-01

Spec: [UPDATE_v1.6.0.md](docs/updates/UPDATE_v1.6.0.md)

### Added

- **Continue with Google:** a button on the sign-in screen signs you in or creates your account. New players go to the usual create-or-join screen, and their character starts with the name from their Google profile (they can rename it).
- **Your account stays yours:** Google opens your existing account when the email matches, so progress is never split. If Firebase needs proof, a short screen asks for your password once to link the two.
- **Sign-in methods in Settings:** the Account card shows Email and password and Google.
  - **Connect** adds Google and keeps your password. This is the safest route for Gmail players (see Changed).
  - **Disconnect** removes Google. It needs a password on the account and asks you to confirm.
  - **Set a password** emails a link to a Google-only account.
- **Language button:** a compact VI / EN button in the top bar, also on the sign-in and onboarding screens, switches language in one tap.
- Google uses a popup, or a redirect on iPhone home-screen apps and when popups are blocked. `vercel.json` proxies `/__/auth/*` for the redirect, and the service worker leaves those pages to the network.

### Changed

- **Gmail accounts with an unverified email:** the first direct Google sign-in replaces the password with Google (Firebase's rule for trusted providers). The account and its data stay the same. "Forgot password?" or "Set a password" adds one again, and a wrong password on the sign-in screen now suggests Google.
- **Google-only accounts:** Change password is hidden, and Delete account confirms with Google instead of a password.
- Clearer messages: a wrong password in the Delete account dialog now says so, the "email in use" message says "account" rather than "household", and the "sign-in method is off" message covers every method.
- `tests/run.mjs` keeps Firebase out of the test bundle, so suites can run `authService.ts` against the real SDK.

## [1.5.1] - 2026-10-27

Spec: [UPDATE_v1.5.1.md](docs/updates/UPDATE_v1.5.1.md)

### Added

- **Forgot password:** a "Forgot password?" link on the sign-in screen opens a reset screen.
  - Enter your email (pre-filled from the sign-in form) and Firebase sends a reset link in your language.
  - The confirmation reads the same whether or not the email has an account, so it never reveals who's registered. It reminds you to check Spam.
  - "Send again" is allowed after 60 seconds.

### Changed

- **Vietnamese is the default language.** A language you already picked in Settings is kept.
- **Vietnamese text reviewed.** Clashing words are fixed: "Category" is now "Loại" (it shared "Nhóm" with Group), moderator is "Quản lý" everywhere, and "Rửa bát" is used throughout. English-style phrasing is gone (e.g. "{{who}} đã làm" instead of "Làm bởi…"). "Mùa" is capitalised consistently, and the demo is called "Chơi thử".
- The weak-password message now matches the real rule (8+ characters with a letter and a number).
- **Settings is simpler on phones.** It's now three labelled groups instead of nine separate cards:
  - **Preferences:** Sound & music, and Display (graphics quality and language together).
  - **Household:** members, Chronicle (end date and prize pool together) and Quest configuration. The quest list opens in a dialog (wider on computers), so it no longer stretches the page, and "Reset quests to defaults" sits inside it. New legend appears only once a player reaches level 30.
  - **Account:** your email, Sign out and Change password.
- **Rarely used actions are quieter:** "Delete account" and "Leave household" are now small text links instead of big buttons. Both still ask you to confirm. The app version and "What's New" sit in a small footer under Account.
- The Settings page title is now just "Settings".
- **Cleaner character cards on Home:**
  - Gold, Golden Tickets and Normal Tickets now sit together in one bar. Each still explains itself when tapped.
  - Skills are a plain line of text ("Master Chef 1 · Fast Learner 1") instead of separate boxes. Tap a name for its description.
- **Wardrobe tabs:** Themes and Avatars are now two tabs, so the Wardrobe no longer scrolls through both. It opens on Avatars when an avatar is the only reward left to pick, and a trophy marks the tab with a reward to claim.

### Fixed

- Tips opened on a Home character card (skills, gold, tickets) are no longer hidden behind the other player's card.

## [1.5.0] - 2026-10-26

Spec: [UPDATE_v1.5.0.md](docs/updates/UPDATE_v1.5.0.md)

### Added

- **Chronicle summary:** the first time you open the app in a new Chronicle (from Chronicle 2, any day), a dialog shows the one that just ended: the winner, both players' gold and MVP days, and each player's prize and share. If you have rewards to claim, a button takes you to the Wardrobe.
- **What's New:** after each update, a dialog explains the changes in plain language (Major features, Balance adjustments, Bug fixes, Performance). It shows once per device and can be reopened from Settings → About, which also shows the app version.
- **Effort levels:** a moderator can turn on effort levels for any Moderate quest in Quest configuration (or in the quest editor). Completing that quest then asks for **Light** (half XP and gold), **Normal** or **Heavy** (1.5×), rounded down, before skills and streaks are added. The quest card shows the effort when it wasn't Normal.
- **Ticket tips:** "Normal Tickets" and "Golden Tickets" in skill descriptions (Fortune's Favor, Hall of Fame) show what each ticket does when tapped.

### Changed

- **Chronicle rewards:** both players now unlock 1 new avatar when a Chronicle ends, and the winner also unlocks 1 new theme. Previously only the winner picked one theme or avatar.
- **Quests:** Dishwashing (lunch and dinner) 28 XP and 30 gold. Cooking (lunch, dinner and pet food) 40 XP and 42 gold. Vacuuming 42 XP and 42 gold. Built-in quests still on their old values are updated automatically; quests a moderator edited are kept.
- **Skills:**
  - **Master Chef:** now also 4 / 8 / 12 / 16% more XP on cooking quests.
  - **Laundry Pro:** now also 4 / 8 / 12 / 16% more XP on laundry quests.
  - **Golden Touch:** 6 / 12 / 18 / 24% more gold on every quest.
  - **Gold Interest:** 2 / 3 / 4 / 5% a day (still at most 100 gold a day, from Day 2).
- **Wheel of Fortune:** the "Next spin" ticket notice is hidden while the wheel spins.

### Fixed

- **Wheel result always shows:** switching tabs while the wheel was spinning could lose the result card. While it spins, the other tabs (and the demo's character switch) are now locked until the result appears.
- **Readable text in every theme** (checked against WCAG contrast in all four themes):
  - Mushroom Kingdom made every title white for the sky, so "So close!" and other pop-up titles were white on white. Titles inside pop-ups and panels now keep their own colours.
  - Text colours used on light panels (wood, brick, moss, gold and plum tones) were darkened slightly where needed, so they reach 4.5:1 on every light surface. Icon gold reaches 3:1.
  - Secondary text on finished (tinted) and yesterday's (faded) quest cards is now a strong ink colour.
  - Light text straight on the page: it gets a black outline over Mushroom Kingdom's clouds, and is dark ink on Whimsical Cottage's pale sky.
  - Whimsical Cottage's brick buttons and boards are deeper, so their light text reads. Quest group labels and the Golden Ticket count use darker tones.

## [1.4.0] - 2026-10-22

Spec: [UPDATE_v1.4.0.md](docs/updates/UPDATE_v1.4.0.md)

### Added

- **Golden Tickets:**
  - Leveling up now gives 1 Golden Ticket (instead of a Normal Ticket).
  - The wheel always uses a Golden Ticket first, and it doubles the gold of every prize, jackpot included.
  - If a Golden Ticket misses, the jackpot still grows by 10 gold and you get 1 Normal Ticket back.
- **Tests in the repo:** `npm test` runs all the game-logic test suites (`tests/`). They were kept outside the repo before.
- **Wheel ticket display:** the wheel shows both ticket counts and which ticket the next spin will use ("Next spin: Golden Ticket · 2× gold" or "Normal Ticket"). Results won with a Golden Ticket are tagged, and a refunded miss says so. Character cards show a Golden Ticket badge when you have any.

### Changed

- **Wheel prizes:**
  - Small: 5 gold
  - Normal: 10 gold
  - Big: 15 gold
  - Jackpot: 500 gold + the pot, now a 2% chance
  - Miss: 18% chance
- **Fortune's Favor:** 1 / 2 / 3 / 4 Normal Tickets at the start of each Chronicle **and** at every level-up, plus 25 / 50 / 75 / 100% more gold when spinning with a Normal Ticket (not with a Golden Ticket).
- **Hall of Fame:** 1 / 2 / 3 / 4 Golden Tickets at every 5th MVP day.
- **Team Player:** 12 / 24 / 36 / 48% more XP and 10 / 20 / 30 / 40% more gold on quests done together.
- **Smoother pop-ups:** every dialog opens and closes with a smooth fade and scale (the step-by-step pixel motion looked jerky on phones), and celebrations pop in with a soft bounce.
- **Faster screens:**
  - Completing or fixing a quest now redraws only the quest cards that changed, not the whole list.
  - The wheel's artwork no longer redraws on every update.
  - Moving the volume sliders no longer redraws the wheel or the reward pop-ups.
- **Installed app on phones:** scrollbars are now also hidden on iPhone home-screen apps, which the previous check missed.
- **Pixel scrollbars:** the page, the Wardrobe and other pop-ups, the skill picker and the day log now have scrollbars in the game's style (a bevelled wood bar in a sunken track) that follow each theme's colours.
- **Pop-up close button:** the X now hangs over each pop-up's top-right corner, level with the title, clear of the content and its scrollbar.
- **Copy:** "Unlock up to 8 household skills" (was "buffs"), in English and Vietnamese.

## [1.3.0] - 2026-10-15

Spec: [UPDATE_v1.3.0.md](docs/updates/UPDATE_v1.3.0.md)

### Changed

- **Gold Interest:** at most 100 gold a day. It still starts on Day 2 of a Chronicle, and the description says both.
- **Steady Worker:** 10 / 15 / 20 / 25% more XP and gold from Moderate quests.
- **Installed app on phones:** scrollbars are hidden. Scrolling works exactly as before.

### Fixed

- **Both players acting at the same time no longer lose updates.**
  - Before, each action saved a full copy of the game from that phone, so a spin, quest or skill point from one spouse could wipe out what the other had just done.
  - Now each action is saved in a Firestore transaction: it's re-applied on the latest saved data, and only the fields it changed are written. If both spouses save at the same moment, Firestore retries the second one with the first one's changes included.
  - Each action is applied only once, even when it's retried.
  - If an action no longer makes sense (for example, your spouse logged the same quest a moment earlier), it's undone on screen and a short message explains why.
  - Offline, actions are still saved as soon as you're back online, as before.
- **Wheel of Fortune:** the wheel starts turning once the spin is saved, and the Spin button is locked until then, so a double tap can't spend two tickets.
- **Leaving a household and deleting an account** now work from the latest saved data, so a quest your spouse logs at that moment isn't lost.

## [1.2.0] - 2026-10-07

Spec: [UPDATE_v1.2.0.md](docs/updates/UPDATE_v1.2.0.md)

### Added

- **Reset quests to defaults** has a **Remove custom quests** checkbox:
  - Unchecked (the default): built-in quests go back to their default values, and your custom quests are kept.
  - Checked: full reset, so custom quests are removed too.
- **Fast Learner tooltip:** "+1% per character level" in the description shows your live XP bonus (for example, character level 5 with the skill at level 2: "Current XP bonus: 65%").
- **MVP tooltip:** in Hall of Fame's description, "MVP" explains who the day's MVP is, in place of the old note in brackets.

### Changed

- **Skill balance:**
  - **Speed Cleaner:** 10 / 15 / 20 / 25% more XP and gold from Cleaning quests.
  - **Shop Savvy:** 10 / 20 / 30 / 40% more XP and 5 / 10 / 15 / 20% more gold from Shopping quests.
  - **Fast Learner:** 40 / 60 / 80 / 100% more XP from every quest, plus 1% per character level. It no longer gives gold.
  - **Fortune's Favor:** 3 / 4 / 5 / 6 extra tickets each new Chronicle, and 25 / 50 / 75 / 100% more gold from the Wheel of Fortune (jackpot included).
  - **Hall of Fame:** 3 / 4 / 5 / 6 extra tickets at every 5th MVP day.
- **Yesterday's quests:**
  - The view now lists all quests, done and not done, and Sort, Group and Show work there too.
  - Sort, Group and Show reset to their defaults when you switch between Today and Yesterday.
  - Quests done yesterday are locked: they can't be fixed or edited.
  - Cards show "0XP" (no strikethrough), and unfinished ones have a duller, faded look.
- **Wording:** gold is written out ("10 gold" / "10 vàng") everywhere except the tight reward breakdown, which keeps "G", and Vietnamese uses "kinh nghiệm" instead of "KN" except in the smallest badges.
- **"So close!"** on the Wheel of Fortune's miss card is now dark text, which is easier to read.

### Fixed

- The Wheel of Fortune's result card no longer pops up before the wheel has stopped spinning.
- The gold amount on the Wheel's result and jackpot cards is centred in its box.
- The "Jackpot!" title has a dark outline, so it stands out from the orange card.
- The "Who did it?" tiles (and other pop-up content) are no longer cut off at the top.

## [1.1.1] - 2026-10-07

### Changed

- **Past chronicles keep their stats:**
  - When a chronicle ends, its archive stats (quests done, best streaks, MVP days and awards) are saved with its payout record. They stay for the last 24 chronicles (about 2 years) instead of disappearing after about 4 months, when the quest log is trimmed.
  - Chronicles that ended in the last ~4 months get their stats filled in automatically.
- **Quest configuration** in Settings is collapsed by default; "Show quests" opens the full list.
- **Change password** is now part of the **Account** section: a "Change password" button opens the form there, and a confirmation appears after the update.
- **Settings layout:** on wide screens, related settings sit side by side: Graphics quality with Language, and Chronicle end date with Prize pool.

## [1.1.0] - 2026-10-06

Spec: [UPDATE_v1.1.0.md](docs/updates/UPDATE_v1.1.0.md)

### Added

- **Change password** in Settings: current password, new password and confirmation, checked against your current password before the change.
- **Confirm password** on the sign-up form. New passwords need at least 8 characters with a letter and a number.
- **Yesterday's quests:** until noon, if nothing has been logged today (and it isn't a chronicle's first day), the Quests tab offers yesterday's unfinished quests.
  - They pay no XP and half of base + skill gold (rounded down), and no streak bonus.
  - They still keep the streak going.
  - The gold counts for the payout but never changes yesterday's MVP, which is settled at midnight. Late entries are tagged in the day log.
- **Theme scenes:** each theme has its own cabin scene: a Mushroom Kingdom level, a meadow cottage, and an enchanted forest clearing with a rune stone.
- **Graphics quality** in Settings:
  - **High** is the full experience.
  - **Low** stops what can lag older phones: sprite and scene animation, looping effects, confetti and fixed backgrounds. The wheel spins for only 2 seconds.
  - Both settings keep the quick open, close and press transitions. The choice is saved per device.

### Changed

- "8-Bit Mushroom Kingdom" is now **Mushroom Kingdom**, using the exact palette: #5C94FC sky, #00A800 greens, #F8B800 gold accents, #C84C0C brick structure, black and white type.
- **Mushroom Kingdom boards:** the top bar and chronicle banner use deep brick with large, faint bricks and outlined text, so they're easy to read.
- **Shorter texts:** hints, warnings and setting descriptions are shorter and to the point (for example, Low graphics now reads just "Smoother on older phones.").

### Fixed

- **Tooltips:** every tooltip is now dark text on a light bubble in every theme. On Mushroom Kingdom's brick boards they used to pick up the board's text outline and were hard to read.
- **Lazy-loaded themes:** each non-default theme's scene and styles are now a separate download, fetched only when the theme is used or previewed. Cozy Hearth stays built in.

## [1.0.0] - 2026-10-05

Spec: [UPDATE_v1.0.0.md](docs/updates/UPDATE_v1.0.0.md)

### Added

- **Cosmetics:**
  - Four app themes: Cozy Hearth (default), 8-Bit Mushroom Kingdom, Whimsical Cottage and Enchanted Forest.
  - 16 new avatars for each character, on top of the Knight and Mage.
    - Husband: Forester, Harvester, Wayfarer, Artificer, Spellsmith, Botanist, Troubadour, Dreamer, Scrapper, Voyager, Courier, Monk, Fisherman, Merchant, Ranger, Sailor.
    - Wife: Baker, Florist, Herbalist, Apothecary, Beastmaster, Ranger, Courier, Explorer, Dancer, Acrobat, Puppeteer, Storyteller, Mechanic, Tailor, Cartographer, Captain.
- **Winner's reward:** from Day 1 of a new chronicle, the last chronicle's winner unlocks one theme or one of their own avatars for the household.
- **Wardrobe:** tap your character in the top bar to switch themes (just for you, on your device) and avatars (seen by your spouse too).
- **New skills:**
  - **Synergistic Streak** (_Cộng hưởng_): more gold and XP on quests your spouse has an active streak on.
  - **Hall of Fame** (_Đỉnh cao phong độ_): extra wheel tickets at every 5th MVP day of a chronicle, settled at midnight.
- **Quest search:** a fuzzy search on the Quests tab matches English and Vietnamese names at once, with or without accents.
- **Past chronicles** in the History tab: payouts, quests and gold per day, best streaks, MVP days and awards such as "Dishwashing Champion".
- **Mobile navigation:** Home, Quests, Skills and a **More** drawer with History, Calendar and Settings.
- **Theme previews** in the wardrobe: a miniature screen drawn in each theme.
- **Wheel result card:** after a spin, a popup shows the gold won or a good-luck wish, like "Quest complete!".

### Changed

- **Skills:**
  - Up to **8** skills per character; points still cap at 24.
  - XP-only skills now also pay gold at half their XP bonus.
  - Master Chef 10/18/26/34% gold, Quick Hands and Team Player 5/10/15/20% gold, Heavy Lifter 15/25/35/45% gold.
  - The Skills tab is split into **Learned** and **Unlearned** skills, and the Unlearned list hides when all slots are full.
- **Quest rebalance:**
  - Cooking quests −5 XP and −10 gold (40 XP, 45 gold).
  - Supermarket Shopping −5 gold.
  - Dust Furniture −10 XP and −15 gold.
  - Sweep House −5 XP and −5 gold.
  - Mop House −5 gold.
  - Vacuum House +2 XP (now Heavy).
  - Wash Clothes and Collect Dried Clothes +3 XP and +3 gold.
  - Dishwashing quests +5 XP and +5 gold.
  - Take Out Trash +5 gold.
  - Clean Fridge −5 gold.
  - Groups now follow XP: Quick up to 10, Moderate 11–40, Heavy 41+. Supermarket Shopping and Vacuum House are Heavy.
  - Existing households get the new values on unedited built-in quests.
- **Completed quest cards** are tinted by who did them: red for the husband, purple for the wife, and a blend of both for quests done together.
- **Level-up cards** only show for your own character, including level-ups caused by your spouse logging a quest.
- **Top bar:** fixed to the top of the screen, like the bottom bar.
- **Production domain:** `cqvn.vercel.app`, alongside the legacy `chore-quest-hieu-anh.vercel.app`.

### Fixed

- No more sideways scrolling or clipped cards on narrow phones, from 320px wide (e.g. Galaxy Z Flip 6), including the Skills page and the end-of-chronicle split.
- Household member names, roles and badges no longer overlap on small screens.
- The bottom bar no longer flickers during Wheel of Fortune spins.

## [0.2.1] - 2026-10-03

### Changed

- **Wheel of Fortune:** tap the wheel itself to spin; the separate Spin button is gone, and a blinking "Spin" label on the hub shows when you can.
- **Wheel face:** slices now have different sizes, with the jackpot slice the smallest to reflect its rarity, and run X, Jackpot, X, 3, 5, 10, 5, 3. At rest the pointer sits on the jackpot slice, and a shorter pointer never covers slice icons or values. Each spin lasts a random 5–10 seconds. The odds are unchanged.
- **Wheel layout:** your ticket count moved into the jackpot bar, with a tooltip showing how many tickets you have (or how to get more), and the empty gap under the wheel is gone.
- **Settings:** the quest configuration list shows the first 5 quests, with a "Show all" toggle for the rest.

## [0.2.0] - 2026-10-02

Spec: [UPDATE_v0.2.0.md](docs/updates/UPDATE_v0.2.0.md)

### Added

- **Wheel of Fortune** on the Home tab: spend a ticket to spin an 8-bit pixel wheel.
  - Prizes: +3, +5 or +10 gold, a jackpot of 100 gold plus the bonus pot, or no prize ("Good luck next time!").
  - Every miss adds 10 gold to the shared jackpot, and a jackpot win resets it. Jackpot wins get pixel confetti and a fanfare.
  - Wheel gold counts for the chronicle payout but not for the day's MVP.
- **Wheel tickets:**
  - Claim one free ticket per day from your character card.
  - Earn one ticket per new level. Undoing and redoing a quest can't earn the same level's ticket twice.
  - The ticket count shows next to gold on each card.
- **New skills:**
  - **Fortune's Favor** (_Kiếm vé may mắn_): 2 / 3 / 4 / 5 extra tickets at the start of each chronicle.
  - **Gold Interest** (_Tích tiểu thành đại_): gain 2 / 4 / 6 / 8% of your current gold each day, from day 2 of a chronicle. Interest counts for the payout but not for the day's MVP.
- **Level-up modal:** each level-up gets its own retro card with a badge animation and the gold bonus, wheel ticket and skill point it paid. It appears after the "Quest complete!" card.
- **Chronicle banner** on Home: chronicle number, countdown, prize pool and the live payout split in one place.
- **Calendar day log:**
  - Tap any day to read its page of the chronicle: quests and wheel spins with times, each player's gold and XP, and the day's MVP.
  - Tags mark today, the best day, the payout day, rest days and upcoming days.
  - Interest and wheel gold appear in a bonus tooltip.
- **Character names:** rename your own character (up to 16 letters, numbers or spaces). The name replaces the role label across the app and keeps the exact case you typed.
- **Quests tab "Show" filter** (All / Incomplete / Completed). The defaults are now Your streak / None / All, each listed first.
- **History:** shows the top 5 quests per player, with a "Show all quests" toggle.
- **Unspent skill points** appear as a number on the Skills tab.
- **Save button** for the chronicle end date, so a date isn't applied while you're still choosing it.

### Changed

- **Home tab:**
  - The header is now **Party status**, with a "quests completed today · gold earned" summary.
  - The cabin scene sits above the chronicle banner.
  - Character cards wrap long names, line up evenly, and show equal-height gold and ticket badges.
- **Compact actions:** completed quests use an icon "Fix entry" button. Edit quest, skill unlock and upgrade, and moderator roles are also icon buttons with tooltips.
- **Quest cards:**
  - Cards are tighter.
  - Streak badges are compact chips ("🔥 3") on the quest's name line, with a "3-day streak" tooltip.
  - Streaks show only from day 3, when they start counting.
- **Tooltips** fit their content and always stay on screen.
- **Comparison bars** in History show full names when there's room.
- **Settings:** the household join code is hidden once both players have joined.
- **Vietnamese dates** read `01/10/2026` instead of `1 thg 10, 2026`.
- **Copy cleanup:** long helper texts became info tooltips or were removed.

### Fixed

- Quest cards no longer overflow narrow phone screens.
- Skill tooltips no longer make the page scroll sideways.
- Character name input is capped at 16 characters, and each Vietnamese letter counts once.
- Pull-to-refresh no longer reloads the installed Android app.

## [0.1.0] - 2026-10-01

Spec: [UPDATE_v0.1.0.md](docs/updates/UPDATE_v0.1.0.md)

### Added

- **Households** for two players (husband and wife): create one or join with a 6-character code.
  - Onboarding and an offline demo mode.
  - Moderator and member roles; only the founder can change roles.
  - Leaving a household and deleting your account.
- **Chronicles (seasons):**
  - Moderators set the end date.
  - A chronicle rolls over automatically into a new one-month chronicle.
  - Gold resets at rollover while XP, levels and skills persist. The prize pool is split by gold earned.
- **Quest audit:** undo a completion or change who did it, by the person who logged it, the affected player or a moderator.
- **Streaks:** completing a quest on consecutive days pays Fibonacci bonus gold from day 3.
- **Quest groups** (Quick / Moderate / Heavy) and skills that boost a group instead of a time of day.
- **Skills:**
  - Descriptions show every level's value (Dota-style) with the current level highlighted.
  - Highlighted quest categories and groups show which quests they apply to.
- **"Who did it?" reward preview** with the full base, skills and streak breakdown.
- **Quests tab** sorting and grouping.
- **History tab:** each player's quests this chronicle, compared with their partner.
- **Level 30 mastery** celebration and Master badge, and a moderator "New legend" reset of levels and skills.
- **Quests:**
  - Bilingual quest names.
  - A rebalanced default quest list, with XP halved so levelling feels earned.
  - A "Reset quests to defaults" action.
- **Formatted prize pool input** with thousand separators.
- **NES-style chiptune** background music and sound effects.
- **Retro pixel theme, PWA and Firebase** (from the earlier groundwork):
  - A retro 16-bit pixel cabin theme and a Dota-style level ring.
  - An installable PWA.
  - Optional Firebase Analytics.

### Fixed

- The modal close button is aligned inside its frame.
- Creating a household no longer hits a permission error from a listener race.
