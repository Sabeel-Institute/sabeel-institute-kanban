import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

/**
 * WHAT THE PHONES' RENDERER RELIES ON IN A NATIVE LIBRARY.
 *
 * app-kit's `RichDocView.tsx` draws comments and descriptions with
 * `react-native-enriched-html`'s `EnrichedText`, and selection working at all
 * rests on details no test of ours can see, because a browser never runs them.
 * So this couples to the library's own source. It fails on an upgrade, and a
 * failure means "re-run the select-all step in `maestro/board.yaml` on the
 * emulator", not "edit this until it passes". `mentionSeam.test.ts` pins the
 * version; this file names what to look at when that moves.
 */
const LIB = resolve(import.meta.dirname, '..', '..', 'node_modules', 'react-native-enriched-html');
const read = (rel: string) => readFileSync(resolve(LIB, rel), 'utf8');

describe('the native text view', () => {
  const view = read('android/src/main/java/com/swmansion/enriched/text/EnrichedTextView.kt');

  it('still makes `selectable` a real text-view selection', () => {
    expect(read('android/src/main/java/com/swmansion/enriched/text/EnrichedTextViewManager.kt')).toMatch(
      /setTextIsSelectable\(value\)/,
    );
  });

  it('still parses <html>-wrapped input directly, skipping its normaliser', () => {
    expect(view).toMatch(/if \(isInternalHtml\(text\)\)/);
    expect(read('android/src/main/java/com/swmansion/enriched/common/HtmlUtils.kt')).toMatch(
      /trimmed\.startsWith\("<html>"\)\s*&&\s*trimmed\.endsWith\("<\/html>"\)/,
    );
  });

  it('keeps the parser’s list state per parse, so the layout and UI threads cannot share it', () => {
    // A text view is parsed on the layout thread and on the UI thread at once.
    // With the list counter and empty-item flag in STATIC fields (before
    // 1.3.0), five cold starts in fourteen drew a numbered list with numbers
    // out of order and phantom rows.
    const parser = read('android/src/main/java/com/swmansion/enriched/common/parser/EnrichedParser.java');
    expect(parser).toMatch(/private int currentOrderedListItemIndex = 0;/);
    expect(parser).toMatch(/HtmlToSpannedConverter converter =\s*new HtmlToSpannedConverter\(/);
  });

  it('has the Android editor hand back a link’s address escaped', () => {
    // Written as it was, a `"` in the address ended the attribute, so a save
    // from an Android phone stored a broken link, and `&amp;` in an address
    // came back as `&`.
    const parser = read('android/src/main/java/com/swmansion/enriched/common/parser/EnrichedParser.java');
    expect(parser).toMatch(/out\.append\(escapeAttribute\(\(\(EnrichedLinkSpan\) style\[j\]\)\.getUrl\(\)\)\);/);
  });

  it('still parses HTML on iOS the way richDocToDisplayHtml works around', () => {
    // Each of these is a workaround in app-kit's src/rich-text/core/richtextHtml.ts. When
    // one fails, upstream changed it: re-check that workaround on an iPhone.
    const ios = read('ios/htmlParser/HtmlParser.mm');
    // <br> becomes a newline only beside another tag: a <p> per line.
    expect(ios).toMatch(/stringByAddingNewlinesToTag:@"<br>"/);
    // An href is decoded as it is read, as Android's is: a tapped link opens
    // the address as handed back.
    expect(ios).toMatch(/NSString \*url = \[NSString stringByUnescapingHtmlAttribute:rawUrl\];/);
    // Open tags are kept by name: a mark is never written inside itself.
    expect(ios).toMatch(/ongoingTags\[currentTagName\] = tagArr;/);
  });

  it('still takes selectable and a link callback from JavaScript', () => {
    const spec = read('src/spec/EnrichedTextNativeComponent.ts');
    expect(spec).toMatch(/selectable: boolean/);
    expect(spec).toMatch(/onLinkPress\?:/);
  });
});

/**
 * OUR SIDE OF THE SEAM: the components that hand the library what
 * app-kit's core prepared for it. The converters are tested in app-kit; these
 * fail if a component stops calling them, which no browser suite can see
 * because the web draws and edits through other files. The Native workflow's
 * `maestro/board.yaml` is the device check.
 */
describe('the phone components', () => {
  const src = (rel: string) =>
    readFileSync(resolve(import.meta.dirname, '..', '..', 'node_modules', '@sabeel-institute', 'app-kit', 'src', 'rich-text', 'ui', 'components', rel), 'utf8').replace(/\s+/g, ' ');

  it('open a tapped address as the library hands it back', () => {
    // Both phones decode the href already; decoding again changes an address
    // holding a literal `&amp;`.
    const view = src('RichDocView.tsx');
    expect(view).toMatch(/function openLink\(\{ url \}: \{ url: string \}\) \{ openRichHref\(url\); \}/);
    expect(view).toMatch(/onLinkPress=\{openLink\}/);
  });

  it('draw the display HTML in one selectable view, straight to the parser', () => {
    const view = src('RichDocView.tsx');
    expect(view).toMatch(/<EnrichedText selectable useHtmlNormalizer=\{false\}/);
    expect(view).toMatch(/\{richDocToDisplayHtml\(doc\)\} <\/EnrichedText>/);
  });

  it('open the phone editor on a paragraph per line, never a <br> inside one, and read it back as a phone', () => {
    // markdownToHtml's `line<br>line` opened as one line on an iPhone, and saved so.
    // The browser's reading takes every <p> for a paragraph; a phone's <p> is a line.
    const editor = src('RichEditor.tsx');
    expect(editor).toMatch(/initialHtml\.current = `<html>\$\{markdownToPhoneEditorHtml\(initialMarkdown\)\}<\/html>`;/);
    expect(editor).toMatch(/defaultValue=\{initialHtml\.current\}/);
    const imported = editor.match(/import \{([^}]*)\} from '\.\.\/\.\.\/core'/)?.[1] ?? '';
    expect(imported).toMatch(/\bmarkdownToPhoneEditorHtml\b/);
    expect(imported).not.toMatch(/\bmarkdownToHtml\b/);
    expect(editor).toMatch(/onChangeHtml=\{\(e\) => onChangeMarkdown\(phoneHtmlToMarkdown\(e\.nativeEvent\.value\)\)\}/);
    expect(imported).not.toMatch(/\bhtmlToMarkdown\b/);
  });
});
