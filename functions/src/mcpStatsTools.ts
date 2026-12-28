import { collection, doc, documentId, getDoc, getDocs, query, where, type Firestore } from 'firebase/firestore';
import { z } from 'zod';
import {
  STATS_AGENTS_SCOPE,
  STATS_ALL_SCOPE,
  STATS_METRICS,
  STATS_PERSON_PARTS,
  actorsBetween,
  addDays,
  aggregate,
  isAgentMetric,
  isPersonMetric,
  monthKeysBetween,
  peopleBetween,
  toDailySeries,
  todayInOrgTz,
  valueBetween,
  type StatsDayEntry,
  type StatsMetric,
  type StatsMonthDoc,
  type StatsPersonMetric,
} from '@sabeel/shared';
import { writeResult, word, type WriteBoard, type WriteTools } from './mcpWrite';

const MEASURES = STATS_METRICS.map((m) => m.key) as [StatsMetric, ...StatsMetric[]];
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'YYYY-MM-DD');
/** As far back as one call reaches: a year of days, as the screen loads. */
const MAX_DAYS = 366;

async function readSeries(fs: Firestore, scope: string, from: string, to: string): Promise<StatsDayEntry[]> {
  const keys = monthKeysBetween(from, to);
  const snap = await getDocs(query(
    collection(fs, `stats/${scope}/months`),
    where(documentId(), '>=', keys[0]),
    where(documentId(), '<=', keys[keys.length - 1]),
  ));
  const months = snap.docs.map((d): StatsMonthDoc => ({ scope, month: d.id, days: d.data().days ?? {} }));
  return toDailySeries(months, from, to);
}

/** `parts` under their own names, for a measure that is a stack of two. */
const split = (metric: StatsPersonMetric, parts: readonly number[]) =>
  STATS_PERSON_PARTS[metric].length > 1
    ? Object.fromEntries(STATS_PERSON_PARTS[metric].map((part, i) => [part.label.toLowerCase(), parts[i]]))
    : {};

/**
 * The Stats screen, for an admin's agent. Everything is read as the person, so
 * the rules decide, and every figure comes from the functions the chart uses.
 */
export function registerStatsTool({ server, run }: WriteTools, allBoards: (fs: Firestore) => Promise<WriteBoard[]>, pick: (all: WriteBoard[], wanted: string[]) => WriteBoard[]) {
  server.registerTool('query_stats', {
    description: 'How the kanban is used, as the Stats screen shows it: each period\'s figure, the total, and who or which boards are behind it. Admins only. activePeople counts people who changed anything; changes counts every save; agentReads, agentWrites and agentActions count calls by people\'s agents, always across all boards. Changes and agent figures exist from counted_since on.',
    inputSchema: z.object({
      measures: z.array(z.enum(MEASURES)).min(1).optional().describe('Default activePeople, changes and agentActions'),
      from: day.optional().describe('First day, inclusive. Default 27 days before to'),
      to: day.optional().describe('Last day, inclusive. Default today'),
      by: z.enum(['day', 'week', 'month']).optional().describe('Default week, from Sunday'),
      board: word.optional().describe('One board, by name or id. Default all boards'),
    }),
  }, (f) => run(async (fs) => {
    const today = todayInOrgTz();
    const to = f.to && f.to < today ? f.to : today;
    const from = f.from ?? addDays(to, -27);
    if (from > to) throw new Error('from is after to, or in the future.');
    if (addDays(from, MAX_DAYS) <= to) throw new Error('Ask for a year at most.');
    const boards = await allBoards(fs);
    const board = f.board ? pick(boards, [f.board])[0] : null;
    const measures = f.measures ?? (['activePeople', 'changes', 'agentActions'] satisfies StatsMetric[]);

    const [scoped, agents, root, users, perBoard] = await Promise.all([
      readSeries(fs, board?.id ?? STATS_ALL_SCOPE, from, to),
      measures.some(isAgentMetric) ? readSeries(fs, STATS_AGENTS_SCOPE, from, to) : [],
      getDoc(doc(fs, `stats/${STATS_ALL_SCOPE}`)),
      getDocs(collection(fs, 'users')),
      // The breakdown by board, only when a measure has one and no board was named.
      !board && measures.some((m) => m !== 'activePeople' && !isAgentMetric(m))
        ? Promise.all(boards.map(async (b) => ({ board: b, series: await readSeries(fs, b.id, from, to) })))
        : [],
    ]);
    const since = root.get('countedSince') as string | undefined;
    const nameOf = new Map<string, string>();
    for (const b of boards) for (const [uid, p] of Object.entries(b.memberProfiles ?? {})) if (p.displayName) nameOf.set(uid, p.displayName);
    for (const u of users.docs) if (u.get('displayName')) nameOf.set(u.id, u.get('displayName') as string);
    const name = (uid: string) => nameOf.get(uid) ?? 'Someone no longer on a board';

    return writeResult({
      from,
      to,
      by: f.by ?? 'week',
      board: board ? board.name : 'All boards',
      counted_since: since ?? null,
      measures: measures.map((metric) => {
        const series = isAgentMetric(metric) ? agents : scoped;
        // Before the counting began is unknown, not zero, so it is left out.
        const points = aggregate(series, f.by ?? 'week', metric)
          .filter((p) => !isPersonMetric(metric) || (since !== undefined && p.end >= since));
        return {
          measure: metric,
          label: STATS_METRICS.find((m) => m.key === metric)!.label,
          ...(board && isAgentMetric(metric) ? { board: 'All boards' } : {}),
          total: valueBetween(series, from, to, metric),
          periods: points.map((p) => ({
            // A week starts on its Sunday, which may be before the days asked for.
            from: p.start < from ? from : p.start,
            to: p.end,
            count: p.value,
            ...(isPersonMetric(metric) && p.parts ? split(metric, p.parts) : {}),
          })),
          ...(metric === 'activePeople' ? { people: actorsBetween(series, from, to).map(name).sort() } : {}),
          ...(isPersonMetric(metric)
            ? { people: peopleBetween(series, from, to, metric).map((p) => ({ name: name(p.uid), count: p.value, ...split(metric, p.parts) })) }
            : {}),
          ...(perBoard.length && metric !== 'activePeople' && !isAgentMetric(metric)
            ? {
                boards: perBoard
                  .map((b) => ({ board: b.board.name, board_id: b.board.id, count: valueBetween(b.series, from, to, metric) }))
                  .filter((b) => b.count > 0)
                  .sort((a, b) => b.count - a.count || a.board.localeCompare(b.board)),
              }
            : {}),
        };
      }),
      files_stored: { files: (root.get('filesStored') as number) ?? 0, bytes: (root.get('bytesStored') as number) ?? 0 },
    });
  }));
}
