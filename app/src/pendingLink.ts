/**
 * Links from outside the app, held until there is a screen to open them on.
 *
 * Listening starts when this module loads, not when the signed-in shell
 * mounts: a phone hands over a link whenever it is tapped, which may be while
 * the app sits at sign-in or at the rules. The latest link waits here and is
 * handed out once, so navigating around later never opens it again.
 */
import { getInitialLink, subscribeLinks } from './deeplink';
import { parseLinkTarget, type LinkTarget } from './links';

type Handler = (target: LinkTarget) => void;

let waiting: LinkTarget | null = null;
let handler: Handler | null = null;

function deliver(target: LinkTarget): void {
  if (handler) handler(target);
  else waiting = target;
}

subscribeLinks((url) => {
  const target = parseLinkTarget(url);
  if (target) deliver(target);
});

/**
 * Take the link the app's window was opened with. Called once per window, from
 * the root component: on Android, leaving with Back closes the window and not
 * the app, so the next link tapped comes with a new window into code that has
 * long since started, and no `url` event says so.
 */
export async function takeLaunchLink(): Promise<void> {
  const url = await getInitialLink();
  const target = url ? parseLinkTarget(url) : null;
  // A link tapped since the launch is the newer wish.
  if (target && !waiting) deliver(target);
}

/** Open links from now on, the one waiting first. Returns how to stop. */
export function onLink(next: Handler): () => void {
  handler = next;
  if (waiting) {
    const target = waiting;
    waiting = null;
    next(target);
  }
  return () => {
    if (handler === next) handler = null;
  };
}
