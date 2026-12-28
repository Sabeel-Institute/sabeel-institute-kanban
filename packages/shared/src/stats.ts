/**
 * Turning stored daily buckets into something a chart can draw.
 *
 * Everything here is PURE and operates on `YYYY-MM-DD` strings. That is not a
 * stylistic choice: bucketing by calendar week means asking "which Sunday does
 * this day belong to", and doing that with local `Date` objects makes the answer
 * depend on the reader's machine and on daylight saving. String arithmetic via
 * `addDays` has neither problem — a day is a day.
 *
 * The only place a timezone is consulted at all is deciding which day an event
 * happened on, which happens once, server-side, at write time (`recordStat`).
 */
import { addDays } from './due';
import type { StatsCounter, StatsDay, StatsMonthDoc, StatsPersonCounter } from './types';

/**
 * The scope id for the org-wide roll-up, written alongside every board's own
 * bucket so "all boards" is one read path rather than a fan-in over every board.
 *
 * Safe as a document id: board ids are 20-character generated strings, so no
 * board can collide with it, and only ids of the form `__…__` are reserved.
 */
export const STATS_ALL_SCOPE = '_all';

/**
 * The scope id for what agents did, for everybody. Apart from `_all`, so a
 * burst of agent calls never contends with the counters every write moves.
 */
export const STATS_AGENTS_SCOPE = '_agents';

export type StatsBucketing = 'day' | 'week' | 'month';

/** Measures made of per-person counts: the total is the sum over everybody. */
export type StatsPersonMetric = 'changes' | 'agentReads' | 'agentWrites' | 'agentActions';

/**
 * What the chart can plot. `activePeople` is the odd one out — it is not stored,
 * it is the size of the union of `actors`, which is why aggregation below is
 * metric-aware rather than a generic sum.
 */
export type StatsMetric = StatsCounter | StatsPersonMetric | 'activePeople';

/** The per-person counters a chart draws; what an agent changed is for the weekly email. */
export type StatsDrawnCounter = Exclude<StatsPersonCounter, 'agentChangesBy'>;

/**
 * The stored maps behind each per-person measure, in the order a stacked bar
 * draws them from the bottom. More than one is a stack.
 */
export const STATS_PERSON_PARTS: Record<StatsPersonMetric, readonly { counter: StatsDrawnCounter; label: string }[]> = {
  changes: [{ counter: 'changesBy', label: 'Changes' }],
  agentReads: [{ counter: 'agentReadsBy', label: 'Reads' }],
  agentWrites: [{ counter: 'agentWritesBy', label: 'Writes' }],
  agentActions: [
    { counter: 'agentReadsBy', label: 'Reads' },
    { counter: 'agentWritesBy', label: 'Writes' },
  ],
};

export function isPersonMetric(metric: StatsMetric): metric is StatsPersonMetric {
  return metric in STATS_PERSON_PARTS;
}

/** One agent query can span every board, so these have no figure for one board. */
export function isAgentMetric(metric: StatsMetric): boolean {
  return metric === 'agentReads' || metric === 'agentWrites' || metric === 'agentActions';
}

export const STATS_METRICS: {
  key: StatsMetric;
  /** Chip text. */
  label: string;
  /** Sentence form for a bar's accessibility label, e.g. "3 cards created". */
  noun: string;
  /** Byte metrics are formatted with `formatBytes`, not printed raw. */
  bytes?: true;
}[] = [
  { key: 'cardsCreated', label: 'Cards created', noun: 'cards created' },
  { key: 'cardsArchived', label: 'Cards archived', noun: 'cards archived' },
  { key: 'comments', label: 'Comments', noun: 'comments' },
  { key: 'activePeople', label: 'Active people', noun: 'people active' },
  { key: 'changes', label: 'Changes', noun: 'changes' },
  { key: 'filesAdded', label: 'Files added', noun: 'files added' },
  { key: 'filesRemoved', label: 'Files removed', noun: 'files removed' },
  { key: 'agentReads', label: 'Agent reads', noun: 'agent reads' },
  { key: 'agentWrites', label: 'Agent writes', noun: 'agent writes' },
  { key: 'agentActions', label: 'Agent actions', noun: 'agent actions' },
];

/** The Sunday on or before `dayKey`. Calendar weeks, never a trailing 7 days. */
export function startOfWeek(dayKey: string): string {
  const [y, m, d] = dayKey.split('-').map(Number);
  // getUTCDay on a UTC-constructed date: 0 = Sunday, and no local time involved.
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return addDays(dayKey, -dow);
}

/** The first of `dayKey`'s month. */
export function startOfMonth(dayKey: string): string {
  return `${dayKey.slice(0, 7)}-01`;
}

/**
 * The first of the month `n` calendar months before `dayKey`'s.
 *
 * Calendar months, not 30-day approximations: "twelve months back" has to mean
 * twelve months whichever months they are, and a fixed 30 lands short or long
 * depending on how many 31-day months and Februaries the span happens to cross.
 */
export function monthsBack(dayKey: string, n: number): string {
  const y = Number(dayKey.slice(0, 4));
  const m = Number(dayKey.slice(5, 7)) - 1 - n; // 0-based, may go negative
  const year = y + Math.floor(m / 12);
  const month = ((m % 12) + 12) % 12;
  return `${year}-${String(month + 1).padStart(2, '0')}-01`;
}

/** Which bucket a day belongs to, as that bucket's first day. */
export function bucketStart(dayKey: string, bucketing: StatsBucketing): string {
  if (bucketing === 'week') return startOfWeek(dayKey);
  if (bucketing === 'month') return startOfMonth(dayKey);
  return dayKey;
}

/** The `YYYY-MM` document ids spanning `from`…`to` inclusive. */
export function monthKeysBetween(from: string, to: string): string[] {
  const keys: string[] = [];
  let cur = startOfMonth(from);
  const last = to.slice(0, 7);
  while (cur.slice(0, 7) <= last) {
    keys.push(cur.slice(0, 7));
    // Adding 31 days then snapping back to the 1st always lands in the NEXT
    // month, whatever its length. Adding a month by index would need care in
    // December; this needs none.
    cur = startOfMonth(addDays(cur, 31));
  }
  return keys;
}

export interface StatsDayEntry {
  day: string;
  stats: StatsDay;
}

/**
 * Flatten month documents into one day-per-entry series over `from`…`to`,
 * filling absent days with an empty bucket.
 *
 * The gap filling is what stops a quiet Tuesday from being INVISIBLE. Without
 * it the chart would silently close the gap and put Monday next to Wednesday,
 * so a week with three idle days would look like a busy short week.
 */
export function toDailySeries(
  months: readonly StatsMonthDoc[],
  from: string,
  to: string,
): StatsDayEntry[] {
  const byMonth = new Map(months.map((m) => [m.month, m]));
  const out: StatsDayEntry[] = [];
  for (let day = from; day <= to; day = addDays(day, 1)) {
    const doc = byMonth.get(day.slice(0, 7));
    out.push({ day, stats: doc?.days?.[day.slice(8, 10)] ?? {} });
  }
  return out;
}

/**
 * The uids active in `[from..to]` — the set `aggregate` computes and discards.
 *
 * Exists because "3 people were active" and "which three" are the same
 * question asked twice, and only the second one can be answered from a count.
 * Sorted, so a caller rendering it gets a stable order without asking.
 */
export function actorsBetween(
  series: readonly StatsDayEntry[],
  from: string,
  to: string,
): string[] {
  return [...actorSetBetween(series, from, to)].sort();
}

/**
 * The same union, undisturbed.
 *
 * `valueBetween` only ever reads the SIZE of it, and spreading a Set into an
 * array and sorting that array to then take `.length` is work with no reader —
 * on the chart's hot path, once per bucket.
 */
function actorSetBetween(
  series: readonly StatsDayEntry[],
  from: string,
  to: string,
): Set<string> {
  const set = new Set<string>();
  for (const entry of series) {
    if (entry.day < from || entry.day > to) continue;
    for (const uid of entry.stats.actors ?? []) set.add(uid);
  }
  return set;
}

/**
 * One metric's value over `[from..to]`, inclusive.
 *
 * Counters sum; `activePeople` is the size of a union, for the reason
 * `aggregate` states below. Both live here so there is one implementation of
 * that split rather than one per caller — a board ranking that summed distinct
 * daily counts would be wrong in exactly the way this package already knows
 * about.
 */
export function valueBetween(
  series: readonly StatsDayEntry[],
  from: string,
  to: string,
  metric: StatsMetric,
): number {
  if (metric === 'activePeople') return actorSetBetween(series, from, to).size;
  if (isPersonMetric(metric)) return partsBetween(series, from, to, metric).reduce((n, part) => n + part, 0);
  let sum = 0;
  for (const entry of series) {
    if (entry.day < from || entry.day > to) continue;
    sum += entry.stats[metric] ?? 0;
  }
  return sum;
}

/** A per-person measure's total over `[from..to]`, one number for each of its parts. */
export function partsBetween(
  series: readonly StatsDayEntry[],
  from: string,
  to: string,
  metric: StatsPersonMetric,
): number[] {
  return STATS_PERSON_PARTS[metric].map(({ counter }) => {
    let sum = 0;
    for (const entry of series) {
      if (entry.day < from || entry.day > to) continue;
      for (const n of Object.values(entry.stats[counter] ?? {})) sum += n;
    }
    return sum;
  });
}

export interface StatsPerson {
  uid: string;
  value: number;
  /** What `value` is made of, in the measure's own order. */
  parts: number[];
}

/** One per-person counter over `[from..to]`: uid -> count, only those with any. */
export function personCounts(
  series: readonly StatsDayEntry[],
  from: string,
  to: string,
  counter: StatsPersonCounter,
): Map<string, number> {
  const byUid = new Map<string, number>();
  for (const entry of series) {
    if (entry.day < from || entry.day > to) continue;
    for (const [uid, n] of Object.entries(entry.stats[counter] ?? {})) byUid.set(uid, (byUid.get(uid) ?? 0) + n);
  }
  return byUid;
}

/** Who is behind a per-person measure over `[from..to]`, the most first. */
export function peopleBetween(
  series: readonly StatsDayEntry[],
  from: string,
  to: string,
  metric: StatsPersonMetric,
): StatsPerson[] {
  const counts = STATS_PERSON_PARTS[metric].map(({ counter }) => personCounts(series, from, to, counter));
  return [...new Set(counts.flatMap((byUid) => [...byUid.keys()]))]
    .map((uid) => {
      const parts = counts.map((byUid) => byUid.get(uid) ?? 0);
      return { uid, parts, value: parts.reduce((n, part) => n + part, 0) };
    })
    .sort((a, b) => b.value - a.value || a.uid.localeCompare(b.uid));
}

export interface StatsPoint {
  /** First day of the bucket — `YYYY-MM-DD`, whatever the bucketing. */
  start: string;
  /** Last day of the bucket. Equal to `start` for daily bucketing. */
  end: string;
  value: number;
  /** A per-person measure's parts, which add up to `value`. */
  parts?: number[];
}

/**
 * Collapse a daily series into buckets of one metric.
 *
 * Counters sum. `activePeople` unions, because the same colleague working on
 * Monday and Tuesday is one active person that week, not two — summing daily
 * counts is the classic distinct-count error and would make a quiet week with
 * one busy person outrank a week where the whole team appeared once.
 */
export function aggregate(
  series: readonly StatsDayEntry[],
  bucketing: StatsBucketing,
  metric: StatsMetric,
): StatsPoint[] {
  const order: string[] = [];
  const byBucket = new Map<string, StatsDayEntry[]>();

  for (const entry of series) {
    const start = bucketStart(entry.day, bucketing);
    let days = byBucket.get(start);
    if (days === undefined) {
      days = [];
      byBucket.set(start, days);
      order.push(start);
    }
    days.push(entry);
  }

  // Each bucket's value comes from `valueBetween` over its own day range rather
  // than from a second accumulator here. That is what lets a per-board
  // breakdown of a selected bucket be computed by the SAME function over the
  // SAME range — so the rows add up to the bar by construction rather than by
  // two implementations agreeing.
  //
  // Handed the bucket's OWN days rather than the whole series, which changes
  // nothing about the answer — `valueBetween` filters to `[start..end]` either
  // way — and everything about the cost. Re-scanning the series per bucket made
  // this quadratic: a year of daily buckets is 349 x 349 entry visits, measured
  // at 15x the accumulator it replaced on V8 and worse under Hermes, re-run on
  // every live stats write. One pass to group, one pass per bucket over its own
  // days, so the total is linear in the series.
  return order.map((start) => {
    const days = byBucket.get(start) ?? [];
    // The series is ascending, so the last day in a bucket is its end. That also
    // keeps a partial trailing bucket from claiming to end in the future, which
    // is what makes `[start, end]` a range you can re-query.
    const end = days.length > 0 ? days[days.length - 1].day : start;
    if (isPersonMetric(metric)) {
      const parts = partsBetween(days, start, end, metric);
      return { start, end, value: parts.reduce((n, part) => n + part, 0), parts };
    }
    return { start, end, value: valueBetween(days, start, end, metric) };
  });
}
