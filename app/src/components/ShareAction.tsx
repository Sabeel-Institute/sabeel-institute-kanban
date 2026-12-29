/**
 * The Share button of a card and of a board: one control, beside Back.
 *
 * It hands over an https link built from the id, never from the address bar.
 * On a phone with the app the link opens the app (docs/DEVELOPING.md, "Links
 * that open the app"); anywhere else it opens the web app. Where there is no
 * share sheet the link is copied, and the button says so.
 */
import { useEffect, useRef, useState } from 'react';
import { shareLink, WEB_ORIGIN } from '../share';
import { Hint, IconAction } from './ui';

export function ShareAction({ label, path, title }: { label: string; path: string; title: string }) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const onShare = async () => {
    if ((await shareLink(`${WEB_ORIGIN}${path}`, title)) !== 'copied') return;
    setCopied(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(false), 2200);
  };

  return (
    <>
      {copied ? <Hint>Link copied</Hint> : null}
      <IconAction icon="share" label={label} onPress={() => void onShare()} />
    </>
  );
}
