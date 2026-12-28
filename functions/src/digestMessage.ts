import { APP_NAME } from '@sabeel/shared';
import { escapeHtml } from './mailMessage';

/**
 * The weekly digest as an email: pure, from figures already worked out
 * (`digest.ts`), so its layout is tested without a database or a mail server.
 *
 * It cannot choose its theme. Some mail apps leave it alone, some repaint its
 * backgrounds, some invert it whole, and many hold pictures back. So: tables,
 * a `bgcolor` beside every `background-color` (a sanitizer dropped the
 * `background` shorthand and took every bar with it), no style sheet, no SVG,
 * bars in mid-tones that show on a light and a near-black page, a number
 * beside every bar, and the logo on a tile of its own.
 */

/** A figure and the week before's, null when that week was not fully counted. */
interface Figure {
  now: number;
  before: number | null;
}

interface Bar {
  name: string;
  url: string;
  value: number;
}

export interface DigestPerson {
  name: string;
  hand: number;
  agentWrites: number;
  agentReads: number;
}

export interface DigestFigures {
  /** Sunday and Saturday, `YYYY-MM-DD`. */
  from: string;
  to: string;
  activePeople: Figure;
  usingAgents: Figure;
  cardsCreated: Figure;
  comments: Figure;
  agentActions: Figure;
  overdue: Figure;
  changes: Figure;
  /** Everybody who did anything, most first. */
  people: DigestPerson[];
  /** Changes on each of the seven days. */
  days: number[];
  /** Most first; only boards with any. */
  boards: Bar[];
  overdueBoards: Bar[];
  statsUrl: string;
}

export const DIGEST_LOGO_CID = 'sabeel-logo';
const DIGEST_PEOPLE_MAX = 10;
const DIGEST_BOARDS_MAX = 5;

const PAGE = '#F6EBDD';
const CARD = '#FBF6F0';
const LINE = '#DFD1C1';
const TRACK = '#E7DDD0';
const INK = '#3A2F28';
const INK_SOFT = '#6A5748';
const BRAND = '#83114F';
const ON_BRAND = '#F9F2E9';
/** The bars, each at least 3:1 on the light card and on a near-black page. */
const BY_HAND = '#BC5088';
const AGENT_WRITES = '#2F7FC4';
const AGENT_READS = '#5F9440';
const OVERDUE = '#C2611F';

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const TURN_OFF = 'To turn it off, go to your notification settings in Kanban.';

/** "December 20 to 26", "November 29 to December 5", and the years when they differ. */
export function weekWords(from: string, to: string): string {
  const [fy, fm, fd] = from.split('-').map(Number);
  const [ty, tm, td] = to.split('-').map(Number);
  if (fy !== ty) return `${MONTHS[fm - 1]} ${fd}, ${fy} to ${MONTHS[tm - 1]} ${td}, ${ty}`;
  return `${MONTHS[fm - 1]} ${fd} to ${fm === tm ? '' : `${MONTHS[tm - 1]} `}${td}`;
}

const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;

/** What kind of week it was, and the one fact worth a sentence. */
export function headline(f: DigestFigures): { title: string; line: string } {
  const { now, before } = f.changes;
  const top = Math.max(...f.days);
  const fullest = f.days.flatMap((n, i) => (n === top ? [DAY_NAMES[i]] : []));
  const line =
    now === 0
      ? 'Nothing changed on the boards.'
      : fullest.length === 1
        ? `${fullest[0]} was the fullest day, with ${plural(top, 'change')}.`
        : `${plural(now, 'change')} in all.`;
  if (now === 0) return { title: 'A quiet week', line };
  if (before === null) return { title: 'The week on the boards', line };
  // Within a tenth is the same kind of week.
  if (Math.abs(now - before) <= before / 10) return { title: 'A week much like the last', line };
  return { title: now > before ? 'A busier week than the last' : 'A quieter week than the last', line };
}

function against({ now, before }: Figure): string {
  if (before === null) return '';
  if (now === before) return `same as last week`;
  return `${now > before ? '▲' : '▼'} from ${before}`;
}

const TABLE = '<table width="100%" cellpadding="0" cellspacing="0" border="0"';
const SERIF = 'font-family:Georgia,serif';
const fill = (color: string, style = '') => `bgcolor="${color}" style="background-color:${color};${style}"`;
const GAP = '<tr><td height="14"></td></tr>';

function card(title: string, note: string, body: string): string {
  return `<tr><td ${fill(CARD, `border:1px solid ${LINE};border-radius:14px;padding:18px 20px 12px`)}>`
    + `<span style="${SERIF};font-size:19px;line-height:26px;color:${INK}">${title}</span><br>${note}<br><br>${body}</td></tr>${GAP}`;
}

function tile([label, figure]: [string, Figure]): string {
  return `<td width="48%" valign="top" ${fill(CARD, `border:1px solid ${LINE};border-radius:14px;padding:14px 16px`)}>${label}<br>`
    + `<span style="${SERIF};font-size:38px;line-height:46px;color:${BRAND}">${figure.now}</span><br>${against(figure) || '&nbsp;'}</td>`;
}

const tiles = (a: [string, Figure], b: [string, Figure]) =>
  `<tr><td>${TABLE}><tr>${tile(a)}<td width="4%"></td>${tile(b)}</tr></table></td></tr>${GAP}`;

const segment = (percent: number, color: string, style = '') =>
  `<td width="${percent}%" height="10" ${fill(color, `font-size:1px;line-height:10px${style}`)}>&nbsp;</td>`;

/** A share of `top` as whole percent: never 0 for something that happened. */
const percentOf = (value: number, top: number) => (value === 0 ? 0 : Math.max(2, Math.round((100 * value) / top)));

function boardBars(bars: readonly Bar[], color: string): string {
  const top = Math.max(...bars.map((b) => b.value));
  return bars
    .map((b) => {
      const share = percentOf(b.value, top);
      return `${TABLE} style="color:${INK};font-size:15px"><tr><td style="word-break:break-word"><a href="${escapeHtml(b.url)}" style="color:${BRAND};text-decoration:none">${escapeHtml(b.name)}</a></td>`
        + `<td width="50" align="right" valign="top"><b>${b.value}</b></td></tr></table>`
        + `${TABLE} style="margin:4px 0 12px"><tr>${segment(share, color)}${share < 100 ? segment(100 - share, TRACK) : ''}</tr></table>`;
    })
    .join('');
}

function peopleBars(people: readonly DigestPerson[]): string {
  const total = (p: DigestPerson) => p.hand + p.agentWrites + p.agentReads;
  const top = Math.max(...people.map(total));
  const head = (words: string) =>
    `<td width="19%" align="right" valign="bottom" style="font-size:12px;line-height:15px;color:${INK_SOFT}">${words}</td>`;
  const key = (color: string, words: string) =>
    `<span style="color:${color};font-size:17px">&#9632;</span> ${words}`;
  const rows = people.map((p) => {
    const counts = [p.hand, p.agentWrites, p.agentReads];
    const shares = counts.map((n) => percentOf(n, top));
    // The least a part is drawn at can push the longest bar past its row.
    const over = shares.reduce((a, b) => a + b, 0) - 100;
    if (over > 0) shares[shares.indexOf(Math.max(...shares))] -= over;
    const drawn = shares.flatMap((share, i) => (share ? [{ share, color: [BY_HAND, AGENT_WRITES, AGENT_READS][i] }] : []));
    const rest = 100 - drawn.reduce((n, d) => n + d.share, 0);
    const cells = drawn
      .map((d, i) => segment(d.share, d.color, i ? `;border-left:3px solid ${CARD}` : ''))
      .join('');
    const figures = counts.map((n) => `<td align="right" valign="top" style="padding-top:11px">${n || '–'}</td>`).join('');
    return `<tr><td style="padding-top:11px;word-break:break-word">${escapeHtml(p.name)}</td>${figures}</tr>`
      + `<tr><td colspan="4" style="padding:3px 0 0">${TABLE}><tr>${cells}${rest ? `<td width="${rest}%"></td>` : ''}</tr></table></td></tr>`;
  });
  return `${TABLE} style="color:${INK};font-size:15px"><tr><td></td>${head('By<br>hand')}${head('Agent<br>writes')}${head('Agent<br>reads')}</tr>${rows.join('')}</table>`
    + `<br>${[key(BY_HAND, 'By hand'), key(AGENT_WRITES, 'Agent writes'), key(AGENT_READS, 'Agent reads')].join(' &nbsp; ')}`;
}

function dayBars(days: readonly number[]): string {
  const top = Math.max(...days);
  const columns = days.map((n) => {
    // A day with nothing keeps its 0 and has no bar.
    const bar = n
      ? `<table width="70%" cellpadding="0" cellspacing="0" border="0" align="center"><tr><td height="${Math.max(4, Math.round((110 * n) / top))}" ${fill(BY_HAND, 'font-size:1px;line-height:1px;border-radius:4px 4px 0 0')}>&nbsp;</td></tr></table>`
      : '';
    return `<td width="14%" align="center" valign="bottom">${n === top ? `<b>${n}</b>` : n}${bar}</td>`;
  });
  const names = DAY_NAMES.map((d) => `<td align="center" style="border-top:1px solid ${LINE};padding:6px 0">${d.slice(0, 3)}</td>`);
  return `${TABLE} style="color:${INK_SOFT};font-size:13px"><tr>${columns.join('')}</tr><tr>${names.join('')}</tr></table>`;
}

/** The email: its subject and the two parts, which say the same. */
export function composeDigest(f: DigestFigures): { subject: string; text: string; html: string } {
  const week = weekWords(f.from, f.to);
  const { title, line } = headline(f);
  const figures: [string, Figure][] = [
    ['Active people', f.activePeople],
    ['Using agents', f.usingAgents],
    ['Cards created', f.cardsCreated],
    ['Comments', f.comments],
    ['Agent actions', f.agentActions],
    ['Overdue now', f.overdue],
  ];
  const people = f.people.slice(0, DIGEST_PEOPLE_MAX);
  const more = f.people.length - people.length;
  const moreWords = more ? `And ${more} more ${more === 1 ? 'person' : 'people'}, in Stats.` : '';
  const boards = f.boards.slice(0, DIGEST_BOARDS_MAX);
  const overdue = f.overdueBoards.slice(0, DIGEST_BOARDS_MAX);
  const none = 'Nothing is overdue.';

  const text = [
    `${APP_NAME}, ${week}`,
    '',
    `${title}. ${line}`,
    '',
    ...figures.map(([label, figure]) => `${label}: ${figure.now}${against(figure) ? ` (${against(figure).replace(/^[▲▼] /, '')})` : ''}`),
    ...(people.length
      ? ['', 'Who was active', ...people.map((p) => `${p.name}: ${p.hand} by hand, ${plural(p.agentWrites, 'agent write')}, ${plural(p.agentReads, 'agent read')}`), ...(moreWords ? [moreWords] : [])]
      : []),
    ...(f.changes.now ? ['', 'Changes each day', ...f.days.map((n, i) => `${DAY_NAMES[i]}: ${n}`)] : []),
    ...(boards.length ? ['', 'Busiest boards', ...boards.map((b) => `${b.name}: ${b.value} ${b.url}`)] : []),
    '',
    'Overdue cards, as of Monday morning',
    ...(overdue.length ? overdue.map((b) => `${b.name}: ${b.value} ${b.url}`) : [none]),
    '',
    `Stats: ${f.statsUrl}`,
    '',
    'Sent to admins every Monday morning.',
    TURN_OFF,
    '',
  ].join('\n');

  const html = [
    '<!DOCTYPE html>',
    '<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>',
    `<body ${fill(PAGE, 'margin:0;padding:0')}>`,
    `${TABLE} ${fill(PAGE)}><tr><td align="center" style="padding:20px 12px 30px">`,
    `<table width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px;font-family:Roboto,Helvetica,Arial,sans-serif;font-size:13px;line-height:19px;color:${INK_SOFT}">`,
    `<tr><td align="center"><img src="cid:${DIGEST_LOGO_CID}" width="126" height="102" alt="Sabeel Institute"><br><br>`,
    `Kanban &nbsp;·&nbsp; ${week}<br><span style="${SERIF};font-size:28px;line-height:36px;color:${INK}">${title}</span><br>`,
    `<span style="font-size:16px;line-height:23px">${line}</span><br><br></td></tr>`,
    tiles(figures[0], figures[1]),
    tiles(figures[2], figures[3]),
    tiles(figures[4], figures[5]),
    people.length ? card('Who was active', 'What each person did, by hand and through their agent', peopleBars(people) + (moreWords ? `<br><br>${moreWords}` : '')) : '',
    f.changes.now ? card('Day by day', 'Changes made each day', dayBars(f.days)) : '',
    boards.length ? card('Busiest boards', 'Changes made on each', boardBars(boards, BY_HAND)) : '',
    card('Overdue cards', overdue.length ? 'Boards with the most, as of Monday morning' : 'As of Monday morning', overdue.length ? boardBars(overdue, OVERDUE) : `<span style="color:${INK};font-size:15px">${none}</span><br><br>`),
    `<tr><td align="center"><table cellpadding="0" cellspacing="0" border="0"><tr><td ${fill(BRAND, `border:2px solid ${BY_HAND};border-radius:10px;padding:13px 28px`)}>`,
    `<a href="${escapeHtml(f.statsUrl)}" style="color:${ON_BRAND};font-size:16px;font-weight:bold;text-decoration:none">Open Stats</a></td></tr></table>`,
    `<br>Sent to admins every Monday morning.<br>${TURN_OFF}</td></tr></table></td></tr></table></body></html>`,
    '',
  ].join('\n');

  return { subject: `Kanban, ${week}: ${title.charAt(0).toLowerCase()}${title.slice(1)}`, text, html };
}
