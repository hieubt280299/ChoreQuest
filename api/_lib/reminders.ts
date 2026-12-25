// Pure planning for push notifications: who gets what, and when. Server code only (Vercel functions), kept free of
// app imports so each function bundles on its own; tested in tests/v180.test.mjs.

export type CharacterId = 'husband' | 'wife';
export type Language = 'en' | 'vi';

/** The parts of `households/{id}` the notifications read. */
export interface HouseholdData {
  /** Accounts in the household. firestore.rules only ever lets an account add itself here, unlike `members` contents. */
  memberIds: string[];
  members: Record<string, { uid: string; characterId: CharacterId }>;
  chronicle: { id: number; startDate: string; endDate: string };
  /** The break option (v1.10): the start date a moderator picked for the chronicle after `after`. */
  settings?: { chooseNextStart?: boolean; nextChronicleStart?: { after: number; date: string } };
  game: {
    characters: Record<CharacterId, { customName?: string }>;
    logs?: { date: string; completedBy: CharacterId | 'both' }[];
    hearts?: { id: string; from: CharacterId; to: CharacterId; date: string; timestamp: number }[];
    /** Boss weeks (v1.11), newest first. */
    raids?: { week: string; boss?: BossId; result?: { outcome: string; at?: number } }[];
  };
}

export type BossId = 'golem' | 'dragon' | 'twins' | 'ogre' | 'goblin';

/** One subscribed device, as saved by the app under `users/{uid}.push.devices.{deviceId}` (src/utils/push.ts). */
export interface PushDevice {
  endpoint: string;
  keys: { p256dh: string; auth: string };
  timeZone: string;
  language: Language;
  /** What was last sent to this device: the local date of the evening reminder, the chronicle id of its Day 1. */
  sent?: { evening?: string; newChronicle?: string };
}

/**
 * Browsers' push services: Chrome, Samsung Internet and Opera use Google's (FCM), Firefox Mozilla's, Safari Apple's
 * and Edge Windows' (WNS). The app only ever saves a subscription the browser gave it, which points at one of them;
 * anything else in `users/{uid}.push.devices` was written by hand, and the server never contacts it.
 */
const PUSH_HOSTS = [/^fcm\.googleapis\.com$/, /\.push\.services\.mozilla\.com$/, /\.push\.apple\.com$/, /\.notify\.windows\.com$/];

/** Whether an endpoint is a browser push service the server may send to (HTTPS on the default port, known host). */
export function isPushEndpoint(endpoint: unknown): boolean {
  if (typeof endpoint !== 'string') return false;
  try {
    const url = new URL(endpoint);
    return (
      url.protocol === 'https:' && url.port === '' && !url.username && !url.password && PUSH_HOSTS.some((host) => host.test(url.hostname))
    );
  } catch {
    return false;
  }
}

/**
 * A player's devices with each push subscription once: if the app's data was cleared, the same browser can be saved
 * again under a new device id, and it should still get one notification, not two.
 */
export function distinctDevices(devices: Record<string, PushDevice>): Record<string, PushDevice> {
  const seen = new Set<string>();
  return Object.fromEntries(
    Object.entries(devices).filter(([, device]) => {
      if (!device?.endpoint || seen.has(device.endpoint)) return false;
      seen.add(device.endpoint);
      return true;
    }),
  );
}

export type ReminderKind = 'evening' | 'newChronicle';

/** Local hours the reminders go out: the new Chronicle in the morning, quests at 9 PM. */
export const MORNING_HOUR = 8;
export const EVENING_HOUR = 21;
/** A heart is only announced while it's fresh (the app asks right after sending it). */
export const HEART_FRESH_MS = 10 * 60 * 1000;
/**
 * A boss win is announced only this long after the winning quest: a phone that records it later (a quest a v1.10 phone
 * saved) still tells the partner the same day.
 */
export const BOSS_FRESH_MS = 24 * 60 * 60 * 1000;

const FALLBACK_TIME_ZONE = 'Asia/Ho_Chi_Minh';

/** Local date (`YYYY-MM-DD`) and hour (0-23) at `now` in a time zone (Vietnam's when it's unknown). */
export function localClock(now: Date, timeZone: string): { date: string; hour: number } {
  const format = (zone: string) =>
    new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23' });
  let formatter: Intl.DateTimeFormat;
  try {
    formatter = format(timeZone);
  } catch {
    formatter = format(FALLBACK_TIME_ZONE);
  }
  const parts = Object.fromEntries(formatter.formatToParts(now).map((part) => [part.type, part.value]));
  return { date: `${parts.year}-${parts.month}-${parts.day}`, hour: Number(parts.hour) % 24 };
}

export function addDays(date: string, days: number): string {
  const [year, month, day] = date.split('-').map(Number);
  const next = new Date(Date.UTC(year, month - 1, day + days));
  return next.toISOString().slice(0, 10);
}

/** A break lasts at most this many days after a chronicle ends (as in the app, src/utils/chronicleBreak.ts). */
export const MAX_BREAK_DAYS = 31;

/**
 * The day the chronicle after the stored one starts: the day after it ends, or the date a moderator picked for it
 * (v1.10 breaks) while the option is on and the date fits.
 */
export function nextChronicleStart(household: Pick<HouseholdData, 'chronicle' | 'settings'>): string {
  const { chronicle, settings } = household;
  const dayAfter = addDays(chronicle.endDate, 1);
  const picked = settings?.chooseNextStart ? settings.nextChronicleStart : undefined;
  // The same check as the app (`isDateKey`): a malformed date is ignored there, so it must be here too.
  if (!picked || picked.after !== chronicle.id || typeof picked.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(picked.date)) return dayAfter;
  return picked.date >= dayAfter && picked.date <= addDays(chronicle.endDate, MAX_BREAK_DAYS) ? picked.date : dayAfter;
}

/**
 * The id of the chronicle that starts on `date`, or null if none does. The next one starts on `nextStart` (the day
 * after the end, unless a break was picked).
 */
export function chronicleStartingOn(chronicle: HouseholdData['chronicle'], date: string, nextStart = addDays(chronicle.endDate, 1)): number | null {
  if (date === chronicle.startDate) return chronicle.id;
  if (date === nextStart) return chronicle.id + 1;
  return null;
}

/**
 * Whether `date` is a break day: before the stored chronicle starts (it was already rolled over into a later start), or
 * after it ends and before the picked start of the next one (not rolled over yet, since nobody opened the app).
 */
export function onBreakOn(household: Pick<HouseholdData, 'chronicle' | 'settings'>, date: string): boolean {
  const { chronicle } = household;
  return date < chronicle.startDate || (date > chronicle.endDate && date < nextChronicleStart(household));
}

/** Whether the character completed (alone or together) any quest on `date`. */
export function didQuestOn(household: HouseholdData, characterId: CharacterId, date: string): boolean {
  return (household.game.logs ?? []).some((log) => log.date === date && (log.completedBy === characterId || log.completedBy === 'both'));
}

/**
 * The reminder due for a player's device at this local time, with the key that marks it sent: the new Chronicle on
 * its Day 1 (morning), or quests at 9 PM when they've done none today (never during a break). Null when nothing is due
 * or it was sent.
 */
export function dueReminder(
  household: HouseholdData,
  characterId: CharacterId,
  device: Pick<PushDevice, 'sent'>,
  clock: { date: string; hour: number },
): { kind: ReminderKind; key: string } | null {
  if (clock.hour === MORNING_HOUR) {
    const id = chronicleStartingOn(household.chronicle, clock.date, nextChronicleStart(household));
    const key = id === null ? null : String(id);
    if (key && device.sent?.newChronicle !== key) return { kind: 'newChronicle', key };
  }
  // No quest reminders during a break: quests are closed then.
  if (
    clock.hour === EVENING_HOUR &&
    device.sent?.evening !== clock.date &&
    !onBreakOn(household, clock.date) &&
    !didQuestOn(household, characterId, clock.date)
  ) {
    return { kind: 'evening', key: clock.date };
  }
  return null;
}

/**
 * The partner of `uid` in a household, taken from `memberIds` (where the rules only let an account add itself), or null
 * if `uid` isn't a member or has no partner yet. The `uid` written inside a member entry is never trusted.
 */
export function partnerOf(household: Pick<HouseholdData, 'memberIds'>, uid: string): string | null {
  const ids = Array.isArray(household.memberIds) ? household.memberIds : [];
  if (!ids.includes(uid)) return null;
  return ids.find((id) => typeof id === 'string' && id !== uid) ?? null;
}

/** The heart this player just sent, if it's still fresh enough to announce. */
export function freshHeart(household: HouseholdData, from: CharacterId, now: number) {
  const latest = (household.game.hearts ?? [])
    .filter((heart) => heart.from === from)
    .sort((a, b) => b.timestamp - a.timestamp)[0];
  return latest && now - latest.timestamp <= HEART_FRESH_MS ? latest : null;
}

/**
 * The household's newest boss, if it was beaten recently enough to announce. The win carries the phone's own time: a clock
 * that runs fast (a win "in the future") still counts, as each boss week is announced only once anyway.
 */
export function freshBossWin(household: HouseholdData, now: number) {
  const latest = (household.game.raids ?? []).find((raid) => !!raid.boss);
  const at = latest?.result?.outcome === 'won' ? latest.result.at : undefined;
  return latest?.boss && typeof at === 'number' && now - at <= BOSS_FRESH_MS ? { week: latest.week, boss: latest.boss } : null;
}

/**
 * Notification text: short, warm and written like a friend would say it, so a glance at the lock screen makes the
 * player want to jump in. No rules or numbers here (tickets, gold amounts): the app shows those.
 */
const TEXT = {
  en: {
    husband: 'Your husband',
    wife: 'Your wife',
    heartTitle: '{name} sent you a heart 💖',
    heartBody: 'Send one back and make their day!',
    eveningTitle: 'Your quests miss you ⚔️',
    eveningBody: 'Still time to earn gold and keep your streaks alive!',
    newChronicleTitle: 'A new Chronicle begins! 🏆',
    newChronicleBody: 'Fresh start for you both. Who’ll win this time?',
    bossTitle: '{boss} is down! ⚔️',
    bossBody: 'Flip your reward cards.',
    bosses: { golem: 'Snow Golem', dragon: 'Dust Dragon', twins: 'Mold Slime Twins', ogre: 'Hungry Ogre', goblin: 'Clutter Goblin' },
  },
  vi: {
    husband: 'Chồng',
    wife: 'Vợ',
    heartTitle: '{name} vừa gửi tim cho bạn 💖',
    heartBody: 'Gửi lại một tim cho người ấy vui nhé!',
    eveningTitle: 'Nhiệm vụ đang chờ bạn ⚔️',
    eveningBody: 'Bạn vẫn còn kịp kiếm vàng và giữ chuỗi đó!',
    newChronicleTitle: 'Mùa mới bắt đầu rồi! 🏆',
    newChronicleBody: 'Hai bạn lại cùng về vạch xuất phát. Mùa này ai thắng đây?',
    bossTitle: '{boss} đã gục! ⚔️',
    bossBody: 'Bạn vào lật thẻ thưởng nhé.',
    bosses: { golem: 'Người tuyết', dragon: 'Rồng bụi', twins: 'Song sinh nấm mốc', ogre: 'Yêu tinh đói bụng', goblin: 'Yêu tinh bừa bộn' },
  },
} as const;

export interface PushMessage {
  title: string;
  body: string;
  /** Replaces an older notification of the same kind instead of stacking. */
  tag: string;
  url: string;
}

const lang = (language: string): Language => (language === 'en' ? 'en' : 'vi');

export function heartMessage(language: string, household: HouseholdData, from: CharacterId): PushMessage {
  const text = TEXT[lang(language)];
  const name = household.game.characters[from]?.customName || text[from];
  return { title: text.heartTitle.replace('{name}', name), body: text.heartBody, tag: 'heart', url: '/' };
}

/** "{boss} is down! Flip your reward cards." (v1.11). */
export function bossMessage(language: string, boss: BossId): PushMessage {
  const text = TEXT[lang(language)];
  return { title: text.bossTitle.replace('{boss}', text.bosses[boss] ?? boss), body: text.bossBody, tag: 'boss', url: '/' };
}

export function reminderMessage(language: string, kind: ReminderKind): PushMessage {
  const text = TEXT[lang(language)];
  return kind === 'evening'
    ? { title: text.eveningTitle, body: text.eveningBody, tag: 'evening', url: '/' }
    : { title: text.newChronicleTitle, body: text.newChronicleBody, tag: 'new-chronicle', url: '/' };
}
