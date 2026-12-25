# ChoreQuest Roadmap

Ideas for future versions, to revise and pick from. Nothing here is promised. Once an idea is chosen, it gets its own `UPDATE_vX.Y.Z.md` spec in `docs/updates/` and its status here changes to **Planned**, then **Done** (with the version).

**Size:** S = a few days · M = about a week · L = bigger, or needs a server.
**Status:** Idea · Planned · Done · Parked.

_Last revised: 2026-12-24 (v1.11.0 Boss Raid built: [UPDATE_v1.11.0.md](docs/updates/UPDATE_v1.11.0.md); v1.12.0 Tết added, with Holidays and badge counters; v2.0.0 Heroes made smaller and moved to the first day of a Chronicle; v2.1.0 open again, the Item shop removed)._

---

## ✅ Released: v1.9.0 (2026-11-25)

Spec: [UPDATE_v1.9.0.md](docs/updates/UPDATE_v1.9.0.md).

1. **Get the App button** (S)
2. **Seesaw** skill (S)
3. **Lucky Quest of the Day** (S)
4. **Chronicle results** (M): awards, story and gold race chart in the results pop-up (reopen from History), a Champion crown and wins count, the winner picks a theme or 2 Golden Tickets in a reward dialog of its own
5. **Skill and quest rebalance** (S): Gold Interest (active days only), Fast Learner and Fortune's Favor weaker, eight weaker skills stronger, laundry quests +2 gold, quests worth 30+ gold −5 (never below XP), streak gold = streak length (up to 10), no refund
6. **Simpler Fix entry** (S): either player can fix any entry, late entries until noon, levels kept with negative XP
7. **Steeper level curve** (S): every level from 2 to 30 needs more XP; saved XP is converted once so nobody loses a level. +3 XP for the daily ticket and for sending a heart

## ⭐ Suggested next

v1.10.0 brought the break between Chronicles and Christmas, and v1.11.0 follows with the Boss Raid on 2026-12-26. Tết comes next, because its trial starts on 2027-01-30. The Heroes update waits for the first day of a Chronicle.

### ✅ Released: v1.10.0 "Christmas Break" (2026-12-09)

Spec: [UPDATE_v1.10.0.md](docs/updates/UPDATE_v1.10.0.md).

1. **Christmas theme and avatars** (M): free for both players from 16/12 to 25/12 (a trial), then in Chronicle 3's rewards from 2026-12-26
2. **Break between Chronicles** (M): an optional later start date for the next Chronicle, with a countdown and the **Hero Pairs** minigame

### ✅ Built: v1.11.0 "Boss Raid" (release planned 2026-12-26; minor, earliest allowed 2026-12-23)

Spec: [UPDATE_v1.11.0.md](docs/updates/UPDATE_v1.11.0.md).

1. **Weekly Boss Raid** (M): the headline; 5 bosses, each with a weakness and a strength, the first one (Snow Golem) on 2026-12-28. Beating it opens the shared **reward cards** (M). No boss raids during a break
2. **Weekday Warrior and Weekend Hero** skills (S), and the **Streak Shield** (S)
3. **Skill rebalance** (S): numbers only, from the real quest log; no refund (v2.0.0 resets every skill point)

### v1.12.0 "Tết": mid-January 2027, by 2027-01-29 at the latest (minor; earliest allowed 2027-01-09)

1. **Tết theme and avatars** (M each), with the **Tết trial** (S) from 2027-01-30 and the **Tết cleaning week** (S). The avatar art review comes first (early January), so the Tết avatars are drawn in the final style
2. **Holidays** (M): a planned break in the middle of a Chronicle
3. **Badge counters** (S): start counting for the Achievement book before the oldest quests leave the log, from about 2027-02-03

### v2.0.0 "Heroes": about 2027-02-26, the first day of Chronicle 6 (major; earliest allowed 2027-01-05)

1. **Avatar art review** (S for the review, done in early January, before v1.12.0): look at every avatar and decide whether they need an overhaul or an uplift, like the bosses got in v1.11.0 (details under [Looks](#-looks)). A redraw ships here
2. **Hero innates** (M): about 10, shared by all the avatars
3. **Talent tree** (M)
4. **Skill pool trim** (M): the 4 category skills become hero innates, **Tag Team is removed**, and 8 skill slots become 6
5. **Skill reset** (S): every learned skill is unlearned once and all points come back, for both players. It's a big update anyway, and everyone rebuilds for the new pool
6. **Version lock** (S)

**Why on the first day of a Chronicle:** gold decides the payout, so new innates, talents and a skill reset shouldn't change the race just before it ends (2027-01-22, the earlier plan, was 4 days before a payout). If Chronicle 5's end date moves, this moves with it.

**Why it's a major:** saves write each character as a whole (`game.characters.husband` / `.wife`). A phone still on 1.x would wipe talents and hero data on its next save, and would work out rewards without innates or talents, so the two phones would disagree on gold. The version lock makes Firestore reject saves from 1.x phones.

### v2.1.0: not decided yet (minor; earliest allowed 2 weeks after v2.0.0)

To be picked from the ideas below.

---

## 🦸 Heroes

| Idea | Size | Status | What it is |
| --- | --- | --- | --- |
| **Hero innates** | M | Idea (planned for v2.0.0) | Every avatar becomes a hero with one small innate ability, from a set of about 10 that his and her avatars share. By then each player owns about 5 avatars, so 36 different innates would hardly be seen. A player can change hero once every 24 hours, and the hero they have on right now is the one that counts. Default heroes (Knight, Mage) get a solid all-round innate so new players aren't behind. The others are narrow, not stronger. **The 4 category skills become hero innates**, at about their old level-2 value: Master Chef → Harvester (him) and Baker (her); Speed Cleaner → Sailor (him) and Captain (her); Laundry Pro → Wayfarer (him) and Tailor (her); Errand Runner → Courier (both). A player who had learned one of these skills gets its hero unlocked for free, so nobody loses a bonus they relied on. Other examples for the set: streak gold +2 (Monk); a heart you send also gives you +1 Normal Ticket (Troubadour); Lucky Quest pays x2.2 instead of x2 (Cartographer); Wheel misses pay 2 gold (Fisherman). The spec decides which avatars share which innate. |
| **Talent tree** | M | Idea (planned for v2.0.0) | Like Dota 2: 8 talents in 4 tiers of two, one tree for each player (husband / wife) that works whatever hero is worn. At levels 10, 15, 20 and 25 you pick one talent of the tier. At levels 27, 28, 29 and 30 you claim one talent you skipped, in any order, so a level-30 player has all 8. Total XP needed: 7,200 (L10) · 14,450 (L15) · 23,600 (L20) · 36,600 (L25), then 45,600 · 51,600 · 58,600 · 66,600 (L27–30). Each claim at 27–30 lands where a level takes 5–8k XP, so the slow end of the curve keeps paying off. Picks are locked: no reset, not even for tickets. The choice is about which half you get first, so both talents of a tier should be about equally strong. Example tiers: L10: +10% XP on Quick quests, or +1 Streak Freeze per Chronicle. L15: +1 Normal Ticket on weekend days, or +10% gold on quests done together. L25: your hero's innate x1.5, or another talent that is still to be decided (not +1 skill slot: 24 skill points fill exactly 6 skills, so a 7th slot would stay empty). Cleared by "New legend" along with the levels. |
| **Version lock** | S | Idea (planned for v2.0.0) | From v2.0.0, every save carries a new write stamp that Firestore rules require, so a phone still on 1.x can't save over 2.0 data. That phone updates itself on its next launch (v1.7.1 automatic updates). |

**To decide:**
- ~~**Hero of the day:** worn at midnight, or at your first quest?~~ Reworked: one change every 24 hours, and the hero on now counts.
- ~~**Hero changes, details:** what counts, and how to stop cheating?~~ Confirmed: the hero is saved on each quest log, so undo and Fix pay back exactly; a late entry uses the hero on when it's logged; unlocking an avatar doesn't put it on; everyone gets one free change when v2.0.0 arrives; the 24 hours are checked against server time in the Firestore rules (`request.time`).
- ~~**Talents, whose tree:** one per hero (as in Dota), or one per player?~~ One tree per player (husband / wife) in v2.0.0, so it works with any hero. Per-hero trees (about 36 trees, 288 talents) could come later, starting with the 2 default heroes.
- ~~**Innates:** 36 different ones, or a shared set?~~ A shared set of about 10 (decided 2026-12-24).
- ~~**Talents, changing picks:** locked, or reset for a Golden Ticket?~~ Locked.
- ~~**Trim:** what becomes of the 4 category skills?~~ Innates of specific heroes (see **Hero innates**).
- ~~**Talents, husband and wife:** the same 8 talents, or different ones?~~ The same 8 for both.
- **Talents, L25:** what is the second choice, now that +1 skill slot is out?
- **Snowball:** talents reward whoever is ahead. Keep gold bonuses small there (most should give XP, tickets or freezes), and let Seesaw keep doing the catching up.

## 🎨 Looks

| Idea | Size | Status | What it is |
| --- | --- | --- | --- |
| **Christmas theme** | M | Done (v1.10.0) | "Christmas Eve" (_Đêm Giáng Sinh_): a snowy cabin, a pine tree with warm lights and falling snow, in red, green and gold. Added to the locked themes the Chronicle winner picks from. The gold race chart gets its own `--chart-husband` / `--chart-wife` colors, checked for color-blind players like the other themes. |
| **Christmas avatars** | M | Done (v1.10.0) | One new pixel avatar each, both dressed like Santa Claus in red and white, added to the locked avatars both players can unlock at the end of a Chronicle: Toymaker (_Thợ làm đồ chơi_) for him, Snow Fairy (_Tiên tuyết_) for her. From v2.0.0 they're heroes with innates like the rest. |
| **Christmas trial** | S | Done (v1.10.0) | From 16/12 to 25/12 both players get the Christmas Eve theme and their Christmas avatar free, put on by default. Afterwards anything not owned goes back to the default. |
| **Avatar art review** | S (a redraw is sized after it) | Idea (planned for v2.0.0) | Review the design of all 36 avatars (18 each, the default Knight and Mage included), now that they become heroes: keep them, polish them, or redraw them like the bosses in v1.11.0. They're about 16–18 pixels wide, against 36–74 for the redrawn bosses they stand next to on the Boss tab. Check them everywhere they show: the Boss arena, the Home scene, the Wardrobe, the profile switcher, the Calendar's MVP portraits and the Chronicle results. Do the review in early January and decide before drawing the Tết avatars (v1.12.0), so they come in the final style. |
| **Tết theme** | M | Idea (planned for v1.12.0) | "Spring Festival" (_Xuân về_): the cabin with peach and apricot blossoms (_hoa đào, hoa mai_), red lanterns, a kumquat tree, bánh chưng on the table and firecracker ribbons, in red and gold. Added to the locked themes the Chronicle winner picks from. |
| **Tết avatars** | M | Idea (planned for v1.12.0) | One new pixel avatar each, in red and gold: Lion Dancer (_Người múa lân_) for him, with the lion head under one arm; Áo Dài Lady (_Cô gái áo dài_) for her, in a red áo dài with an apricot-blossom branch. Added to the locked avatars. From v2.0.0 they're heroes with innates like the rest. |
| **Tết trial** | S | Idea (planned for v1.12.0) | Like the Christmas trial (the `COSMETIC_TRIALS` list from v1.10.0): both players get the Tết theme and avatars free, put on by default, from 23 tháng Chạp (Ông Công Ông Táo, 2027-01-30) to Mùng 7 (2027-02-12), around Tết on 2027-02-06 (dates checked 2026-12-24). Ship the theme and avatars by 2027-01-29 so the trial can start. |

## 🤝 Playing together

| Idea | Size | Status | What it is |
| --- | --- | --- | --- |
| **Weekly Boss Raid** | M | Done (v1.11.0) | A pixel boss arrives each Monday and must be beaten by Sunday night: every on-time quest hits it, harder on its weakness. Five bosses, each with a strength of its own: Snow Golem (frost armor, winter only), Dust Dragon (a shield facing one player a day), Mold Slime Twins (heal and shield each other), Hungry Ogre (totems, broken by Both quests), Clutter Goblin (guards). Levels 1–5 bring more HP and better rewards; an escape means a quiet week, then a level lower. HP comes from the couple's own last 4 weeks, checked against the real quest log. Details in the spec. |
| **Boss reward cards** | M | Done (v1.11.0) | After a victory fanfare, a shared grid of 12 face-down cards: 2 flips each, 3 for whoever dealt the most damage. Once both are done, every card turns over and the missed ones are dimmed. Tickets, gold, XP and Streak Shields, worth 1x to 3x more at boss levels 1 to 5. Details in the spec. |
| **Hearts** | S | Done (v1.8.0) | Send heart on your partner's Home card, once a day: they get 1 Normal Ticket and a notification, and the Chronicle summary shows who got the most. |
| **Bounties** | M | Idea | Put one of your own Normal Tickets on a quest ("Ai đổ rác tối nay được 1 vé"); whoever does it gets the ticket. Playful bargaining. Tickets, not gold, because gold decides the real payout. |
| **Nudge** | S | Idea | A gentle "poke" shown on your partner's Today card ("Anh nhắc em tưới cây nè"). Lighter than nagging. |

**To decide:**
- **Bounties:** what if nobody claims one? (The ticket could go back to its owner at midnight.)

## 🎲 Something new each day

| Idea | Size | Status | What it is |
| --- | --- | --- | --- |
| **Lucky Quest of the Day** | S | Done (v1.9.0) | One quest a day, the same for both players, pays double base gold when done on time; a star on the quest and a row on the Today card. |
| **Tết cleaning week** (was Household events) | S | Idea (planned for v1.12.0) | Cleaning quests pay double XP in the week before Tết, 2027-01-30 to 2027-02-05, when every home gets its big clean (_dọn nhà đón Tết_). The rotating events are dropped: the boss's weakness already changes which quests matter each week. |
| **Combos** | S | Parked | Finish 3 quests within an hour for a combo bonus, and an "Early bird" badge for quests done before 9am. Parked: the app only knows when a quest is ticked off, not when it was done, so it would reward how you tap. |

**To decide:**
- ~~**Lucky Quest:** the same lucky quest for both players (fairer, and they can race for it)?~~ Yes (v1.9.0).
- **Tết cleaning week:** does the double XP also count double against the boss?

## 🏆 Long-term goals

| Idea | Size | Status | What it is |
| --- | --- | --- | --- |
| **Badge counters** | S | Idea (planned for v1.12.0) | Lifetime counts for each player, saved in the household: how often each quest was done, quests done together, the longest streak, bosses beaten. They start from the quests still in the log. The log keeps 120 days (1,500 quests at most), so the first quests, from 2026-10-05, leave it from about 2027-02-03, and without the counters they could never count toward a badge. Nothing shows in the app until the Achievement book. |
| **Achievement book** | M | Idea | Pixel badges: "100 lần rửa bát", "Chuỗi 30 ngày", "Song kiếm hợp bích" (50 quests done together), plus a few hidden ones to discover. Reads the **Badge counters**. |
| **The cat grows up** | M | Idea | The cabin cat reflects how the home is doing: happy and playful in a busy week, sleepy when quests pile up, never punishing. Feed it treats with gold. |
| **Decorate the cabin** | L | Idea | Spend gold on furniture, plants and lights for the scene. Gives gold a use beyond the prize split, with a trade-off: decorate now, or keep your share. |
| **Chronicle results** | M | Done (v1.9.0) | The results pop-up tells the story: awards, quests done together, how close it was and a gold race chart, reopened any time from History. The winner wears a Champion crown for the next Chronicle, keeps a trophy count, and picks a new theme or 2 Golden Tickets. |
| **Chronicle reward track** | M | Idea | Each Chronicle gets a theme and a shared track of rewards (avatar frames, scene props, wheel skins) unlocked by combined XP. |

**To decide:**
- **Decorating:** gold spent on it would leave the prize pool. Is that a fair trade, or should decorations cost tickets?
- **Achievements:** shared by the couple, or one book each?

## 📣 Sharing

| Idea | Size | Status | What it is |
| --- | --- | --- | --- |
| **Chronicle recap** | M | Idea | A "Wrapped"-style pixel card at the end of each Chronicle: "Bạn đã rửa 62 bộ bát", top chore, best streak. Easy to share on Zalo or Facebook, which also brings in new players. Builds on the v1.9.0 results pop-up (awards, gold race), so it's now mostly the shareable image. |

**To decide:**
- **Recap:** a shared image needs no account to view. Which details are fine to show publicly?

## 💛 Fairness and kindness

| Idea | Size | Status | What it is |
| --- | --- | --- | --- |
| **Streak Freezes** | S | Done (v1.8.0) | 2 per Chronicle each (3 before v1.11.0), used by themselves on a day with nothing done if a 3+ day streak would break. |
| **Streak Shield** | S | Done (v1.11.0) | An active Streak Freeze from the boss reward cards: use it on a busy day, and every streak of 3+ days you don't finish that day is kept. |
| **Break between Chronicles** | M | Done (v1.10.0) | An option to start the next Chronicle later. During the break gold, XP and streaks are frozen, the Quests tab and the Wheel close, a countdown shows the start, and the Hero Pairs minigame passes the time. |
| **Holidays** | M | Idea (planned for v1.12.0) | A planned break in the middle of a Chronicle, for Tết or a trip, so both players can enjoy it without losing a streak. It builds on the break between Chronicles: gold, XP and streaks are frozen, the Quests tab and the Wheel close, a countdown shows when the Chronicle goes on, and Hero Pairs passes the time. Only a moderator can plan the next one. One per Chronicle, up to 14 days, and it has to stay inside the Chronicle, whose end date doesn't move. No boss raids, like in any break: a fight ends the day before, and no boss arrives on a holiday Monday. **What changes in the code:** today a break is worked out from the gap between two Chronicles and never saved. A holiday needs dates of its own, saved in the settings and kept after it ends (streaks and boss HP look back at past weeks), and every break check has to read them, the server's quest reminder included. |
| **Rest days** | S | Idea | Pause everything during illness, for longer than freezes cover. Losing a 20-day streak to a fever makes people quit. Trips are covered by **Holidays**; illness can't be planned ahead. |
| **Balance meter** | S | Idea | A gentle weekly view of who did what ("Tuần này anh nấu nhiều hơn"), so an imbalance can be talked about without blame. |
| **Reminders** | L | Done (v1.8.0) | Notifications at 9 PM on a day with no quests, on Day 1 of a Chronicle and for hearts, sent by free Vercel functions. iPhones need the Home Screen app. |

**To decide:**
- ~~**Holidays, end date:** does the Chronicle end later by as many days?~~ No, it keeps its end date; a moderator can still move it by hand (decided 2026-12-24).
- ~~**Holidays, limit:** how many, and how long?~~ One per Chronicle, up to 14 days (decided 2026-12-24).
- **Holidays, changes:** can one start today, or tomorrow at the earliest? Can a moderator move it or end it early once it has begun?
- **Holidays, old phones:** a phone still on v1.11 doesn't know about them and would let quests be done. Check in the spec that this can't break streaks or spend Freezes.
- **Rest days:** still needed if a holiday could start today? If so, how many per Chronicle, and do they also pause the other player's streaks?

## 🧠 Skills

| Idea | Size | Status | What it is |
| --- | --- | --- | --- |
| **Skill rebalance** | M | Done (v1.8.0) | Gold Interest capped per level, weak skills raised, Errand Runner and Tag Team redesigned, all points refunded once. |
| **Skill and quest rebalance** | S | Done (v1.9.0) | Checked against a real household's quest log: Gold Interest (active days only), Fast Learner and Fortune's Favor weaker, eight weaker skills stronger, laundry +2 gold, big quests −2 to −5 gold (never below XP), streak gold = streak length (up to 10). No refund. |
| **Weekday Warrior** | S | Done (v1.11.0) | Monday to Friday: every quest +7 / 13 / 20 / 26% XP and gold. The day is the quest's date, so a late entry counts for the day it belongs to. |
| **Weekend Hero** | S | Done (v1.11.0) | Saturday and Sunday: every quest +10 / 20 / 30 / 40% XP and gold. |
| **Skill rebalance (v1.11)** | S | Done (v1.11.0) | Ranked on the real quest log to 2026-12-02: Fortune's Favor loses its level-up tickets; strong skills (Fast Learner, Golden Touch, Gold Interest) weaker; Laundry Pro, Heavy Lifter, Team Player, Tag Team and others stronger; Cooking and Heavy quests 5 less. No refund. |
| **Skill pool trim** | M | Idea (planned for v2.0.0) | 15 skills (17 with the two above) for 8 slots. The count is fine; the trouble is that 7 skills are the same shape (+% on one kind of quest). Turn the 4 category ones (Speed Cleaner, Master Chef, Laundry Pro, Errand Runner) into innates of specific heroes (see **Hero innates**) and remove Tag Team (see **Remove Tag Team**), leaving 12 skills that shape a build. Go from 8 slots to 6: 24 points then max exactly 6 skills, so every slot is a real choice. Comes with the **Skill reset (v2.0)**. |
| **Remove Tag Team** | S | Idea (decided for v2.0.0) | Tag Team is worth about 9% of the median skill on the real quest log (15 gold a week at level 4, measured before its v1.11.0 buff). A cover only pays when the spouse skipped a quest they have a 3+ day streak on, which is rare, and a bigger number can't fix that. It goes with the skill reset, so nobody loses the points in it. Logs that already kept a spouse's streak (`coveredFor`) keep bridging it until they're pruned (120 days), so no streak breaks on update day. No new covers are made, and the cover code can go once those logs are gone. |
| **Skill reset (v2.0)** | S | Idea (decided for v2.0.0) | Every learned skill is unlearned once and all points come back, for both players, through the v1.8.0 refund (`refundSkills`, with `SKILL_REFUND_VERSION` set to `2.0.0`, and a notice). It isn't limited to the 4 skills that become innates. The pool changes a lot (innates, no Tag Team, 6 slots), so everyone rebuilds from scratch instead of keeping a build made for the old pool. A player who had learned a category skill still gets its hero unlocked (see **Hero innates**). |
| **Level-4 bonuses** | M | Parked | Maxing a skill unlocks something new, e.g. every heavy quest gives Heavy Lifter a Normal Ticket, or Fortune's Favor re-spins a miss once per Mùa. Parked: the **Talent tree** covers build choices, and half of the examples were for skills that become innates in v2.0.0. |
| **Seesaw** (was Underdog) | S | Done (v1.9.0) | Behind your partner in gold this Mùa (or tied): +6/12/18/24% gold per quest. Leading: +10/20/30/40% XP instead. A catch-up skill so the player who's behind stays motivated, and still useful when ahead. |
| **Active skills** | M | Parked | Skills you trigger yourself: "Double Down" (your next quest pays x2 gold) and "Second Wind" (saves a broken streak). The **Streak Shield** (v1.11.0) already does what Second Wind would. |
| **Skill combos** | M | Parked | Two related skills unlock a bonus together, e.g. Master Chef + Errand Runner: cooking on a day you went shopping pays +20%. Parked: both of those become innates in v2.0.0. |
| **A choice at level 4** | M | Parked | The **Talent tree** covers build choices instead (until level 30, when every talent is claimed). |
| **Respec** | S | Idea | Reset your skills once per Mùa, or anytime for a Golden Ticket. Skills only: talents stay locked. |
| **Skill of the Month** | S | Idea | Each Mùa one skill gets a free +1 level for everyone who owns it, so the best picks shift. |

**To decide:**
- ~~**Underdog:** does it fight the payout split, which is meant to reward whoever does more?~~ Answered by Seesaw: the gold bonus stops once you catch up, so at level 4 you still need about 80% of your partner's quest gold to keep level.
- ~~**Trim:** innates of specific heroes, or a free "specialty"?~~ Innates of specific heroes (see **Hero innates**).
- ~~**Tag Team:** rework or remove?~~ Removed in v2.0.0, and every skill point is reset there (decided 2026-12-09).

## 📱 The app

| Idea | Size | Status | What it is |
| --- | --- | --- | --- |
| **Get the App button** | S | Done (v1.9.0) | A Download button on the sign-in screen, the top bar, the side menu, the More drawer and Settings. One tap installs on Android and Windows; iPhones and iPads get a short "Add to Home Screen" guide. Hidden inside the installed app. |

---

## 📝 Notes

- Keep the house rules: mobile first, short text, pixel icons (no emoji in the app), Vietnamese by default, and every new text in both languages.
- New currencies or rewards affect the balance of gold, XP and the prize pool. Check them against the payout before building.
- Add new ideas to the matching table with status **Idea**. Move dropped ones to **Parked** with a short reason, rather than deleting them.
