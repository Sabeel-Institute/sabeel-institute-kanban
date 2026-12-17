import './setup';
import { onDocumentWritten } from 'firebase-functions/v2/firestore';
import { getFirestore } from 'firebase-admin/firestore';
import { guardedEvent, sentryDsn } from './sentry';

/**
 * A device is registered to one account: the one that registered it last.
 *
 * Sign-out removes the registration itself, but waits for that only briefly
 * (`UNREGISTER_WAIT_MS`, app/src/session.ts): a delete the server has not
 * acknowledged by then goes with the credential. The row left behind holds a
 * live token, so the send path never prunes it, and the next person to use the
 * phone would get the previous one's notifications.
 *
 * `pushDevices/{token}` remembers whose a device is, because the rows cannot
 * be asked: a token is a row's id, and Firestore cannot look an id up across
 * every user's subcollection. Server-only, by the catch-all in firestore.rules.
 *
 * The newest row is kept, not the one this call is about: two registrations
 * close together are handled in either order, and both must keep the same one.
 * Newest by `updateTime`, which is Firestore's, not the client's `updatedAt`.
 */
export async function keepNewestRegistration(uid: string, token: string): Promise<void> {
  const db = getFirestore();
  const rowOf = (owner: string) => db.doc(`users/${owner}/pushTokens/${token}`);
  const device = db.doc(`pushDevices/${token}`);
  await db.runTransaction(async (tx) => {
    const [row, held] = await tx.getAll(rowOf(uid), device);
    const owner = held.data()?.uid as string | undefined;
    if (!row.exists) {
      if (owner === uid) tx.delete(device);
      return;
    }
    if (owner === uid) return;
    if (owner) {
      const other = await tx.get(rowOf(owner));
      if (other.exists && other.updateTime!.toMillis() > row.updateTime!.toMillis()) {
        tx.delete(row.ref);
        return;
      }
      tx.delete(other.ref);
    }
    tx.set(device, { uid });
  });
}

/**
 * On every write: the app writes its row again at each launch, so a leftover
 * that one failed call missed is cleared by the next. Retried, because the
 * cost of a miss is somebody else's notifications.
 */
export const onPushTokenWritten = onDocumentWritten(
  { document: 'users/{uid}/pushTokens/{token}', secrets: [sentryDsn], retry: true },
  guardedEvent((event) => keepNewestRegistration(event.params.uid, event.params.token)),
);
