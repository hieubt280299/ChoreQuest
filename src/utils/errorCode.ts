/** The `code` of a Firebase error (Auth: "auth/…", Firestore: "permission-denied"…), or "" for anything else. */
export function errorCode(err: unknown): string {
  return err && typeof err === 'object' && 'code' in err ? String((err as { code: unknown }).code) : '';
}
