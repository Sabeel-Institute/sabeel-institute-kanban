// Seed the emulators with something worth looking at, by driving the UI.
//
// Deliberately NOT direct Firestore writes: going through the app exercises the
// same callables and rules a real user hits, so a seed that succeeds is also
// evidence the flow works. It also means the seed cannot drift from the schema.
//
// Usage: npm run seed  (emulators + `npm run dev:web` must already be running)
import { chromium } from 'playwright';
import { execFileSync } from 'node:child_process';
import { PORTS } from './lib/emulators.mjs';
import { RULES_TITLE } from './lib/rules.mjs';

const BASE = process.env.E2E_BASE ?? `http://127.0.0.1:${PORTS.web}/`;

/**
 * A step the seed could not do. For a developer the rest of a partial seed is
 * still worth having, so it says so and carries on. Under SEED_STRICT
 * (`sabeel-ci native-e2e` sets it) it fails here instead: a flow that later
 * reads what the step never wrote fails far from the cause (#195: a busy Mac
 * timed out the attachment, the comment after it was skipped, and
 * `maestro/board.yaml` failed on both tries looking for it).
 */
function skipped(what, e) {
  if (process.env.SEED_STRICT === '1') throw new Error(`could not seed ${what}`, { cause: e });
  console.warn(`could not seed ${what} — continuing:`, String(e).slice(0, 160));
}

// Seed the shapes that BREAK layouts, not just tidy ones. Every phone-layout bug
// filmed so far needed one of these two and the seed had neither, so the board
// looked fine locally and wrong on a real board:
//
//   - a column name too long for the phone pager, which used to paint over the
//     "Previous column" arrow;
//   - a column with more cards than fit on one screen, which is what exposed a
//     content-sized list on web (last card clipped, "+ Add card" unreachable,
//     nothing scrolling).
const LONG_COLUMN = 'Fundraising Strategy & Community Outreach';
const COLUMNS = [LONG_COLUMN, 'Blocked', 'Review', 'Ready to ship', 'Waiting on donor', 'Parked'];
const CARDS = [
  'Book the venue',
  'Confirm the caterer',
  'Draft the donor letter',
  'Design the programme',
  'Chase outstanding pledges',
  'Brief the volunteers',
  'Confirm exact ask based on rental vs. property',
  'Set total dollar target for the fundraiser',
  'Approve suggested giving levels and what each enables',
  'Reserve the overflow parking',
  'Order the printed programmes',
  'Line up the sound system',
  'Write the thank-you letter template',
  'Reconcile the pledge spreadsheet',
];

async function open(browser) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await ctx.newPage();
  page.on('dialog', (d) => d.accept());
  await page.goto(BASE, { waitUntil: 'networkidle' });
  return page;
}

const browser = await chromium.launch();

/**
 * Did this account land on the approval gate, or is it already through?
 *
 * A first sign-in can stop on the app's "Still setting up your account" (a
 * profile write the emulator's listener missed; lib/signin.mjs), and is then
 * answered with the app's own Try again, as a person would.
 */
async function signIn(page, who) {
  const button = page.getByRole('button', { name: who, exact: true });
  await button.click();
  const gate = page.getByText('Waiting for approval');
  const through = page.getByText('Boards', { exact: true });
  const slow = page.getByText('Still setting up your account', { exact: true });
  // What the sign-in screen says when the Auth emulator did not answer in time
  // (`auth/network-request-failed`), which an iPhone simulator's Mac at load
  // 100 causes. The buttons stay, and a person presses theirs again; pressing
  // clears the message, so it is waited away before looking again.
  const unreachable = page.getByText('Cannot reach the server', { exact: false });
  for (let attempt = 0; attempt < 4; attempt += 1) {
    await gate.or(through).or(slow).or(unreachable).first().waitFor({ timeout: 60000 }).catch(() => {});
    if (await unreachable.isVisible().catch(() => false)) {
      console.log(`  ${who}: the app could not reach the Auth emulator — signing in again`);
      await button.click({ timeout: 60000 });
      await unreachable.waitFor({ state: 'detached', timeout: 30000 }).catch(() => {});
      continue;
    }
    if (!(await slow.isVisible().catch(() => false))) break;
    console.log(`  ${who}: "Still setting up your account" — pressing the app's Try again`);
    await page.getByRole('button', { name: 'Try again', exact: true }).click();
    await slow.waitFor({ state: 'detached', timeout: 30000 }).catch(() => {});
  }
  return gate.isVisible().catch(() => false);
}

/**
 * Agree to the institute's rules if this account is being asked to.
 *
 * Every account sees the rules screen once, after approval. A re-run against a
 * seeded emulator finds them already accepted, so this waits for whichever
 * comes first, the rules or the app, and agrees only to the first. (The
 * browser suites use the strict `agreeToRules`; a seed has to be re-runnable.)
 */
async function agreeIfAsked(page) {
  const rules = page.getByText(RULES_TITLE, { exact: true });
  const app = page.getByRole('button', { name: 'More' });
  await Promise.race([
    rules.waitFor({ timeout: 40000 }).catch(() => {}),
    app.waitFor({ timeout: 40000 }).catch(() => {}),
  ]);
  if (await rules.isVisible().catch(() => false)) {
    await page.getByRole('button', { name: 'I agree', exact: true }).click();
    await app.waitFor({ timeout: 40000 });
  }
}

// The first account has to be granted out of band — there is no admin yet to
// approve it. That is the same bootstrap a real deployment goes through.
//
// Every step below is skipped if it has already happened, so the seed can be
// re-run against an emulator that is partly populated (an interrupted run, or a
// session where you already signed in) without erroring or duplicating.
const admin = await open(browser);
if (await signIn(admin, 'faisal')) {
  execFileSync('bash', ['scripts/grant-admin.sh', 'faisal@oursabeel.com'], {
    stdio: 'inherit',
  });
}
await agreeIfAsked(admin);
await admin.getByRole('button', { name: 'New board' }).waitFor({ timeout: 40000 });

// Two colleagues sign in and wait, then get approved — and, their pages still
// open, agree to the rules the approval brings up.
const colleagues = [];
for (const who of ['sara', 'omar']) {
  const p = await open(browser);
  await signIn(p, who);
  colleagues.push(p);
}
// Section/account actions live in the app-wide nav now: People is inside the
// Account menu (bottom of the left rail on wide, where this seed runs).
await admin.getByRole('button', { name: 'More' }).click();
await admin.getByRole('button', { name: 'People' }).click();
// Wait for the QUEUE, not for the word "People".
//
// "People" is the Account-menu item AND the screen heading, so it is on screen
// before the user list has loaded. The loop below then sampled an empty list,
// broke on its first pass, and left every seeded run with two PENDING accounts
// and a one-person board — which is what every manual figure and every local
// hand-test has been showing since the People screen moved into the nav. The
// approve click itself was never broken; the wait in front of it was.
await admin
  .getByRole('button', { name: 'Approve' })
  .first()
  .waitFor({ timeout: 25000 })
  // A re-run against a seeded emulator has nobody left to approve.
  .catch(() => undefined);
await pressEachUntilNone(admin, admin.getByRole('button', { name: 'Approve' }), 'approving');
await admin.getByRole('button', { name: 'Back' }).first().click();
for (const p of colleagues) await agreeIfAsked(p);

/**
 * Press the first of a list of rows until none is left, each press taking its
 * row off the list once its callable lands (approving someone, adding them to
 * the board). Waits on that, not on a clock: every row is disabled while one
 * press is on its way, and on a loaded runner (an iPhone simulator's Mac at
 * load 120) the callable can take longer than Playwright's click timeout,
 * which is how a fixed sleep here failed v0.17.0's iPhone run.
 */
async function pressEachUntilNone(page, rows, doing) {
  const SLOW = 120_000;
  for (;;) {
    const before = await rows.count();
    if (before === 0 || !(await rows.first().isVisible().catch(() => false))) return;
    await rows.first().click({ timeout: SLOW });
    const deadline = Date.now() + SLOW;
    while ((await rows.count()) >= before) {
      if (Date.now() > deadline) throw new Error(`${doing}: a row stayed on the list ${SLOW / 1000} s after its press`);
      await page.waitForTimeout(250);
    }
  }
}

/**
 * Fill a field and act on it, re-filling if the value is wiped underneath us.
 *
 * These are controlled React inputs, and the previous write's Firestore snapshot
 * lands asynchronously. The sequence that fails: fill "Blocked", the snapshot
 * from the PREVIOUS column add arrives, React re-renders from state that does
 * not have the new text, the field goes empty, and the add button — which is
 * gated on the text — disables. The click then waits on a permanently disabled
 * control and times out 30s later pointing at the BUTTON, which reads as "the
 * button is broken".
 *
 * Checking the value once immediately after filling is NOT enough: that check
 * passes, and the wipe happens after it. So this retries the whole
 * fill-then-confirm-enabled cycle, which is robust whatever the cause.
 *
 * Used for every controlled input here — board name, column, label, card title.
 */
async function fillThen(page, placeholder, value, act) {
  for (let attempt = 1; attempt <= 6; attempt += 1) {
    await page.getByPlaceholder(placeholder).fill(value);
    try {
      await act({ timeout: 4000 });
      return;
    } catch {
      // Either the value was wiped or the control is still busy from the
      // previous write. Both are answered by filling again and retrying.
      await page.waitForTimeout(500);
    }
  }
  throw new Error(`"${placeholder}" would not accept ${JSON.stringify(value)} — the field kept being cleared`);
}

// A board with MANY columns — the case that shows whether the layout holds up.
//
// Wait for the board LIST to actually render before deciding whether the board
// exists. Sampling it immediately reports "not found" while the live query is
// still in flight, so every re-run created another duplicate board — which is
// how five "Fundraising 2026" boards appeared in one session.
await admin.getByRole('button', { name: 'New board' }).waitFor({ timeout: 30000 });
await admin.waitForTimeout(2500);
const existing = admin.getByText('Fundraising 2026').first();
if (await existing.isVisible().catch(() => false)) {
  await existing.click();
} else {
  await admin.getByRole('button', { name: 'New board' }).click();
  await fillThen(admin, 'Board name', 'Fundraising 2026', (o) =>
    admin.getByRole('button', { name: 'Create', exact: true }).click(o),
  );
}
await admin.getByText('To Do').first().waitFor({ timeout: 30000 });

await admin.getByRole('button', { name: 'Board settings' }).click();
await admin.getByText('Board settings').waitFor({ timeout: 25000 });
// Board settings is a list of pages; at this width the list runs down the side
// and a row opens its page beside it.
const settingsPage = async (name) => {
  await admin.getByRole('button', { name, exact: true }).click();
};
await settingsPage('Columns');
await admin.getByPlaceholder('New column name').waitFor({ timeout: 25000 });
for (const name of COLUMNS) {
  if (await admin.getByText(name).first().isVisible().catch(() => false)) continue;
  await fillThen(admin, 'New column name', name, (o) =>
    admin.getByRole('button', { name: 'Add column' }).click(o),
  );
  await admin.getByText(name).first().waitFor({ timeout: 25000 });
}
// Let the column writes settle: the settings controls disable while one is in
// flight, and firing the next click into a disabled button just times out.
await admin.waitForTimeout(2000);
// An institute label from the one place they are made, then a label of this
// board's own in its settings.
try {
  await admin.getByRole('button', { name: 'More' }).first().click();
  // In the sheet: Board settings, behind it, has a Labels page of its own.
  await admin.getByRole('dialog').getByRole('button', { name: /^Labels/ }).click();
  await admin.getByPlaceholder('New label name').waitFor({ timeout: 25000 });
  if (!(await admin.getByText('urgent', { exact: true }).first().isVisible().catch(() => false))) {
    await fillThen(admin, 'New label name', 'urgent', (o) =>
      admin.getByRole('button', { name: 'Add label' }).click(o),
    );
    await admin.getByText('urgent', { exact: true }).first().waitFor({ timeout: 25000 });
  }
  // Back to Board settings, where the next label is the board's own.
  await admin.getByRole('button', { name: 'Back' }).first().click();
  await admin.getByPlaceholder('New column name').waitFor({ timeout: 25000 });
} catch (e) {
  skipped('an institute label', e);
}
await settingsPage('Labels');
await admin.getByPlaceholder('New label name').waitFor({ timeout: 25000 });
for (const label of ['donor-facing']) {
  if (await admin.getByText(label).first().isVisible().catch(() => false)) continue;
  try {
    // Wait for the control to be ENABLED, not merely present. The settings
    // controls disable while a write is in flight, so the second label's click
    // landed on a disabled button and timed out — which is why every seeded
    // board had "urgent" and not "donor-facing", warned about it, and carried
    // on. Same trap as the column loop above, which is why that one has a
    // blanket sleep; waiting on the actual state is the better version.
    const add = admin.getByRole('button', { name: 'Add label' });
    await add.waitFor({ state: 'visible', timeout: 15000 });
    for (let i = 0; i < 30 && (await add.isDisabled().catch(() => false)); i += 1) {
      await admin.waitForTimeout(500);
    }
    await fillThen(admin, 'New label name', label, (o) => add.click(o));
    await admin.getByText(label).first().waitFor({ timeout: 25000 });
  } catch (e) {
    // Labels are decoration for a dev seed; a board without them is still
    // worth testing, so this must not abort a developer's run.
    skipped(`label "${label}"`, e);
  }
}
// Everyone available gets added, so assignment and @mentions have real targets.
//
// Each candidate is one pressable row named "Add <person> to this board" — NOT a
// bare "Add" button, which is what this looked for until 2026-07-27. Since the
// member picker became an icon + rows, the loop found nothing, broke on its
// first pass and silently seeded a board with no members.
await settingsPage('People');
await admin.getByText(/^Members \(/).first().waitFor({ timeout: 25000 });
await admin
  .getByRole('button', { name: /^Add someone/ })
  .click()
  .catch(() => undefined);
await pressEachUntilNone(
  admin,
  admin.getByRole('button', { name: /^Add .* to this board$/ }),
  'adding a member',
);
await admin.getByRole('button', { name: 'Back' }).first().click();
await admin.getByText('To Do').first().waitFor({ timeout: 30000 });

for (const title of CARDS) {
  if (await admin.getByText(title).first().isVisible().catch(() => false)) continue;
  await admin.getByRole('button', { name: '+ Add card' }).first().click();
  await fillThen(admin, 'Card title', title, async () => {
    await admin.keyboard.press('Enter');
    await admin.getByText(title).first().waitFor({ timeout: 4000 });
  });
  await admin.getByText(title).first().waitFor({ timeout: 25000 });
}

// One card carries an attachment, so the manual's card figure shows the
// Attachments section with something in it rather than an empty state.
try {
  await admin.getByText('Draft the donor letter').first().click();
  await admin.getByRole('button', { name: 'Attach a file' }).waitFor({ timeout: 25000 });
  // A re-seed must not add a second copy, so it looks first, once the list
  // has answered: "No files yet." or a count.
  await admin.getByText(/^(No files yet\.|Attachments \(\d+\))$/).first().waitFor({ timeout: 25000 });
  if (!(await admin.getByText('donor-letter-draft.pdf').first().isVisible().catch(() => false))) {
    const chooser = admin.waitForEvent('filechooser', { timeout: 20000 });
    await admin.getByRole('button', { name: 'Attach a file' }).click();
    await (await chooser).setFiles({
      name: 'donor-letter-draft.pdf',
      mimeType: 'application/pdf',
      buffer: Buffer.from('%PDF-1.4\n% seeded for the manual\n%%EOF\n'),
    });
    // Picking a file opens the naming sheet — the document is the upload's
    // authorization and cannot be updated afterwards, so the name is chosen here
    // or not at all. Accept what the picker gave.
    const nameField = admin.getByPlaceholder('File name');
    await nameField.waitFor({ timeout: 20000 });
    await admin.getByRole('button', { name: 'Upload', exact: true }).click();
    await admin.getByText('donor-letter-draft.pdf').first().waitFor({ timeout: 40000 });
  }
  await admin.getByRole('button', { name: 'Back' }).first().click();
  await admin.getByText('To Do').first().waitFor({ timeout: 25000 });
} catch (e) {
  skipped('an attachment', e);
}

// One comment with more than one block, through the real composer. A phone draws
// a comment as one text view, and `maestro/board.yaml` selects all of this one.
try {
  const first = 'Two things before we book:';
  await admin.getByText('Book the venue').first().click();
  await admin.getByRole('button', { name: 'Attach a file' }).waitFor({ timeout: 25000 });
  if (!(await admin.getByText(first).first().isVisible().catch(() => false))) {
    const composer = admin.locator('[contenteditable="true"]').last();
    await composer.click();
    await admin.keyboard.type(first);
    await admin.keyboard.press('Enter');
    await admin.getByRole('button', { name: 'Bullet list', exact: true }).first().click();
    await admin.waitForTimeout(400);
    await admin.keyboard.type('Confirm the hall is free on the Saturday, and that the side rooms come with it.');
    await admin.keyboard.press('Enter');
    await admin.keyboard.type('Ask whether the deposit can wait until the pledges are in.');
    await admin.keyboard.press('Enter');
    await admin.keyboard.press('Enter');
    await admin.keyboard.type('I can call them on Thursday.');
    await admin.getByRole('button', { name: 'Comment', exact: true }).click();
    await admin.getByText(first).first().waitFor({ timeout: 25000 });
  }
  await admin.getByRole('button', { name: 'Back' }).first().click();
  await admin.getByText('To Do').first().waitFor({ timeout: 25000 });
} catch (e) {
  skipped('a comment', e);
}

// A board with lanes, beside the plain one and never instead of it: a program
// divided into Planning, Marketing and Supplies. One card is added before lanes
// go on, so it sits under No lane; two are moved to the finished column and
// one is given a past due date, so the lanes' badges, and the overview's
// marks, show three different states.
const LANES_BOARD = 'Summer Program 2027';
const LANES = ['Planning', 'Marketing', 'Supplies'];
const LANE_CARDS = [
  ['Confirm the dates', 'Planning'],
  ['Book the hall', 'Planning'],
  ['Design the flyer', 'Marketing'],
  ['Open registration', 'Marketing'],
  ['Order the books', 'Supplies'],
];
try {
  await admin.getByRole('button', { name: 'Boards', exact: true }).first().click();
  await admin.getByRole('button', { name: 'New board' }).waitFor({ timeout: 25000 });
  if (!(await admin.getByText(LANES_BOARD).first().isVisible().catch(() => false))) {
    await admin.getByRole('button', { name: 'New board' }).click();
    await fillThen(admin, 'Board name', LANES_BOARD, (o) =>
      admin.getByRole('button', { name: 'Create', exact: true }).click(o),
    );
    await admin.getByText('To Do').first().waitFor({ timeout: 30000 });
    // With lanes on, the board is a grid and To Do's heading + asks for the
    // lane; before, the column's own + Add card.
    const addTo = async (title, lane) => {
      if (lane) await admin.getByRole('button', { name: 'Add a card to To Do', exact: true }).click();
      else await admin.getByRole('button', { name: '+ Add card' }).first().click();
      await admin.getByPlaceholder('Card title').fill(title);
      if (lane) await admin.getByLabel('Lane', { exact: true }).selectOption({ label: lane });
      await admin.getByRole('button', { name: 'Add card', exact: true }).click();
      await admin.getByText(title).first().waitFor({ timeout: 25000 });
    };
    await addTo('Find a photographer');

    await admin.getByRole('button', { name: 'Board settings' }).click();
    await settingsPage('Lanes');
    await admin.getByRole('switch', { name: 'Lanes on this board' }).click();
    await admin.getByPlaceholder('New lane name').waitFor({ timeout: 25000 });
    for (const lane of LANES) {
      await fillThen(admin, 'New lane name', lane, (o) =>
        admin.getByRole('button', { name: 'Add lane' }).click(o),
      );
      await admin.getByRole('button', { name: `Rename lane ${lane}` }).waitFor({ timeout: 25000 });
    }
    // Its details: the two dates other screens read, and two of its own.
    await settingsPage('Details');
    await admin.getByRole('button', { name: 'Add details' }).click();
    const addField = async (typeLabel, name) => {
      await admin.getByLabel('Type', { exact: true }).selectOption({ label: typeLabel });
      if (name) {
        await fillThen(admin, 'Field name, such as Teachers', name, (o) =>
          admin.getByRole('button', { name: 'Add field' }).click(o),
        );
      } else {
        await admin.getByRole('button', { name: 'Add field' }).click();
      }
      await admin.getByRole('button', { name: `Remove field ${name || typeLabel.split(' (')[0]}` }).waitFor({ timeout: 25000 });
    };
    await addField('Start date (read by other screens)');
    await addField('End date (read by other screens)');
    await addField('Text', 'Teachers');
    await addField('Link', 'Zoom link');
    await admin.getByRole('button', { name: 'Done', exact: true }).click();
    await admin.getByLabel('Start date', { exact: true }).fill('2027-06-21');
    await admin.getByText('21 Jun 2027').waitFor({ timeout: 25000 }).catch(() => undefined);
    for (const [field, value] of [
      ['Teachers', 'Sara and Omar'],
      ['Zoom link', 'https://meet.example.org/summer'],
    ]) {
      await admin.getByRole('button', { name: `Edit ${field}` }).click();
      await admin.getByLabel(field, { exact: true }).fill(value);
      await admin.getByRole('button', { name: `Save ${field}` }).click();
      await admin.getByText(value).waitFor({ timeout: 25000 });
    }

    await settingsPage('People');
    await admin.getByRole('button', { name: /^Add someone/ }).click().catch(() => undefined);
    await pressEachUntilNone(
      admin,
      admin.getByRole('button', { name: /^Add .* to this board$/ }),
      'adding a member to the lanes board',
    );
    await admin.getByRole('button', { name: 'Back' }).first().click();
    await admin.getByText('To Do').first().waitFor({ timeout: 25000 });

    for (const [title, lane] of LANE_CARDS) await addTo(title, lane);

    // Three lanes in three states, for the board's headings and the overview:
    // Planning part finished, Marketing late, Supplies all finished.
    const openCard = async (title, edit) => {
      await admin.getByText(title).first().click();
      await edit();
      await admin.waitForTimeout(1500);
      await admin.getByRole('button', { name: 'Back' }).first().click();
      await admin.getByText('To Do').first().waitFor({ timeout: 25000 });
    };
    const toDone = () => admin.getByLabel('Column', { exact: true }).selectOption({ label: 'Done' });
    await openCard('Confirm the dates', toDone);
    await openCard('Order the books', toDone);
    await openCard('Design the flyer', () => admin.getByLabel('Due date', { exact: true }).fill('2026-01-15'));
  }
} catch (e) {
  skipped('the lanes board', e);
}

// A second program, cloned from the first as staff would make one, so the
// overview has two boards under one heading of lane names. The clone has no
// details, so it is given its own start date.
const SECOND_PROGRAM = 'Autumn Program 2027';
try {
  await admin.getByRole('button', { name: 'Boards', exact: true }).first().click();
  await admin.getByRole('button', { name: 'New board' }).waitFor({ timeout: 25000 });
  await admin.waitForTimeout(1500);
  if (!(await admin.getByText(SECOND_PROGRAM, { exact: true }).first().isVisible().catch(() => false))) {
    await admin.getByText(LANES_BOARD, { exact: true }).first().click({ button: 'right' });
    await admin.getByLabel('Name of the clone').fill(SECOND_PROGRAM);
    await admin.getByRole('button', { name: 'Clone', exact: true }).click();
    await admin.getByText('To Do').first().waitFor({ timeout: 30000 });
    await admin.getByRole('button', { name: 'Board settings' }).click();
    await settingsPage('Details');
    await admin.getByLabel('Start date', { exact: true }).fill('2027-09-13');
    await admin.getByText('13 Sept 2027').or(admin.getByText('13 Sep 2027')).first().waitFor({ timeout: 25000 }).catch(() => undefined);
  }
} catch (e) {
  skipped('the second program', e);
}

// A third program with eight lanes, too many for a phone to write their names
// straight: the overview slants them, the layout the phones must be seen to
// draw (Maestro's overview screenshot), beside the two straight-named ones.
const CAMP = 'Summer Camp 2027';
const CAMP_LANES = ['Planning', 'Curriculum', 'Staffing', 'Supplies', 'Venue', 'Registration', 'Volunteers', 'Food'];
try {
  await admin.getByRole('button', { name: 'Boards', exact: true }).first().click();
  await admin.getByRole('button', { name: 'New board' }).waitFor({ timeout: 25000 });
  await admin.waitForTimeout(1500);
  if (!(await admin.getByText(CAMP, { exact: true }).first().isVisible().catch(() => false))) {
    await admin.getByRole('button', { name: 'New board' }).click();
    await fillThen(admin, 'Board name', CAMP, (o) =>
      admin.getByRole('button', { name: 'Create', exact: true }).click(o),
    );
    await admin.getByText('To Do').first().waitFor({ timeout: 30000 });
    await admin.getByRole('button', { name: 'Board settings' }).click();
    await settingsPage('Lanes');
    await admin.getByRole('switch', { name: 'Lanes on this board' }).click();
    await admin.getByPlaceholder('New lane name').waitFor({ timeout: 25000 });
    for (const lane of CAMP_LANES) {
      await fillThen(admin, 'New lane name', lane, (o) =>
        admin.getByRole('button', { name: 'Add lane' }).click(o),
      );
      await admin.getByRole('button', { name: `Rename lane ${lane}` }).waitFor({ timeout: 25000 });
    }
    await admin.getByRole('button', { name: 'Back' }).first().click();
    await admin.getByText('To Do').first().waitFor({ timeout: 25000 });
    await admin.getByRole('button', { name: 'Add a card to To Do', exact: true }).click();
    await admin.getByPlaceholder('Card title').fill('Book the campsite');
    await admin.getByLabel('Lane', { exact: true }).selectOption({ label: 'Venue' });
    await admin.getByRole('button', { name: 'Add card', exact: true }).click();
    await admin.getByText('Book the campsite').first().waitFor({ timeout: 25000 });
  }
} catch (e) {
  skipped('the camp board', e);
}

// A board marked as a template, so the Boards list has its Templates heading.
const TEMPLATE_BOARD = 'Program template';
try {
  await admin.getByRole('button', { name: 'Boards', exact: true }).first().click();
  await admin.getByRole('button', { name: 'New board' }).waitFor({ timeout: 25000 });
  await admin.waitForTimeout(1500);
  if (!(await admin.getByText(TEMPLATE_BOARD, { exact: true }).first().isVisible().catch(() => false))) {
    await admin.getByRole('button', { name: 'New board' }).click();
    await fillThen(admin, 'Board name', TEMPLATE_BOARD, (o) =>
      admin.getByRole('button', { name: 'Create', exact: true }).click(o),
    );
    await admin.getByText('To Do').first().waitFor({ timeout: 30000 });
    await admin.getByRole('button', { name: 'Board settings' }).click();
    await admin.getByRole('switch', { name: 'This board is a template' }).click();
    await admin.getByText(/^Listed under Templates/).waitFor({ timeout: 25000 });
  }
} catch (e) {
  skipped('the template board', e);
}

// Colours in the Boards list: the three program boards green, Fundraising
// orange, the rest none, so the list shows stripes and an empty one side by
// side. Picked from the stripe, as an admin does. Not optional, unlike the
// boards above: the manual's pictures and the phone flows
// (maestro/board.yaml taps Fundraising's orange stripe) expect stripes, and a seed that carried on without them would let each of
// them run on a list with none.
const BOARD_COLOURS = [
  [LANES_BOARD, 'Green'],
  [CAMP, 'Green'],
  [TEMPLATE_BOARD, 'Green'],
  ['Fundraising 2026', 'Orange'],
];
await admin.getByRole('button', { name: 'Boards', exact: true }).first().click();
await admin.getByRole('button', { name: 'New board' }).waitFor({ timeout: 25000 });
for (const [board, colour] of BOARD_COLOURS) {
  const stripe = admin.getByRole('button', { name: `Colour of ${board}: ${colour}`, exact: true });
  const any = admin.getByRole('button', { name: new RegExp(`^Colour of ${board}: `) }).first();
  await any.waitFor({ timeout: 25000 });
  if (await stripe.isVisible()) continue;
  await any.click();
  await admin.getByRole('button', { name: colour, exact: true }).click();
  await stripe.waitFor({ timeout: 25000 });
}

// The Fundraising board's notes: its quick links and how-tos, written in the
// notes panel as a person would, then edited by a colleague so the history
// has two names in it. Pasted, as links usually arrive, so they carry words.
// Each panel is closed afterwards: open is remembered per person, and the
// manual's pictures of the board show it closed.
const NOTES_HTML = (volunteers) =>
  '<p><b>Forms</b></p><ul>' +
  '<li><a href="https://example.org/gift-aid">Gift Aid declaration</a></li>' +
  '<li><a href="https://example.org/expenses">Expense claim</a>, within a month of spending</li>' +
  (volunteers ? '<li><a href="https://example.org/volunteers">Event volunteer sign-up</a></li>' : '') +
  '</ul><p><b>Shared folders</b></p><ul>' +
  '<li><a href="https://example.org/donor-letters">Donor letters</a>, drafts go here first</li>' +
  `<li><a href="https://example.org/pledges">Pledge tracker</a>, update ${volunteers ? 'after every call' : 'weekly'}</li>` +
  '</ul><p><b>New to fundraising?</b></p><ol>' +
  '<li>Ask an owner of this board to add you.</li>' +
  '<li>Read the <a href="https://example.org/donor-care">donor care guide</a> before your first call.</li>' +
  '<li>Turn on the bell for To Do, so new requests reach you.</li></ol>';

async function writeNotes(page, board, html, done) {
  await page.getByRole('button', { name: 'Boards', exact: true }).first().click();
  await page.getByText(board, { exact: true }).first().click();
  await page.getByText('To Do').first().waitFor({ timeout: 30000 });
  const panel = page.getByTestId('notes-panel');
  const toggle = page.getByRole('button', { name: 'Board notes', exact: true });
  await toggle.waitFor({ timeout: 25000 });
  if (!(await panel.isVisible().catch(() => false))) await toggle.click();
  await panel.waitFor({ timeout: 25000 });
  await page.waitForTimeout(800);
  if (!(await panel.getByText(done).first().isVisible().catch(() => false))) {
    await panel.getByRole('button', { name: 'Edit notes', exact: true }).click();
    const editor = panel.locator('[contenteditable="true"]');
    await editor.click();
    // The platform's select-all: the iOS run seeds from a Mac, where
    // Control+A selected nothing and the paste was added to what was there.
    await page.keyboard.press('ControlOrMeta+a');
    await page.evaluate((h) => {
      const el = document.querySelector('[data-testid="notes-panel"] [contenteditable="true"]');
      const dt = new DataTransfer();
      dt.setData('text/html', h);
      el.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
    }, html);
    await page.waitForTimeout(600);
    await panel.getByRole('button', { name: 'Save', exact: true }).click();
    await panel.getByText(done).first().waitFor({ timeout: 25000 });
  }
  await panel.getByRole('button', { name: 'Close notes', exact: true }).click();
  await panel.waitFor({ state: 'detached', timeout: 25000 });
}
try {
  await writeNotes(admin, 'Fundraising 2026', NOTES_HTML(false), 'Gift Aid declaration');
  await writeNotes(colleagues[0], 'Fundraising 2026', NOTES_HTML(true), 'Event volunteer sign-up');
  // The eight-lane camp, so the notes are seen beside a board that leans on
  // lanes: the panel beside the grid, the page before a column of headings.
  await writeNotes(
    admin,
    CAMP,
    '<p><b>Camp forms</b></p><ul>' +
      '<li><a href="https://example.org/medical">Medical form</a>, one per child</li>' +
      '<li><a href="https://example.org/photos">Photo consent</a></li></ul>' +
      '<p><b>Each morning</b></p><ol><li>Count heads at the gate.</li>' +
      '<li>Check any lane with a red badge first.</li><li>Post the day’s menu by 9.</li></ol>',
    'Medical form',
  );
} catch (e) {
  skipped('the board notes', e);
}

await browser.close();
console.log(
  `Seeded: 3 people, 5 boards (two with ${LANES.length} lanes, one with ${CAMP_LANES.length}, one a template, one with notes), ${COLUMNS.length + 3} columns, ${
    CARDS.length
  } cards.`,
);
console.log(`Open ${BASE} and use the dev sign-in row.`);
