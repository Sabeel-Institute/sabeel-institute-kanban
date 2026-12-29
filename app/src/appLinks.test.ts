/**
 * Which https links a phone hands to the app is said in four places, none of
 * which can import the others: Android's manifest, the site's file for
 * iPhones, app.json's associated domain and the rewrites that serve both
 * files. This holds them to one list, `cardPath` and `boardPath`.
 */
import { globSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { boardPath, cardPath, parseLinkTarget } from './links';

const read = (p: string) => readFileSync(resolve(__dirname, '..', p), 'utf8');
const json = (p: string) => JSON.parse(read(p));

const HOST = 'sabeel-institute-kanban.web.app';
const PREFIXES = [cardPath(''), boardPath('')].sort();
const app = json('app.json').expo;

describe('links that open the app', () => {
  it('Android claims card and board links, verified, and nothing else', () => {
    const filter = read('android/app/src/main/AndroidManifest.xml')
      .split('<intent-filter')
      .find((f) => f.includes('android:autoVerify="true"'))!;
    const all = (name: string) =>
      [...filter.matchAll(new RegExp(`android:${name}="([^"]+)"`, 'g'))].map((m) => m[1]);
    expect(all('scheme')).toEqual(['https']);
    expect(all('host')).toEqual([HOST]);
    expect(all('pathPrefix').sort()).toEqual(PREFIXES);
    expect(filter).not.toMatch(/android:path(Pattern|AdvancedPattern|Suffix)?=/);
  });

  it('the iPhone file claims the same links for this app, and nothing else', () => {
    const { details } = json('public/app-links/apple-app-site-association.json').applinks;
    expect(details).toHaveLength(1);
    expect(details[0].appIDs).toEqual([
      expect.stringMatching(new RegExp(`^[A-Z0-9]{10}\\.${app.ios.bundleIdentifier}$`)),
    ]);
    expect(details[0].components.map((c: Record<string, string>) => c['/']).sort()).toEqual(
      PREFIXES.map((p) => `${p}*`),
    );
    expect(app.ios.associatedDomains).toEqual([`applinks:${HOST}`]);
  });

  it('the Android file names this app', () => {
    const [entry, ...rest] = json('public/app-links/assetlinks.json');
    expect(rest).toEqual([]);
    expect(entry.relation).toEqual(['delegate_permission/common.handle_all_urls']);
    expect(entry.target.package_name).toBe(app.android.package);
  });

  it('the site serves both files itself, ahead of the page every path falls back to', () => {
    const { hosting } = json('../firebase.json');
    // Firebase's own files claim the whole site for the iPhone app.
    expect(hosting.appAssociation).toBe('NONE');
    const at = (source: string) =>
      hosting.rewrites.findIndex((r: { source: string }) => r.source === source);
    const fallback = at('!/_expo/**');
    for (const [name, file] of [
      ['apple-app-site-association', 'apple-app-site-association.json'],
      ['assetlinks.json', 'assetlinks.json'],
    ]) {
      const i = at(`/.well-known/${name}`);
      expect(i).toBeGreaterThanOrEqual(0);
      expect(i).toBeLessThan(fallback);
      expect(hosting.rewrites[i].destination).toBe(`/app-links/${file}`);
    }
  });

  it('only openLink.ts opens an address someone typed', () => {
    // Anywhere else, `Linking.openURL` takes one of the app's own constants:
    // a card's or a board's link given to it would leave the app.
    const typed = globSync('src/**/*.{ts,tsx}', { cwd: resolve(__dirname, '..') })
      .filter((f) => !f.endsWith('openLink.ts') && !f.includes('.test.'))
      .flatMap((f) => [...read(f).matchAll(/Linking\.openURL\(([^)]*)\)/g)].map((m) => [f, m[1]]))
      .filter(([, arg]) => !/^[A-Z][A-Z_]+(\.url)?$/.test(arg));
    expect(typed).toEqual([]);
  });

  it('a shared link comes back as what was shared', () => {
    expect(parseLinkTarget(`https://${HOST}${cardPath('abc')}`)).toEqual({ kind: 'card', cardId: 'abc' });
    expect(parseLinkTarget(`https://${HOST}${boardPath('abc')}`)).toEqual({ kind: 'board', boardId: 'abc' });
  });
});
