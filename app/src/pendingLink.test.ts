/** A link tapped outside the app must open once, whenever it arrives. */
import { beforeEach, describe, expect, it, vi } from 'vitest';

let initial: string | null;
let arrive: (url: string) => void;
vi.mock('./deeplink', () => ({
  getInitialLink: () => Promise.resolve(initial),
  subscribeLinks: (cb: (url: string) => void) => {
    arrive = cb;
    return () => undefined;
  },
}));

const card = (id: string) => ({ kind: 'card', cardId: id });
const load = async (launch: string | null = null) => {
  vi.resetModules();
  initial = launch;
  const m = await import('./pendingLink');
  await m.takeLaunchLink();
  return m;
};

describe('links from outside the app', () => {
  const open = vi.fn();
  beforeEach(() => open.mockClear());

  it('opens the link the app was launched from once', async () => {
    const { onLink } = await load('https://x.test/c/one');
    onLink(open)();
    onLink(open);
    expect(open.mock.calls).toEqual([[card('one')]]);
  });

  it('opens the link a second window came with, the app still running', async () => {
    const { onLink, takeLaunchLink } = await load('https://x.test/c/one');
    onLink(open)();
    initial = 'https://x.test/c/five';
    await takeLaunchLink();
    onLink(open);
    expect(open.mock.calls).toEqual([[card('one')], [card('five')]]);
  });

  it('keeps a link tapped before anyone is signed in', async () => {
    const { onLink } = await load();
    arrive('https://x.test/c/two');
    expect(open).not.toHaveBeenCalled();
    onLink(open);
    expect(open.mock.calls).toEqual([[card('two')]]);
  });

  it('opens a link tapped while the app is open', async () => {
    const { onLink } = await load();
    onLink(open);
    arrive('https://x.test/b/three');
    expect(open.mock.calls).toEqual([[{ kind: 'board', boardId: 'three' }]]);
  });

  it('keeps a link tapped after signing out', async () => {
    const { onLink } = await load();
    onLink(open)();
    arrive('https://x.test/c/four');
    expect(open).not.toHaveBeenCalled();
    onLink(open);
    expect(open.mock.calls).toEqual([[card('four')]]);
  });
});
