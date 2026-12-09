import { bossMessage, freshBossWin, partnerOf, type HouseholdData } from './_lib/reminders.js';
import { devicesOf, firebaseAdmin, json, sendToDevice } from './_lib/server.js';

/**
 * POST /api/boss (v1.11): this player's household just beat its weekly boss (saved in the household by the app); tell
 * their partner's devices to flip their reward cards. Modelled on /api/heart: authenticated with the player's Firebase
 * ID token; only a fresh win actually stored in the household (`game.raids`) is announced, and each boss week only once,
 * so this can't be used to spam the partner. The partner is the other account in `memberIds`.
 */
export async function POST(request: Request): Promise<Response> {
  const token = request.headers.get('authorization')?.match(/^Bearer (.+)$/)?.[1];
  if (!token) return json({ error: 'unauthenticated' }, 401);
  const { auth, db } = firebaseAdmin();
  let uid: string;
  try {
    uid = (await auth.verifyIdToken(token)).uid;
  } catch {
    return json({ error: 'unauthenticated' }, 401);
  }

  const householdId = (await db.doc(`users/${uid}`).get()).get('householdId');
  if (typeof householdId !== 'string') return json({ error: 'no household' }, 404);
  const household = (await db.doc(`households/${householdId}`).get()).data() as HouseholdData | undefined;
  const me = household?.members?.[uid];
  if (!household || !me || !household.memberIds?.includes(uid)) return json({ error: 'not a member' }, 403);
  const partnerUid = partnerOf(household, uid);
  const win = freshBossWin(household, Date.now());
  if (!partnerUid || !win) return json({ sent: 0 });

  // Claim the boss week for notifying, so a retry or a second call never announces it twice.
  const partnerRef = db.doc(`users/${partnerUid}`);
  const claimed = await db.runTransaction(async (tx) => {
    const snapshot = await tx.get(partnerRef);
    if (!snapshot.exists || snapshot.get('push.lastBoss') === win.week) return null;
    tx.update(partnerRef, { 'push.lastBoss': win.week });
    return devicesOf(snapshot.data());
  });
  if (!claimed) return json({ sent: 0 });

  const results = await Promise.all(
    Object.entries(claimed).map(([deviceId, device]) =>
      sendToDevice(db, partnerUid, deviceId, device, bossMessage(device.language, win.boss), 60 * 60 * 24),
    ),
  );
  return json({ sent: results.filter(Boolean).length });
}
