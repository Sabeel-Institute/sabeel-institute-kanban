import { useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { COMMENT_BODY_MAX, mentionsAll, storedLength, type MentionCandidate } from '@sabeel/shared';
import {
  addComment,
  deleteComment,
  editComment,
  newCommentId,
  useComments,
  type Comment,
} from '../comments';
import { removeAttachment, useAttachments, type Attachment } from '../attachments';
import { confirmAction } from '../confirm';
import type { SessionUser } from '../session';
import type { BoardMemberProfile } from '../boards';
import {
  Body,
  Button,
  Hint,
  LoadError,
  Card as Panel,
  IconAction,
  Row,
  Spinner,
} from './ui';
import { RichText } from '@sabeel-institute/app-kit/rich-text/ui';
import { ActivityActor } from './ActivityActor';
import { RichEditor } from '@sabeel-institute/app-kit/rich-text/ui';
import { space } from '../theme';
import { useAction } from '../useAction';
import { AttachmentRow } from './AttachmentRow';
import { useCommentFiles } from './useCommentFiles';
import type { TimedRun } from './useFilePick';

function when(ms: number): string {
  const diff = Date.now() - ms;
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  return new Date(ms).toISOString().slice(0, 10);
}

/**
 * Editing one comment, with the draft owned HERE.
 *
 * UNMOUNT-SCOPED — no dirty flag and no reseeding effect, deliberately. This
 * renders only while its row is the one being edited, so the lifecycle is the
 * reset and there is no server value that could arrive mid-edit to be clobbered
 * by. Do NOT "fix" this by copying `CardDescription`'s shape: that one needs a
 * dirty flag because its parent keeps it mounted and re-feeds it the server's
 * copy, which is not the situation here.
 *
 * `editing` stays in the parent, so "only one row at a time" is unchanged by
 * this component existing. The write is made here, with its own `busy` and
 * error, so a failure is said beside the text it left unsaved.
 */
function CommentEditor({
  cardId,
  comment,
  attachments,
  candidates,
  prioritiseUids,
  user,
  onDone,
}: {
  cardId: string;
  comment: Comment;
  attachments: readonly Attachment[];
  candidates: readonly MentionCandidate[];
  prioritiseUids?: readonly string[];
  user: SessionUser;
  onDone: () => void;
}) {
  const { run, busy, error } = useAction('comments');
  const files = useCommentFiles({ cardId, commentId: comment.id, attachments, user, run, busy });
  const [draft, setDraft] = useState(comment.body);
  // What the editor opens with: the comment, or, after a save whose files
  // failed, what was typed. Never `draft` itself, which changes on every
  // keystroke and would read as if the seam were controlled.
  const [seed, setSeed] = useState(comment.body);
  const [sending, setSending] = useState(false);

  const save = () => {
    setSeed(draft);
    setSending(true);
    void run(async (untimed) => {
      try {
        await files.upload(untimed);
        await editComment({
          cardId,
          commentId: comment.id,
          body: draft,
          hasFiles: files.count > 0,
          candidates,
          authorUid: comment.authorUid,
        });
        onDone();
      } finally {
        setSending(false);
      }
    });
  };

  return (
    <>
      {sending ? (
        <SendingText markdown={draft} />
      ) : (
        <RichEditor
          initialMarkdown={seed}
          onChangeMarkdown={setDraft}
          candidates={candidates}
          prioritiseUids={prioritiseUids}
          placeholder="Edit your comment — @ to mention someone"
          testID="comment-edit-editor"
          minHeight={72}
        />
      )}
      <CommentLimit draft={draft} verb="save" />
      <Row>
        <Button
          busy={busy}
          disabled={(draft.trim().length === 0 && files.count === 0) || busy || overLimit(draft)}
          label="Save"
          onPress={save}
        />
        <Button label="Cancel" variant="secondary" disabled={busy} onPress={onDone} />
        <AddFile files={files} busy={busy} />
      </Row>
      {error ? <Body>{error}</Body> : null}
      {files.view}
    </>
  );
}

/**
 * The words of a comment whose files are uploading, in place of its editor.
 * Sending can take a while on a phone's connection, and anything typed after
 * the press would be lost when the comment lands.
 */
function SendingText({ markdown }: { markdown: string }) {
  return markdown.trim() ? <RichText markdown={markdown} /> : null;
}

/** The paperclip of a comment being written. "Attach a file" is the card's. */
function AddFile({ files, busy }: { files: ReturnType<typeof useCommentFiles>; busy: boolean }) {
  return files.pick ? (
    <IconAction
      icon="attach-file"
      label="Add a file to this comment"
      disabled={busy}
      onPress={files.pick}
    />
  ) : null;
}

/** Whether a draft is past what the rules accept for a comment. */
function overLimit(draft: string): boolean {
  return storedLength(draft) > COMMENT_BODY_MAX;
}

/**
 * The comment's length, said only when it matters, as the description's is:
 * nothing under 90%, then what is left, then how far over, with the button
 * held. Without it the rules refused a long comment and the person was told
 * their access might have changed.
 */
function CommentLimit({ draft, verb }: { draft: string; verb: 'post' | 'save' }) {
  const length = storedLength(draft);
  if (length > COMMENT_BODY_MAX) {
    return (
      <Hint>
        {length - COMMENT_BODY_MAX} characters over the {COMMENT_BODY_MAX} limit — shorten it to{' '}
        {verb}.
      </Hint>
    );
  }
  return length > COMMENT_BODY_MAX * 0.9 ? <Hint>{COMMENT_BODY_MAX - length} characters left.</Hint> : null;
}

/**
 * The comment box, owning its draft and its remount key.
 *
 * Both belong together and neither belongs to the list. With `draft` in
 * `Comments`, typing a comment re-rendered every comment above it plus their
 * markdown — measured at 21.1 ms/char on a card with 25 comments against 4.8 on
 * a card with none, a 4.4x penalty for the crime of having a busy card.
 * `scripts/typing-perf-e2e.mjs` holds that ratio near 1 from here on.
 */
function CommentComposer({
  cardId,
  attachments,
  candidates,
  prioritiseUids,
  user,
}: {
  cardId: string;
  attachments: readonly Attachment[];
  candidates: readonly MentionCandidate[];
  prioritiseUids?: readonly string[];
  user: SessionUser;
}) {
  const { run, busy, error } = useAction('comments');
  const [draft, setDraft] = useState('');
  // The comment being written, so its files can name it before it is posted.
  const [commentId, setCommentId] = useState(() => newCommentId(cardId));
  const files = useCommentFiles({ cardId, commentId, attachments, user, run, busy });
  const [sending, setSending] = useState(false);
  /**
   * Bumped to remount the composer after a successful post.
   *
   * The rich editor is UNCONTROLLED — it seeds from `initialMarkdown` once, so
   * setting `draft` back to '' does not empty the box. A remount is safe at
   * exactly this moment and no other: the text has already been handed to
   * `addComment`, so there is nothing to lose.
   */
  const [composerKey, setComposerKey] = useState(0);
  /** `busy` is state, so two taps in one frame would both post. */
  const posting = useRef(false);

  const startAfresh = () => {
    setDraft('');
    setComposerKey((k) => k + 1);
    setCommentId(newCommentId(cardId));
  };

  const postWords = () => {
    // Clear the box IMMEDIATELY rather than after the server
    // acknowledges. The write resolves on server ack, which on a phone
    // can take many seconds — during which the draft sat there, the
    // button stayed enabled, and nothing indicated progress. It looked
    // dead, so you tap it again. Firestore applies the write locally
    // first, so the comment appears on its own.
    //
    // The text is restored if the write actually fails, because losing
    // what someone typed is far worse than a second of uncertainty.
    const body = draft;
    startAfresh();
    return run(async () => {
      try {
        await addComment({ cardId, commentId, body, hasFiles: false, candidates, user });
      } catch (e) {
        // Restore what they typed, and remount so the box shows it
        // again — losing it is far worse than a second of uncertainty.
        setDraft(body);
        setComposerKey((k) => k + 1);
        throw e;
      }
    }, 'addComment');
  };

  /** With files the box keeps everything until the comment is posted. */
  const postWithFiles = () => {
    setSending(true);
    return run(async (untimed) => {
      try {
        await files.upload(untimed);
        await addComment({ cardId, commentId, body: draft, hasFiles: true, candidates, user });
        startAfresh();
      } finally {
        setSending(false);
      }
    }, 'addComment');
  };

  const post = () => {
    if (posting.current) return;
    posting.current = true;
    void (files.count > 0 ? postWithFiles() : postWords()).finally(() => {
      posting.current = false;
    });
  };

  return (
    <Panel>
      {sending ? (
        <SendingText markdown={draft} />
      ) : (
        <RichEditor
          key={composerKey}
          initialMarkdown={draft}
          onChangeMarkdown={setDraft}
          candidates={candidates}
          prioritiseUids={prioritiseUids}
          placeholder="Add a comment — @ to mention someone"
          testID="comment-editor"
          minHeight={72}
        />
      )}
      <CommentLimit draft={draft} verb="post" />

      {/* Submit sits DIRECTLY under the field. The mention hint used to be
          between them, pushing the button ~50dp lower — far enough that the
          keyboard covered it while the field itself stayed clear, so there was
          nothing to scroll and no way to reach Comment without dismissing the
          keyboard. The hint is guidance, not a step, so it reads fine after,
          and the files go below for the same reason. */}
      <Row>
        <Button
          label="Comment"
          disabled={(draft.trim().length === 0 && files.count === 0) || busy || overLimit(draft)}
          busy={busy}
          onPress={post}
        />
        <AddFile files={files} busy={busy} />
      </Row>
      {error ? <Body>{error}</Body> : null}
      {files.view}

      {/* You can only mention people who can open the card, which is board
          members. If you are the only one, say so rather than letting the
          autocomplete look broken. */}
      {candidates.length <= 1 ? (
        <Hint>
          You are the only member of this board, so there is nobody to mention
          yet. The board’s owners add people in its settings, under People.
        </Hint>
      ) : null}
    </Panel>
  );
}

/**
 * The card's comment thread.
 *
 * NOT memoised, and that is a deliberate removal rather than an oversight. It
 * used to be, because the card screen held the description draft and so
 * re-rendered this whole list on every keystroke. The draft now lives in the
 * editor that owns it, so there is no per-character render here to prevent —
 * and a memo kept for a reason that no longer exists is inert machinery plus a
 * standing requirement that every prop stay referentially stable forever.
 *
 * `scripts/typing-perf-e2e.mjs` measures the property directly, so a re-hoist
 * is caught by a test rather than guarded by a wrapper nobody can evaluate.
 */
export function Comments({
  cardId,
  members,
  prioritiseUids,
  canModerate,
  user,
}: {
  cardId: string;
  members: readonly BoardMemberProfile[];
  /** The card's assignees, floated to the top of the mention list — the people
   *  a comment on this card is most likely to be addressed to. */
  prioritiseUids?: readonly string[];
  /**
   * Whether this person may delete SOMEONE ELSE'S comment — the moderation path.
   *
   * A prop rather than a `sessionCan` call, because it is a property of the
   * BOARD now: its owners moderate it, and an org role grants no part of that.
   * The card screen has the board; this component does not.
   */
  canModerate: boolean;
  user: SessionUser;
}) {
  const comments = useComments(cardId);
  // The card's own list, asked again: Firestore serves both from one listener.
  const attachments = useAttachments(cardId);
  // Which row is open, and nothing about what has been typed into it — the
  // drafts live in the two components below. This is what keeps typing a
  // comment from re-rendering every comment above it.
  const [editing, setEditing] = useState<string | null>(null);
  const { run, busy, error } = useAction('comments');

  const candidates: MentionCandidate[] = useMemo(
    () => members.map((m) => ({ uid: m.uid, displayName: m.displayName, email: m.email })),
    [members],
  );

  const nameFor = useMemo(() => {
    const m = new Map<string, string>();
    for (const c of candidates) m.set(c.uid, c.displayName);
    return m;
  }, [candidates]);

  if (comments.status === 'loading') return <Spinner label="Loading comments…" />;

  /**
   * A failed read is not an empty thread.
   *
   * `?? []` below turns "we could not find out" into "there are none", and the
   * heading above already says `Comments (3)` from the card's own counter — so a
   * refused or dropped listen rendered a count beside the words "No comments
   * yet", which is a definite claim contradicting the number next to it.
   *
   * It also has to say so ITSELF now: a `permission-denied` no longer raises the
   * app-wide banner, deliberately, because the screen that asked is the right
   * place to explain it.
   */
  if (comments.status === 'error') {
    return <LoadError what="this conversation" code={comments.error} />;
  }

  const list = comments.data ?? [];
  const files = attachments.data ?? [];

  const remove = async (c: Comment) => {
    const its = files.filter((a) => a.commentId === c.id);
    const ok = await confirmAction(
      'Delete this comment?',
      its.length > 0
        ? `${its.map((a) => a.name).join(', ')} will be deleted with it, for everyone on this board. This cannot be undone.`
        : 'It will be deleted for everyone on this board. This cannot be undone.',
    );
    if (!ok) return;
    void run(async () => {
      // The files first: if one fails the comment is still here to delete
      // again, where a file outliving its comment would have nothing to say so.
      for (const a of its) await removeAttachment(cardId, a.id);
      await deleteComment(cardId, c.id);
    }, 'deleteComment');
  };

  return (
    <>
      {error ? (
        <Panel>
          <Body>{error}</Body>
        </Panel>
      ) : null}

      {list.length === 0 ? <Hint>No comments yet.</Hint> : null}

      {list.map((c) => {
        const mine = c.authorUid === user.uid;
        const canDelete = mine || canModerate;
        return (
          <Panel key={c.id}>
            {/* Actions live ON the byline, not under the comment. Full-size
                Edit/Delete buttons cost a whole row each, so a thread of three
                comments spent more height on chrome than on what people wrote.
                These are quiet text actions with a generous hitSlop — the touch
                target stays finger-sized while the visual footprint is a word. */}
            <Row style={styles.between}>
              <Hint>
                <ActivityActor name={c.authorName ?? nameFor.get(c.authorUid) ?? 'Someone'} via={c.via} />
                {' · '}{when(c.createdAt)}
                {c.editedAt ? ' · edited' : ''}
              </Hint>
              {editing !== c.id ? (
                <Row style={styles.actions}>
                  {/* Only the author edits: an owner rewriting someone's words
                      under their name would be worse than useless. */}
                  {mine ? (
                    <IconAction
                      icon="edit"
                      label="Edit comment"
                      onPress={() => setEditing(c.id)}
                    />
                  ) : null}
                  {canDelete ? (
                    <IconAction
                      icon="delete-outline"
                      label="Delete comment"
                      danger
                      // Until the files are known, what would go with the
                      // comment cannot be said.
                      disabled={busy || attachments.status !== 'ready'}
                      onPress={() => void remove(c)}
                    />
                  ) : null}
                </Row>
              ) : null}
            </Row>

            {editing === c.id ? (
              <CommentEditor
                cardId={cardId}
                comment={c}
                attachments={files}
                candidates={candidates}
                prioritiseUids={prioritiseUids}
                user={user}
                onDone={() => setEditing(null)}
              />
            ) : (
              <>
                {c.body ? <RichText markdown={c.body} /> : null}
                <CommentFiles
                  files={files.filter((a) => a.commentId === c.id)}
                  status={attachments.status}
                  wordless={!c.body}
                  cardId={cardId}
                  run={run}
                  busy={busy}
                />
                {mentionsAll(c.body) ? (
                  <Hint>mentioned everyone on the board</Hint>
                ) : c.mentionUids.length > 0 ? (
                  <Hint>
                    mentioned{' '}
                    {c.mentionUids.map((u) => nameFor.get(u) ?? 'someone').join(', ')}
                  </Hint>
                ) : null}
              </>
            )}
          </Panel>
        );
      })}

      <CommentComposer
        cardId={cardId}
        attachments={files}
        candidates={candidates}
        prioritiseUids={prioritiseUids}
        user={user}
      />
    </>
  );
}

/**
 * A posted comment's files. Opened here; removed from the card's list, or by
 * the author while editing.
 *
 * A comment with no words says so when its files are gone or could not be
 * read, or it would be a name over an empty box.
 */
function CommentFiles({
  files,
  status,
  wordless,
  cardId,
  run,
  busy,
}: {
  files: readonly Attachment[];
  status: 'loading' | 'error' | 'ready';
  wordless: boolean;
  cardId: string;
  run: TimedRun;
  busy: boolean;
}) {
  if (files.length > 0) {
    return (
      <View testID="comment-files">
        {files.map((a) => (
          <AttachmentRow key={a.id} attachment={a} cardId={cardId} run={run} busy={busy} />
        ))}
      </View>
    );
  }
  if (!wordless || status === 'loading') return null;
  return (
    <Hint>
      {status === 'error' ? 'This comment’s file could not be loaded.' : 'The file on this comment was removed.'}
    </Hint>
  );
}

const styles = StyleSheet.create({
  actions: { gap: space.md },
  between: { justifyContent: 'space-between' },
  wrap: { flexWrap: 'wrap' },
});
