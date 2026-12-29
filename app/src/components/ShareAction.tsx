/**
 * The Share button of a card and of a board: one control, beside Back.
 *
 * It hands over an https link built from the id, never from the address bar.
 * On a phone with the app the link opens the app (docs/DEVELOPING.md, "Links
 * that open the app"); anywhere else it opens the web app. Where there is no
 * share sheet the link is copied, and the button says so.
 */
import { shareLink, WEB_ORIGIN } from '../share';
import { Hint, IconAction } from './ui';
import { useBriefNote } from './useBriefNote';

export function ShareAction({ label, path, title }: { label: string; path: string; title: string }) {
  const [note, say] = useBriefNote();
  const onShare = async () => {
    if ((await shareLink(`${WEB_ORIGIN}${path}`, title)) === 'copied') say('Link copied');
  };
  return (
    <>
      {note ? <Hint>{note}</Hint> : null}
      <IconAction icon="share" label={label} onPress={() => void onShare()} />
    </>
  );
}
