Act as a Principal Full-Stack Engineer specializing in React, TypeScript, and Firebase. You are building a production-ready, gamified household task web application named "ChoreQuest".

---

### 🛠️ Tech Stack & Constraints

- **Frontend:** React 18 + TypeScript (Vite)
- **Styling:** Tailwind CSS + Pixelarticons (pixel icon set) + Framer Motion (stepped, frame-by-frame animations)
- **State Management:** React Context API + Custom Hooks
- **Audio:** Optional chiptune BGM + SFX synthesized with the Web Audio API (`utils/chiptune.ts`, song data in `constants/chiptuneSong.ts`), controlled by `context/AudioContext.tsx` (`useAudio`). No audio files; sound is off until the player enables it (autoplay rules). The BGM is "Brickroad Bounce", an original loop in the style of NES platformer overworld themes (190 BPM; two square voices with a third-below harmony, a triangle bass and noise percussion). It must stay original: no existing game music is reproduced. Seasonal songs (v1.10) play during a cosmetic trial (`CosmeticTrial.music`, `ChiptuneEngine.setPlaylist`), in a random order (`pickSong` each time one ends), at the usual loop's tempo: Jingle Bells and We Wish You a Merry Christmas at Christmas. They may only use public-domain melodies (traditional carols, long-dead composers), always in our own arrangement; never a copyrighted song.
- **Backend/Database/Auth:** Google Firebase (v10+ Modular SDK using Firestore and Auth)
- **Localization:** i18next or simple light React i18n Context supporting **English (EN)** and **Vietnamese (VI)** with hot-swapping in settings.
- **Hosting/Deployment:** Vercel (SPA fallback via `vercel.json`).
- **Strict Rule:** Direct client-side SDK integration for all game data. The only server code is the push-notification functions in `api/` (Vercel Functions + Cron, since v1.8.0): they read with Firebase Admin and send Web Push, and never change the game. Do NOT generate an Express/Node server.

---

### 🎨 Visual & UI Design System

- **Theme:** Nostalgic, warm and playful **Retro / Arcade 16-bit** cabin. Husband and Wife warm up by a crackling hearth, not in a cold, industrial arcade.
- **Palette:** Rich earth tones and firelight. Dark wood `#3d2518` / `#5a3621`, parchment `#f7e9c8`, brick red `#b04a34`, ember orange `#e8772e`, flame gold `#ffd166`, moss green `#638c3c`, ink outline `#2b1a12`. Tokens live in `tailwind.config.js`.
- **Typography:** `Handjet` (pixel font with full Vietnamese support) for all text. `Press Start 2P` is Latin-only, so use it only for digits, "LV" badges and the ChoreQuest wordmark, never for translated strings.
- **Sprites:** Hand-made pixel art in `src/assets/sprites.ts` (knight = Husband, mage = Wife, fire, coin, cat), rendered as crisp SVG rects by `components/ui/pixel/PixelSprite.tsx` on one shared 8 fps clock. Scale sprites by whole numbers only; never mix pixel sizes in one scene.
- **Components:** Chunky stepped pixel borders (box-shadow based `.px-panel`, `.px-btn`, `.px-input`, `.px-bar` in `index.css`); parchment panels on a wood-plank wall; arcade tabs for navigation; segmented XP bars; RPG dialog-box modals; inventory-slot icons. No rounded corners.
- **Icons:** `pixelarticons/react` via `components/ui/Icon.tsx`, at 12/24/36px (multiples of their 12px grid) so they stay crisp.
- **Motion:** Stepped easing (`pixelEase`) and `steps()` CSS animations; every looping animation pauses under `prefers-reduced-motion`.
- **Responsiveness:** Mobile-first design optimized for both mobile web and desktop.

---

### 🏗️ Project Architecture & File Structure

Ensure the code is organized into the following clean structure:

```
src/
├── assets/
├── components/
│   ├── auth/           # Login / Register / Profile Switcher
│   ├── dashboard/      # XP progress, Gold totals, Level badges, Month timer
│   ├── tasks/          # Task list, Complete task modal, Create/Edit task
│   ├── skills/         # Skill tree matrix, Skill unlock/upgrade modal
│   ├── calendar/       # Monthly calendar overview, End-of-month prize share
│   ├── settings/       # Language toggle, Task/XP/Prize config editor
│   ├── raid/           # Weekly Boss Raid: Boss card, boss art, victory screen and reward cards (v1.11)
│   └── ui/             # Reusable UI elements (Modal, Button, Card, ProgressBar)
├── context/
│   ├── AuthContext.tsx
│   ├── GameContext.tsx
│   └── LanguageContext.tsx
├── config/
│   └── firebase.ts     # Firebase initialization reading VITE_FIREBASE_* env vars
├── constants/
│   ├── bosses.ts       # Boss roster, weaknesses, HP factors and strength numbers (v1.11)
│   └── gameRules.ts    # XP array, Skill tree rules, Default tasks, Default prize pool, boss reward decks
├── services/
│   ├── authService.ts  # Google sign-in (popup, redirect), account linking, auth error handling
│   └── firestoreServices.ts # commitOp: saves one player action in a Firestore transaction
├── types/
│   └── index.ts        # Fully typed TypeScript interfaces
├── utils/
│   ├── bossRaid.ts     # Boss weeks: schedule, HP, the fight (bossFight), settleRaids (v1.11)
│   ├── bossCards.ts    # Boss reward cards: deck, flips, auto flips, card events for the gold race (v1.11)
│   ├── calculations.ts # XP leveling logic, Gold split ratios, Date math
│   ├── seed.ts         # Seeded randomness (hash, generator, shuffle) so both phones agree
│   ├── streakShield.ts # Streak Shield op and the shared streak index (streakIndexOf) (v1.11)
│   ├── invite.ts       # Invite links (?join=CODE)
│   ├── storage.ts      # localStorage that never throws: readStorage / writeStorage / removeStorage / readJson
│   ├── skills.ts       # learnSkillOnState / upgradeSkillOnState (spending skill points)
│   ├── today.ts        # What the Today card shows
│   ├── transactionUtils.ts # GameOp, applyOp / replayOps (apply-once), householdPatch (field-level)
│   └── i18n.ts         # EN / VI translations dictionary
└── App.tsx
```

**Shared helpers (use them instead of writing your own):** `CHARACTER_IDS`, `spouseOf`, `recipientsOf` (`constants/characters.ts`); `hashString`, `seededRandom`, `seededShuffle` for picks both phones must agree on (`utils/seed.ts`); `streakIndexOf(state)` for streaks (`utils/streakShield.ts`); `errorCode` for Firebase errors (`utils/errorCode.ts`); `readStorage` / `writeStorage` / `removeStorage` / `readJson` for device storage (`utils/storage.ts`); `useLater` for short UI timers that must not outlive the screen (`hooks/useLater.ts`).

---

### 📐 Domain Logic & Game Mechanics

#### 1. Characters & Accounts

- Two persistent characters: **Husband** and **Wife**.
- **Household:** `households/{id}` holds at most **2 accounts** (1 Husband, 1 Wife), joined via a unique 6-character `code` (`householdCodes/{code}`). `users/{uid}.householdId` links an account to it.
    - Signed-in accounts without a household see the **Onboarding Screen**: *Create Household* (creator picks their character, becomes `moderator`) or *Join Household* (6-character code; only while it has fewer than 2 members; joiner gets the remaining character).
    - Online play requires a household; only the **Offline Demo** bypasses this. The household is *active* once both partners have joined; quests and skills unlock then.
    - **Roles:** the creator (`createdBy`) is `moderator`, and **only the creator** can grant or revoke `moderator` for the partner. Only moderators edit settings (quests, prize pool, chronicle end date). If the creator leaves, founder status and moderation pass to the remaining member.
    - **Leave Household** detaches the account and returns it to onboarding; a leaving sole moderator promotes the partner, and the last member leaving deletes the household.
    - **Character binding:** an account spends skill points only for its own character, and the partner's stats are view-only. Quests may be logged for either character or both. Firestore rules (`firestore.rules`) enforce membership, the 2-member cap, and moderator-only settings.
- **Saving (concurrency):** both partners write the same `households/{id}` document, so writes must never overwrite each other.
    - Every game action in `GameContext` is a `GameOp`: a pure `update(state) => state | errorKey` with an id. Clocks, ids and dice rolls are fixed before the op is built, because it may run several times.
    - `commit(op)` applies it locally right away (optimistic UI), then `commitOp` saves it in a **Firestore transaction**: read the latest document, re-apply the op on it, write only the changed field paths (`householdPatch`: `game.characters.husband` / `game.characters.wife`, `game.logs`, `game.wheel`, …). Firestore retries on contention, so the other partner's write is never lost.
    - Op ids are kept in `game.appliedOps` (last 40), so a retried or replayed op applies once. Pending ops are replayed on every snapshot (`replayOps`), so the screen never jumps back.
    - An op that no longer applies (e.g. the partner just logged the same quest) is rejected: the screen returns to the saved state and `SyncErrorToast` explains why.
    - The wheel waits for its transaction before turning (the button is locked meanwhile), so the prize and jackpot shown are the server's.
    - **Offline** (transactions need the server), the op is written as a queued field-level update from the last known state.
    - Leaving a household and deleting an account also run as transactions on the latest document.
- **Character names:** displayed exactly as typed (case kept, via `CharacterName`, even inside uppercase headings and buttons). Each player may rename only their own character (any in the demo) from the Home card. `customName` is at most 16 Unicode letters, digits or spaces, trimmed with inner spaces collapsed; blank means unset. The name replaces the role label throughout the app (via `useCharacterName`), except the "You are / Playing as" switcher; the Home card shows the name with the role as a subheader.
- Each character possesses:
    - `xp`: total experience accumulated.
    - `level`: calculated from XP array index (1 to 30).
    - `gold`: gold accumulated in the current chronicle.
    - `skills`: array of unlocked skills with current level (Max 6 skills per character, Max level 4 per skill).
    - `skillPointsAvailable`: calculated as `(min(level, 24) - totalSkillLevelsAllocated)`. Unlocks 1 point at level 1; capped at 24 (6 skills x 4 levels), reached at level 24.

#### 2. Leveling & Rewards

- **XP Curve Array:**
  `[250, 400, 550, 800, 850, 925, 1050, 1150, 1225, 1300, 1375, 1450, 1525, 1600, 1675, 1750, 1825, 1900, 2000, 2200, 2400, 2600, 2800, 3000, 4000, 5000, 6000, 7000, 8000]` (since v1.9; level 30 takes 66,600 XP in total). Saved XP from the older curve (`XP_CURVE_V18`) is moved once per household keeping level and progress (`rescaleXp`, `convertXp`), and the move is recorded (`GameState.xpRescale`) so gold races across it still add up.
- **Level Cap:** Max Level 30.
- **Level Up Gold Bonus:**
    - Levels 2 – 24: Standard bonus (+50 Gold/level).
    - Levels 25 – 29: High-tier bonus (+300 Gold/level).
    - Level 30 (mastery): +2,000 Gold, with a full-screen "Mastery achieved!" celebration (confetti, fanfare) and a permanent "Master" badge.
- **Level-up rewards:** each new level also pays **1 Golden Ticket**, Fortune's Favor's Normal Tickets (2 per level) and a skill point (skill points stop at 24). Tickets are paid once per level (`ticketLevel` marker), so undoing and redoing a quest around a level-up can't farm them; undo keeps tickets already paid. Level-ups get their own retro modal (badge animation, gold / Golden Ticket / Normal Ticket / skill point rows) after the "Quest complete!" card.
- **New legend (anti-inflation):** once any player reaches level 30, a moderator can reset both players to level 1 with no skills from Settings. Gold, the chronicle, quests and history are kept; quest entries logged before the reset (`levelResetAt`) can no longer be undone or re-assigned.

#### 3. Tasks & Bounties

- Pre-populated configurable daily tasks (e.g., Dishwashing, Cooking, Grocery Shopping, Laundry).
- **Completion Rules:**
    - Tasks can be completed by **Husband**, **Wife**, or **Both**.
    - If completed by **Both**, the task's base XP and Gold bounty are split **50/50** between them.
    - Either player may log a completion for **Husband**, **Wife** or **Both** (logging for the spouse is allowed); skill points are only spent on one's own character.
- Tasks reset daily at 00:00 local time or can be marked done per date entry.
- **Task size** (`group` in code; shown as "Task size" / "Mức việc" since v1.7.1, never "Group"): every task has one alongside its `category`, shown as **Quick tasks** (`quick`), **Moderate tasks** (`main`) and **Heavy tasks** (`heavy`). Since v1.0 sizes follow the quest's XP (`groupForXp`): Quick up to 10 XP, Moderate 11–40, Heavy 41+. The quest editor re-picks the group when the XP changes (still overridable). Built-in quests still on an earlier version's values are migrated on load, one rebalance at a time (v0.2 → v1.0 → v1.5 → v1.8, `rebalanceTask`); edited quests are left alone. v1.5 defaults: dishwashing 28 XP / 30 gold, cooking (lunch, dinner, pet food) 40 / 42, vacuum 42 / 42; v1.8: Mop House 42 / 45.
- **Default rewards:** XP ≈ 1 per minute × effort (0.75 pleasant, 1 normal, 1.3 physical/unpleasant, 1.5 heavy, 1.8 hardest; halved from 2/min so levelling feels earned, min 5); gold ≈ 1.2 per minute × effort, rounded to 5 (min 5). Paired lunch/dinner quests are equal. Default quests carry their own EN/VI names.
- **Streaks:** consecutive days a character completes the same task (alone or as "Both"); missing a day resets it to 0. From day 3 a completion pays bonus gold equal to the streak's length (v1.9): day 3–10 = `[3, 4, 5, 6, 7, 8, 9, 10]`, capped at +10/day. The streak bonus is **not** split for "Both": each streaking partner gets their full bonus on top of their 50% share. Streaks are derived from the quest log (`utils/streaks.ts`), so undo/re-assign keep them correct. Two kinds of day keep a streak going without adding to it (`StreakIndex.frozen` / `covered`): a player's **Streak Freezes** (all their quests, streak unchanged) and a spouse's **Tag Team** cover (one quest, `TaskLog.coveredFor`, streak one day shorter each time).
- **Streak Shield** (_Khiên chuỗi_, v1.11.0, `utils/streakShield.ts`): an active Streak Freeze won on boss reward cards, kept until used across chronicles (`game.streakShields`, outside the characters). "Use Streak Shield" on the Quests tab (`StreakShieldAction`, above the search, not in the Yesterday view; shown while the player owns one, hasn't used one today and has a 3+ day streak not done today; the count owned is on the character card's inventory strip) opens a confirm dialog listing the streaks it keeps and that it can't be undone. `shieldStreaksOnState` fixes the quests then (`game.shieldsUsed: { characterId, date, taskIds }`, pruned like freezes); each is a kept day for that quest (`StreakIndex.shielded`, `kept()`), so the streak doesn't grow or pay that day and goes on from the next. Quests still done count as usual; `streakWouldBreak` sees it, so no Freeze is spent on a shielded day. Today only, one a day, not during a break (`break.error.closed`); errors `shield.error.none` / `usedToday` / `nothingToKeep`. Build streak indexes with `streakIndexOf(state)` (logs, freezes, break days and shields).
- **Streak Freezes** (v1.8.0): 3 per player per chronicle, not carried over. At each day's end a player who did nothing that day (quests logged late the next morning don't count; quests done together do) uses one, but only if a streak of 3+ days would otherwise break (`settleStreakFreezes`, `streakWouldBreak`; `freezesSettledOn` marker, never retroactive). Stored in `game.freezes`; shown as a snowflake count on each character card, a Today card note the next day and a tag on the Calendar day.
- **Hearts** (v1.8.0): the partner's Home card has a Send heart button (`HeartButton`); once a day per player, no dialog, a burst of hearts. The partner gets **1 Normal Ticket** and, since v1.9, the sender **+3 XP** (`HEART_SENT_XP`) (`sendHeartOnState`, `game.hearts`), a toast and a Today note (`HeartToast`, held while a dialog is open), and a push notification. All day, the card of a player who got a heart shows animated hearts on the avatar for both players (`ReceivedHearts`; `.heart-beat` / `.heart-rise`, still under reduced motion and low graphics). The day log lists hearts; the Chronicle summary and archive show who received the most (`hearts` award).
- **Reward:** `Base share + skill bonuses (on the share) + streak gold`, shown after a one-tap completion (`QuestToast`), and previewed per option in the "Who did it?" dialog for effort and late quests (`WhoDidItModal`, `computeRewardBreakdown`).
- **Effort levels (intensity):** a moderator can tick **Effort levels** on a Moderate quest (`Task.intensityEnabled`, off by default; ignored in other groups, `intensityApplies`). Completing it then asks **Light / Normal (default) / Heavy**, which scales the base to 0.5× / 1× / 1.5× XP and gold, rounded down (`intensityBase`), before skills, streaks and the "Both" split. The log keeps the scaled base and `intensity` (so re-assigning keeps it), and the card shows a non-Normal effort next to "Done by".
- **Quest board:** a fuzzy search box matches both the English and Vietnamese names at once, accents optional (`utils/fuzzy.ts`); completed rows are quiet, with a bar in the colour of who did them (knight red, mage purple, gold for both). In the Filter dialog: sort by your streak / XP / gold / name, group by none / group / category, show all / incomplete / completed (remembered per device). Defaults are the first option of each list: Your streak, None, All. Streak badges show on each task.
- **History tab:** per player, the quests completed in the current chronicle (ordered by count; top 5 with a "Show all quests" toggle) with completion count and current streak (from day 3); expanding one compares that player's XP and gold from it with the partner's. Below it, **Past chronicles** (newest first) shows each finished chronicle's payout, quests done, quests and gold per day, best streak, MVP days, hearts received and awards (champions of the top quests, Streak Master, most MVP days, most hearts), saved as a compact snapshot in each chronicle's payout record when it ends (`ChronicleResult.stats`, `snapshotChronicle`). The record is kept for 24 chronicles while the quest log is pruned after 120 days, so the archive stays complete. Chronicles from before snapshots are backfilled while their whole period is still in the log.
- **Compact actions:** list cards use square icon buttons (`IconButton`, 44px touch target) whose label shows as a tooltip on mouse hover or keyboard focus, e.g. "Fix entry" (undo icon) on completed quests, edit quest, unlock/upgrade skill, moderator role. Primary actions (Complete, Spin, Claim) stay text buttons.
- **Home:** learned-skill chips read "Name lv. x" and show the skill description (current level highlighted) on hover, focus or tap.
- **Audit (Fix entry, `canManageLog`):** either player can **undo** an entry (XP, gold and any level-up bonus gold are revoked) or **re-assign** it (Husband / Wife / Both), whoever did or logged it. Fixable: today's entries, and yesterday's late entries while the late window is open; yesterday's on-time entries are locked.
    - Fixing never refuses. If losing the XP would drop a level whose skill points are spent, the character keeps the level and owes the XP (`Character.xpDebt`; `xp` stays at the level's start, `xpAtLevelStart`). New XP pays the debt first (`grantRewards`).
    - Owed XP shows as negative XP in text and as empty in bars and level rings (`characterXpProgress`). A New Legend reset clears it.

#### 4. Skills Pool (17 Configurable Skills)

- **Caps:** up to **8** skills per character (`MAX_SKILLS_PER_CHARACTER`), max level 4 each, skill points capped at **24**. The Skills tab lists Learned and Unlearned skills; Unlearned is hidden once all 8 slots are used.
- **Descriptions** name exactly what a skill boosts. Equal XP and gold bonuses are written once ("Gain 8% more XP and gold…"), so keep `xp` and `gold` equal for those skills or give the description `{{gold}}` back (tests check this).
- **Values (v1.9.0 rebalance, no refund):** each skill lists explicit per-level `xp` / `gold` bonuses (or `values` for tickets and interest, `caps` for interest's daily cap). A `category` skill lists its `categories` (`skillCoversQuest`). Speed Cleaner 8/16/24/32% XP and gold (Cleaning), Master Chef 14/28/42/56% XP and gold (Cooking), Laundry Pro 30/60/90/120% XP and 25/50/75/100% gold (Laundry; v1.11), **Errand Runner** (_Việc vặt_, id `shop-savvy`, was Shop Savvy) 25/40/55/70% XP and gold on Shopping **and General** quests (filed under the Shopping filter chip). Golden Touch 7/14/21/28% gold on every quest, Quick Hands 15/25/35/45% XP and gold, Steady Worker 9/18/27/36% XP and gold (Moderate), Heavy Lifter 15/30/45/60% XP and 20/40/60/80% gold, Team Player 30/60/90/120% XP and gold (quests done together; v1.11). The target: skills for every quest are worth about as much per point as Golden Touch; skills for one kind of quest a bit less for an all-rounder and about double for whoever does that chore most.
- **Tag Team** (_Tiếp sức_, id `synergistic-streak`, was Synergistic Streak): +25/50/75/100% gold, no XP, on quests the spouse has a streak of 3+ days on. Done **alone**, it also pays the spouse's current streak bonus gold (`coverGold`, counted with the skill gold) and keeps the spouse's streak going, one day shorter (`coveredFor` on the log), so covering the same quest every day runs it down and then stops at under 3 days instead of farming double streak gold. A late completion still keeps it but pays no streak gold.
- **Fast Learner** (_Học nhanh_, id `zen-housekeeper`): 16/24/32/40% + 0.5/1/1.5/2% per character level (`xpPerCharacterLevel`, by skill level) more XP on every quest, no gold. `FastLearnerTooltip` shows the live total (character lv. 5, skill lv. 2 → 29%); half percents show one decimal (`formatPercent`).
- **Seesaw** (_Bập bênh_, id `seesaw`, kind `gold_position`, General chip): before each quest's rewards, compares the player's Chronicle gold with the spouse's (`computeRewardBreakdown`). Behind or tied: +6/12/18/24% gold; leading: +10/20/30/40% XP instead, never both. Each owner of a Both quest checks their own side; late rules apply as usual; undo takes back the stored amounts.
- **Hall of Fame** (_Đỉnh cao phong độ_): +1/2/3/4 **Golden Tickets** at every 3rd MVP day of a chronicle (`HALL_OF_FAME_EVERY`). The day's MVP (most quest gold) is settled once at day end (`settleMvpDays`, `mvpSettledOn` marker; `mvpDays` per character resets each chronicle), never retroactively. The "MVP" word in its description has a tooltip explaining MVP (`MvpTooltip`).
- Shared pool of 17 household buff skills (e.g., _"Speed Cleaner"_, _"Master Chef"_, _"Golden Touch"_, _"Laundry Pro"_, _"Fast Learner"_). Bonuses key off task **category**, **group** (_"Quick Hands"_, _"Steady Worker"_ on Moderate tasks, _"Heavy Lifter"_ on Heavy tasks), co-op or the day of the week, never the time of day. Retired skills migrate to their replacements (`SKILL_MIGRATIONS`) so no points are lost.
- **Weekday Warrior** (_Chiến binh ngày thường_, id `weekday-warrior`) and **Weekend Hero** (_Anh hùng cuối tuần_, id `weekend-hero`), v1.11.0: kind `day_of_week` with `days` (`getDay()`: `[1, 2, 3, 4, 5]` / `[6, 0]`), +7/13/20/26% and +12/24/36/48% XP and gold on every quest done on those days, on the quest's base share. The day is the quest's own date (`log.date`, passed to `computeRewardBreakdown` / `applySkillBonuses`), so a late entry counts for the day it belongs to (late rules still apply). General filter chip; calendar icons (`weekday`, `weekend`). Each comes to about +17% over a week at level 4 on the real quest log, like Steady Worker.
- **Fortune's Favor** (_Kiếm vé may mắn_, kind `spin_gold`): +20/40/60/80% gold from wheel prizes won with a **Normal Ticket**, jackpot included (`wheelGoldFor`). It doesn't stack with a Golden Ticket's 2×. Its 2 Normal Tickets per level-up went in v1.11.0 (no refund), along with `LevelUpReward.tickets`.
- **Gold Interest** (_Tích tiểu thành đại_): at the start of each day gain 1 / 2 / 3 / 4% of the character's current gold (rounded; compounds, since paid interest is gold), at most **12 / 20 / 28 / 36 gold per day** by level (`dailyInterestCap`). **Active days only** (v1.9): a day pays only if the character finished an on-time quest (alone or Both) the day before; late quests don't count, since they can be logged after the day was settled. Interest is ordinary gold, so it **counts for the payout**, but each payout is also logged as an `interest` event so it is **excluded from the day's MVP**. The Calendar's day log lists each payout as its own entry at the start of the day (v1.10.1) and sums it in the bonus tooltip ("+X Interest Gold today"). A chronicle's first day never pays (gold has just reset). It starts the day after the skill is learned (`interestOn` marker, fixed when the player learns it: `learnSkillOnState`, `utils/skills.ts`).
- Each skill has 4 upgrade levels.
- Skill picker modal allows assigning available points upon leveling up.
- Descriptions list every level's value Dota-style with the active level highlighted, e.g. "Gain 8% / 16% / **24%** / 32% more XP from cleaning quests" (values come from `effect.perLevel`).

#### 5. Chronicles (Seasons) & Prize Pool

- Play is organised in **Chronicles**: `chronicle = { id, startDate, endDate }` (local dates, `endDate` inclusive). Moderators can change `endDate`; the default length is **1 month**.
- **Prize Pool Split:**
    - Configurable prize pool per chronicle (Default: `1,000,000 VND`), entered with live thousand separators.
    - At the end of the chronicle, calculates payout ratio based on gold earned:
      $$\text{Payout}_{\text{Husband}} = \text{PrizePool} \times \left( \frac{\text{Gold}_{\text{Husband}}}{\text{Gold}_{\text{Husband}} + \text{Gold}_{\text{Wife}}} \right)$$
- **Chronicle Transition Rule:**
    - **Rollover:** after `endDate`, the result is settled into `prizeHistory` and a new 1-month chronicle starts the next calendar day, or on the day a moderator picked (a break, below).
    - **Reset:** Gold resets to `0` at rollover.
    - **Persistent:** Character XP, Levels, and Skills are **NEVER** reset.
- **Settling days:** MVPs, interest, Streak Freezes and rollover are derived only from stored dates (`advanceDays`: the old chronicle's days up to its `endDate`, rollover, then the new chronicle's days), so every device computes the same result whoever opens the app first; the first online load after a gap saves it.
- **One-time skill refund** (`refundSkills`, first step of `advanceDays`): a rebalance that changes skill values can refund every learned skill once per household (`SKILL_REFUND_VERSION`, marker `skillsRefundedIn`; v1.8.0 did). Players who had skills get `refundNotice`, shown as a dialog after What's New with a shortcut to the Skills page (`RefundNoticeModal`), cleared once read. New games start with the marker set.
- **Home banner:** one chronicle banner shows the chronicle number, countdown, prize pool and the live payout split.
- **Breaks between chronicles** (v1.10, `utils/chronicleBreak.ts`): a moderator option, off by default, to start the next chronicle up to 31 days after this one ends (`settings.chooseNextStart`, `settings.nextChronicleStart: { after, date }`, keyed by the chronicle it follows, since a non-moderator may save the rollover but never settings). The days between are a **break**, worked out from the chronicle and its history (`breakRanges`, consecutive ids only), never stored. During a break: quests, spins and late entries are refused (`break.error.closed`), the Quests tab is greyed and the wheel closed; streaks are bridged without spending Freezes (`streakFreezes`, used wherever streaks are built); no interest, MVP days or Freezes; the daily ticket and hearts give tickets but no XP. Home shows `BreakCard` (countdown, Hero Pairs, previous results) instead of the Today card and chronicle banner. Moderators can move the start during a break (`moveBreakStartOnState`, from tomorrow; a custom end date is kept if it still comes after it). A new end date keeps the picked start, moved with the end if it no longer fits (`setEndDateOnState`). The demo tries one with Settings → "Try a break" (`breakDemoChronicle`).
- **Hero Pairs** (v1.10, _Ghép cặp anh hùng_, `HeroPairsModal`, `utils/heroPairs.ts`): a memory game during a break, 8 pairs of heroes (the avatars, unlocked or not) on `MatchCard`s, against the clock. Each game picks 8 of the 36 avatars with different main outfit colour families (`heroDeck`, `mainColour`). Only each player's best is saved (`game.heroPairs`; faster, then fewer moves). No rewards; the deck is shuffled on the phone, never in an op.
- **Chronicle summary:** from Chronicle 2 on, the first launch during a new chronicle (any day, not only Day 1) shows the chronicle that just ended (`chronicleSummary`, `chronicleSummaryDue`):
    - The winner (or tie) and the margin.
    - Each player's gold (with its change since the chronicle before), MVP days, hearts, Lucky Quests, prize and share.
    - Quests done together, the gold race chart (`GoldRaceChart`, saved as `goldByDay` at rollover by `goldRace`) and the awards (`ChronicleAwards`).
    - The chart's series colors are per theme (`--chart-husband` / `--chart-wife`). Re-check a new theme's pair with the data-viz palette validator against its parchment-50.
    - History → Past Chronicles reopens it ("See results").
    - The demo can end its chronicle with a sample month to show all of this (Demo mode tab → "Finish this Chronicle", `finishDemoChronicle`). Shown once per household per device (`chorequest.summarySeen.<scope>`), after "What's New" if both are due, with a shortcut to the Wardrobe when rewards are waiting.
- **What's New:** `constants/patchNotes.ts` holds short release notes per version, in simple words anyone understands (technical detail goes in CHANGELOG.md). Bug fixes never explain the bug; they follow a template: "Fixed [specific issue or crash]." or "Resolved an issue where [mechanic] failed to trigger under [condition]." (VI: "Đã sửa lỗi …" / "Đã khắc phục lỗi …"). It holds the notes per version (`VersionConfig`: Major features, Balance adjustments, Bug fixes, Performance; EN and VI. Balance notes can be split into `skills` and `quests`, shown as Skills / Quests sub-sections; skill buffs and nerfs read "Tăng sức mạnh" / "Giảm sức mạnh" in Vietnamese). The first entry is the app version (tests check it equals `package.json`). Existing players see it once after each update (`utils/seenVersion.ts`; fresh installs don't), and Settings → About reopens it. Add the notes for every release.

#### 6. Cosmetics

- **Chronicle rewards:** from Day 1 of a new chronicle, **both players** may unlock **1 avatar** of their own, and the previous chronicle's **winner** (most gold; both on a tie) also picks **1 theme or 2 Golden Tickets** (`rewardOffer`, `claimRewardOnState` in `utils/chronicleRewards.ts`; only the tickets once every theme is unlocked). Each is claimed once (`cosmetics.rewards`, kinds `avatar` / `theme` / `tickets`); nothing is offered for a chronicle nobody earned gold in.
- **Champions:** the last chronicle's winner wears a "Champion" crown chip on their character card for the whole next chronicle (`reigningChampions`), and each card shows a lasting trophy count (`Character.chronicleWins`, added at rollover; a tie counts for both). The offer stays open for that chronicle and shows as a banner and in the wardrobe.
- **Wardrobe** (`CosmeticPicker`): two tabs, **Themes** and **Avatars**, to switch between what's unlocked (locked items are greyed out). A reward still to pick shows a "Choose reward" shortcut.
- **Reward dialog** (`RewardPickerModal`): chronicle rewards are picked here, never in the Wardrobe, and it lists only what this player can take: the winner's "pick one" (locked themes OR 2 Golden Tickets; only the tickets once every theme is unlocked) and one locked avatar for everyone. Opened from the reward banner and the results pop-up; it closes once nothing is left.
- **Themes** (`cozy hearth` default, `mushroom`, `cottage`, `forest`, `christmas` (v1.10), which also brings a Christmas Wheel of Fortune: `wheelSkinFor`, `WHEEL_SKINS`, `paintWheelFace`): unlocked per household, but each player picks their own, stored on their device per household. Colours are CSS variables per `[data-theme]` (Tailwind colours read them), plus per-theme backgrounds and frames in `index.css`.
- **Avatars:** the Knight and Mage plus 17 unlockable avatars each (`AVATARS`; v1.10 added the Santa-style Toymaker and Snow Fairy; pixel art generated into `assets/avatarSprites.ts`, husband ones on the knight's 16 px grid, wife ones on the mage's 18 px grid). Ranger and Courier exist for both with different art, so sprites are looked up per character (`avatarFrames`). The chosen avatar is household-wide (`cosmetics.activeAvatar`), so the spouse sees it everywhere, including the cabin.
- **Cosmetic trials** (v1.10, `COSMETIC_TRIALS`, `utils/trials.ts`): a theme and an avatar per player, free for both players between two local dates (Christmas: 2026-12-16 to 2026-12-25). Wearable but never owned (`themeAvailable` / `avatarAvailable` vs `themeOwned` / `avatarOwned`), so the reward pick is unchanged. The first upkeep of a trial puts both trial avatars on once (`applyCosmeticTrials` in `advanceDays`, `cosmetics.trialsEquipped`); each device switches to the trial theme once (`useTrialTheme`). Afterwards unowned trial avatars go back to the defaults (upkeep and `parseCosmetics`) and the theme falls back to Cozy Hearth (`useTheme`). Shown: `TrialBanner` on Home, "Trial · until …" badges in the Wardrobe, and a one-time notice after it (`StartupNotices`). A new event only needs a `COSMETIC_TRIALS` entry and its `trial.<theme>.*` texts.
- **Wardrobe:** tapping your character button in the top bar opens the picker; it's also in the More drawer (phones) and the desktop menu, not in Settings. Each theme shows a live miniature screen (`ThemePreview`, real components under `data-theme`; page backgrounds also apply to `.theme-bg`). Cosmetics live in the household's `game.cosmetics`, so a new household starts with the defaults.

#### 7. Account, grace period and performance

- **Passwords:** sign-up needs a confirmation, and new passwords (sign-up or change) need 8+ characters with a letter and a number (`utils/password.ts`). The Settings **Account** card has a **Change password** button that opens the form inline; it re-authenticates with the current password (`reauthenticateWithCredential`) before `updatePassword`.
- **Forgot password** (`ForgotPassword`, `AuthContext.sendPasswordReset`): Firebase `sendPasswordResetEmail` with `auth.languageCode` set to the app language and a return link to the app (retried without it if the domain isn't authorized). It always shows the same confirmation (no account enumeration; `auth/user-not-found` is treated as sent), and resending waits 60 s.
- **Google sign-in** (`services/authService.ts`, `AuthContext`, `auth/LinkGoogle`, `settings/SignInMethods`): all data is keyed by `uid`, so linking methods needs no Firestore change; every path must end on the same `uid`.
  - **Never use `fetchSignInMethodsForEmail`:** email enumeration protection makes it return an empty list. Use the sign-in result and `auth/account-exists-with-different-credential`, which `resolveGoogleError` turns into a `link-required` result carrying the pending credential; `LinkGoogle` asks for the password and `completeGoogleLink` links it. That error needs **One account per email address** on.
  - **Gmail with an unverified email:** Firebase replaces the password with Google on a direct sign-in (same `uid`). Settings → Connect (`linkWithPopup`) keeps the password. Forgot password and Set a password both add one back through the reset email, because `linkWithCredential` with a password failed on the emulator with `auth/email-already-in-use`.
  - **Popup or redirect:** popup by default; redirect on iOS standalone and when the popup is blocked. A sessionStorage flag (`chorequest.googleRedirect`) marks a redirect the app started: only then does `finishGoogleRedirect` run, and a return with no result shows an error.
  - `onAuthStateChanged` doesn't fire on link or unlink, so `AuthContext` refreshes `user` itself. `HouseholdUser.hasPassword` / `hasGoogle` drive the Settings rows, Change password and Delete account (Google-only accounts confirm with `reauthenticateWithPopup`).
  - **New characters** start with the Google profile's name (`nameFromProfile`, `seedCharacterName`); joining sets it in a second transaction, because the join write may only touch membership.
- **App updates** (`utils/appUpdate.ts`, started in `main.tsx`): the app registers the service worker itself (`injectRegister: false`). It checks for updates on launch, on resume (`visibilitychange`), when back online and every 30 minutes. A downloaded version waits (`skipWaiting` isn't automatic) until the app posts `SKIP_WAITING` to it once nothing is in progress (a save in flight via `utils/savesInFlight.ts`, a dialog, typing, a wheel spin); the worker then claims the page (`clientsClaim`) and `controllerchange` reloads it. `version.json` (emitted by `vite.config.ts`, not precached, no-cache on Vercel) is compared with `APP_VERSION` as a fallback, reloading at most once per version per tab.
- **Notifications** (v1.8.0, `utils/push.ts`, `settings/NotificationsSetting`, `public/push-sw.js`, `api/`): per device, from one row of Settings → Display, shown only until it's on (the device's own settings turn it off, and the row comes back if they do). Signing out unsubscribes the device first (`forgetPushDevice`), and the server sends to each subscription once (`distinctDevices`). The device subscribes with Web Push (VAPID key `VITE_VAPID_PUBLIC_KEY`) and the subscription is saved under `users/{uid}.push.devices.{deviceId}` with its time zone and language (`usePushRefresh` keeps it current). `api/heart` (called after a heart is saved, authenticated with the player's ID token) notifies the partner once per heart; `api/reminders`, run by Vercel Cron at every hour, sends each device what's due at its local time: 9 PM if that player did no quest today (never during a break, `onBreakOn`), 8 AM on Day 1 of a Chronicle, on its picked start after a break (`nextChronicleStart`) (`api/_lib/reminders.ts`, pure and tested). Server code imports only `api/_lib/*.js` (Vercel bundles each function on its own). iPhones need the Home Screen app. Setup: README "Notifications".
- **Live data on resume** (v1.8.1, `services/firestoreResume.ts`, started by `HouseholdContext`): phones freeze an installed app in the background and Firestore's live connection can die without the SDK noticing. Coming back after 5+ seconds (or from the back/forward cache) runs `disableNetwork` + `enableNetwork` once no save is in flight, which fetches the latest household at once.
- **A spouse's spin stays a surprise** (v1.8.1): spins record `spinMs` (how long the spinner's wheel turns, picked before saving) and `jackpotBefore`. `GameContext` holds a spouse's spin that arrives while its wheel may still be turning (`isFreshSpin`, 5 s clock allowance) until `spinRevealDelay` has passed, and exposes `state` with it undone (`withoutSpins`: jackpot, gold, tickets, day log). Ops always work on the real state. Nothing is held in the demo (one shared screen).
- **Tier pips** (`TierPips` with `skill`): hovering or tapping them shows the skill's values at all 4 levels, the current one highlighted (`skillLevelTable`).
- **Skill descriptions:** `exact` shows only the current values. Use it wherever the skill can't be upgraded in place (Home tips, the partner's loadout, the spend confirmation). Your own Skills page shows current → next.
- **Daily loop (v1.7.0):** Complete is one tap (`TasksView.startCompleting` credits the active player); only effort and late quests open `WhoDidItModal`. `QuestToast` shows the reward with Undo and Change, and `RewardModal` now only plays the coin sound and shows level-up cards. Quests are compact rows (`TaskCard`); finished ones collapse into "Done today" unless searching, filtering by Show, editing or viewing yesterday. Sort, group and show live in the Filter dialog (`QuestViewControls`), and an edit mode reveals New quest and the quest editors.
- **Today card** (`dashboard/TodayCard`, `utils/today.ts`): the top of Home. Shows the First steps checklist until the player has a skill.
- **Invites** (`utils/invite.ts`): `?join=CODE` is captured on launch in `main.tsx`, kept in localStorage through sign-up (including Google's redirect), and prefills onboarding. `App` clears it once the player is in a household.
- **Tooltips:** use `ui/Tooltip` (or `ui/IconButton` for an icon's label). Their bubble is a `ui/FloatingBubble`: drawn at the top level of the page (a portal, above everything, dialogs included), above its trigger or below it when there's no room under the top bar, kept inside the screen and following its trigger on scroll (`utils/placeBubble`; the fixed bars are marked `data-app-bar`). Never position a bubble inside its card (`absolute bottom-full`): neighbouring cards, the top bar or a scroll area would cover or clip it.
  - **It never looks cut off:** the bubble has a pointer at the middle of its trigger button (`placeTail`; a bubble aligned to a small trigger reaches a little past its edge for this) and a light 2px outline (`.px-tooltip`'s `filter`). Without them, a bubble whose edge landed right on a card's edge (e.g. an info icon just under a card title) merged with that card's frame and looked cut off.
  - **Hidden while its trigger is out of sight:** under a bar or scrolled out of a list or dialog (`anchorInView`); it comes back with the trigger.
  - **Opening:** only a mouse hover (`pointerType === 'mouse'`) or keyboard focus (`:focus-visible`) opens one, so a tap opens it in one go (tests check this).
- **Dialogs:** every `role="dialog"` uses `hooks/useDialogA11y` (Escape, focus trap, focus restore; tests check this). Use `<Modal persistent>` for forms, so a tap outside can't discard typing.
- **Button colours:** `brick` (red) is only for destructive actions (tests check this); Complete is `moss`.
- **Tap targets:** `button.px-btn` and `.px-input` are at least 44px tall. Use `.px-hit` to enlarge a small control's tap area without moving anything.
- **Digits:** body text is `'Jersey 20', Handjet`. Jersey 20 is loaded as a digits-only subset (`index.html`) because Handjet's zero reads as an 8 and has no alternate glyph, so everything else falls through to Handjet.
- **XP and G:** only in tight numeric tags. In sentences use "kinh nghiệm" and "vàng". The Vietnamese level badge reads "Cấp".
- **Language:** Vietnamese is the default (`LanguageContext`); a choice made in Settings or with `ui/LanguageToggle` (top bar, sign-in and onboarding screens) is saved per device. Vietnamese terms: Mùa (Chronicle, capitalised), Quản lý (moderator), Loại (category) vs Mức việc (task size), Chơi thử (demo), cấp (level), vật tổ (totem, never "cột" or "tô-tem").
- **Yesterday's quests:** open while it's before noon, nothing has been logged today, and yesterday belongs to the running chronicle: not on its first day, nor during or right after a break (`yesterdayOpen`). Yesterday's unfinished quests can then be completed **late**:
  - They're logged on yesterday's date with `late: true`, so streaks continue.
  - They pay 0 XP and floor(50% × (base + skill gold)), with no streak bonus (`lateRewardBreakdown`). Re-assigning keeps the late rules.
  - Late gold counts for the payout but is excluded from MVP (`questGoldOn`), so yesterday's settled MVP never changes.
  - The yesterday view lists **all** quests with yesterday's state, and Sort / Group / Show work as usual (they reset to defaults whenever you switch between Today and Yesterday). Yesterday's completed entries are locked (no fix button, no quest editing). Cards show "0XP" and half gold; unfinished ones use the desaturated `past` card tone.
- **Reset quests to defaults** (moderator): built-in quests go back to their default values and custom quests are kept, unless "Remove custom quests" is ticked (`resetQuestList`).
- **Copy rules:** write gold out (`common.goldAmount`: "{{gold}} gold" / "{{gold}} vàng"); "G" is allowed only where space is very tight (the reward breakdown table and the "Who did it?" tile totals); in Vietnamese write "kinh nghiệm" and keep "KN" only in tight micro-badges.
- **Theme modules** (`src/themes/<id>`): each provides `SceneBack` / `SceneFront` for the shared 120×54 cabin stage plus its own `theme.css`. Cozy Hearth is bundled; the others load on demand via `loadTheme` / `useThemeModule`, and `<html data-theme>` is only switched once the chunk has arrived.
- **Graphics quality** (`hooks/useQuality.ts`, `<html data-quality>`): Low stops only what keeps running and can lag weak phones:
  - the shared sprite clock;
  - looping CSS animations and confetti;
  - fixed backgrounds that repaint on scroll.

  The wheel spins for 2 seconds instead of 5–10. Short transitions and framer-motion's open/close animations stay, since they're brief and GPU-composited. The system reduced-motion setting still skips the spin entirely.

#### 8. Layout

- The top bar (sound, character) and the bottom navigation are fixed to the screen edges. On phones the bottom bar has Home, Quests, Skills and **More**, a drawer with History, Calendar and Settings.
- **Lucky Quest of the Day** (v1.9, `utils/lucky.ts`): one enabled quest a day, the same for both players, picked from the date by a stable hash over the sorted enabled quest ids (`luckyQuestId`; context `luckyTaskId`). Done on time it pays double base gold (`luckyBase`), after Effort levels and before skills, streaks and the Both split; the log stores `lucky` and the doubled `baseGold`. Late quests are never lucky. Shown as a "★ x2" chip on the quest card and a Today card row (also below a new player's First steps).
- **Get the app** (v1.9, `ui/InstallButton`): a big banner under the title on the sign-in screen (`variant="banner"`, hopping `.px-nudge` icon), plus the desktop side menu, the More drawer and Settings (`InstallAppCard`). Not on the phone top bar since v1.10 (no room there). It opens the browser's install dialog (`beforeinstallprompt`, `utils/installPrompt.ts`), or else a 1–3 step guide for the device and browser (`utils/installGuide.ts`: `detectPlatform`, `detectBrowser`, `isInAppBrowser`, `installGuideSteps`). Hidden inside the installed app (`isInstalledApp`) and after `appinstalled`.
- **Installed app (PWA) on touch screens:** scrollbars are hidden; scrolling works as before. `utils/pwaMode.ts` adds `pwa-mobile` to `<html>` when the app runs installed (`isInstalledApp`: `display-mode` standalone/fullscreen, or iOS `navigator.standalone`) on a coarse pointer. The page scrollbar (`html`) and scroll areas inside cards and pop-ups (`.px-scroll`) use pixel scrollbars built from theme colours (Firefox gets the colours only).
- **Readable colours:** text tokens used on light surfaces (`wood-600/700`, `brick-600/700`, `moss-700`, `plum-600`, `ember-700`) reach WCAG 4.5:1 on parchment and ember panels in every theme; `ember-600` is for icons (3:1); `wood-500` is decoration only, not text. Theme stylesheets may restyle light page text (`.px-subtitle`, `.text-parchment-*`, `.px-title`) only outside panels (`:not(.px-panel *)`), never text inside panels or dialogs. Secondary text on tinted / past quest cards is 82% ink. New theme palettes should be checked the same way.
- **Dialog frame** (`ui/Modal.tsx`): the title plate hangs over the top-left border and the close X over the top-right corner, so neither takes space from the content or its scrollbar. Browsers and desktop keep their scrollbars.
- **Dialogs** share `backdropMotion` / `dialogMotion` / `celebrationMotion` (`ui/Modal.tsx`): opacity + scale/translate only (GPU), smooth ease-out curves; celebrations use a soft spring.
- **Render cost:** quest cards are a memoized `TaskCard` (stable handlers; streaks compared by value), the wheel face and slice labels are memoized, and components that only play sounds use `useSfx()` (stable) instead of `useAudio()`.
- **Settings layout:** three groups with page-level headings: **Preferences** (Sound & music; Display = graphics quality + language + notifications, until they're on), **Household** (members, Chronicle = end date + prize pool, Quest configuration in a dialog (`Modal wide`) with Reset inside it, New legend only once unlocked) **Account** (email, Sign out, Change password, sign-in methods; Delete account in a quiet footer) and **About** (version and What's New). Rarely used or destructive actions (Delete account, Leave household) are quiet text links (`ui/textAction.ts`), never big buttons.
- No sideways scrolling from 320px up. The wheel spins on its own GPU layer (`will-change-transform`) and the bars sit on their own layers, so spins never repaint them.
- Level-up cards only show for the player's own character, including level-ups caused by the spouse logging a quest (tracked per device against the last level celebrated).

#### 9. Wheel of Fortune

- **Tickets:** two kinds. **Normal Tickets** (`tickets`): 1 free per local day from the Home card (`ticketClaimedOn`; since v1.9 it also gives +3 XP, `DAILY_TICKET_XP`, recorded with the heart XP as `xp` events for the gold race), hearts, boss reward cards, and Golden-miss refunds. **Golden Tickets** (`goldenTickets`): 1 per level-up and Hall of Fame. A spin **always uses a Golden Ticket first** (`nextTicket`): it pays **2× gold** on every prize (jackpot included), and a miss still adds +10 to the jackpot and refunds 1 Normal Ticket (`spinOnState`; spin events record `ticket` and `refunded`). The wheel shows both counts and a "Next spin: Golden / Normal Ticket" chip; character cards show gold, Golden Tickets (when any) and Normal Tickets in one inventory strip (one sunken bar with dividers, each part with a tooltip), and learned skills as a plain text line with icon and level (`SkillChip`, tap for the description) rather than bordered boxes. Unspent skill points show as a number on the Skills nav tab instead of on the card.
- **Prizes** (`WHEEL_PRIZES`): Small +5 gold (35%), Normal +10 (30%), Big +15 (15%), **Jackpot** +(500 + `jackpotBonus`) (2%), No prize (18%, "Good luck next time!"). Rolls use `crypto.getRandomValues`.
- **Jackpot scaling:** the household's `wheel.jackpotBonus` starts at 0, grows by +10 on every miss, and resets to 0 when anyone hits the jackpot, which triggers pixel confetti and a fanfare.
- **Face:** a 72×72 pixel image (`paintWheelFace` → `wheelFaceUrl`, a cached PNG data URL), shown as an `<img>`, never a `<canvas>`: phone browsers may drop a canvas's pixels without repainting (v1.10 fix). The spinning layer has no rounded clip or `backface-visibility`, which make rotating layers flicker or vanish on some phones. The Christmas Eve theme brings its own skin (`WHEEL_SKINS`).
- **Spin lock:** from the tap until the result card shows, the wheel sets `useWheelBusy`; navigation and the demo character switch are disabled (and `App` ignores view changes), because leaving Home would unmount the wheel before its result shows.
- Wheel gold, like interest, is ordinary gold: it **counts for the payout** but **not for the day's MVP** (or the calendar's best day). Each spin is saved immediately as a `spin` event; the day log lists spins and adds wheel gold to the same bonus tooltip as interest. Players tap the wheel itself to spin (no separate button). The 8 drawn slices have weighted sizes (`WHEEL_SEGMENTS`, jackpot smallest) but are decorative; the odds come from the prize table; the wheel's info tooltip lists the prizes only (no odds). After each spin a result card pops up ("Congratulations! You have won X gold!", or "So close! Good luck next time!" for a miss); a jackpot gets the full celebration instead.

#### 10. Weekly Boss Raid (v1.11.0)

Spec: [UPDATE_v1.11.0.md](docs/updates/UPDATE_v1.11.0.md). Logic in `utils/bossRaid.ts` (schedule, HP, fight), `utils/bossCards.ts` (reward cards) and `constants/bosses.ts`; UI in `components/raid/`.

- **Schedule:** a boss arrives each Monday 00:00 and must be beaten by Sunday 23:59:59 (local date keys, `weekStart`). Order `BOSS_ORDER`: Dust Dragon → Mold Slime Twins → Hungry Ogre → Clutter Goblin, with the Snow Golem at the front in winter (a boss week starting in Dec–Feb, `isWinterWeek`). First boss: the Golem on 2026-12-28 (`FIRST_BOSS_WEEK`), or for a newer household the first Monday after its first chronicle began (`firstBossWeek`). Beaten → next boss one level higher (max 5); escaped → a quiet week (`{ week, rest: true }`), then one level lower; left (a break) → same level, the order goes on (`levelAfter`, `nextBossAfter`).
- **Breaks:** no boss raids during a break. A boss arrives only on a Monday that's a Chronicle day (`breakDayChecker`); a break beginning mid-week ends the fight the day before (`fightLastDay`), and a boss not beaten by then leaves (`outcome: 'left'`). Max HP × Chronicle days ÷ 7.
- **HP:** `bossMaxHp` = round(0.75 × `usualWeek` × `BOSS_FACTOR` × `BOSS_LEVEL_HP` × days ÷ 7), fixed when the boss arrives (`RaidWeek.maxHp`). `usualWeek`: the average damage of the last 4 boss weeks' on-time quests against this boss (weakness, Lucky, Both; no strength), per Chronicle day × 7, weeks before the first quest or with no Chronicle day skipped, 500 without a full week.
- **Damage** (`bossDamage`): `baseXp` × 2 weakness (`BOSS_WEAKNESS`) × 2 Lucky × 1.5 Both. Late quests and hearts deal none. **Nothing about the fight is stored:** `bossFight(state, raid, today)` replays the week's on-time logs day by day, then by `timestamp`, applying each boss's strength (Golem frost; Dragon shield side, Monday pick from last week's damage, tie → wife; Twins split / heal / shield / enrage; Ogre totems seeded from the week and day, broken only by Both quests, Wind misses seeded from the log id; Goblin guards seeded, split hits, no spill, weakness bypass). So both phones agree, an undo heals the boss, and a Fix moves the damage.
- **Results** (`settleRaids`, last step of `advanceDays`, after the rollover): records a win as soon as the boss falls (`{ outcome: 'won', at, lastHit }`, final even if the quest is undone later; this also catches a quest a v1.10 phone saved), escapes and lefts once the fight is over, creates each boss week (catching up missed weeks), keeps 18 weeks (`RAID_WEEKS_KEPT`), and auto-flips expired cards. `advanceDays` stays the same object when nothing is due.
- **Reward cards:** `openGrid` is the newest boss if beaten, until the next boss arrives. `cardDeck` = `BOSS_DECKS[level]` (12 cards, averages 1x–3x, `cardGoldValue`) shuffled from week and boss (`seededShuffle`). `flipsAllowed` 2, or 3 for a last hitter; `flipCardOnState(state, id, index, today, now)` refuses a break day, no flips left (`raid.error.noFlips`) and a taken card (`raid.error.cardTaken`), and pays at once: tickets and Streak Shields directly, gold and XP via `grantRewards`. Each `CardFlip` keeps `date`, `gold`, `xp`: the gold race and the chronicle snapshot replay them as in-memory `card` events (`cardEvents`), never stored in `game.events` (a v1.10 phone would erase a new event type; since v1.11 `parseEvents` keeps unknown types for later versions). `autoFlipExpired` flips what's left at random when the next boss arrives (seeded from week and player, `auto`), dated that Monday or the running chronicle's Day 1, never during a break.
- **UI:** the **Boss screen** (`AppView` `'boss'`, `BossView`; a Boss tab in `Navigation` with a flips-left badge; `BossBanner` on Home opens it; the cabin scene has no boss). `BossArena` draws a 128×104 pixel stage scaled to the width: `BossLair` (one lair per boss, `Light` for soft radial lights), the heroes on the left (husband back row, wife front), the boss on the right from `assets/bossSprites.ts` (big, menacing, `BOSS_SPRITES` / `TWIN_SPRITES` in `BossArt`), each strength drawn (frost aura and pips; the Dragon's `WARD` at the height of the hero it faces plus a shield mark over them; Sulan/Bulan bubbles, heal pluses, enraged aura; floating skull totems, the oldest cracked; guards in a row with HP bars, `BossFight.guards` are `{ hp, max }`), HTML laid over it (HUD: party damage and boss HP; tap/hover tooltips via `Tooltip` `wrapperClassName`; replay damage numbers; captions). `useBossReplay` replays new hits (per device and player, `chorequest.bossReplay.*`, max 6, skipped with reduced motion or low graphics). `BattleLog` lists the week's hits; `RewardGrid` holds the cards (`RewardCard`: the same ornate back for every card, rarity-coloured parchment front, crimson frame for epic/legendary, `CARD_RARITY`). `BossVictoryWatcher` (in `App`) goes to the Boss screen once per player per boss week after a win; `BossView` scrolls to the top and plays `playBossVictory`, and `KnockedOut` (in `BossArena`) knocks the boss back onto the ground: the `*_KO` pose, `KO_DUST`, `KO_STARS`, `KO_SWEAT` and `KO_FLAG` placed by `KO_ANCHORS`. A beaten boss stays knocked out until both players have flipped their cards (`gridRevealed`), then slinks off (`.raid-crawl`; the caption says it was defeated and fled) and the arena shows the next boss. Who comes next is a surprise: captions give only the day it arrives (`raid.upcoming`, `raid.quiet`, `raid.left`), never its name or level; its shadow's label is `raid.nextBoss`. `BossInfo` is the (i) next to the boss's name. Wide screens (lg) put `BattleLog` beside the arena. Motion uses `.raid-*` classes (reduced motion and low graphics stop them); the idle bob is CSS (`.raid-bob`), never two sprite frames, so a boss's rects don't re-render while it idles; `tintOf` / `frostedOf` are cached. The next boss is always `MYSTERY_BOSS` (never a boss-shaped shadow). The Golem's frost is drawn as ice (`frostedOf`: a fifth of its body per layer, from the feet) under five `FROST_FLAKE`s; the twins carry name tags (`TwinNames`, `TWIN_COLOR`). Boss texts state rules, never tips on how to play. Translated text stays out of `font-arcade` (no Vietnamese glyphs). Quest cards show a sword "x2" chip on the boss's weakness (`weakBoss`, not in the Yesterday view); the quest toast shows the hit (`RewardToast.bossHit`).
- **Push:** `notifyPartnerOfBoss` → `POST /api/boss` from the op that recorded the win (or the settle that did); the server announces only a fresh win in `game.raids` (`freshBossWin`, 24 h), once per boss week (`push.lastBoss`).
- **Demo** (the **Demo mode** tab, `AppView` `'demo'`, `components/demo/DemoView`; a `demoOnly` nav item, shown only in demo mode, and App goes Home if the demo ends on it). Every demo tool lives there, never in Settings: `DemoTools` (Finish this Chronicle, Try a break, Beat this week's boss, Get a Streak Shield: `giveDemoShield` gives a shield and, if no streak needs one, a 3-day sample streak), `DemoTryBoss`, `ChristmasMusicPreview`. "Try a boss" (`DemoTryBoss`, `tryDemoBoss`) puts any boss at any level on this week at full HP: its max HP is raised by the damage this week's quests already deal, since the fight replays them. A day picker sets `previewBossDay`, so `bossNow` and the Boss card show the fight as on that day of this week (`demoBossDay`; quests still log for today; outside the demo `bossDay` is always today). "Beat this week's boss" (`beatDemoBoss`) then beats it.

---

### 💻 Required Implementations Step-by-Step

1. **`src/config/firebase.ts`**: Set up modular SDK reading from `import.meta.env.VITE_FIREBASE_*`. Include a guard showing a clean UI error if env vars are missing.
2. **`src/types/index.ts`**: Build clean TypeScript interfaces for `Character`, `Task`, `TaskLog`, `Skill`, and `MonthlyPrize`.
3. **`src/utils/calculations.ts`**: Pure helper functions for level lookup from XP, next level progress percentage, split reward calculations, and Vietnamese Currency formatting (`Intl.NumberFormat`).
4. **`src/components/dashboard/`**: Character dashboard cards with animated XP bars, current gold counter, skill badges, and a month-end countdown widget.
5. **`src/components/tasks/`**: Interactive task checklist with multi-character selection toggle and instant reward trigger animation.
6. **`vercel.json`**: SPA fallback configuration:

```json
{
    "rewrites": [{ "source": "/(.*)", "destination": "/index.html" }]
}
```

### 🧪 Tests

- `npm test` bundles the pure game logic (`tests/logic-entry.ts`, esbuild) and runs every `tests/*.test.mjs` suite in Node; `npm test -- v140` runs one. Suites are grouped by version (`core`, `streaks`, `v020` … `v140`).
- When a rule changes, update the affected expectations and add checks to that version's suite. Keep new logic in pure functions so it can be tested here.

### 🗓️ Versioning & Release Cadence

Every version needs time for the developer and QE (currently the project owner and Claude) to verify it before it ships.

- **Pick the right kind of version (semver):**
    - **MAJOR (X.0.0):** incompatible changes that break existing callers. For ChoreQuest, that means saved data, the household document or the Firestore rules change in a way older app versions or existing saves can't handle.
    - **MINOR (X.Y.0):** new functionality that stays backward compatible, such as features, screens and balance changes.
    - **PATCH (X.Y.Z):** backward-compatible bug fixes only.
- **Minimum time since the previous release:**
    - MAJOR: at least **3 months** after the previous major.
    - MINOR: at least **2 weeks** after the previous minor or major.
    - PATCH: at least **1 day** after the previous release of any kind.
- **Release date:** the day the version is merged into `main`, which Vercel then deploys. It's the version's date in `CHANGELOG.md` and `patchNotes.ts`.
- **Before implementing a version** (an `UPDATE_vX.Y.Z.md` in `docs/updates/`, or "do this as vX.Y.Z"), check two things:
    1. **Kind:** does the content match the kind of version? If not, suggest the right one. For example, a patch that adds a feature becomes the next minor, and a minor that breaks old saves or clients becomes a major.
    2. **Timing:** is the gap since the previous release long enough on the planned release date? If not, say so and give the earliest allowed date.
- Work can start early; only the release (the merge into `main`) waits.

### 🚀 Getting Started

Please write the primary setup files, TypeScript types, calculations utility, game context, and main Dashboard layout to get the prototype fully functional immediately.