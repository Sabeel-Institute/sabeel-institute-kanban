/**
 * Opening a link to this app from inside it.
 *
 * A card's or a board's link pasted into a description, a comment or a
 * board's notes is a link to a screen of this app. Handed to the system it
 * left the app for a browser, which on a phone meant signing in again to see
 * a card one tap away. So rich text asks here first: our own links navigate,
 * everything else opens as before. Shared links arriving from outside take
 * the same path (`useDeepLinks`).
 */
import { Linking } from 'react-native';
import { parseLinkTarget, type LinkTarget } from './links';
import { push } from './nav';
import { WEB_ORIGIN } from './share';

/** Where the app is served; on the web `WEB_ORIGIN` is wherever this tab came from. */
const PRODUCTION_ORIGIN = 'https://sabeel-institute-kanban.web.app';

/**
 * Open a card, a board or Stats, at once: a tap that waits for the server
 * before anything changes looks like a dead link (#252). A card's board is
 * found on its own screen, live, because a card can move.
 */
export function openLinkTarget(target: LinkTarget): void {
  if (target.kind === 'board') {
    push({ name: 'board', boardId: target.boardId });
    return;
  }
  if (target.kind === 'stats') {
    push({ name: 'stats' });
    return;
  }
  push({ name: 'linkedCard', cardId: target.cardId });
}

/** A link to one of this app's screens, or null for anywhere else. */
function appLinkTarget(href: string): LinkTarget | null {
  const ours = [WEB_ORIGIN, PRODUCTION_ORIGIN].some((o) => href === o || href.startsWith(`${o}/`));
  return ours ? parseLinkTarget(href) : null;
}

/** What tapping a link in rich text does. */
export function openRichHref(href: string): void {
  const target = appLinkTarget(href);
  if (target) openLinkTarget(target);
  else void Linking.openURL(href).catch(() => undefined);
}
