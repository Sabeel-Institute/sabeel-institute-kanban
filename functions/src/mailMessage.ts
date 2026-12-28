/**
 * An email as the bytes Gmail sends: headers, a text/plain part and a
 * text/html part saying the same, and pictures the HTML shows by `cid:`.
 * Pure, so every header is unit-tested without a mail server.
 */

export interface Mailbox {
  name: string;
  address: string;
}

/** A picture inside the message, shown by `<img src="cid:{cid}">`. */
export interface InlinePicture {
  cid: string;
  contentType: string;
  fileName: string;
  base64: string;
}

/**
 * Header values come partly from a person's profile, so a line break in one
 * must never start a header of its own (`Bcc:`, say). Collapsed, not escaped:
 * no header here carries meaning in a line break.
 */
export function oneLine(value: string): string {
  return value.replace(/[\r\n]+/g, ' ').trim();
}

const PRINTABLE_ASCII = /^[\x20-\x7e]*$/;

/**
 * Non-ASCII header text as RFC 2047 encoded-words, `=?UTF-8?B?…?=`.
 *
 * Each word stays within the RFC's 75 characters, which holds at most 45 bytes
 * of UTF-8 once base64'd, and is cut only between characters, never inside
 * one: a word that ended halfway through a character would decode to garbage.
 * The words are folded onto continuation lines, which a reader joins back
 * together without the space between them (RFC 2047 § 6.2).
 */
export function encodeWords(text: string): string {
  const words: string[] = [];
  let chunk = '';
  for (const ch of text) {
    if (Buffer.byteLength(chunk + ch, 'utf8') > 45) {
      words.push(chunk);
      chunk = '';
    }
    chunk += ch;
  }
  if (chunk) words.push(chunk);
  return words.map((w) => `=?UTF-8?B?${Buffer.from(w, 'utf8').toString('base64')}?=`).join('\r\n ');
}

/** A header's free text: as is when it is printable ASCII, else encoded-words. */
function headerText(text: string): string {
  const line = oneLine(text);
  return PRINTABLE_ASCII.test(line) ? line : encodeWords(line);
}

/**
 * `"Name" <address>`. An ASCII name is a quoted-string, so a comma or an `@`
 * in it cannot split the header into two addresses; anything else is an
 * encoded-word, which may not appear inside quotes.
 */
export function formatMailbox({ name, address }: Mailbox): string {
  const display = oneLine(name);
  const addr = oneLine(address);
  if (!display) return `<${addr}>`;
  const phrase = PRINTABLE_ASCII.test(display)
    ? `"${display.replace(/[\\"]/g, (c) => `\\${c}`)}"`
    : encodeWords(display);
  return `${phrase} <${addr}>`;
}

/** Base64 at 76 characters a line: a 2000-character line would break SMTP's 998. */
function base64Lines(bytes: Buffer): string {
  return (
    bytes
      .toString('base64')
      .match(/.{1,76}/g)
      ?.join('\r\n') ?? ''
  );
}

const HTML_ESCAPES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

/** Text as HTML text: the five characters that could open a tag, an entity or an attribute. */
export function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (c) => HTML_ESCAPES[c]);
}

/**
 * The whole RFC 5322 message, CRLF line ends, as Gmail's `raw` takes it once
 * base64url-encoded. With pictures, the HTML and its pictures travel together
 * (`multipart/related`) as the second alternative to the plain text.
 */
export function composeMail(mail: {
  from: Mailbox;
  to: string;
  replyTo?: Mailbox;
  subject: string;
  text: string;
  html: string;
  /** Unique to the message; only letters, digits and `_`. */
  id: string;
  pictures?: readonly InlinePicture[];
}): string {
  /**
   * Starts with `=_`, which no base64 line can contain, so the boundary
   * cannot occur inside either part.
   */
  const boundary = `=_sabeel_${mail.id}`;
  const related = `${boundary}_related`;
  const part = (within: string, type: string, content: string) =>
    [
      `--${within}`,
      `Content-Type: ${type}; charset=UTF-8`,
      'Content-Transfer-Encoding: base64',
      '',
      base64Lines(Buffer.from(content.replace(/\r?\n/g, '\r\n'), 'utf8')),
    ].join('\r\n');
  const picture = (p: InlinePicture) =>
    [
      `--${related}`,
      `Content-Type: ${p.contentType}; name="${p.fileName}"`,
      'Content-Transfer-Encoding: base64',
      `Content-ID: <${p.cid}>`,
      `Content-Disposition: inline; filename="${p.fileName}"`,
      '',
      base64Lines(Buffer.from(p.base64, 'base64')),
    ].join('\r\n');

  const headers = [
    `From: ${formatMailbox(mail.from)}`,
    `To: ${oneLine(mail.to)}`,
    ...(mail.replyTo ? [`Reply-To: ${formatMailbox(mail.replyTo)}`] : []),
    `Subject: ${headerText(mail.subject)}`,
    'MIME-Version: 1.0',
    // Folded onto a second line: with a twenty-character id, one line would
    // run past the 78 characters a header line should keep to.
    `Content-Type: multipart/alternative;\r\n boundary="${boundary}"`,
  ];
  const htmlParts = mail.pictures?.length
    ? [
        `--${boundary}\r\nContent-Type: multipart/related;\r\n boundary="${related}"\r\n`,
        part(related, 'text/html', mail.html),
        ...mail.pictures.map(picture),
        `--${related}--`,
      ]
    : [part(boundary, 'text/html', mail.html)];
  return [
    headers.join('\r\n'),
    '',
    part(boundary, 'text/plain', mail.text),
    ...htmlParts,
    `--${boundary}--`,
    '',
  ].join('\r\n');
}
