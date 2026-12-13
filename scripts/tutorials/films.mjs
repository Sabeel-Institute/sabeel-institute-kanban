/**
 * KANBAN'S HELP FILMS, as `sabeel-ci films` reads them (ci-tools.json
 * `films.module`; ci-tools' README, "Help films"). The catalogue is the shared
 * package's `HELP_VIDEOS`, which More → Help lists; the scripts are in
 * `tutorials.mjs`; the world they are filmed in is `world.mjs`. ci-tools
 * records, narrates and publishes them; what is Kanban's own is here.
 *
 * Filmed against the dev stack, as the manual's screenshots are:
 * `scripts/dev.sh web` (the emulators, the Expo dev server on the `web` port,
 * and the seed whose dev sign-ins make the accounts), not an export, which
 * draws no dev sign-in row. See "The help films" in docs/DEV-TOOLING.md.
 */
import { createRequire } from 'node:module';
import { AGENT_FILMS, HELP_VARIANTS, HELP_VIDEOS, addDays, agentFilmFile, helpFilmFile, todayInOrgTz } from '@sabeel/shared';
import { PORTS } from '../lib/emulators.mjs';
import { settle } from '../lib/signin.mjs';
import { TUTORIALS } from './tutorials.mjs';
import { buildWorld, setAccess } from './world.mjs';

const WEB = `http://127.0.0.1:${PORTS.web}/`;

/** The dev server against the emulators, or a clear stop: an export, or nothing, films the wrong app. */
async function assertDevServer() {
  const status = await fetch(new URL('status', WEB)).then((r) => r.text(), () => '');
  const { chromium } = createRequire(import.meta.url)('playwright');
  const browser = await chromium.launch({ channel: 'chromium' });
  try {
    const page = await browser.newPage();
    await page.goto(WEB, { waitUntil: 'domcontentloaded' }).catch(() => {});
    const devRow = await page.getByTestId('dev-sign-in').first().waitFor({ timeout: 60000 }).then(() => true, () => false);
    if (status !== 'packager-status:running' || !devRow) {
      throw new Error(`${WEB} is not the dev server against the emulators; start it with scripts/dev.sh web ("The help films" in docs/DEV-TOOLING.md)`);
    }
  } finally {
    await browser.close();
  }
}

/** A key drawn over the screen, held until `unkey`: each of the overview's marks, in the app's own colours (app/src/theme/palette.ts). */
function drawKey(rows) {
  document.getElementById('__film-key')?.remove();
  const panel = document.createElement('div');
  panel.id = '__film-key';
  Object.assign(panel.style, {
    position: 'fixed', left: '50%', bottom: '8%', transform: 'translateX(-50%)', zIndex: 2147483646,
    background: '#FBF6F0', border: '1px solid #C9B7A7', borderRadius: '14px', padding: '14px 18px',
    boxShadow: '0 10px 30px rgba(58,47,40,0.25)', font: '600 15px system-ui, sans-serif', color: '#3A2F28',
    display: 'grid', gridTemplateColumns: '28px auto', gap: '10px 12px', alignItems: 'center',
  });
  const mark = (kind) => {
    const m = document.createElement('div');
    const round = { width: '22px', height: '22px', borderRadius: '50%', boxSizing: 'border-box',
      display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#F9F2E9', font: '800 14px system-ui' };
    if (kind === 'complete') {
      Object.assign(m.style, round, { background: '#456B3B' });
      m.textContent = '✓';
    }
    if (kind === 'late') {
      Object.assign(m.style, round, { background: '#A32218' });
      m.textContent = '!';
    }
    if (kind === 'soon') Object.assign(m.style, round, { background: '#977535' });
    if (kind === 'open') Object.assign(m.style, round, { border: '2px solid #6A5748' });
    if (kind === 'undated') Object.assign(m.style, round, { border: '2px dashed #6A5748' });
    if (kind === 'none') Object.assign(m.style, { width: '13px', height: '2px', background: '#6A5748', margin: '0 auto' });
    return m;
  };
  for (const [kind, words] of rows) {
    panel.appendChild(mark(kind));
    const w = document.createElement('div');
    w.textContent = words;
    panel.appendChild(w);
  }
  document.body.appendChild(panel);
}

export default {
  catalogue: HELP_VIDEOS,
  variants: HELP_VARIANTS,
  fileName: helpFilmFile,
  films: TUTORIALS,
  // Made by hand, not recorded here; the films' site carries them with the set.
  extras: AGENT_FILMS.map((f) => agentFilmFile(f.id)),

  async stack() {
    await assertDevServer();
    return { web: WEB, stop: async () => {} };
  },

  world: async () => ({ ...(await buildWorld()), setAccess }),

  /** Signed in as the film needs, on a page of its own whose video is discarded. */
  async signIn(context, as, web) {
    const page = await context.newPage();
    await page.goto(web, { waitUntil: 'domcontentloaded' });
    // The dev row is hidden in every page of the context, this one too.
    const row = page.getByRole('button', { name: as, exact: true, includeHidden: true });
    await row.waitFor({ state: 'attached', timeout: 60000 });
    await row.evaluate((e) => e.click());
    await settle(page, page.getByRole('button', { name: 'More', exact: true }));
    // The push nudge is once per account on each device; answered here, it is
    // not in the film. Only the notifications film lets the browser ask.
    const notNow = page.getByRole('button', { name: 'Not now', exact: true }).filter({ visible: true }).first();
    await notNow.waitFor({ timeout: 4000 }).then(() => notNow.click(), () => {});
    await page.close();
  },

  /** Whichever the film starts on: a list, a board, a card, or the sign-in screen. */
  ready: (page, film) =>
    page
      .getByRole('button', { name: film.as ? 'More' : 'Sign in with Google', exact: true })
      .or(page.getByRole('button', { name: 'Share card', exact: true }))
      .or(page.locator('[data-testid^="card-"]'))
      .filter({ visible: true })
      .first(),

  /** Kanban's own locators and moves, for a script's `do(t)`. */
  helpers: (page, _variant, _world, base) => {
    const visible = (loc) => loc.filter({ visible: true }).first();
    return {
      card: (title) => visible(page.getByTestId(`card-${title}`)),
      editor: () => visible(page.locator('[contenteditable="true"]')),
      /** One person's row on People: the innermost block holding their ⋮ ("Change <name>"). */
      person: (name) =>
        page
          .locator('div')
          .filter({ has: page.getByRole('button', { name: `Change ${name}`, exact: true }) })
          .last(),
      /** The dev row's sign-in, pressed though it is hidden: what the Google button does, as far as the app can tell. */
      devSignIn: (name) => page.getByRole('button', { name, exact: true, includeHidden: true }).evaluate((e) => e.click()),
      /**
       * A key drawn over the screen, held until `unkey`: what each of the
       * overview's marks means, which the screen itself has no room to say.
       * Each row is [mark, words].
       */
      key: async (rows) => {
        await page.evaluate(drawKey, rows);
        await base.wait(500);
      },
      unkey: async () => {
        await page.evaluate(() => document.getElementById('__film-key')?.remove());
        await base.wait(300);
      },
      /** A due date this many days from today, as the date field takes it. */
      inDays: (n) => addDays(todayInOrgTz(), n),
    };
  },

  hide: ['[data-testid="dev-sign-in"]'],
  // "v0.13.3 · 4e4b771" on the sign-in screen and at the foot of More.
  buildStamp: /(^|· )v\d+\.\d+\.\d+ · \S+$/,
};
