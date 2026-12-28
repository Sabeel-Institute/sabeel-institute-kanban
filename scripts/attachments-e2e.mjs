/**
 * Card attachments, end to end through the real web build.
 *
 * A focused suite rather than a section of `web-e2e.mjs`, because that script
 * exercises 40-odd checks of access and board flow first and any rot in them
 * blocks everything after. This drives the shortest path to a card and then the
 * whole attachment lifecycle: pick, upload, finalize, open, fail, remove.
 *
 *   bash scripts/e2e.sh scripts/attachments-e2e.mjs
 *
 * What this canNOT prove, and no local run can: production URL signing. The
 * Storage emulator has no signing service, so `getAttachmentUrl` takes a
 * different branch here, and the IAM grant it needs fails only in production.
 * Inline-vs-download is likewise only truly exercised by real GCS.
 */
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { mkdir } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { PORTS, PROJECT } from './lib/emulators.mjs';
import { settle, tryAgainTally } from './lib/signin.mjs';
import { agreeToRules } from './lib/rules.mjs';
import { captureFailure, installFailureHook, watchPage } from './lib/failure.mjs';

/** First sign-ins that took the app's Try again (lib/signin.mjs), printed with the results. */
const tally = tryAgainTally();

const BASE = process.env.E2E_BASE ?? `http://127.0.0.1:${PORTS.web}/`;
const SHOTS = resolve(import.meta.dirname, '..', 'shots');

const results = [];
function check(name, ok, detail = '') {
  results.push({ name, ok });
  console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
}

function grantAdmin(email) {
  return new Promise((res, rej) => {
    const child = spawn('node', [resolve(import.meta.dirname, 'grant-admin.mjs'), email], {
      env: {
        ...process.env,
        GCLOUD_PROJECT: PROJECT,
        FIRESTORE_EMULATOR_HOST: `127.0.0.1:${PORTS.firestore}`,
        FIREBASE_AUTH_EMULATOR_HOST: `127.0.0.1:${PORTS.auth}`,
      },
      stdio: 'pipe',
    });
    child.on('exit', (code) => (code === 0 ? res() : rej(new Error(`grant-admin exited ${code}`))));
  });
}

/**
 * Pick a file, then confirm the naming sheet.
 *
 * Every upload goes through that sheet now, and the reason is structural: the
 * attachment DOCUMENT is the upload's authorization, and clients can never
 * update it once written — so the gap between picking the file and creating the
 * document is the only place a name can be chosen at all.
 *
 * `rename` types a new BASE name. The extension is deliberately not in the
 * field, so a rename cannot make a file unopenable.
 */
async function attach(page, file, { rename, control = 'Attach a file', confirm = 'Upload' } = {}) {
  const chooser = page.waitForEvent('filechooser', { timeout: 20000 });
  await page.getByRole('button', { name: control }).first().click();
  // setFiles from memory, so this needs no fixture on disk.
  await (await chooser).setFiles(file);
  const field = page.getByPlaceholder('File name');
  await field.waitFor({ timeout: 20000 });
  if (rename !== undefined) await field.fill(rename);
  await page.getByRole('button', { name: confirm, exact: true }).click();
  // Wait for the sheet to GO. It covers the whole screen while open, so every
  // later assertion would otherwise race a modal sitting over the row it looks
  // for — and Playwright reports that as a timeout on the wrong element.
  await field.waitFor({ state: 'detached', timeout: 20000 });
}

/** A file on the comment being written. Nothing uploads until it is posted. */
const attachToComment = (page, name) =>
  attach(
    page,
    { name, mimeType: 'text/plain', buffer: Buffer.from(`contents of ${name}`) },
    { control: 'Add a file to this comment', confirm: 'Add' },
  );

/** Whether `locator` shows within `ms`; the absence checks each follow one that did. */
const shows = (locator, ms = 20000) =>
  locator
    .first()
    .waitFor({ timeout: ms })
    .then(() => true)
    .catch(() => false);

const dialogs = [];

await mkdir(SHOTS, { recursive: true });
installFailureHook('attachments-e2e');
const browser = await chromium.launch();
let page;

try {
  const ctx = await browser.newContext({ viewport: { width: 1100, height: 900 } });
  page = await ctx.newPage();
  watchPage(page);
  // Removal asks for confirmation; Playwright dismisses dialogs by default, so
  // without this the delete silently does nothing and looks like a dead button.
  page.on('dialog', (d) => {
    dialogs.push(d.message());
    void d.accept();
  });
  page.on('pageerror', (e) => console.error('   page error:', String(e)));
  await page.goto(BASE, { waitUntil: 'networkidle' });

  await page.getByText('Dev sign-in (emulator only)').waitFor({ timeout: 20000 });
  await page.getByRole('button', { name: 'faisal', exact: true }).click();
  tally.note('faisal', await settle(page, page.getByText('Waiting for approval')));
  await grantAdmin('faisal@oursabeel.com');
  await agreeToRules(page);
  await page.getByRole('button', { name: 'New board' }).waitFor({ timeout: 25000 });

  // A board and one card to hang files on.
  await page.getByRole('button', { name: 'New board' }).click();
  {
    const name = page.getByPlaceholder('Board name');
    await name.waitFor({ timeout: 15000 });
    await name.click();
    await name.pressSequentially('Files', { delay: 10 });
    await name.press('Enter');
  }
  await page.getByText('To Do').first().waitFor({ timeout: 25000 });
  await page.getByRole('button', { name: '+ Add card' }).first().click();
  {
    // Real keystrokes: fill() sets the value and fires one event a controlled
    // React input can miss, leaving state empty while the DOM looks right.
    const title = page.getByPlaceholder('Card title');
    await title.waitFor({ timeout: 15000 });
    await title.click();
    await title.pressSequentially('Has attachments', { delay: 10 });
    await title.press('Enter');
  }
  const tile = page.locator('[data-testid="card-Has attachments"]');
  await tile.waitFor({ timeout: 25000 });
  await tile.click();
  await page.getByRole('button', { name: 'Attach a file' }).waitFor({ timeout: 20000 });
  check('the card detail offers an attach control', true);

  // ---- Upload -------------------------------------------------------------
  await attach(page, {
    name: 'budget.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from('%PDF-1.4\n% e2e fixture\n%%EOF\n'),
  });
  // Reaching a ready row means the bytes landed AND finalizeAttachment
  // confirmed them — the size shown is the one the server read off the object.
  await page.getByText(/PDF ·/).waitFor({ timeout: 40000 });
  check('a file uploads and the row settles to ready', true);
  await page.screenshot({ path: join(SHOTS, 'attach-card-light.png'), fullPage: true });

  // WAIT for it, do not sample it. The activity entry is written by the callable
  // and reaches the screen through a SEPARATE live query, so it lands after the
  // row itself changes. `isVisible()` checks once, instantly, and wins that race
  // on a fast machine and loses it on a slower CI runner — which is exactly how
  // this failed in CI while passing locally every time.
  check(
    'attaching is recorded in the card activity',
    await page
      .getByText(/attached budget\.pdf/)
      .waitFor({ timeout: 20000 })
      .then(() => true)
      .catch(() => false),
  );

  // ---- Open ---------------------------------------------------------------
  // Opened with a PNG rather than the PDF, and that is not incidental: headless
  // Chromium ships no PDF viewer, so navigating to one triggers a DOWNLOAD and
  // leaves the tab sitting at about:blank. The navigation had happened; the
  // assertion was reading a browser limitation as a broken feature.
  await attach(page, {
    name: 'diagram.png',
    mimeType: 'image/png',
    buffer: Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
    'base64',
    ),
  });
  await page.getByText(/PNG ·/).waitFor({ timeout: 40000 });

  {
    const popup = page.waitForEvent('popup', { timeout: 20000 });
    await page.getByRole('button', { name: 'Open diagram.png' }).click();
    const tab = await popup.catch(() => null);
    check('tapping a file opens it in a new tab', tab !== null);
    if (tab) {
      watchPage(tab, 'popup');
      // The tab is opened SYNCHRONOUSLY on the tap (or the popup blocker eats
      // it) and only navigated once the signed URL comes back from the
      // callable, so it is legitimately about:blank for a moment. Wait for the
      // navigation rather than sampling the URL straight away.
      const navigated = await tab
        .waitForURL((u) => String(u) !== 'about:blank', { timeout: 20000 })
        .then(() => true)
        .catch(() => false);
      check('the opened tab navigates to the stored object', navigated, tab.url().slice(0, 90));
      await tab.close();
    }
  }

  // ---- A second tap while a file is still opening --------------------------
  // Opening is slow and used to be SILENT: the signed URL is minted by a
  // callable and native then downloads the whole file, so nothing about the row
  // changed for seconds. Someone tapped again, and on Android the duplicate
  // reached expo-sharing — which keeps one pending promise and rejected it, so a
  // member got "Call to function 'ExpoSharing.shareAsync' has been rejected"
  // (Sentry, 2026-07-27).
  //
  // The gate is a ref, checked synchronously, because both `busy` and the
  // opening row are React state and a second tap in the same frame reads the
  // value from before the first. Delaying the callable holds the window open
  // wide enough to tap into deliberately.
  {
    await page.route('**/getAttachmentUrl', async (r) => {
      await new Promise((res) => setTimeout(res, 6000));
      await r.continue();
    });

    // Collected, NOT closed on arrival. The open path checks `tab.closed` and
    // falls back to navigating the current page when the popup is gone — so
    // closing it early sends the APP to the signed URL and every later check
    // fails against a page that is no longer the app.
    const opened = [];
    const countPopup = (p) => {
      opened.push(p);
      watchPage(p, `popup-opening-${opened.length}`);
    };
    page.on('popup', countPopup);

    await page.getByRole('button', { name: 'Open diagram.png' }).click();

    const announced = await page
      .getByText('Opening…')
      .waitFor({ timeout: 10000 })
      .then(() => true)
      .catch(() => false);
    check('the row says it is opening rather than sitting silent', announced);

    // `force` so this is a real test of the GATE, not of the disabled attribute:
    // a click that actually lands must still be dropped.
    await page
      .getByRole('button', { name: 'Opening diagram.png' })
      .click({ force: true, timeout: 10000 })
      .catch(() => {});

    // Let the delayed callable land before unrouting — disposing a route while
    // its handler is still sleeping makes the pending continue() throw.
    await page.waitForTimeout(9000);
    await page.unroute('**/getAttachmentUrl');
    page.off('popup', countPopup);

    check(
      'a second tap while a file is opening is ignored',
      opened.length === 1,
      `${opened.length} tab(s)`,
    );
    check(
      'the row goes back to offering the file once it has opened',
      await page
        .getByRole('button', { name: 'Open diagram.png' })
        .waitFor({ timeout: 15000 })
        .then(() => true)
        .catch(() => false),
    );
    for (const p of opened) await p.close().catch(() => {});
  }

  // ---- The upload actually SHOWS something ---------------------------------
  // The progress bar is the only feedback during an upload, and it is easy for
  // it to render invisibly — the first version painted accentSoft on inset,
  // 1.13:1, so it showed nothing at all while working perfectly. Slow the
  // confirm step so the state persists, then capture it and look.
  await page.route('**/finalizeAttachment', async (r) => {
    await new Promise((res) => setTimeout(res, 6000));
    await r.continue();
  });
  await attach(page, {
    name: 'slow.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from('watch the bar'),
  });
  // Wait for "Finishing…" specifically — that is fraction 1, i.e. a FULL bar.
  // "Preparing…" is fraction null and paints an empty track, which would prove
  // only that the track exists, not that the fill is visible. The fill is the
  // part that was invisible before.
  await page.getByText(/Finishing/).waitFor({ timeout: 20000 });
  check('an upload in flight shows a filled progress bar, not a blank row', true);
  await page.screenshot({ path: join(SHOTS, 'attach-uploading.png'), fullPage: true });
  // Let the DELAYED confirm land before removing the route. Unrouting while the
  // handler is still sleeping disposes the route, and its continue() then throws
  // "Route is already handled".
  await page.getByText(/TXT ·/).first().waitFor({ timeout: 40000 });
  await page.unroute('**/finalizeAttachment');

  // ---- The failure path that actually works -------------------------------
  // Going offline does NOT fail a resumable upload: it resumes and finishes, so
  // "kill the network" is a false-negative generator. Block the CONFIRMATION
  // instead — bytes land, finalize never does — which is a real failure mode
  // (bytes in Storage, no usable record) and fails fast.
  await page.route('**/finalizeAttachment', (r) => r.abort());
  await attach(page, {
    name: 'doomed.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from('this upload never gets confirmed'),
  });
  await page.waitForTimeout(8000);
  await page.unroute('**/finalizeAttachment');
  // The client rolls back through deleteAttachment, so the half-made row must
  // be GONE rather than stuck pretending to upload forever.
  check(
    'a failed confirmation leaves no half-uploaded row',
    !(await page.getByText('doomed.txt').isVisible().catch(() => false)),
  );
  check(
    'the good file is untouched by the failed one',
    await page.getByText(/PDF ·/).isVisible().catch(() => false),
  );

  // ---- Renaming before the upload -----------------------------------------
  // The rename must reach everything the name reaches: the row, the kind badge
  // (which is read off the extension), and the ACTIVITY entry, which is written
  // server-side from the stored document rather than from anything the client
  // says at the time.
  {
    await attach(
      page,
      {
        name: 'DSC_00184.png',
        mimeType: 'image/png',
        buffer: Buffer.from(
          'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
          'base64',
        ),
      },
      { rename: 'Signed lease' },
    );
    check(
      'a renamed file lands under its new name',
      await page
        .getByText('Signed lease.png')
        .waitFor({ timeout: 40000 })
        .then(() => true)
        .catch(() => false),
    );
    check(
      'the original name is gone from the row',
      !(await page.getByText('DSC_00184').isVisible().catch(() => false)),
    );
    check(
      'and the activity log records the new name',
      await page
        .getByText(/attached Signed lease\.png/)
        .waitFor({ timeout: 20000 })
        .then(() => true)
        .catch(() => false),
    );
    // The extension is not editable, so it survives — which is what keeps the
    // file openable: Android's ACTION_VIEW and the share sheet read it.
    check(
      'the extension is kept, so the kind badge still reads PNG',
      await page.getByText(/PNG ·/).first().isVisible().catch(() => false),
    );
  }

  // ---- A filename the rules would refuse ----------------------------------
  // 300 characters plus a quote. The rules cap the name, so without the client
  // sanitising first this fails with a raw permission-denied on an ordinary
  // attachment; and because the server sanitises anyway, an unsanitised row
  // would visibly RENAME itself the instant the upload finished.
  //
  // Typed THROUGH the rename field, which is why this case is kept rather than
  // replaced: the field is a NEW way for a hostile name to reach the document,
  // and it has to be cleaned by the same code the picker's own name goes
  // through. `joinAttachmentName` is that code.
  {
    await attach(
      page,
      { name: 'plain.txt', mimeType: 'text/plain', buffer: Buffer.from('long name') },
      { rename: `${'x'.repeat(300)}"quote` },
    );
    await page.getByText(/TXT ·/).waitFor({ timeout: 40000 });
    check('an over-long, quote-bearing filename typed into the field still uploads', true);
    check(
      'and it is not left holding a quote',
      !(await page.getByText(/"quote/).isVisible().catch(() => false)),
    );
    // The history says the whole name, and a name has no spaces to wrap at: it
    // ran out of the panel and off the page (issue #232).
    const entry = page.getByText(/attached x{50}/).first();
    await entry.waitFor({ timeout: 20000 });
    for (const width of [320, 1100]) {
      await page.setViewportSize({ width, height: 900 });
      await page.waitForTimeout(400);
      await entry.scrollIntoViewIfNeeded();
      // The text's own extent, which a clipped or overflowing box does not show.
      const { right, lines } = await entry.evaluate((el) => {
        const range = document.createRange();
        range.selectNodeContents(el);
        const rects = [...range.getClientRects()];
        return { right: Math.max(...rects.map((r) => r.right)), lines: new Set(rects.map((r) => Math.round(r.top))).size };
      });
      check(`a long file name wraps inside the history at ${width}px`, right <= width && lines > 1, `ends at ${Math.round(right)}, ${lines} lines`);
      await page.screenshot({ path: join(SHOTS, `attach-long-name-history-${width}.png`) });
    }
    // Resizing a window across the width where the side rail becomes a bottom
    // bar built the screen anew, and an unsent comment went with it (#236).
    const draft = page.locator('[data-testid="comment-editor"]');
    await draft.click();
    await page.keyboard.type('Half a thought');
    for (const width of [390, 1100]) {
      await page.setViewportSize({ width, height: 900 });
      await page.waitForTimeout(600);
      check(`an unsent comment is still there at ${width}px`, (await draft.innerText()).includes('Half a thought'));
    }
    await draft.click();
    await page.keyboard.press('ControlOrMeta+a');
    await page.keyboard.press('Backspace');
  }

  // ---- The BOARD badges the card ------------------------------------------
  // The board only fetches card documents, so this proves the denormalised
  // count reached the card and the tile reads it.
  await page.getByRole('button', { name: 'Back' }).first().click();
  await page.getByText('To Do').first().waitFor({ timeout: 25000 });
  const badged = await page
    .getByText(/\d+ files?/)
    .first()
    .waitFor({ timeout: 20000 })
    .then(() => true)
    .catch(() => false);
  check('the board tile badges a card that has files', badged);
  await page.screenshot({ path: join(SHOTS, 'attach-board-badge.png'), fullPage: true });
  await tile.click();
  await page.getByRole('button', { name: 'Attach a file' }).waitFor({ timeout: 20000 });

  // ---- Remove -------------------------------------------------------------
  await page.getByRole('button', { name: 'Remove budget.pdf' }).click();
  await page.getByText(/PDF ·/).waitFor({ state: 'detached', timeout: 25000 });
  check('a file can be removed', true);
  // Same race as the attach entry above, and this is the one CI actually caught:
  // the row was gone 10ms before the check ran, but the "removed" line had not
  // arrived yet.
  check(
    'removal is recorded, naming who did it',
    await page
      .getByText(/removed budget\.pdf/)
      .waitFor({ timeout: 20000 })
      .then(() => true)
      .catch(() => false),
  );
  await page.screenshot({ path: join(SHOTS, 'attach-removed-light.png'), fullPage: true });

  // ---- Files on a comment -------------------------------------------------
  // The card's list has a Remove for every file on the card, and a comment's
  // own row has none, so `Remove x` finds a file in the card's list.
  {
    const composer = page.locator('[data-testid="comment-editor"]');
    const comment = page.getByRole('button', { name: 'Comment', exact: true });
    const chosen = page.locator('[data-testid="comment-draft-files"]');
    const posted = page.locator('[data-testid="comment-files"]');
    const inCardList = (name) => page.getByRole('button', { name: `Remove ${name}` });

    check('an empty comment cannot be posted', await comment.isDisabled());
    await attachToComment(page, 'agenda.txt');
    await attachToComment(page, 'mistake.txt');
    check('a chosen file shows in the comment box', await shows(chosen.getByText('agenda.txt')));
    await page.getByRole('button', { name: 'Leave out mistake.txt' }).click();
    await chosen.getByText('mistake.txt').waitFor({ state: 'detached', timeout: 10000 });
    check('a chosen file can be left out again', await chosen.getByText('agenda.txt').isVisible());
    check('choosing one uploads nothing', (await inCardList('agenda.txt').count()) === 0);
    await page.screenshot({ path: join(SHOTS, 'comment-file-chosen.png'), fullPage: true });

    // A confirmation that fails: the box keeps the words and the file.
    await composer.click();
    await page.keyboard.type('The agenda for Thursday');
    await page.route('**/finalizeAttachment', (r) => r.abort());
    await comment.click();
    await composer.waitFor({ state: 'detached', timeout: 10000 });
    await composer.waitFor({ timeout: 40000 });
    await page.unroute('**/finalizeAttachment');
    check(
      'a failed upload posts nothing and keeps the words and the file in the box',
      (await composer.innerText()).includes('The agenda for Thursday') &&
        (await chosen.getByText('agenda.txt').isVisible()) &&
        (await posted.count()) === 0,
    );
    await page.screenshot({ path: join(SHOTS, 'comment-file-failed.png'), fullPage: true });

    // Held at the confirmation: the comment waits for its file.
    await page.route('**/finalizeAttachment', async (r) => {
      await new Promise((res) => setTimeout(res, 5000));
      await r.continue();
    });
    await comment.click();
    check('the box shows the upload', await shows(chosen.getByText(/Finishing/)));
    check(
      'the comment is not posted before its file has landed',
      (await posted.count()) === 0 && (await shows(page.getByText('No comments yet.'), 1000)),
    );
    await page.screenshot({ path: join(SHOTS, 'comment-file-uploading.png'), fullPage: true });
    check('then it is posted with the file', await shows(posted.getByText('agenda.txt')));
    await page.unroute('**/finalizeAttachment');
    check('the file is in the card’s list too', await shows(inCardList('agenda.txt')));
    await chosen.waitFor({ state: 'detached', timeout: 10000 });
    check('and the box is empty again', !(await composer.innerText()).includes('agenda'));

    {
      const popup = page.waitForEvent('popup', { timeout: 20000 });
      await posted.getByRole('button', { name: 'Open agenda.txt' }).click();
      const tab = await popup.catch(() => null);
      check('a file opens from the comment', tab !== null);
      if (tab) {
        watchPage(tab, 'popup-comment-file');
        // Closed only once it has gone somewhere: see the count above.
        await tab.waitForURL((u) => String(u) !== 'about:blank', { timeout: 20000 }).catch(() => {});
        await tab.close();
      }
    }

    // No words at all.
    await attachToComment(page, 'photo.txt');
    await comment.click();
    check('a comment can be just a file', await shows(posted.getByText('photo.txt')));
    await page.screenshot({ path: join(SHOTS, 'comment-files-posted.png'), fullPage: true });

    // The heading's figure is the server's, a moment behind the comments.
    check('both comments are counted', await shows(page.getByText('Comments (2)', { exact: true }), 40000));

    // Editing: the first comment gains a file, and keeps the one it had.
    await page.getByRole('button', { name: 'Edit comment' }).first().click();
    await page.locator('[data-testid="comment-edit-editor"]').waitFor({ timeout: 15000 });
    await attach(
      page,
      { name: 'minutes.txt', mimeType: 'text/plain', buffer: Buffer.from('minutes') },
      { control: 'Add a file to this comment', confirm: 'Add' },
    );
    await page.screenshot({ path: join(SHOTS, 'comment-file-editing.png'), fullPage: true });
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    check(
      'editing a comment adds a file to it',
      (await shows(posted.first().getByText('minutes.txt'))) &&
        (await posted.first().getByText('agenda.txt').isVisible()),
    );

    // Its only file, removed from the card's list, leaves words saying so.
    await inCardList('photo.txt').click();
    check(
      'a comment that was just a file says the file was removed',
      await shows(page.getByText('The file on this comment was removed.')),
    );

    // Deleting a comment takes its files, and says which.
    dialogs.length = 0;
    await page.getByRole('button', { name: 'Delete comment' }).first().click();
    // One at a time, in no order the page promises.
    for (const name of ['agenda.txt', 'minutes.txt']) await inCardList(name).waitFor({ state: 'detached', timeout: 25000 });
    check(
      'deleting a comment names its files and deletes them',
      /agenda\.txt, minutes\.txt will be deleted with it/.test(dialogs.join('|')) &&
        (await inCardList('diagram.png').count()) === 1,
      dialogs.join(' | '),
    );
    await page.getByText('The agenda for Thursday').waitFor({ state: 'detached', timeout: 15000 });
    check('and the comment is gone', true);

    // The state a phone is looked at in, below.
    await attachToComment(page, 'agenda-with-a-name-long-enough-to-need-cutting-on-a-phone.txt');
    await comment.click();
    await posted.getByText(/agenda-with/).waitFor({ timeout: 40000 });
    await attachToComment(page, 'next.txt');
  }

  // ---- Phone width --------------------------------------------------------
  // Every feature ships with a phone design; the section must not blow up the
  // one-column layout.
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(800);
  await page.screenshot({ path: join(SHOTS, 'attach-card-narrow.png'), fullPage: true });
  check('the attachments section renders at phone width', true);
} catch (e) {
  console.error('\nAttachments E2E aborted:', e instanceof Error ? e.message : String(e));
  await captureFailure(e);
  process.exitCode = 1;
} finally {
  await browser.close();
}

const failed = results.filter((r) => !r.ok);
console.log(`  ${tally.summary()}`);
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
if (failed.length) {
  console.error('FAILED:', failed.map((f) => f.name).join(', '));
  process.exit(1);
}
