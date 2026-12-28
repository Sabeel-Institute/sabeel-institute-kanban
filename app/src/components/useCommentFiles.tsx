import { useRef, useState, type ReactElement } from 'react';
import { StyleSheet, View } from 'react-native';
import { uploadAttachment, useUploadProgress, type Attachment, type PickedFile } from '../attachments';
import type { Untimed } from '../slowWrites';
import type { SessionUser } from '../session';
import { space } from '../theme';
import { IconAction, Row } from './ui';
import { AttachmentRow, FileFace, UploadingRow } from './AttachmentRow';
import { useFilePick, type TimedRun } from './useFilePick';

/** A file chosen for a comment and not uploaded yet. */
interface ChosenFile {
  key: number;
  picked: PickedFile;
  /** Set while an attempt to upload it is running: each attempt is a new one. */
  attachmentId?: string;
}

/**
 * The files of a comment being written or edited.
 *
 * Choosing one stores nothing: the bytes go when the person presses Comment or
 * Save, so a comment thought better of leaves no file on the card. `upload`
 * then sends them one at a time, and the caller writes the comment only once
 * all have landed, so nobody is told of a file that is not there. If one
 * fails, those before it are already on the card, naming this comment, and
 * come back through `attachments`; the rest are still here to try again.
 */
export function useCommentFiles({
  cardId,
  commentId,
  attachments,
  user,
  run,
  busy,
}: {
  cardId: string;
  commentId: string;
  /** The card's files, from the live list. */
  attachments: readonly Attachment[];
  user: SessionUser;
  run: TimedRun;
  busy: boolean;
}): {
  /** Opens the picker; null when this build has none. */
  pick: (() => void) | null;
  /** How many files the comment has, landed or chosen. */
  count: number;
  upload: (untimed: Untimed) => Promise<void>;
  /** The files, and the picker's sheets. Always rendered. */
  view: ReactElement;
} {
  const [chosen, setChosen] = useState<readonly ChosenFile[]>([]);
  const nextKey = useRef(0);
  const { pick, sheets } = useFilePick({
    run,
    label: 'pickAttachment',
    confirmLabel: 'Add',
    onPicked: (picked) => {
      nextKey.current += 1;
      const key = nextKey.current;
      setChosen((c) => [...c, { key, picked }]);
    },
  });

  const landed = attachments.filter((a) => a.commentId === commentId && a.status === 'ready');
  // A file can come back through the live list a moment before its upload
  // resolves, and is drawn once.
  const waiting = chosen.filter((c) => !landed.some((a) => a.id === c.attachmentId));

  const drop = (key: number) => setChosen((c) => c.filter((x) => x.key !== key));

  const upload = async (untimed: Untimed) => {
    for (const { key, picked } of waiting) {
      await uploadAttachment({
        cardId,
        commentId,
        picked,
        user,
        untimed,
        onStart: (attachmentId) =>
          setChosen((c) => c.map((x) => (x.key === key ? { ...x, attachmentId } : x))),
      });
      drop(key);
    }
  };

  return {
    pick,
    count: landed.length + waiting.length,
    upload,
    view: (
      <>
        {landed.length + waiting.length > 0 ? (
          <View testID="comment-draft-files">
            {landed.map((a) => (
              <AttachmentRow key={a.id} attachment={a} cardId={cardId} run={run} busy={busy} removable />
            ))}
            {waiting.map((c) => (
              <ChosenRow key={c.key} file={c} busy={busy} onDrop={() => drop(c.key)} />
            ))}
          </View>
        ) : null}
        {sheets}
      </>
    ),
  };
}

function ChosenRow({ file, busy, onDrop }: { file: ChosenFile; busy: boolean; onDrop: () => void }) {
  const fraction = useUploadProgress(file.attachmentId);
  const { name, contentType, blob } = file.picked;
  if (fraction !== undefined) return <UploadingRow name={name} fraction={fraction} />;
  return (
    <Row style={styles.row}>
      <View style={styles.face}>
        <FileFace name={name} contentType={contentType} sizeBytes={blob.size} />
      </View>
      {/* Not a deletion, and it does not ask: nothing has been uploaded. */}
      <IconAction icon="close" label={`Leave out ${name}`} disabled={busy} onPress={onDrop} />
    </Row>
  );
}

const styles = StyleSheet.create({
  row: { justifyContent: 'space-between', gap: space.xs },
  face: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.sm },
});
