import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';
import { NOTES_DOC_ID, STATS_AGENTS_SCOPE, STATS_ALL_SCOPE, todayInOrgTz, UNKNOWN_ACTOR } from '@sabeel/shared';
import { recordAgentCall, recordStat } from '../../src/stats';
import { adminDb, callFunction, idTokenFor, makeUser, shutdown, stays, waitFor } from './emulatorClient';

// Unique ids — the emulator is shared across the suites in one `emulators:exec`.
const MGR = 'st_mgr';
const B1 = 'st_b1';

/** 20:00 on 28 July in Houston, which is 01:00 on the 29th in UTC. */
const EVENING_IN_HOUSTON = Date.UTC(2026, 6, 29, 1, 0, 0);
/** Any mid-afternoon instant, where UTC and org-local agree on the date. */
const MIDDAY = Date.UTC(2026, 6, 28, 18, 0, 0);

const bucket = async (scope: string, month: string, dd: string) => {
  const snap = await adminDb().doc(`stats/${scope}/months/${month}`).get();
  return snap.data()?.days?.[dd] ?? {};
};

const board = () => ({
  name: 'Counting',
  description: '',
  archived: false,
  columns: [{ id: 'c1', name: 'To Do' }],
  columnIds: ['c1'],
  memberUids: [MGR],
  memberProfiles: {},
  activeCardCount: 0,
  createdAt: 1,
  createdBy: MGR,
});

const card = (over: Record<string, unknown> = {}) => ({
  boardId: B1,
  title: 'x',
  description: '',
  columnId: 'c1',
  rank: 'V',
  assigneeUids: [],
  priority: 'none',
  labelIds: [],
  archived: false,
  commentCount: 0,
  createdAt: 1,
  createdBy: MGR,
  updatedAt: 1,
  updatedBy: MGR,
  ...over,
});

beforeAll(async () => {
  await makeUser({
    uid: MGR,
    email: `${MGR}@oursabeel.com`,
    role: 'organizer',
    status: 'active',
  });
  await adminDb().doc(`boards/${B1}`).set(board());
});

afterAll(async () => {
  await shutdown();
});

describe('recordStat', () => {
  it('creates the bucket and then increments it in place', async () => {
    // The mechanism check. Sentinels are nested inside the `days` map rather
    // than written as dotted field paths — dotted paths only work with
    // `update()`, which fails when the document does not exist yet. If the
    // nested form silently overwrote instead of incrementing, this would be 1.
    const scope = 'st_inc';
    await recordStat(scope, MIDDAY, { comments: 1 }, 'u1');
    await recordStat(scope, MIDDAY, { comments: 1 }, 'u1');
    expect((await bucket(scope, '2026-07', '28')).comments).toBe(2);
  });

  it('writes the board bucket AND the org-wide roll-up', async () => {
    const scope = 'st_fanout';
    await recordStat(scope, MIDDAY, { cardsCreated: 1 }, 'u1');

    expect((await bucket(scope, '2026-07', '28')).cardsCreated).toBe(1);
    // Without this, "All boards" would have to fan in over every board.
    const all = await bucket(STATS_ALL_SCOPE, '2026-07', '28');
    expect(all.cardsCreated).toBeGreaterThanOrEqual(1);
  });

  it('records the day in the ORG timezone, not UTC', async () => {
    // 20:00 in Houston. Filed under UTC this would land on the 29th, moving an
    // evening's work into tomorrow — and, at a month end, into the wrong month.
    const scope = 'st_tz';
    await recordStat(scope, EVENING_IN_HOUSTON, { comments: 1 }, 'u1');

    expect((await bucket(scope, '2026-07', '28')).comments).toBe(1);
    expect((await bucket(scope, '2026-07', '29')).comments).toBeUndefined();
  });

  it('counts a person once a day however often they act, and both people once each', async () => {
    const scope = 'st_actors';
    await recordStat(scope, MIDDAY, { comments: 1 }, 'ann');
    await recordStat(scope, MIDDAY, { comments: 1 }, 'ann');
    await recordStat(scope, MIDDAY, { comments: 1 }, 'bo');

    const day = await bucket(scope, '2026-07', '28');
    expect([...day.actors].sort()).toEqual(['ann', 'bo']);
    expect(day.comments).toBe(3); // the comments still all count
  });

  it('moves the stored-bytes total with the file deltas, and back again', async () => {
    const before = (await adminDb().doc(`stats/${STATS_ALL_SCOPE}`).get()).data() ?? {};
    const bytes0 = before.bytesStored ?? 0;
    const files0 = before.filesStored ?? 0;

    await recordStat('st_stock', MIDDAY, { filesAdded: 1, bytesAdded: 500 }, 'u1');
    let root = (await adminDb().doc(`stats/${STATS_ALL_SCOPE}`).get()).data()!;
    expect(root.bytesStored).toBe(bytes0 + 500);
    expect(root.filesStored).toBe(files0 + 1);

    await recordStat('st_stock', MIDDAY, { filesRemoved: 1, bytesRemoved: 500 }, 'u1');
    root = (await adminDb().doc(`stats/${STATS_ALL_SCOPE}`).get()).data()!;
    // The stock is derived from the same numbers as the flows, so removing what
    // was added must land exactly back where it started.
    expect(root.bytesStored).toBe(bytes0);
    expect(root.filesStored).toBe(files0);
  });

  it('NEVER REJECTS when the write fails', async () => {
    // The guarantee the whole file exists for. `guardedEvent` rethrows, so a
    // throw here would retry the caller's trigger — and `onCardWritten` writes
    // activity docs with generated ids, so a retry DUPLICATES the card's
    // history. A statistics failure must never reach the caller.
    //
    // A scope containing a slash makes the document path odd-segmented, which
    // the Admin SDK rejects outright — a real failure, not a stubbed one.
    await expect(recordStat('bad/scope', MIDDAY, { comments: 1 }, 'u1')).resolves.toBeUndefined();
  });

  it('writes nothing at all when there is no board', async () => {
    await expect(recordStat('', MIDDAY, { comments: 1 }, 'u1')).resolves.toBeUndefined();
  });

  it('never counts a change nobody can be named for as a person', async () => {
    const scope = 'st_unknown';
    await recordStat(scope, MIDDAY, { comments: 1 }, UNKNOWN_ACTOR);
    const day = await bucket(scope, '2026-07', '28');
    expect(day.comments).toBe(1);
    expect(day.actors).toBeUndefined();
  });

  it('skips zero deltas but still records the actor', async () => {
    const scope = 'st_zero';
    await recordStat(scope, MIDDAY, { comments: 0 }, 'ann');
    const day = await bucket(scope, '2026-07', '28');
    expect(day.comments).toBeUndefined();
    expect(day.actors).toEqual(['ann']);
  });
});

describe('stats triggers', () => {
  /**
   * Triggers bucket on the SERVER's today, not on the timestamps in the fixture.
   *
   * These once asserted against a hardcoded '2026-07' / '28' and were green only
   * because that happened to be the day they were written — they would have gone
   * red every day after, looking exactly like a broken feature. The day key has
   * to come from the same helper the code uses.
   */
  const TODAY = todayInOrgTz();
  const todayBucket = (scope: string) =>
    bucket(scope, TODAY.slice(0, 7), TODAY.slice(8, 10));

  const waitBucket = (scope: string, field: string, want: number) =>
    waitFor(`stats ${scope} ${TODAY}.${field} == ${want}`, async () => {
      const day = await todayBucket(scope);
      return (day[field] ?? 0) === want ? true : undefined;
    });

  it('counts a created card on the board and the roll-up', async () => {
    // Through the DEPLOYED trigger, not the extracted helper — the wiring is
    // the thing that can be wrong.
    const scope = 'st_trig_b';
    await adminDb().doc(`boards/${scope}`).set(board());
    await adminDb()
      .doc('cards/st_trig_c1')
      .set(card({ boardId: scope, createdAt: MIDDAY, updatedAt: MIDDAY }));

    await waitBucket(scope, 'cardsCreated', 1);
  });

  it('counts an archive, and does not count the restore as one', async () => {
    const scope = 'st_trig_b2';
    await adminDb().doc(`boards/${scope}`).set(board());
    await adminDb()
      .doc('cards/st_trig_c2')
      .set(card({ boardId: scope, createdAt: MIDDAY, updatedAt: MIDDAY }));
    await waitBucket(scope, 'cardsCreated', 1);

    await adminDb()
      .doc('cards/st_trig_c2')
      .update({ archived: true, updatedAt: MIDDAY, updatedBy: MGR });
    await waitBucket(scope, 'cardsArchived', 1);

    await adminDb()
      .doc('cards/st_trig_c2')
      .update({ archived: false, updatedAt: MIDDAY, updatedBy: MGR });
    // Restoring is not archiving. If the trigger keyed off "the archived field
    // changed" rather than "changed TO true", this would now be 2.
    await new Promise((r) => setTimeout(r, 1500));
    expect((await todayBucket(scope)).cardsArchived).toBe(1);
  });

  it('survives a burst without duplicating history', async () => {
    // The contention check. Every event writes the shared `_all` document, and
    // Firestore sustains about one write per second to a single document —
    // fine at ~8 events a day, but bursts exist: the ClickUp import created 27
    // cards at once, and a label sweep updates cards in batches of up to 500.
    //
    // What must NEVER happen is a counter failure propagating: `guardedEvent`
    // rethrows, so a throw would retry `onCardWritten`, which writes activity
    // with generated ids — producing a SECOND copy of the card's history. The
    // assertion below is therefore about the activity log, not the counters.
    const scope = 'st_burst_b';
    const N = 30;
    await adminDb().doc(`boards/${scope}`).set(board());

    const batch = adminDb().batch();
    for (let i = 0; i < N; i++) {
      batch.set(
        adminDb().doc(`cards/st_burst_${i}`),
        card({ boardId: scope, createdAt: MIDDAY, updatedAt: MIDDAY }),
      );
    }
    await batch.commit();

    await waitBucket(scope, 'cardsCreated', N);

    // Exactly one `created` line per card. More than one means a trigger was
    // retried and the card's history was duplicated — the failure this whole
    // design is arranged to prevent.
    const perCard = await Promise.all(
      Array.from({ length: N }, async (_, i) => {
        const snap = await adminDb().collection(`cards/st_burst_${i}/activity`).get();
        return snap.docs.filter((d) => d.data().type === 'created').length;
      }),
    );
    expect(perCard).toEqual(Array.from({ length: N }, () => 1));
  });

  it('counts a comment on SERVER time, whatever the client claims', async () => {
    // `createdAt` is client-supplied and rules never constrain its value, so
    // bucketing on it would let a caller put the count on any day it named —
    // and address any month document it named, `stats/{board}/months/9999-12`
    // included. The count belongs to the day the server saw it.
    const scope = 'st_trig_spoof';
    await adminDb().doc(`boards/${scope}`).set(board());
    await adminDb()
      .doc('cards/st_trig_spoof_c')
      .set(card({ boardId: scope, createdAt: MIDDAY, updatedAt: MIDDAY }));
    await adminDb().doc('cards/st_trig_spoof_c/comments/cm1').set({
      authorUid: MGR,
      body: 'from the future',
      mentionUids: [],
      createdAt: Date.UTC(2099, 0, 1),
    });

    await waitBucket(scope, 'comments', 1);
    // And nothing was written under the claimed year.
    const bogus = await adminDb().doc(`stats/${scope}/months/2099-01`).get();
    expect(bogus.exists).toBe(false);
  });

  it('counts a comment', async () => {
    const scope = 'st_trig_b3';
    await adminDb().doc(`boards/${scope}`).set(board());
    await adminDb()
      .doc('cards/st_trig_c3')
      .set(card({ boardId: scope, createdAt: MIDDAY, updatedAt: MIDDAY }));
    await adminDb().doc('cards/st_trig_c3/comments/cm1').set({
      authorUid: MGR,
      body: 'hello',
      mentionUids: [],
      createdAt: MIDDAY,
    });

    await waitBucket(scope, 'comments', 1);
  });
});

describe('changes, per person', () => {
  const TODAY = todayInOrgTz();
  const day = (scope: string) => bucket(scope, TODAY.slice(0, 7), TODAY.slice(8, 10));
  const changes = (scope: string, want: Record<string, number>) =>
    waitFor(`changes on ${scope} are ${JSON.stringify(want)}`, async () => {
      const got = await day(scope);
      return JSON.stringify(Object.entries(got.changesBy ?? {}).sort()) === JSON.stringify(Object.entries(want).sort())
        ? true
        : undefined;
    });
  /** A board of the suite's own with MGR as its owner, and SARA and OMAR on it. */
  const SARA = 'st_sara';
  const OMAR = 'st_omar';
  const own = async (id: string) => {
    await adminDb().doc(`boards/${id}`).set({ ...board(), memberUids: [MGR, SARA, OMAR], boardOwnerUids: [MGR] });
    await changes(id, { [MGR]: 1 }); // making the board
  };
  const call = async (name: string, uid: string, data: unknown) => callFunction(name, data, await idTokenFor(uid));

  beforeAll(async () => {
    for (const uid of [SARA, OMAR]) {
      await makeUser({ uid, email: `${uid}@oursabeel.com`, role: 'member', status: 'active' });
    }
  });

  it('one call is one change by that person, and makes them active', async () => {
    await recordStat('st_ch', MIDDAY, { comments: 1 }, 'ann');
    await recordStat('st_ch', MIDDAY, {}, 'ann');
    await recordStat('st_ch', MIDDAY, { filesRemoved: 2 }, '');
    const got = await bucket('st_ch', '2026-07', '28');
    expect(got.changesBy).toEqual({ ann: 2 });
    expect(got.actors).toEqual(['ann']);
  });

  it('a change an agent made is the person’s, and known to be the agent’s', async () => {
    await recordStat('st_ch_via', MIDDAY, {}, 'ann');
    await recordStat('st_ch_via', MIDDAY, {}, 'ann', 'agent');
    const got = await bucket('st_ch_via', '2026-07', '28');
    expect(got.changesBy).toEqual({ ann: 2 });
    expect(got.agentChangesBy).toEqual({ ann: 1 });
  });

  it('a change on no board counts for all boards only', async () => {
    const before = (await bucket(STATS_ALL_SCOPE, '2026-07', '28')).changesBy?.lab ?? 0;
    await recordStat(null, MIDDAY, {}, 'lab');
    expect((await bucket(STATS_ALL_SCOPE, '2026-07', '28')).changesBy.lab).toBe(before + 1);
    expect((await adminDb().doc('stats/null/months/2026-07').get()).exists).toBe(false);
  });

  it('stores the first day counted, once', async () => {
    const root = adminDb().doc(`stats/${STATS_ALL_SCOPE}`);
    const since = (await root.get()).get('countedSince');
    expect(since).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    // A new instance, which has not looked yet.
    vi.resetModules();
    const fresh = await import('../../src/stats');
    await fresh.recordStat('st_ch', Date.UTC(2026, 8, 1, 18), {}, 'ann');
    expect((await bucket('st_ch', '2026-09', '01')).changesBy).toEqual({ ann: 1 });
    expect((await root.get()).get('countedSince')).toBe(since);
  });

  it('counts a card edit once, however many fields it touches', async () => {
    await own('st_ch_card');
    await adminDb().doc('cards/st_ch_c1').set(card({ boardId: 'st_ch_card' }));
    await changes('st_ch_card', { [MGR]: 2 });
    await adminDb().doc('cards/st_ch_c1').update({ title: 'y', priority: 'high', dueDate: '2026-12-30', updatedBy: SARA, updatedAt: 2 });
    await changes('st_ch_card', { [MGR]: 2, [SARA]: 1 });
  });

  it('counts a comment, its edit, and its deletion by whoever deleted it', async () => {
    await own('st_ch_com');
    await adminDb().doc('cards/st_ch_c2').set(card({ boardId: 'st_ch_com' }));
    const comment = adminDb().doc('cards/st_ch_c2/comments/one');
    await comment.set({ authorUid: SARA, body: 'a', mentionUids: [], createdAt: 1 });
    await changes('st_ch_com', { [MGR]: 2, [SARA]: 1 });
    await comment.update({ body: 'b', editedAt: 2 });
    await changes('st_ch_com', { [MGR]: 2, [SARA]: 2 });

    const refused = await call('deleteComment', OMAR, { cardId: 'st_ch_c2', commentId: 'one' });
    expect(refused.status).toBe(403);
    expect((await comment.get()).exists).toBe(true);

    expect((await call('deleteComment', MGR, { cardId: 'st_ch_c2', commentId: 'one' })).status).toBe(200);
    expect((await comment.get()).exists).toBe(false);
    await changes('st_ch_com', { [MGR]: 3, [SARA]: 2 });
    // A second try finds nothing and counts nothing.
    expect((await call('deleteComment', MGR, { cardId: 'st_ch_c2', commentId: 'one' })).status).toBe(200);
    await stays('changes', async () => (await day('st_ch_com')).changesBy[MGR] === 3, 1500);
  });

  it('deletes a comment with its files, and leaves the files of others', async () => {
    await own('st_ch_files');
    await adminDb().doc('cards/st_ch_c3').set(card({ boardId: 'st_ch_files' }));
    const files = adminDb().collection('cards/st_ch_c3/attachments');
    const file = { name: 'a.pdf', contentType: 'application/pdf', sizeBytes: 5, status: 'ready', uploadedBy: SARA, createdAt: 1 };
    await files.doc('its').set({ ...file, commentId: 'c' });
    await files.doc('card').set(file);
    await adminDb().doc('cards/st_ch_c3/comments/c').set({ authorUid: SARA, body: '', mentionUids: [], createdAt: 1 });
    expect((await call('deleteComment', SARA, { cardId: 'st_ch_c3', commentId: 'c' })).status).toBe(200);
    expect((await files.get()).docs.map((d) => d.id)).toEqual(['card']);
  });

  it('counts a card deleted for good by the owner who did it, and refuses a member', async () => {
    await own('st_ch_del');
    await adminDb().doc('cards/st_ch_c4').set(card({ boardId: 'st_ch_del', updatedBy: SARA, createdBy: SARA }));
    await changes('st_ch_del', { [MGR]: 1, [SARA]: 1 });
    expect((await call('deleteCards', SARA, { cardIds: ['st_ch_c4'] })).status).toBe(403);
    expect((await adminDb().doc('cards/st_ch_c4').get()).exists).toBe(true);
    expect((await call('deleteCards', MGR, { cardIds: ['st_ch_c4'] })).status).toBe(200);
    expect((await adminDb().doc('cards/st_ch_c4').get()).exists).toBe(false);
    await changes('st_ch_del', { [MGR]: 2, [SARA]: 1 });
  });

  it('deletes several cards together, each a change, or none of them', async () => {
    await own('st_ch_many');
    await adminDb().doc('boards/st_ch_other').set({ ...board(), memberUids: [SARA, MGR], boardOwnerUids: [SARA] });
    const refs = ['m1', 'm2', 'm3'].map((id) => adminDb().doc(`cards/st_ch_${id}`));
    for (const ref of refs) await ref.set(card({ boardId: 'st_ch_many', updatedBy: SARA, createdBy: SARA }));
    const theirs = adminDb().doc('cards/st_ch_theirs');
    await theirs.set(card({ boardId: 'st_ch_other', updatedBy: SARA, createdBy: SARA }));
    await changes('st_ch_many', { [MGR]: 1, [SARA]: 3 });
    // One card on a board that is not theirs refuses them all.
    const ids = refs.map((r) => r.id);
    expect((await call('deleteCards', MGR, { cardIds: [...ids, theirs.id] })).status).toBe(403);
    for (const ref of [...refs, theirs]) expect((await ref.get()).exists).toBe(true);
    for (const cardIds of [undefined, [], ['a/b'], 'st_ch_m1', Array(501).fill('x')]) {
      expect((await call('deleteCards', MGR, { cardIds })).status).toBe(400);
    }
    // Named twice, or already gone, is not another change.
    expect((await call('deleteCards', MGR, { cardIds: [...ids, ids[0], 'st_ch_gone'] })).status).toBe(200);
    for (const ref of refs) expect((await ref.get()).exists).toBe(false);
    await changes('st_ch_many', { [MGR]: 4, [SARA]: 3 });
    expect((await call('deleteCards', MGR, { cardIds: ids })).status).toBe(200);
    await stays('changes', async () => (await day('st_ch_many')).changesBy[MGR] === 4, 1500);
  });

  it('a label deleted, or a member removed, is one change however many cards it was on', async () => {
    await own('st_ch_sweep');
    await adminDb().doc('labels/st_ch_l9').set({ boardId: 'st_ch_sweep', name: 'Z', color: '#83114F', createdAt: 1, createdBy: SARA });
    const refs = ['s1', 's2', 's3'].map((id) => adminDb().doc(`cards/st_ch_${id}`));
    for (const ref of refs) {
      await ref.set(card({ boardId: 'st_ch_sweep', labelIds: ['st_ch_l9'], assigneeUids: [OMAR], updatedBy: SARA, createdBy: SARA }));
    }
    await changes('st_ch_sweep', { [MGR]: 1, [SARA]: 4 });
    const lines = (type: string) => waitFor(`every card says ${type}`, async () => {
      const all = await Promise.all(refs.map((r) => r.collection('activity').where('type', '==', type).get()));
      return all.every((s) => s.size === 1 && s.docs[0].get('actorUid') === MGR) ? true : undefined;
    });
    expect((await call('deleteLabel', MGR, { labelId: 'st_ch_l9' })).status).toBe(200);
    await lines('labels');
    await changes('st_ch_sweep', { [MGR]: 2, [SARA]: 4 });
    expect((await call('removeBoardMember', MGR, { boardId: 'st_ch_sweep', uid: OMAR })).status).toBe(200);
    await lines('unassigned');
    await changes('st_ch_sweep', { [MGR]: 3, [SARA]: 4 });
    // The mark it leaves does not hide the next edit.
    await refs[0].update({ title: 'after', updatedBy: SARA, updatedAt: Date.now() + 1 });
    await changes('st_ch_sweep', { [MGR]: 3, [SARA]: 5 });
  });

  it('counts a board edit the history has no line for, and not the card count', async () => {
    await own('st_ch_board');
    const ref = adminDb().doc('boards/st_ch_board');
    await ref.update({ description: 'new words', updatedBy: SARA, updatedAt: 2 });
    await changes('st_ch_board', { [MGR]: 1, [SARA]: 1 });
    await ref.update({ activeCardCount: 7 });
    await stays('changes', async () => (await day('st_ch_board')).changesBy[SARA] === 1, 1500);
  });

  it('counts saved notes', async () => {
    await own('st_ch_notes');
    await adminDb().doc(`boards/st_ch_notes/notes/${NOTES_DOC_ID}`).set({ text: 'a', version: 1, updatedBy: SARA, updatedAt: 1 });
    await changes('st_ch_notes', { [MGR]: 1, [SARA]: 1 });
  });

  it('counts a label made, renamed and deleted, on its own board', async () => {
    await own('st_ch_label');
    const label = adminDb().doc('labels/st_ch_l1');
    await label.set({ boardId: 'st_ch_label', name: 'A', color: '#83114F', createdAt: 1, createdBy: SARA });
    await changes('st_ch_label', { [MGR]: 1, [SARA]: 1 });
    await label.update({ name: 'B', updatedBy: OMAR, updatedAt: 2 });
    await changes('st_ch_label', { [MGR]: 1, [SARA]: 1, [OMAR]: 1 });
    // An older app sends no stamp, so nobody is named for it.
    await label.update({ name: 'C' });
    expect((await call('deleteLabel', SARA, { labelId: 'st_ch_l1' })).status).toBe(200);
    await changes('st_ch_label', { [MGR]: 1, [SARA]: 2, [OMAR]: 1 });
  });

  it('keeps what agents did in a scope of its own', async () => {
    await recordAgentCall('st_agent', 'read', MIDDAY);
    await recordAgentCall('st_agent', 'read', MIDDAY);
    await recordAgentCall('st_agent', 'write', MIDDAY);
    const got = await bucket(STATS_AGENTS_SCOPE, '2026-07', '28');
    expect(got.agentReadsBy.st_agent).toBe(2);
    expect(got.agentWritesBy.st_agent).toBe(1);
    expect((await bucket(STATS_ALL_SCOPE, '2026-07', '28')).agentReadsBy).toBeUndefined();
  });
});
