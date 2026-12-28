import './setup';
import { onCall, HttpsError, type CallableRequest } from 'firebase-functions/v2/https';
import { getFirestore } from 'firebase-admin/firestore';
import { canAccessBoard, canManageBoard, canUseApp, type BoardDoc } from '@sabeel/shared';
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

/** The comment's card, its board, and the caller, who must be able to open that board. */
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

/** How many cards one call takes: more than a board's screen selects. */
const CARDS_MAX = 500;

/**
 * Delete cards for good, all of them or none: the owners of every board they
 * are on, and admins. Each card is one change, as it is when cards are moved or
 * archived together. `onCardDeleted` clears what was under each.
 */
export const deleteCards = onCall(
  { secrets: [sentryDsn] },
  guarded(async (request: CallableRequest<{ cardIds?: unknown }>) => {
    if (!request.auth) throw new HttpsError('unauthenticated', 'Sign in first.');
    const actor = actorOf(request.auth);
    if (!canUseApp(actor)) throw new HttpsError('permission-denied', 'Your account is not active.');
    const ids = request.data?.cardIds;
    if (!Array.isArray(ids) || ids.length === 0 || ids.length > CARDS_MAX) {
      throw new HttpsError('invalid-argument', `Give 1 to ${CARDS_MAX} cards.`);
    }
    const db = getFirestore();
    const refs = [...new Set(ids.map((id) => requireId(id, 'cardId')))].map((id) => db.doc(`cards/${id}`));
    // Read in the transaction, so two callers cannot both count one card. One
    // already gone is what was asked for.
    const perBoard = await db.runTransaction(async (tx) => {
      const cards = (await tx.getAll(...refs)).filter((card) => card.exists);
      const counts = new Map<string, number>();
      for (const card of cards) {
        const boardId = card.get('boardId') as string;
        counts.set(boardId, (counts.get(boardId) ?? 0) + 1);
      }
      if (counts.size === 0) return counts;
      for (const board of await tx.getAll(...[...counts.keys()].map((id) => db.doc(`boards/${id}`)))) {
        if (!board.exists || !canManageBoard(actor, board.data() as BoardDoc)) {
          throw new HttpsError('permission-denied', 'Only a board owner can delete a card for good.');
        }
      }
      for (const card of cards) tx.delete(card.ref);
      return counts;
    });
    for (const [boardId, count] of perBoard) await recordStat(boardId, Date.now(), {}, actor.uid, undefined, count);
    return { ok: true, deleted: [...perBoard.values()].reduce((a, b) => a + b, 0) };
  }),
);
