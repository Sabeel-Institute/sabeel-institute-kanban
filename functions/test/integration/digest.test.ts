import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { digestFigures, runWeeklyDigest } from '../../src/digest';
import type { MailSender } from '../../src/mailSender';
import { adminDb, makeUser, shutdown } from './emulatorClient';

/**
 * The weekly email against real documents: who is sent it, once each, and that
 * its figures are the Stats counters'. Dates in 2031, which no other suite uses.
 */

// A Monday. Its email is about Sunday 2 to Saturday 8 March, and the clocks go
// forward in Houston on the 9th, between that week and the morning it is sent.
const MONDAY = '2031-03-10';
const WEEK = '2031-03-02';
const EVERYBODY = ['dg_ada', 'dg_ben', 'dg_off', 'dg_gone', 'dg_member'];

const days = (scope: string, month: string, value: Record<string, unknown>) =>
  adminDb().doc(`stats/${scope}/months/${month}`).set({ scope, month, days: value });
const since = (day: string) => adminDb().doc('stats/_all').set({ countedSince: day }, { merge: true });
let before: string | undefined;

/** Collects what would go, and fails for the addresses named. */
function post(broken: string[] = []) {
  const sent: { to: string; raw: string; text: string }[] = [];
  const send: MailSender = async (m) => {
    if (broken.includes(m.to)) throw new Error('no such mailbox');
    sent.push(m);
    return { status: 'sent', messageId: `id-${m.to}` };
  };
  // Other suites leave admins behind; only this one's are asked about.
  return { send, to: () => sent.map((m) => m.to).filter((a) => a.startsWith('dg_')).sort(), sent };
}
const address = (uid: string) => `${uid}@oursabeel.com`;

beforeAll(async () => {
  before = (await adminDb().doc('stats/_all').get()).get('countedSince') as string | undefined;
  for (const uid of EVERYBODY) {
    await makeUser({
      uid, email: address(uid), displayName: uid.slice(3),
      role: uid === 'dg_member' ? 'member' : 'admin', status: uid === 'dg_gone' ? 'disabled' : 'active',
    });
  }
  await adminDb().doc('users/dg_off').update({ notifyPrefs: { weeklyDigest: false } });

  await days('_all', '2031-03', {
    // The day before the week and the day after it, which must not leak in.
    '01': { cardsCreated: 7, comments: 1, actors: ['dg_ada'], changesBy: { dg_ada: 8 } },
    '02': { cardsCreated: 2, actors: ['dg_ada'], changesBy: { dg_ada: 5 }, agentChangesBy: { dg_ada: 2 } },
    '08': { comments: 3, actors: ['dg_ada', 'dg_member'], changesBy: { dg_ada: 1, dg_member: 3 } },
    '09': { cardsCreated: 50, actors: ['dg_ben'], changesBy: { dg_ben: 50 } },
  });
  await days('_all', '2031-02', { 23: { cardsCreated: 1, actors: ['dg_ben'], changesBy: { dg_ben: 1 } } });
  await days('dg_b1', '2031-03', { '02': { changesBy: { dg_ada: 5 } }, '08': { changesBy: { dg_ada: 1 } }, '09': { changesBy: { dg_ben: 50 } } });
  await days('dg_b2', '2031-03', { '08': { changesBy: { dg_member: 3 } } });
  await days('_agents', '2031-03', { '03': { agentReadsBy: { dg_ada: 4, dg_ben: 6 }, agentWritesBy: { dg_ada: 1 } } });

  const lanes = {
    lanesOn: true, lanes: [{ id: 'l', name: 'L' }], doneColumnId: 'done',
    columns: [{ id: 'todo', name: 'To Do' }, { id: 'done', name: 'Done' }], columnIds: ['todo', 'done'],
  };
  const board = (name: string, more = {}) => ({
    name, description: '', archived: false, columns: [{ id: 'todo', name: 'To Do' }], columnIds: ['todo'],
    memberUids: [], memberProfiles: {}, activeCardCount: 0, createdAt: 1, createdBy: 'seed', ...more,
  });
  await adminDb().doc('boards/dg_b1').set(board('Digest one', lanes));
  await adminDb().doc('boards/dg_b2').set(board('Digest two'));
  await adminDb().doc('boards/dg_b3').set(board('Digest archived', { archived: true }));
  const card = (id: string, boardId: string, more = {}) => adminDb().doc(`cards/${id}`).set({
    boardId, title: id, columnId: 'todo', archived: false, dueDate: '2031-03-09', createdAt: 1, createdBy: 'seed', ...more,
  });
  await card('dg_late1', 'dg_b1');
  await card('dg_late2', 'dg_b1');
  await card('dg_late3', 'dg_b2');
  // None of these is overdue: finished, archived, due today, no date, an archived board's.
  await card('dg_not1', 'dg_b1', { columnId: 'done' });
  await card('dg_not2', 'dg_b1', { archived: true });
  await card('dg_not3', 'dg_b1', { dueDate: MONDAY });
  await card('dg_not4', 'dg_b1', { dueDate: '' });
  await card('dg_not5', 'dg_b3');
});

afterAll(async () => {
  if (before) await since(before);
  await shutdown();
});

const mine = <T extends { name: string }>(bars: T[]) => bars.filter((b) => b.name.startsWith('Digest'));

describe('the week’s figures', () => {
  it('are the counters’ for Sunday to Saturday, with what was made by hand told apart', async () => {
    await since('2031-03-02');
    const f = (await digestFigures(MONDAY, adminDb()))!;
    expect(f).toMatchObject({
      from: WEEK, to: '2031-03-08', days: [5, 0, 0, 0, 0, 0, 4],
      cardsCreated: { now: 2, before: null }, comments: { now: 3, before: null },
      activePeople: { now: 2, before: null }, usingAgents: { now: 2, before: null },
      agentActions: { now: 11, before: null }, changes: { now: 9, before: null },
    });
    expect(f.people).toEqual([
      { name: 'ada', hand: 4, agentWrites: 1, agentReads: 4 },
      { name: 'ben', hand: 0, agentWrites: 0, agentReads: 6 },
      { name: 'member', hand: 3, agentWrites: 0, agentReads: 0 },
    ]);
    expect(mine(f.boards).map((b) => [b.name, b.value])).toEqual([['Digest one', 6], ['Digest two', 3]]);
    expect(mine(f.overdueBoards).map((b) => [b.name, b.value])).toEqual([['Digest one', 2], ['Digest two', 1]]);
    expect(f.boards[0].url).toMatch(/\/b\/dg_b1$/);
  });

  it('compare with the week before only when all of it was counted', async () => {
    await since('2031-02-24');
    expect((await digestFigures(MONDAY, adminDb()))!.changes.before).toBeNull();
    await since('2031-02-23');
    const f = (await digestFigures(MONDAY, adminDb()))!;
    expect(f.changes.before).toBe(9);
    expect(f.activePeople.before).toBe(2);
    expect(f.cardsCreated.before).toBe(8);
  });

  it('are none until a full week has been counted, and nobody is sent anything', async () => {
    await since('2031-03-03');
    const { send, sent } = post();
    expect(await runWeeklyDigest(send, MONDAY, adminDb())).toEqual({ sent: 0, failed: 0 });
    expect(sent).toEqual([]);
    expect((await adminDb().doc(`digests/${WEEK}`).get()).exists).toBe(false);
  });
});

describe('who is sent it', () => {
  it('every active admin who has not turned it off, one bad address aside, and once', async () => {
    await since(WEEK);
    const first = post([address('dg_ben')]);
    const done = await runWeeklyDigest(first.send, MONDAY, adminDb());
    expect(first.to()).toEqual([address('dg_ada')]);
    expect(done.failed).toBe(1);
    const mail = first.sent.find((m) => m.to === address('dg_ada'))!;
    expect(mail.raw).toContain(`To: ${address('dg_ada')}\r\n`);
    expect(mail.raw).toContain('Content-ID: <sabeel-logo>');
    // Nobody's address is in anybody else's copy.
    expect(mail.raw).not.toContain(address('dg_ben'));

    const sentTo = adminDb().collection(`digests/${WEEK}/sent`);
    expect((await sentTo.doc('dg_ada').get()).data()).toMatchObject({ status: 'sent', messageId: `id-${address('dg_ada')}` });
    expect((await sentTo.doc('dg_ben').get()).data()).toMatchObject({ status: 'failed', error: 'no such mailbox' });

    // The same week again: nobody, the failed one included.
    const again = post();
    expect(await runWeeklyDigest(again.send, MONDAY, adminDb())).toEqual({ sent: 0, failed: 0 });
    expect(again.sent).toEqual([]);
  });

  it('next week compares overdue cards with the number this week was sent with', async () => {
    const kept = (await adminDb().doc(`digests/${WEEK}`).get()).get('overdue') as number;
    expect(kept).toBeGreaterThanOrEqual(3);
    const next = (await digestFigures('2031-03-17', adminDb()))!;
    expect(next.overdue.before).toBe(kept);
    expect(next.from).toBe('2031-03-09');
  });
});
