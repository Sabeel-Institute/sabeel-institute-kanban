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
 * version; this file names what to look at when that moves, including the one
 * line app-kit's `patches/` changes in it.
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
    expect(view).toMatch(/text\.startsWith\("<html>"\)\s*&&\s*text\.endsWith\("<\/html>"\)/);
  });

  it('is patched so the layout and UI threads cannot share the parser’s list state', () => {
    // HtmlToSpannedConverter keeps its list counter and empty-item flag in
    // STATIC fields, and a text view is parsed on the layout thread and on the
    // UI thread at once. Unpatched, five cold starts in fourteen drew a numbered
    // list with numbers out of order and phantom rows. app-kit's patches/ makes fromHtml
    // synchronized; this fails if the patch did not apply.
    const parser = read('android/src/main/java/com/swmansion/enriched/common/parser/EnrichedParser.java');
    expect(parser, 'patches/react-native-enriched-html+*.patch did not apply; run npm install').toMatch(
      /public static synchronized <T> Spanned fromHtml\(/,
    );
    // And the reason for it is still there. When this fails, upstream fixed the
    // parser: drop the patch, then this test.
    expect(parser).toMatch(/private static Integer currentOrderedListItemIndex/);
  });

  it('is patched so the Android editor hands back a link’s address entity-encoded', () => {
    // Unpatched, toHtml wrote the address into the attribute as it was: a `"`
    // in it ended the attribute, so a save from an Android phone stored a
    // broken link, and `&amp;` in an address came back as `&`.
    const parser = read('android/src/main/java/com/swmansion/enriched/common/parser/EnrichedParser.java');
    expect(parser, 'patches/react-native-enriched-html+*.patch did not apply; run npm install').toMatch(
      /out\.append\(TextUtils\.htmlEncode\(\(\(EnrichedLinkSpan\) style\[j\]\)\.getUrl\(\)\)\);/,
    );
  });

  it('still parses HTML on iOS the way richDocToDisplayHtml works around', () => {
    // Each of these is a workaround in app-kit's src/rich-text/core/richtextHtml.ts. When
    // one fails, upstream changed it: re-check that workaround on an iPhone.
    const ios = read('ios/htmlParser/HtmlParser.mm');
    // <br> becomes a newline only beside another tag: a <p> per line.
    expect(ios).toMatch(/stringByAddingNewlinesToTag:@"<br>"/);
    // An href is cut out of the attribute as written, escapes and all:
    // decodeDisplayHref, on iOS only.
    expect(ios).toMatch(/substringWithRange:NSMakeRange\(hrefRange\.location \+ 6,/);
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

  it('decode an address on iOS before opening it, and only there', () => {
    // iOS hands the href back as written in the HTML, `&amp;` and all;
    // Android decodes it already, and decoding twice changes the address.
    const view = src('RichDocView.tsx');
    expect(view).toMatch(/const href = Platform\.OS === 'ios' \? decodeDisplayHref\(url\) : url;/);
    expect(view).toMatch(/openRichHref\(href\)/);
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
