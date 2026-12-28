import { describe, expect, it } from 'vitest';
import { composeDigest, headline, weekWords, type DigestFigures } from '../../src/digestMessage';
import { composeMail } from '../../src/mailMessage';

/**
 * What the weekly email promises: the same facts in both of its parts, bars in
 * proportion to their numbers, a form for the weeks with nothing in them, and
 * markup that survives the mail apps (see digestMessage.ts).
 */

const APP = 'https://sabeel-institute-kanban.web.app';
const was = (now: number, before: number | null) => ({ now, before });
const board = (name: string, value: number) => ({ name, value, url: `${APP}/b/${name.toLowerCase()}` });
const WEEK: DigestFigures = {
  from: '2026-12-20',
  to: '2026-12-26',
  activePeople: was(3, 2),
  usingAgents: was(2, 2),
  cardsCreated: was(34, 40),
  comments: was(57, 41),
  agentActions: was(60, 10),
  overdue: was(8, 9),
  changes: was(200, 120),
  people: [
    { name: 'Faisal', hand: 50, agentWrites: 20, agentReads: 30 },
    { name: 'Sara', hand: 24, agentWrites: 0, agentReads: 0 },
    { name: 'Omar', hand: 0, agentWrites: 0, agentReads: 10 },
  ],
  days: [0, 31, 42, 58, 39, 26, 4],
  boards: [board('Fundraising', 120), board('Operations', 60), board('Outreach', 1)],
  overdueBoards: [board('Operations', 8)],
  statsUrl: `${APP}/stats`,
};
const NONE: DigestFigures = {
  ...WEEK,
  activePeople: was(0, 3), usingAgents: was(0, 2), cardsCreated: was(0, 34), comments: was(0, 57),
  agentActions: was(0, 60), overdue: was(0, 8), changes: was(0, 200),
  people: [], days: [0, 0, 0, 0, 0, 0, 0], boards: [], overdueBoards: [],
};
const words = (html: string) =>
  html.replace(/<head>.*<\/head>/s, '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&#9632;/g, '').replace(/\s+/g, ' ');
/** The widths of the coloured parts of the bar under a name, as [percent, colour]. */
const barUnder = (html: string, name: string) => {
  const row = html.slice(html.indexOf(`>${name}<`));
  const bar = row.slice(row.indexOf('height="10"') - 40).split('</table>')[0];
  return [...bar.matchAll(/<td width="(\d+)%" height="10" bgcolor="(#\w+)"/g)].map((m) => [Number(m[1]), m[2]]);
};

describe('the week in words', () => {
  it('names one month once, two when it crosses, and the years at new year', () => {
    expect(weekWords('2026-12-20', '2026-12-26')).toBe('December 20 to 26');
    expect(weekWords('2026-11-29', '2026-12-05')).toBe('November 29 to December 5');
    expect(weekWords('2026-12-27', '2027-01-02')).toBe('December 27, 2026 to January 2, 2027');
  });

  it('says what kind of week it was', () => {
    const title = (now: number, before: number | null) => headline({ ...WEEK, changes: was(now, before) }).title;
    expect(title(200, 120)).toBe('A busier week than the last');
    expect(title(100, 120)).toBe('A quieter week than the last');
    expect(title(110, 120)).toBe('A week much like the last');
    // The first email has no week to compare with, and claims none.
    expect(title(200, null)).toBe('The week on the boards');
    expect(headline(NONE)).toEqual({ title: 'A quiet week', line: 'Nothing changed on the boards.' });
  });

  it('names the fullest day only when there is one', () => {
    expect(headline(WEEK).line).toBe('Wednesday was the fullest day, with 58 changes.');
    expect(headline({ ...WEEK, changes: was(4, 1), days: [0, 2, 0, 2, 0, 0, 0] }).line).toBe('4 changes in all.');
    expect(headline({ ...WEEK, changes: was(1, 1), days: [0, 1, 0, 0, 0, 0, 0] }).line).toBe('Monday was the fullest day, with 1 change.');
  });
});

describe('the email', () => {
  it('says the same in both parts', () => {
    const { subject, text, html } = composeDigest(WEEK);
    expect(subject).toBe('Kanban, December 20 to 26: a busier week than the last');
    const shown = words(html);
    for (const [label, now, before] of [['Active people', 3, '▲ from 2'], ['Cards created', 34, '▼ from 40'], ['Overdue now', 8, '▼ from 9'], ['Using agents', 2, 'same as last week']]) {
      expect(shown).toContain(`${label} ${now} ${before}`);
      expect(text).toContain(`${label}: ${now} (${String(before).replace(/^[▲▼] /, '')})`);
    }
    expect(shown).toContain('Faisal 50 20 30');
    expect(text).toContain('Faisal: 50 by hand, 20 agent writes, 30 agent reads');
    for (const b of [...WEEK.boards, ...WEEK.overdueBoards]) {
      expect(shown).toContain(`${b.name} ${b.value}`);
      expect(text).toContain(`${b.name}: ${b.value} ${b.url}`);
      expect(html).toContain(`href="${b.url}"`);
    }
    for (const part of [text, shown]) expect(part).toContain('To turn it off, go to your notification settings in Kanban.');
    expect(html).toContain(`href="${APP}/stats"`);
  });

  it('draws a bar for everybody, in proportion, by hand and by agent', () => {
    const { html } = composeDigest(WEEK);
    expect(barUnder(html, 'Faisal')).toEqual([[50, '#BC5088'], [20, '#2F7FC4'], [30, '#5F9440']]);
    // No agent, and only an agent.
    expect(barUnder(html, 'Sara')).toEqual([[24, '#BC5088']]);
    expect(barUnder(html, 'Omar')).toEqual([[10, '#5F9440']]);
  });

  it('never draws a part wider than its row, nor something as nothing', () => {
    const { html } = composeDigest({ ...WEEK, people: [
      { name: 'Faisal', hand: 996, agentWrites: 1, agentReads: 1 },
      { name: 'Sara', hand: 1, agentWrites: 0, agentReads: 0 },
    ] });
    expect(barUnder(html, 'Faisal')).toEqual([[96, '#BC5088'], [2, '#2F7FC4'], [2, '#5F9440']]);
    expect(barUnder(html, 'Sara')).toEqual([[2, '#BC5088']]);
  });

  it('a quiet week still sends, with no empty charts', () => {
    const { text, html } = composeDigest(NONE);
    for (const part of [text, words(html)]) {
      expect(part).toContain('Nothing changed on the boards.');
      expect(part).toContain('Nothing is overdue.');
      for (const chart of ['Who was active', 'Busiest boards', 'Day by day', 'Changes each day']) expect(part).not.toContain(chart);
    }
    expect(html).not.toMatch(/NaN|Infinity|undefined/);
  });

  it('the first email compares with nothing', () => {
    const first = Object.fromEntries(Object.entries(WEEK).map(([k, v]) =>
      [k, v && typeof v === 'object' && 'before' in v ? { ...v, before: null } : v])) as unknown as DigestFigures;
    const { text, html } = composeDigest(first);
    for (const part of [text, words(html)]) expect(part).not.toMatch(/from \d|last week|than the last/);
  });

  it('lists ten people and five boards, and says how many more', () => {
    const people = Array.from({ length: 30 }, (_, i) => ({ name: `Person ${i + 1}`, hand: 40 - i, agentWrites: 0, agentReads: 0 }));
    const boards = Array.from({ length: 9 }, (_, i) => board(`Board${i + 1}`, 20 - i));
    const { text, html } = composeDigest({ ...WEEK, people, boards });
    for (const part of [text, words(html)]) {
      expect(part).toContain('Person 10');
      expect(part).not.toContain('Person 11');
      expect(part).toContain('And 20 more people, in Stats.');
      expect(part).toContain('Board5');
      expect(part).not.toContain('Board6');
    }
    expect(composeDigest({ ...WEEK, people: people.slice(0, 11) }).text).toContain('And 1 more person, in Stats.');
  });

  it('a name cannot become markup', () => {
    const { html } = composeDigest({ ...WEEK, people: [{ name: '<img src=x>', hand: 1, agentWrites: 0, agentReads: 0 }], boards: [{ name: 'A & <b>B</b>', url: `${APP}/b/x`, value: 1 }] });
    expect(html).toContain('&lt;img src=x&gt;');
    expect(html).toContain('A &amp; &lt;b&gt;B&lt;/b&gt;');
    expect(html).not.toContain('<img src=x>');
  });

  it('uses only what every mail app keeps', () => {
    for (const { html } of [composeDigest(WEEK), composeDigest(NONE)]) {
      // A sanitizer dropped the `background` shorthand, and every bar with it.
      expect(html).not.toMatch(/background:/);
      expect(html).not.toMatch(/<style|<svg|<script|@media|<link/);
      // Every fill is said twice, the same both times.
      const fills = [...html.matchAll(/background-color:(#\w+)/g)];
      const twice = [...html.matchAll(/bgcolor="(#\w+)" style="background-color:(#\w+)/g)];
      expect(fills.length).toBeGreaterThan(8);
      expect(twice.length).toBe(fills.length);
      for (const [, a, b] of twice) expect(a).toBe(b);
      // One picture, inside the message.
      expect(html.match(/<img /g)).toHaveLength(1);
      expect(html).toContain('src="cid:sabeel-logo"');
    }
  });

  it('carries its logo inside, beside the HTML that shows it', () => {
    const raw = composeMail({
      from: { name: 'Sabeel', address: 'a@example.com' }, to: 'b@example.com', id: 'digest_1', ...composeDigest(WEEK),
      pictures: [{ cid: 'sabeel-logo', contentType: 'image/png', fileName: 'sabeel.png', base64: MAIL_LOGO }],
    });
    const [plain, related] = raw.split('--=_sabeel_digest_1\r\n').slice(1);
    expect(plain).toContain('Content-Type: text/plain');
    expect(related).toContain('Content-Type: multipart/related;\r\n boundary="=_sabeel_digest_1_related"');
    const picture = related.split('--=_sabeel_digest_1_related\r\n')[2];
    expect(picture).toContain('Content-ID: <sabeel-logo>');
    const bytes = Buffer.from(picture.split('\r\n\r\n')[1].split('\r\n--')[0], 'base64');
    expect(bytes.subarray(1, 4).toString()).toBe('PNG');
    expect(bytes.toString('base64')).toBe(MAIL_LOGO);
    expect(raw.trimEnd().endsWith('--=_sabeel_digest_1--')).toBe(true);
    expect(Math.max(...raw.split('\r\n').map((l) => l.length))).toBeLessThan(200);
  });
});

declare const MAIL_LOGO: string;
