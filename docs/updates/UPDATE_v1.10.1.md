Act as a Principal Full-Stack Engineer working on our retro pixel RPG web application, ChoreQuest. Follow-ups after v1.10.0.

---

### 1. 📅 Gold Interest in the Calendar Log

- Show the Gold Interest each player earned in the Calendar's day log, so it's easy to see whether it paid.

### 2. 🔍 Gold Interest After Leveling Up (investigated)

- Reported: after leveling up and upgrading Gold Interest, no interest the next day.
- Not a bug: the day before had no quest, and Gold Interest only pays after a day with an on-time quest (the v1.9 rule, kept as it is).
- Fix any other bugs found during the investigation.

---

### ✅ Implementation Notes

- **Version:** a patch. The Calendar entry only shows a payout that already exists (no rule or save change); the rest are fixes. It can ship 1 day after v1.10.0 (merged 2026-12-09); its date is the day it's merged.
- **Calendar** (`DayLog`): each interest payout is an entry (the skill's name, the player, the gold) at the start of the day, since interest is paid then (events are stamped at local midnight). A day with only interest is still a rest day and keeps its note under the entry. The bonus badge still sums wheel and interest gold.
- **Investigation:** a test of the reported flow (a quest that levels up, the upgrade, the next day, through the save round trip) pays the next day at the new rate and cap. The household data from 2026-12-03 matches the rule on every day.
- **Found and fixed:**
    - Learning Gold Interest read the clock inside the op, which may run again after midnight (a late save, a transaction retry): a skill learned at 23:59 could start a day late and skip that day's interest. The day is now fixed before the op (`learnSkillOnState`, `utils/skills.ts`).
    - The skill description didn't say that late quests ("Yesterday's quests") don't count. It does now, in both languages.
- **Late quests still don't count** (decided with the user): a day's interest is settled at its first upkeep, before yesterday's quests can be logged late.
- **Tests:** `tests/v1_10_1.test.mjs`.
