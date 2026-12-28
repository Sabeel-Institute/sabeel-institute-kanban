import './setup';
import { onSchedule } from 'firebase-functions/v2/scheduler';
import { logger } from 'firebase-functions/v2';
import { getFirestore, type Firestore } from 'firebase-admin/firestore';
import {
  ORG_TIMEZONE,
  REPORT_FROM,
  STATS_AGENTS_SCOPE,
  STATS_ALL_SCOPE,
  STATS_URL,
  actorsBetween,
  addDays,
  isFinished,
  monthKeysBetween,
  peopleBetween,
  personCounts,
  shouldNotify,
  startOfWeek,
  toDailySeries,
  todayInOrgTz,
  valueBetween,
  type BoardDoc,
  type StatsDayEntry,
  type StatsMetric,
  type StatsMonthDoc,
  type UserDoc,
} from '@sabeel/shared';
import { DIGEST_LOGO_CID, composeDigest, type DigestFigures } from './digestMessage';
import { composeMail } from './mailMessage';
import { sendMail, type MailSender } from './mailSender';
import { boardLink } from './mcpWrite';
import { guardedEvent, reportError, sentryDsn } from './sentry';

/**
 * The weekly digest: last week on the boards, by email, to every admin who has
 * not turned it off.
 *
 * Its figures come from the Stats counters through the functions the Stats
 * screen uses, so the two agree. Counts, people's and boards' names only: no
 * card's title, no comment.
 *
 * `digests/{week}` keeps how many cards were overdue when it was written, which
 * next week's compares with, and `sent/{uid}` under it one record a person,
 * created BEFORE the send: a second run of the same week sends nobody a second
 * copy. A send that fails is recorded, reaches Sentry and is not tried again.
 */

/** Set by the bundle (`functions/mailLogo.mjs`): the logo on its own tile, base64 PNG. */
declare const MAIL_LOGO: string;

/** Last week's figures, or null while a full Sunday to Saturday has not been counted. */
export async function digestFigures(today: string, db: Firestore): Promise<DigestFigures | null> {
  const to = addDays(startOfWeek(today), -1);
  const from = addDays(to, -6);
  const lastFrom = addDays(from, -7);
  const lastTo = addDays(from, -1);
  const since = (await db.doc(`stats/${STATS_ALL_SCOPE}`).get()).get('countedSince') as string | undefined;
  // The day counting began was counted from part-way through.
  if (since === undefined || since >= from) return null;
  const compared = since < lastFrom;

  const readSeries = async (scope: string, start: string): Promise<StatsDayEntry[]> => {
    const refs = monthKeysBetween(start, to).map((month) => db.doc(`stats/${scope}/months/${month}`));
    const months = (await db.getAll(...refs)).flatMap((d) => (d.exists ? [d.data() as StatsMonthDoc] : []));
    return toDailySeries(months, start, to);
  };
  const boards = (await db.collection('boards').get()).docs.map((d) => ({ ...(d.data() as BoardDoc), id: d.id }));
  const [all, agents, users, perBoard, late, lastRecord] = await Promise.all([
    readSeries(STATS_ALL_SCOPE, lastFrom),
    readSeries(STATS_AGENTS_SCOPE, lastFrom),
    db.collection('users').get(),
    Promise.all(boards.map(async (board) => ({ board, series: await readSeries(board.id, from) }))),
    db.collection('cards').where('archived', '==', false).where('dueDate', '<', today).select('boardId', 'columnId', 'dueDate').get(),
    db.doc(`digests/${lastFrom}`).get(),
  ]);

  const overdueOn = new Map<string, number>();
  const boardById = new Map(boards.map((b) => [b.id, b]));
  for (const card of late.docs) {
    const board = boardById.get(card.get('boardId') as string);
    // No date at all sorts before every date.
    if (!card.get('dueDate') || !board || board.archived || isFinished({ columnId: card.get('columnId') as string }, board)) continue;
    overdueOn.set(board.id, (overdueOn.get(board.id) ?? 0) + 1);
  }

  const figure = (series: StatsDayEntry[], metric: StatsMetric) => ({
    now: valueBetween(series, from, to, metric),
    before: compared ? valueBetween(series, lastFrom, lastTo, metric) : null,
  });
  const nameOf = new Map(users.docs.map((d) => [d.id, d.get('displayName') as string | undefined]));
  const changes = personCounts(all, from, to, 'changesBy');
  const byAgent = personCounts(all, from, to, 'agentChangesBy');
  const reads = personCounts(agents, from, to, 'agentReadsBy');
  const writes = personCounts(agents, from, to, 'agentWritesBy');
  const people = [...new Set([...changes.keys(), ...reads.keys(), ...writes.keys()])]
    .map((uid) => ({
      name: nameOf.get(uid) || 'Someone no longer in Kanban',
      // Both count changes, so what is left was made by hand. The agent's own
      // columns count its calls, one of which can change many cards.
      hand: (changes.get(uid) ?? 0) - (byAgent.get(uid) ?? 0),
      agentWrites: writes.get(uid) ?? 0,
      agentReads: reads.get(uid) ?? 0,
    }))
    .sort((a, b) =>
      b.hand + b.agentWrites + b.agentReads - (a.hand + a.agentWrites + a.agentReads) || a.name.localeCompare(b.name));

  const ranked = (bars: { name: string; url: string; value: number }[]) =>
    bars.filter((b) => b.value > 0).sort((a, b) => b.value - a.value || a.name.localeCompare(b.name));
  const bar = (board: { id: string; name: string }, value: number) => ({ name: board.name, url: boardLink(board.id), value });

  return {
    from,
    to,
    activePeople: { now: actorsBetween(all, from, to).length, before: compared ? actorsBetween(all, lastFrom, lastTo).length : null },
    usingAgents: {
      now: peopleBetween(agents, from, to, 'agentActions').length,
      before: compared ? peopleBetween(agents, lastFrom, lastTo, 'agentActions').length : null,
    },
    cardsCreated: figure(all, 'cardsCreated'),
    comments: figure(all, 'comments'),
    agentActions: figure(agents, 'agentActions'),
    overdue: {
      now: [...overdueOn.values()].reduce((a, b) => a + b, 0),
      before: (lastRecord.get('overdue') as number | undefined) ?? null,
    },
    changes: figure(all, 'changes'),
    people,
    days: all.filter((d) => d.day >= from).map((d) => valueBetween([d], d.day, d.day, 'changes')),
    boards: ranked(perBoard.map(({ board, series }) => bar(board, valueBetween(series, from, to, 'changes')))),
    overdueBoards: ranked([...overdueOn].map(([id, n]) => bar(boardById.get(id)!, n))),
    statsUrl: STATS_URL,
  };
}

/** The run, apart from its schedule: there is no emulator for a schedule. */
export async function runWeeklyDigest(
  send: MailSender,
  today: string = todayInOrgTz(),
  db: Firestore = getFirestore(),
): Promise<{ sent: number; failed: number }> {
  const admins = (await db.collection('users').where('role', '==', 'admin').get()).docs
    .map((d) => ({ uid: d.id, ...(d.data() as UserDoc) }))
    .filter((u) =>
      shouldNotify({ event: 'weeklyDigest', recipientUid: u.uid, actorUid: '__scheduler__', prefs: u.notifyPrefs, status: u.status }));
  const done = { sent: 0, failed: 0 };
  const figures = await digestFigures(today, db);
  if (!figures) {
    logger.info('weekly digest: no full week has been counted yet', { today });
    return done;
  }

  const week = db.doc(`digests/${figures.from}`);
  await week.set({ overdue: figures.overdue.now, at: Date.now() }, { merge: true });
  const { subject, text, html } = composeDigest(figures);
  for (const admin of admins) {
    const record = week.collection('sent').doc(admin.uid);
    try {
      await record.create({ status: 'sending', at: Date.now() });
    } catch (e) {
      if ((e as { code?: number }).code === ALREADY_EXISTS) continue;
      throw e;
    }
    try {
      const raw = composeMail({
        from: REPORT_FROM,
        to: admin.email,
        subject,
        text,
        html,
        id: `digest_${figures.from.replaceAll('-', '')}`,
        pictures: [{ cid: DIGEST_LOGO_CID, contentType: 'image/png', fileName: 'sabeel.png', base64: MAIL_LOGO }],
      });
      const outcome = await send({ to: admin.email, subject, text, raw });
      await record.update(outcome);
      done.sent += 1;
    } catch (e) {
      // One bad address does not keep the email from everybody after it.
      done.failed += 1;
      const error = (e instanceof Error ? e.message : String(e)).slice(0, 500);
      logger.error('weekly digest not sent', { uid: admin.uid, error });
      await record.update({ status: 'failed', error });
      await reportError(e);
    }
  }
  logger.info('weekly digest', { week: figures.from, ...done });
  return done;
}

/** Firestore's code for a document that is already there. */
const ALREADY_EXISTS = 6;

/** Mondays at 08:00 in Houston, about the Sunday to Saturday before. */
export const weeklyDigest = onSchedule(
  { schedule: '0 8 * * 1', timeZone: ORG_TIMEZONE, secrets: [sentryDsn], timeoutSeconds: 300, retryCount: 2 },
  guardedEvent(async () => {
    await runWeeklyDigest(sendMail);
  }),
);
