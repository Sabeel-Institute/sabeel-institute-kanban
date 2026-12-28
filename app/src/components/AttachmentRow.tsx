import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { attachmentKind, formatBytes } from '@sabeel/shared';
import { Icon, type IconName } from '../icons';
import {
  attachmentUrl,
  removeAttachment,
  useUploadProgress,
  type Attachment,
} from '../attachments';
import { openAttachment } from '../openAttachment';
import { confirmAction } from '../confirm';
import { createViewStore } from '../viewState';
import { radius, space, useTheme } from '../theme';
import { Body, Caption, Hint, IconAction, ProgressBar, Row } from './ui';
import type { TimedRun } from './useFilePick';

/** A glyph for the file's kind. Decoration inside a pressable row, not an action. */
function glyphFor(contentType: string): IconName {
  if (contentType === 'application/pdf') return 'picture-as-pdf';
  if (contentType.startsWith('image/')) return 'image';
  if (contentType.startsWith('video/')) return 'movie';
  if (contentType.startsWith('audio/')) return 'audiotrack';
  if (/zip|compressed|tar|rar|7z/.test(contentType)) return 'folder-zip';
  if (/sheet|excel|csv/.test(contentType)) return 'table-chart';
  if (/word|document|text\//.test(contentType)) return 'description';
  return 'insert-drive-file';
}

/**
 * Which file is being opened, for the whole app: one at a time.
 *
 * Opening is slow, and an ordinary second tap during it used to start a second
 * one. On Android that duplicate reached expo-sharing, which keeps exactly ONE
 * pending promise (SharingModule.kt) and rejects anything arriving while a
 * chooser is up: a member was shown "Call to function
 * 'ExpoSharing.shareAsync' has been rejected" (Sentry, 2026-07-27).
 *
 * A store rather than state, for two reasons. Its `get` answers at once, where
 * two taps inside one frame would both read a state's "idle" and both start.
 * And a card draws its files in two places, its list and its comments, which
 * share that one native slot.
 */
const opening = createViewStore<{ id: string | null }>({ id: null });

// NOT awaited before `run`: the tab has to be opened while the tap is still
// the reason anything is happening, or the browser blocks it silently.
function open(cardId: string, a: Attachment, run: TimedRun) {
  if (opening.get().id !== null) return;
  opening.set({ id: a.id });
  void run(
    (untimed) =>
      openAttachment(
        { id: a.id, name: a.name, contentType: a.contentType },
        () => attachmentUrl(cardId, a.id),
        untimed,
      ),
    'openAttachment',
  ).finally(() => opening.set({ id: null }));
}

function remove(cardId: string, a: Attachment, run: TimedRun) {
  void (async () => {
    const ok = await confirmAction(
      'Remove this file?',
      `${a.name} will be deleted for everyone on this board. This cannot be undone.`,
    );
    if (!ok) return;
    void run(() => removeAttachment(cardId, a.id), 'removeAttachment');
  })();
}

/** A file whose bytes are moving: its name, and how far it has got. */
export function UploadingRow({ name, fraction }: { name: string; fraction: number | null }) {
  return (
    <View style={styles.uploading}>
      <Body numberOfLines={1}>{name}</Body>
      <ProgressBar
        fraction={fraction}
        label={
          fraction === null
            ? 'Preparing…'
            : fraction < 1
              ? `Uploading ${Math.round(fraction * 100)}%`
              : 'Finishing…'
        }
      />
    </View>
  );
}

/** A file's glyph, name and kind: what every row of one is made of. */
export function FileFace({
  name,
  contentType,
  sizeBytes,
  state = 'ready',
}: {
  name: string;
  contentType: string;
  sizeBytes?: number;
  state?: 'ready' | 'opening' | 'unfinished';
}) {
  const t = useTheme();
  return (
    <>
      {state === 'opening' ? (
        // Same 20pt box as the glyph it replaces, so the row does not
        // jump as it starts and stops.
        <ActivityIndicator size="small" color={t.accent.base} style={styles.glyph} />
      ) : (
        <Icon
          name={state === 'ready' ? glyphFor(contentType) : 'error-outline'}
          size={20}
          color={state === 'ready' ? t.text.muted : t.text.danger}
          style={styles.glyph}
        />
      )}
      <View style={styles.text}>
        <Body numberOfLines={1}>{name}</Body>
        {state === 'opening' ? (
          <Hint>Opening…</Hint>
        ) : state === 'ready' ? (
          <Caption>
            {attachmentKind(name)}
            {sizeBytes ? ` · ${formatBytes(sizeBytes)}` : ''}
          </Caption>
        ) : (
          <Hint>Upload didn’t finish</Hint>
        )}
      </View>
    </>
  );
}

/**
 * One stored file: open it, and remove it where `removable`.
 *
 * Opening is SLOW and used to be silent. Native mints a signed URL and then
 * downloads the whole file before any viewer appears, so up to 10 MB of phone
 * connection passes with the row looking untouched, which is why someone
 * tapped it again. The row says what it is doing and stops taking taps.
 */
export function AttachmentRow({
  attachment: a,
  cardId,
  run,
  busy,
  removable = false,
}: {
  attachment: Attachment;
  cardId: string;
  run: TimedRun;
  busy: boolean;
  removable?: boolean;
}) {
  const fraction = useUploadProgress(a.id);
  const isOpening = opening.use().id === a.id;
  const ready = a.status === 'ready';
  const openable = ready && !busy;

  if (!ready && fraction !== undefined) return <UploadingRow name={a.name} fraction={fraction} />;

  return (
    <Row style={styles.row}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={isOpening ? `Opening ${a.name}` : ready ? `Open ${a.name}` : a.name}
        accessibilityState={{ disabled: !openable, busy: isOpening }}
        onPress={openable ? () => open(cardId, a, run) : undefined}
        disabled={!openable}
        style={({ pressed }) => [styles.face, pressed && openable && { opacity: 0.6 }]}
      >
        <FileFace
          name={a.name}
          contentType={a.contentType}
          sizeBytes={a.sizeBytes}
          state={isOpening ? 'opening' : ready ? 'ready' : 'unfinished'}
        />
      </Pressable>
      {removable ? (
        <IconAction
          icon="delete-outline"
          label={`Remove ${a.name}`}
          danger
          disabled={busy}
          onPress={() => remove(cardId, a, run)}
        />
      ) : null}
    </Row>
  );
}

const styles = StyleSheet.create({
  row: { justifyContent: 'space-between', gap: space.xs },
  // The row is the touch target, so it fills the space the delete icon leaves.
  // 44 high of itself: a comment's file has no icon beside it to hold it there.
  face: { flex: 1, minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: space.sm },
  // Fixed box for the leading mark, so swapping the file glyph for a spinner
  // while it opens does not shift the name sideways.
  glyph: { width: 20, height: 20, alignItems: 'center', justifyContent: 'center' },
  text: { flex: 1 },
  uploading: { gap: space.xs, paddingVertical: space.xs, borderRadius: radius.sm },
});
