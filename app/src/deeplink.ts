/**
 * Where an incoming link comes from — NATIVE (web sibling: deeplink.web.ts).
 *
 * `Linking.getInitialURL` is the URL the app was cold-launched from; the `url`
 * event fires when a link is opened while the app is already running. Both
 * carry the https link of a card or a board (an App Link on Android, a
 * universal link on iPhone) and this app's own `sabeelkanban://` scheme.
 */
import { Linking } from 'react-native';

export function getInitialLink(): Promise<string | null> {
  return Linking.getInitialURL();
}

export function subscribeLinks(cb: (url: string) => void): () => void {
  const sub = Linking.addEventListener('url', (e) => cb(e.url));
  return () => sub.remove();
}
