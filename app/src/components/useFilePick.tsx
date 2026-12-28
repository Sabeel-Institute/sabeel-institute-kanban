import { useEffect, useRef, useState, type ReactElement } from 'react';
import type { PickedFile } from '../attachments';
import { PICK_SOURCES, pickAttachment, type PickSource } from '../filePicker';
import type { Untimed } from '../slowWrites';
import { Sheet, SheetOption } from './Sheet';
import { AttachSheet } from './AttachSheet';

const SOURCE_LABELS: Record<PickSource, { label: string; detail: string }> = {
  files: { label: 'Choose a file', detail: 'Documents, PDFs, anything' },
  photos: { label: 'Photo library', detail: 'Pick an existing photo' },
  camera: { label: 'Take a photo', detail: 'Use the camera now' },
};

/** `useAction`'s run, as this and what it hands on to need it. */
export type TimedRun = (
  fn: (untimed: Untimed) => Promise<unknown>,
  label?: string,
) => Promise<boolean>;

/**
 * Choosing a file and naming it, wherever a file can be added: the card's own
 * list, and a comment. What happens to the file next is the caller's.
 *
 * `pick` starts it; `sheets` must be rendered. Null when this build has no
 * picker to offer.
 */
export function useFilePick({
  run,
  label,
  confirmLabel,
  onPicked,
}: {
  run: TimedRun;
  /** What a failure or a slow write is reported as. */
  label: string;
  /** The naming sheet's button (`AttachSheet`). */
  confirmLabel: string;
  onPicked: (picked: PickedFile, untimed: Untimed) => Promise<void> | void;
}): { pick: (() => void) | null; sheets: ReactElement } {
  const [picking, setPicking] = useState(false);

  /**
   * The naming step, as a promise the sheet settles.
   *
   * Shaped this way so the whole attach stays ONE `run` call: `busy` must span
   * the pick, the naming and what follows, or the attach control takes a second
   * tap while a sheet is already open. `confirmAction` hands a boolean back into
   * a `run` callback the same way — this is that, with a string.
   *
   * The resolver is a ref rather than state because it must be readable by the
   * handler that settles it without waiting for a render.
   */
  const [naming, setNaming] = useState<{ name: string; sizeBytes: number } | null>(null);
  const namingResolve = useRef<((name: string | null) => void) | null>(null);

  const askName = (picked: PickedFile) =>
    new Promise<string | null>((resolve) => {
      namingResolve.current = resolve;
      setNaming({ name: picked.name, sizeBytes: picked.blob.size });
    });

  /** Null is a cancel — the backdrop, Escape, and Android Back all land here. */
  const settleName = (name: string | null) => {
    const resolve = namingResolve.current;
    namingResolve.current = null;
    setNaming(null);
    resolve?.(name);
  };

  /**
   * Settle a pending naming promise on the way out.
   *
   * Without it the `run` callback awaiting `askName` never resumes when this
   * panel unmounts with the sheet open — which browser Back does, since `nav.ts`
   * is wired to `onPopState`. Nothing after the `await` runs: `timed`'s and
   * `useAction`'s `finally` never fire, and the suspended closure pins
   * `picked.blob` — the whole file, up to 10 MB — for the life of the JS
   * context, silently.
   *
   * Refs only, deliberately: `settleName` also calls `setNaming`, which is a
   * no-op on an unmounted component and pointless work to schedule.
   */
  useEffect(
    () => () => {
      const resolve = namingResolve.current;
      namingResolve.current = null;
      resolve?.(null);
    },
    [],
  );

  /**
   * Claims the attach slot synchronously, released when the whole attach ends.
   *
   * `busy` is state, so two taps inside one frame both read "idle" — the same
   * structural gap AttachmentRow's `opening` exists for. Here the consequence is worse
   * than a duplicate upload: the second `start` would replace the naming sheet's
   * resolver without the first ever settling, and because `naming` never passes
   * through null the sheet is not remounted — so the field would still hold file
   * A's stem while the extension, the kind, the size and the bytes were all file
   * B's, and Upload would send B under A's name.
   */
  const attaching = useRef(false);

  const start = (source: PickSource) => {
    if (attaching.current) return;
    attaching.current = true;
    void run(async (untimed) => {
      // The pick is UNTIMED but still inside `run`, and the split is the point:
      // `busy` must span the picker so the attach control stops taking taps,
      // while the slow-write clock must not — browsing your files, framing a
      // photo or answering the camera prompt is not this app being slow. Shipped
      // charged, and it dominated: ~33s in the picker was filed as
      // `uploadAttachment took 37992ms`, and backing out reported a slow write
      // for a write that never happened.
      const picked = await untimed(() => pickAttachment(source));
      if (!picked) return;
      // UNTIMED for the same reason the pick above is: a person deciding what to
      // call a file is not this app being slow, and charging it would refile the
      // very bug v0.7.8 fixed. The sheet also owns the size limit — it refuses
      // an over-large file before a single byte or document is written, where it
      // reads as a fact about the file rather than as something going wrong.
      const name = await untimed(() => askName(picked));
      if (name === null) return;
      await onPicked({ ...picked, name }, untimed);
    }, label).finally(() => {
      attaching.current = false;
    });
  };

  const pick = () => {
    if (PICK_SOURCES.length === 1) return start(PICK_SOURCES[0]);
    setPicking(true);
  };

  /**
   * The source chosen in "Where from?", started only once that sheet has gone
   * (`Sheet`'s `onDismissed`): on an iPhone a picker presented while it fades
   * out is dropped, and its promise never settles (#191). Closing the sheet
   * any other way leaves it null, so nothing starts.
   */
  const chosen = useRef<PickSource | null>(null);
  const choose = (source: PickSource) => {
    chosen.current = source;
    setPicking(false);
  };
  const afterSheet = () => {
    const source = chosen.current;
    chosen.current = null;
    if (source) start(source);
  };

  return {
    pick: PICK_SOURCES.length > 0 ? pick : null,
    sheets: (
      <>
        <Sheet
          visible={picking}
          title="Where from?"
          onClose={() => setPicking(false)}
          onDismissed={afterSheet}
        >
          {PICK_SOURCES.map((s) => (
            <SheetOption
              key={s}
              label={SOURCE_LABELS[s].label}
              detail={SOURCE_LABELS[s].detail}
              onPress={() => choose(s)}
            />
          ))}
        </Sheet>

        <AttachSheet
          name={naming?.name ?? null}
          sizeBytes={naming?.sizeBytes ?? 0}
          confirmLabel={confirmLabel}
          onCancel={() => settleName(null)}
          onConfirm={settleName}
        />
      </>
    ),
  };
}
