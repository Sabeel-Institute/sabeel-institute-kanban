import './setup';
import { onDocumentWritten } from 'firebase-functions/v2/firestore';
import { logger } from 'firebase-functions/v2';
import { guardedEvent, sentryDsn } from './sentry';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import { agentAttribution } from './agentActivity';
import { recordStat } from './stats';

/**
 * Keeps `commentCount` on the card in step with its comments subcollection.
 *
 * The count is denormalised because the card face shows it, and counting a
 * subcollection per card would be a query per card per render. A trigger keeps
 * it honest without the client ever being trusted to maintain it — a client that
 * could write the count could also lie about it, and rules have no way to check.
 *
 * `FieldValue.increment` rather than a read-modify-write: two comments posted at
 * the same moment must both be counted, and increment is atomic on the server.
 */
export const onCommentWritten = onDocumentWritten(
  {
    document: 'cards/{cardId}/comments/{commentId}',
    secrets: [sentryDsn],
  },
  guardedEvent(async (event) => {
    const before = event.data?.before;
    const after = event.data?.after;

    const created = !before?.exists && after?.exists;
    const deleted = before?.exists && !after?.exists;
    const { cardId } = event.params;
    const cardRef = getFirestore().doc(`cards/${cardId}`);
    if (!created && !deleted) {
      // An edit changes nothing on the card, but it is somebody's work, and only
      // the author may edit. The server's own writes (the author's stored name)
      // leave `editedAt` alone.
      const edited = after?.data();
      const was = before?.data();
      if (edited?.editedAt === undefined || edited.editedAt === was?.editedAt) return;
      const card = await cardRef.get();
      const { via } = agentAttribution(
        { updatedAt: was?.editedAt, agentAt: was?.agentAt },
        { updatedAt: edited.editedAt, agentAt: edited.agentAt },
      );
      await recordStat((card.get('boardId') as string | undefined) ?? '', Date.now(), {}, edited.authorUid as string, via);
      return;
    }

    try {
      await cardRef.update({
        commentCount: FieldValue.increment(created ? 1 : -1),
        // A comment IS activity on the card, and `updatedAt` never sees it —
        // that field is written by the client on a card EDIT, and posting a
        // comment edits no field of the card. Without this, Search's
        // newest-first order would leave a card with ten new comments exactly
        // where it was. See `lastActivityOf` in @sabeel/shared.
        //
        // Deliberately on a deletion too: the conversation changed either way,
        // and unlike the `comments` counter below there is nothing to
        // double-count. What it does NOT see is an EDIT to a comment, which
        // returns above before reaching here.
        lastActivityAt: Date.now(),
      });
    } catch (e) {
      // The card may have been deleted along with its comments, in which case
      // there is nothing to keep in step and this is not an error worth alerting on.
      logger.debug('commentCount update skipped', { cardId, error: String(e) });
    }

    // Usage counters. Only a NEW comment counts here: a deletion is not negative
    // activity, and the event does not say who deleted. The `deleteComment`
    // callable knows, and counts it as that person's change.
    if (!created) return;

    // The board is not in this trigger's path — comments live under the card —
    // so it costs one read. At this volume that is cheaper and far clearer than
    // denormalising `boardId` onto every comment for a counter's benefit.
    const comment = after!.data()!;
    const card = await cardRef.get();
    await recordStat(
      (card.data()?.boardId as string) ?? '',
      // SERVER time, not the comment's own `createdAt`.
      //
      // A comment's `createdAt` is client-supplied and pinned nowhere — the
      // create rule lists it in `hasOnly` and never constrains its value — so a
      // client can write any number at all. Bucketing on it would let a caller
      // place a count on an arbitrary day, and worse, address an arbitrary month
      // document: `stats/{board}/months/9999-12` and as many more as it liked.
      // (The CARD rules bound their own stamps to "not in the future"; nothing
      // of the sort applies down here, and server time makes it moot anyway.)
      // Server time also matches every other counter (`onCardWritten`, both
      // attachment paths, the delete cascade), and differs from the comment's
      // own timestamp by milliseconds in the normal case.
      Date.now(),
      { comments: 1 },
      (comment.authorUid as string) ?? '',
      comment.via as 'agent' | undefined,
    );
  }),
);
