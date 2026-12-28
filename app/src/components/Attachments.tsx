import { uploadAttachment, useAttachments } from '../attachments';
import { useAction } from '../useAction';
import type { SessionUser } from '../session';
import { Body, Card as Panel, Heading, Hint, IconAction, LoadError, Spinner } from './ui';
import { AttachmentRow } from './AttachmentRow';
import { useFilePick } from './useFilePick';

/**
 * Files on a card, those added to its comments among them: one list says what
 * the card holds, and its count is the paperclip's on the board.
 */
export function Attachments({
  cardId,
  user,
}: {
  cardId: string;
  user: SessionUser;
}) {
  const list = useAttachments(cardId);
  const { run, busy, error } = useAction('attachments');
  const { pick, sheets } = useFilePick({
    run,
    label: 'uploadAttachment',
    confirmLabel: 'Upload',
    onPicked: (picked, untimed) => uploadAttachment({ cardId, picked, user, untimed }),
  });

  const items = list.data ?? [];

  return (
    <>
      <Heading
        action={
          pick ? (
            <IconAction icon="attach-file" label="Attach a file" onPress={pick} disabled={busy} />
          ) : null
        }
      >
        Attachments{items.length > 0 ? ` (${items.length})` : ''}
      </Heading>

      <Panel>
        {/* Body, not Hint: this is a failure the reader has to act on, and
            Hint is the muted style reserved for small supporting copy. Same
            shape Comments and CardScreen use for an action error. */}
        {error ? <Body>{error}</Body> : null}

        {list.status === 'loading' ? <Spinner label="Loading files…" /> : null}
        {list.status === 'error' ? <LoadError what="the files" code={list.error} /> : null}

        {list.status === 'ready' && items.length === 0 ? (
          <Hint>
            {pick ? 'No files yet.' : 'No files yet. Adding one needs a newer version of the app.'}
          </Hint>
        ) : null}

        {items.map((a) => (
          <AttachmentRow key={a.id} attachment={a} cardId={cardId} run={run} busy={busy} removable />
        ))}
      </Panel>

      {sheets}
    </>
  );
}
