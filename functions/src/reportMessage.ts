import { ORG_TIMEZONE, type ReportPlatform } from '@sabeel/shared';
import { composeMail, escapeHtml, oneLine, type Mailbox } from './mailMessage';

/**
 * A report as the email about it is written: pure, so every header and the body
 * are unit-tested (`reportMessage.test.ts`) without a mail server. `gmail.ts`
 * sends what this returns; `reports.ts` decides when.
 */

export interface ReportForMail {
  /** `APP_NAME`: the three apps' reports share one inbox. */
  appName: string;
  reportId: string;
  uid: string;
  displayName: string;
  email: string;
  role: string;
  text: string;
  /** When it was filed, shown in the institute's time zone. */
  filedAt: Date;
  platform?: ReportPlatform;
  appVersion?: string;
}

export interface ComposedMessage {
  to: string;
  replyTo: Mailbox;
  subject: string;
  /** The text/plain part, before transfer encoding: one line per paragraph or detail. */
  text: string;
  /** The text/html part, the same facts, every interpolated value escaped. */
  html: string;
  /** The whole RFC 5322 message, CRLF line ends, as Gmail's `raw` takes it once base64url-encoded. */
  raw: string;
}

/** "Friday, October 16, 2026 at 10:05:00 AM CDT", in the institute's zone. */
function institutionalTime(at: Date): string {
  return new Intl.DateTimeFormat('en-US', {
    timeZone: ORG_TIMEZONE,
    dateStyle: 'full',
    timeStyle: 'long',
  }).format(at);
}

const PLATFORM_NAMES: Record<ReportPlatform, string> = {
  ios: 'iPhone',
  android: 'Android',
  web: 'the web',
};

/**
 * The report as an email: multipart/alternative, a text/plain part and a
 * text/html part carrying the same facts.
 *
 * Both, because plain text alone reads ragged on a phone: a mail app breaks
 * it at its own fixed width. So the plain part carries no line breaks of ours
 * inside a sentence (one line per paragraph, one per detail), and the HTML
 * part lets the reader's mail app flow it: short paragraphs, the details as a
 * plain table, the person's words with their line breaks as `<br>`. No style,
 * no image, and no link but `mailto:` the reporter. Everything interpolated
 * into the HTML is escaped, the person's text above all, so what they typed
 * can never become markup in an administrator's inbox.
 */
export function composeReportMessage(
  report: ReportForMail,
  { from, to }: { from: Mailbox; to: string },
): ComposedMessage {
  const name = oneLine(report.displayName) || report.email;
  const replyTo: Mailbox = { name, address: report.email };
  const subject = `[${report.appName}] Report from ${name}`;

  const app =
    [
      report.appName,
      report.appVersion ? report.appVersion : null,
      report.platform ? `on ${PLATFORM_NAMES[report.platform]}` : null,
    ]
      .filter(Boolean)
      .join(' ') + (report.platform || report.appVersion ? '' : ' (version and platform not sent)');
  const when = `${institutionalTime(report.filedAt)} (${ORG_TIMEZONE})`;
  const said = report.text.replace(/\r\n?/g, '\n');
  const intro = `${name} reported a problem in ${report.appName}.`;
  const question = 'What or who are you reporting, and what is wrong?';
  const footer =
    'Reply to this email to answer the reporter: it goes to them, not to the app. The institute answers reports within 24 hours.';

  /** The details, once, so the two parts cannot disagree about them. */
  const details: [string, string][] = [
    ['Who', `${name} <${report.email}>`],
    ['Role', report.role],
    ['Uid', report.uid],
    ['When', when],
    ['App', app],
    ['Report', `reports/${report.reportId}`],
  ];

  const text = [
    intro,
    '',
    ...details.map(([label, value]) => `${`${label}:`.padEnd(8)}${value}`),
    '',
    question,
    '',
    said,
    '',
    '--',
    footer,
    '',
  ].join('\n');

  const cell = (label: string, value: string) =>
    label === 'Who'
      ? `${escapeHtml(name)} &lt;<a href="mailto:${escapeHtml(encodeURI(report.email))}">${escapeHtml(report.email)}</a>&gt;`
      : escapeHtml(value);
  const html = [
    '<!DOCTYPE html>',
    '<html><head><meta charset="utf-8"></head><body>',
    `<p>${escapeHtml(intro)}</p>`,
    '<table>',
    ...details.map(([label, value]) => `<tr><th align="left">${label}</th><td>${cell(label, value)}</td></tr>`),
    '</table>',
    `<p><b>${escapeHtml(question)}</b></p>`,
    `<p>${said.split('\n').map(escapeHtml).join('<br>\n')}</p>`,
    '<hr>',
    `<p>${escapeHtml(footer)}</p>`,
    '</body></html>',
    '',
  ].join('\n');

  const raw = composeMail({ from, to, replyTo, subject, text, html, id: `report_${report.reportId}` });

  return { to, replyTo, subject, text, html, raw };
}
