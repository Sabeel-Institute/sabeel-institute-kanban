/**
 * Open shared links once the user is active.
 *
 * Mounted from the signed-in shell, so the access gate has already run: a link
 * followed while signed out waits in `pendingLink` and opens right after
 * sign-in. A card's link opens a screen that finds the card's board, and says
 * so when the card is gone or the recipient is not on its board.
 */
import { useEffect } from 'react';
import { onLink } from './pendingLink';
import { openLinkTarget } from './openLink';

export function useDeepLinks(): void {
  useEffect(() => onLink(openLinkTarget), []);
}
