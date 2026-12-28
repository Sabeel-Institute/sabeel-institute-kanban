import './setup';
import { onCall, HttpsError, type CallableRequest } from 'firebase-functions/v2/https';
import { getFirestore } from 'firebase-admin/firestore';
import { canAccessBoard, canManageBoard, type BoardDoc } from '@sabeel/shared';
import { actorOf } from './actor';
import { applyDeleteAttachment } from './attachments';
import { guarded, sentryDsn } from './sentry';
import { recordStat } from './stats';

/**
 * Deleting a comment or a card, for good.
 *
 * Callables because the server must know WHO: a delete event does not say, and
 * a deletion is that person's work in Stats. Who may is `firestore.rules`' own
 * answer, which still allows the direct delete an older app makes: that one
 * works and is counted for nobody.
 */
const SAFE_ID = /^[A-Za-z0-9_-]{1,128}$/;

function requireId(value: unknown, name: string): string {
  if (typeof value !== 'string' || !SAFE_ID.test(value)) {
    throw new HttpsError('invalid-argument', `A valid ${name} is required.`);
  }
  return value;
}

/** The card, its board, and the caller, who must be able to open that board. */
async function onCard(request: CallableRequest<{ cardId?: unknown }>) {
  if (!request.auth) throw new HttpsError('unauthenticated', 'Sign in first.');
  const card = getFirestore().doc(`cards/${requireId(request.data?.cardId, 'cardId')}`);
  const boardId = (await card.get()).get('boardId') as string | undefined;
  if (!boardId) throw new HttpsError('not-found', 'No such card.');
  const board = (await getFirestore().doc(`boards/${boardId}`).get()).data() as BoardDoc | undefined;
  const actor = actorOf(request.auth);
  if (!board || !canAccessBoard(actor, board)) {
    throw new HttpsError('permission-denied', 'You are not on this board.');
  }
  return { card, boardId, actor, owner: canManageBoard(actor, board) };
}

/** Delete a comment and its files: its author, a board owner or an admin. */
export const deleteComment = onCall(
  { secrets: [sentryDsn] },
  guarded(async (request: CallableRequest<{ cardId?: unknown; commentId?: unknown }>) => {
    const { card, boardId, actor, owner } = await onCard(request);
    const comment = card.collection('comments').doc(requireId(request.data?.commentId, 'commentId'));
    const authorUid = (await comment.get()).get('authorUid') as string | undefined;
    if (authorUid === undefined) return { ok: true, deleted: false };
    if (authorUid !== actor.uid && !owner) {
      throw new HttpsError('permission-denied', "Only a board owner can delete someone else's comment.");
    }

    // The files first, so a failure leaves the comment to delete again.
    const files = await card.collection('attachments').where('commentId', '==', comment.id).get();
    for (const file of files.docs) await applyDeleteAttachment(card.id, file.id, actor.uid);
    // The delete's own precondition decides which of two callers counts.
    const deleted = await getFirestore().runTransaction(async (tx) => {
      if (!(await tx.get(comment)).exists) return false;
      tx.delete(comment);
      return true;
    });
    if (deleted) await recordStat(boardId, Date.now(), {}, actor.uid);
    return { ok: true, deleted };
  }),
);

/** Delete a card for good: the board's owners and admins. `onCardDeleted` clears what was under it. */
export const deleteCard = onCall(
  { secrets: [sentryDsn] },
  guarded(async (request: CallableRequest<{ cardId?: unknown }>) => {
    const { card, boardId, actor, owner } = await onCard(request);
    if (!owner) throw new HttpsError('permission-denied', 'Only a board owner can delete a card for good.');
    const deleted = await getFirestore().runTransaction(async (tx) => {
      if (!(await tx.get(card)).exists) return false;
      tx.delete(card);
      return true;
    });
    if (deleted) await recordStat(boardId, Date.now(), {}, actor.uid);
    return { ok: true, deleted };
  }),
);
