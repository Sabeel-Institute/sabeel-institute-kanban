/**
 * Open shared links once the user is active.
 *
 * Mounted from the signed-in shell, so the access gate has already run: a link
 * followed while signed out waits in `pendingLink` and opens right after
 * sign-in. A card link resolves its board live (findCardBoard) because a
 * card's board can change but its id cannot; when the card is gone or the
 * recipient is not on its board, we say so rather than opening nothing.
 *
 * Navigation goes through nav's module-level `push` (`openLinkTarget`), so this effect has
 * no reactive dependencies and runs exactly once per signed-in session.
 */
import { useEffect } from 'react';
import { onLink } from './pendingLink';
import { openLinkTarget } from './openLink';

export function useDeepLinks(): void {
  useEffect(() => {
    let cancelled = false;

    const stop = onLink((target) => void openLinkTarget(target, () => cancelled));

    return () => {
      cancelled = true;
      stop();
    };
  }, []);
}
