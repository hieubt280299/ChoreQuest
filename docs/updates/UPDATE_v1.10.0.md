# UPDATE v1.10.0 Specification

Minor version, "Christmas Break": a Christmas theme and two Santa-style avatars with a free trial for everyone from 16/12 to 25/12, and an optional break between Chronicles with a countdown and the Hero Pairs minigame. No balance changes.

* **Release:** 2026-12-09, the first day allowed (two weeks after v1.9.0 on 2026-11-25). Live before Chronicle 3 ends on 2026-12-25, so a holiday break can be chosen for it, and before the Christmas trial starts on 16/12.
* **Backward compatible:** the theme and avatars are new ids in the existing lists, and the new data is in new fields: `settings.chooseNextStart`, `settings.nextChronicleStart` (moderator settings), `game.heroPairs` and `game.cosmetics.trialsEquipped`. `householdPatch` writes the two settings as their own paths, like `settings.tasks` and `settings.prizePool`.
    * A v1.9 phone wouldn't know about breaks and would still let quests be logged during one. Automatic updates (v1.7.1) move it to v1.10 on its next launch, well before the first break can start (2026-12-26).

---

### 1. 🎄 Christmas Theme: "Christmas Eve" (Đêm Giáng Sinh)

* `ThemeId` adds `'christmas'`; added at the end of `THEMES` (`constants/cosmetics.ts`), so it joins the locked themes the Chronicle winner picks from.
* **Module:** `src/themes/christmas/` (`index.tsx` scene + `theme.css`), lazy-loaded through `LOADERS` in `themes/index.ts` like the other non-default themes.
* **Scene (`CabinScene`):**
    * A snow-covered cabin roof and ground.
    * A pine tree with warm string lights and a star.
    * Glowing windows, and a wreath on the door.
    * Follows the scene's time of day (`themes/scene.ts`): night shows stars and brighter lights.
* **Falling snow:** off with reduced motion or low graphics (like `.px-nudge`).
* **Palette:** pine green, berry red and candle gold on a snowy parchment.
* **Gold race chart:** `--chart-husband` / `--chart-wife` in `theme.css`, checked with the data-viz palette validator against the theme's parchment-50 for color-blind and normal-vision separation, as for the v1.9 themes. Record the pair in the CHANGELOG.
* **Shown in:** the theme tile and `ThemePreview` in the reward picker and Wardrobe, with the name in EN and VI.
* **Christmas wheel:** with this theme on, the Wheel of Fortune dresses up too: snow-white, pine-green, gold and berry-red prize slices, night-sky miss slices with snowflakes, and a red-and-white candy-cane rim (`WHEEL_SKINS.christmas`, `wheelSkinFor`; the face is painted by `paintWheelFace` in `utils/wheelFace.ts`). Same slices and odds; every other theme keeps the classic wooden wheel. It follows the theme worn, so it also shows during the trial.

---

### 2. 🎄 Christmas Avatars

| Character | Id | EN | VI |
| --- | --- | --- | --- |
| Husband | `toymaker` | Toymaker | Thợ làm đồ chơi |
| Wife | `snowfairy` | Snow Fairy | Tiên tuyết |

* `AvatarId` adds both. Each is appended to its character's `AVATARS` list, so it's locked and unlocked through the usual Chronicle reward (`rewardOffer`).
* **Look: both dressed like Santa Claus**, in red and white:
    * **Toymaker:** a red coat and red hat with white fur trim and a white pom-pom, a full white beard, a black belt with a gold buckle, black boots, and a small gift sack over one shoulder.
    * **Snow Fairy:** a red hooded cape and red dress with white fur trim, a red hat with a white pom-pom, white mittens, and a candy-cane wand.
    * Red is the main color, white the trim; black and gold only for small details. Skin and hair follow the other avatars' palette.
* Sprites in `assets/avatarSprites.ts`, the same size, outline and palette rules as the others. Original pixel art.
    * The dark outline keeps the red readable on every theme, the red Christmas Eve theme included. Check it on all five.
* From v2.0.0 they become heroes with innates, like every avatar.
* **Ready for Chronicle 3's rewards:** it ends on 2026-12-25, and from 2026-12-26 its winner can pick the Christmas Eve theme and both players can unlock a Christmas avatar.

---

### 3. 🎁 Christmas Trial (16–25/12)

Both players get the Christmas Eve theme and their Christmas avatar free for 10 days, whether or not they've unlocked them.

#### When

* **2026-12-16 to 2026-12-25**, local time: from 00:00 on the 16th to 23:59:59 on the 25th (10 days).
* **Kept as data:** `COSMETIC_TRIALS` in `constants/cosmetics.ts` lists each trial: `{ id: 'christmas-2026', from: '2026-12-16', to: '2026-12-25', theme: 'christmas', avatars: { husband: 'toymaker', wife: 'snowfairy' } }`. A later event only needs a new entry.
* `activeTrial(today)` returns the running trial, if any.

#### While it runs

* **Unlocked for both players:** the trial's theme and avatars count as available (`availableThemes(state, today)`, `availableAvatars(state, id, today)`), on top of what each player owns.
* **Put on by default, once:**
    * **Avatars:** the first `settle` on a trial day puts each player's trial avatar on, for both players at once, and records it in `game.cosmetics.trialsEquipped` (a list of trial ids). Both phones agree, and it never happens twice.
    * **Theme:** each phone switches to the trial theme the first time it opens during the trial, and remembers that in `localStorage` (`chorequest.trial.{trialId}.{scope}`), since themes are a per-device choice.
* **Changing is free:** players can switch to any theme or avatar at any time, and the trial never switches them back.
* **Shown:**
    * A Home banner: "Christmas trial: the Christmas Eve theme and Santa outfits are yours until 25/12" / "Dùng thử Giáng Sinh: giao diện Đêm Giáng Sinh và trang phục Ông già Noel miễn phí đến hết 25/12", with a Wardrobe button.
    * In the Wardrobe, the trial theme and avatars carry a "Trial · until 25/12" / "Dùng thử · đến 25/12" badge instead of the lock.
* **Christmas music:** while the trial runs, the background music is two carols instead of the usual loop, every day, in a random order: it starts on a random one, and each time a song ends the next is picked at random (`pickSong`). Both are our own chiptune arrangements in C at the usual loop's tempo (190 BPM), with sleigh bells on every eighth (`constants/chiptuneSong.ts`):
    * **"Jingle Bells"** (`JINGLE_BELLS`): verse and chorus, 32 bars of 4/4, an oom-pah bass.
    * **"We Wish You a Merry Christmas"** (`MERRY_CHRISTMAS`): chorus, "Good tidings we bring", chorus, 24 bars of 3/4, an oom-pah-pah bass.
    * Both melodies are in the public domain ("Jingle Bells": James Lord Pierpont, 1857; the other a traditional English carol). Only public-domain carols may be used this way, never a copyrighted Christmas song or another game's music.
    * **Demo preview:** Settings → Sound has a demo-only "Preview Christmas music" switch that plays the trial's songs now, whatever the date (sound and music turn on with it; not saved, and it stops with the demo).
    * A trial names its songs (`CosmeticTrial.music`); the audio provider checks the date each minute and switches the music (`ChiptuneEngine.setPlaylist`). It follows the date, not the theme worn, and plays only for players who have music on.
* **Doesn't change the rewards:** the Chronicle reward pick (`rewardOffer`) still lists them as locked unless owned, so the trial never counts as an unlock.

#### When it ends

* **From 2026-12-26**, anything worn from the trial that the player doesn't own goes back to the default:
    * **Avatar:** `settle` sets it back to the default (Knight / Mage) for whoever still wears an unowned trial avatar (`endCosmeticTrials`). Both phones agree.
    * **Theme:** it already falls back to Cozy Hearth when the chosen theme isn't available (`useTheme`). The choice stays saved, so a player who unlocks the theme later gets it straight back.
* **Owned items stay:** Chronicle 3 ends on 2026-12-25, so on 2026-12-26 its winner can take the Christmas Eve theme for good, and both players can unlock their Christmas avatar. Once claimed, nothing is switched back.
* **A one-time notice** on the first open after the trial: "The Christmas trial is over. Win a Chronicle to keep the theme; Chronicle rewards unlock the avatars." / "Hết thời gian dùng thử Giáng Sinh. Thắng một Mùa để giữ giao diện; phần thưởng Mùa mở khóa trang phục."
* **Not opened during the trial:** nothing is put on, and nothing needs switching back.

---

### 4. ⏸️ Break Between Chronicles (Nghỉ giữa Mùa)

An option to start the next Chronicle later than the day after this one ends, for a holiday or a trip. The days between are a **break**: they belong to no Chronicle, and the game waits.

#### The option

* **Settings → Chronicle** (moderators): a toggle "Choose the next Chronicle's start date" / "Tự chọn ngày bắt đầu Mùa sau", **off by default**.
    * `settings.chooseNextStart: boolean` and `settings.nextChronicleStart?: { after: number; date: string }`, saved with the other moderator settings. The date is keyed by the Chronicle it follows (`after`) rather than cleared after use: only moderators may change settings, and either player may save the rollover.
* **On:** a date picker, "Next Chronicle starts on" / "Mùa sau bắt đầu ngày", from the day after the current end date up to 31 days after it.
    * **Changing the end date** keeps the picked start if it still fits; otherwise the start moves with the end, so the break keeps its length (`setEndDateOnState`).
* **Off, or on with no date picked:** the next Chronicle starts the day after, as now.
* **At rollover** (`applyChronicleRollover`):
    * The next Chronicle starts on the picked date and runs one month as usual (`defaultChronicle`).
    * The picked date only applies to the Chronicle it was picked after, so every break is chosen on purpose. The toggle stays on.
    * If the app wasn't opened for a while, the empty-period skipping only starts after the break.
* **During a break,** moderators can still move the start date in the Chronicle card: from tomorrow, up to 31 days after the last end date. The end date moves with it, keeping one month, unless a moderator set an end date that still comes after the new start (kept).
    * The "Start the next Chronicle later" option is hidden during a break, and refused if sent anyway (`chronicle.error.duringBreak`): a start date is only ever set one Chronicle ahead, so never for the one after the upcoming Chronicle. It comes back once that Chronicle starts.
* **Break days** are worked out, never stored: the days after the newest result's `endDate` and before `chronicle.startDate` (`breakRanges(state)`). Older breaks come from `prizeHistory` the same way.

#### During a break

| | During a break |
| --- | --- |
| Quests tab | Closed: greyed in the navigation with "Opens on {date}" / "Mở vào {date}". No Yesterday view either, so the last day's quests must be logged by midnight. |
| Gold and XP | Frozen: no quests, Gold Interest, MVP days or level-ups. |
| Streaks | Frozen: every break day keeps every streak, like a Freeze but without spending one. They go on from Day 1. |
| Daily ticket | Can be claimed, with 0 XP. |
| Hearts | Can be sent: the partner gets the Normal Ticket, the sender 0 XP. |
| Wheel of Fortune | Closed ("Opens on {date}"); tickets wait. |
| Lucky Quest | None. |
| Results and rewards | The finished Chronicle's results pop-up, the winner's prize and the avatar reward work as usual. |
| Skills, Wardrobe, History | Open. |
| Notifications | No 9 PM reminders; the Day 1 reminder comes on the start date as usual. |

* **Ops refuse** quests and spins on a break day: `break.error.closed` ("The new Chronicle hasn't started yet." / "Mùa mới chưa bắt đầu.").
* **Daily ticket and heart XP** are skipped on break days (`DAILY_TICKET_XP`, `HEART_SENT_XP` only inside a Chronicle).

#### The Break card

* It replaces the Today card on Home: "Chronicle {n} starts in" / "Mùa {n} bắt đầu sau" with a live countdown to local midnight of the start date ("2 days 14:03:22" / "2 ngày 14:03:22").
* Under it: Hero Pairs with both players' records and a "Play" button, and "See previous Chronicle results". No daily ticket button here (it's still on the wheel's card); hearts stay on the character cards.
* **Text:** "Break time: gold, XP and streaks are paused. Quests and the wheel open on {date}. Play a mini-game while you're waiting!" / "Đang nghỉ giữa Mùa: vàng, EXP và chuỗi được tạm dừng. Nhiệm vụ và vòng quay mở lại vào {date}. Chơi trò chơi nhỏ trong lúc chờ nhé!"
* The cabin scene stays as it is (no new art needed).

#### Hero Pairs (Ghép cặp anh hùng): the minigame

* **Only during a break,** from the Break card.
* **Play:** 16 face-down cards (4 × 4) hide 8 pairs of heroes: the game's own avatars, unlocked or not, so it also shows off the Chronicle rewards. Flip two: a pair stays face up, two different heroes turn back after 0.8 s. Match all 8 to finish.
* **Each game picks its 8 heroes** from all 36 avatars (both characters, defaults included; Ranger and Courier count once per character, since their art differs), with 8 different main outfit colours (`mainColour` groups the palette into 9 families: brown, red, white, green, blue, purple, yellow, orange, pink), so pairs differ by more than small details (`heroDeck`).
* **Score:** a timer and a move count. The end screen shows the time, the moves and your best.
* **Best times:** `game.heroPairs: Record<CharacterId, { bestMs: number; moves: number; at: number }>`. Saved only when beaten (`saveHeroPairsOnState`). Shown for both players on the Break card ("Best: Anh 0:42 · Em 0:38"); a new best plays a short fanfare.
* **No rewards:** gold, XP and tickets are frozen during the break, so it's for fun and bragging rights.
* **Shuffled on the phone** before the game (`Math.random`). Ops never roll dice, and only the finished score is saved.
* **A card component of its own** (`MatchCard`, pixel card back), built so v1.11.0's reward cards can reuse it; no flip animation with reduced motion; existing chiptune sounds.
* **New game ("Play again", or closing):** every card turns face down first, and the new heroes go on only after the flip (`CARD_FLIP_MS`), so the next game's heroes are never seen. Cards can't be tapped meanwhile.
* **Demo:** Settings → "Try a break" (demo only) puts the demo into a 3-day break; during it, "End the break now" starts the new Chronicle today, to check the way back.

---

### 5. ✅ Release Checklist

* **Tests:** `tests/v1_10_0.test.mjs`. Not `v1100`: `npm test -- v110` matches file names by substring and would also run it. It covers:
    * **Christmas:** `christmas` in `THEMES` and the reward pick, `toymaker` / `snowfairy` in `AVATARS` and the avatar reward, saved and loaded.
    * **Trial:** both carols (bar counts, all notes in C, sleigh bells, the usual tempo), the random pick and the trial's music; active only from 16/12 to 25/12; available but never owned (the reward pick unchanged); avatars put on once for both players and recorded; free changes; the switch back from 26/12 for unowned items only; an avatar claimed on 26/12 kept; nothing happens if the app wasn't opened.
    * **The option:** off by default, the date range (end + 1 to end + 31), rollover to the picked date, clearing it afterwards, the empty-period skipping after a break, moving the date during a break.
    * **Break days:** worked out from the history, older breaks included.
    * **Frozen:** quests and spins refused on a break day; streaks kept without spending Freezes; no interest, MVP days or Freezes; 0 XP for the daily ticket and the heart; no Lucky Quest.
    * **Hero Pairs:** best time saved only when beaten, per player.
    * **Save and load:** the two settings and `game.heroPairs` (malformed data dropped).
* **Docs:** AGENT_GUIDE (theme and avatar lists, trials, breaks, Hero Pairs) and README (themes, breaks).
* **Look:** the theme scene and chart colors (validator), and both avatars checked on all five themes, with normal and low graphics.
* **Release:** CHANGELOG, `package.json` version, a What's New entry in `patchNotes.ts` (EN + VI, short and gamer-friendly; it leaves out the Christmas music and Hero Pairs, kept as surprises for players to find), and ROADMAP statuses (Christmas theme, avatars and trial, break between Chronicles and Hero Pairs → Done (v1.10.0)).
* **Release** planned for 2026-12-09 (the first day allowed).

---

### 6. ✅ Decisions (confirmed 2026-12-03)

1. **The last day's late entries:** the Quests tab is closed from the first break day, so quests from the Chronicle's last day can't be logged late the next morning. They must be logged by midnight, and the results are final at rollover.
2. **Longest break:** 31 days after the end date, so a typo can't pause the game for a year.
3. **Moving the start date during a break:** moderators can, from tomorrow up to that limit.
4. **Hero Pairs:** no rewards (everything is frozen), best times only, and only during a break.
