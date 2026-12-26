import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  OFFLINE_TEMPLATE,
  renderOfflineHtml,
  selectPlatforms,
  serverUrlFromConfig,
  writeOfflinePages,
} from '../../scripts/mobile-sync.mjs';

const PROD_URL = 'https://tillsamanas.se';
let fixtureRoot: string | undefined;

afterEach(() => {
  if (fixtureRoot) rmSync(fixtureRoot, { recursive: true, force: true });
  fixtureRoot = undefined;
});

function createSyncFixture(): string {
  const root = mkdtempSync(path.join(tmpdir(), 'tillsamanas-mobile-sync-'));
  fixtureRoot = root;
  const androidPublic = path.join(root, 'android/app/src/main/assets/public');
  const androidAssets = path.join(root, 'android/app/src/main/assets');
  mkdirSync(androidPublic, { recursive: true });
  writeFileSync(
    path.join(androidAssets, 'capacitor.config.json'),
    JSON.stringify({ server: { url: 'https://staging.tillsamanas.se', cleartext: false } })
  );
  writeFileSync(path.join(androidPublic, 'offline.html'), 'old page');
  return root;
}

describe('server URL from synced Capacitor config', () => {
  it('reads server.url from the generated config', () => {
    expect(
      serverUrlFromConfig(
        JSON.stringify({ server: { url: 'https://staging.tillsamanas.se', cleartext: false } })
      )
    ).toBe('https://staging.tillsamanas.se');
    expect(serverUrlFromConfig(JSON.stringify({ server: { url: 'http://10.0.2.2:3344' } }))).toBe(
      'http://10.0.2.2:3344'
    );
  });

  it('rejects invalid JSON and missing or non-http server URLs', () => {
    expect(() => serverUrlFromConfig('{')).toThrow(/not valid JSON/);
    expect(() => serverUrlFromConfig(JSON.stringify({ server: {} }))).toThrow(
      /no http\(s\) server\.url/
    );
    expect(() =>
      serverUrlFromConfig(JSON.stringify({ server: { url: 'capacitor://localhost' } }))
    ).toThrow(/no http\(s\) server\.url/);
    expect(() =>
      serverUrlFromConfig(JSON.stringify({ server: { url: 'https://staging.tillsamanas.se/a b' } }))
    ).toThrow(/no http\(s\) server\.url/);
  });
});

describe('offline retry link', () => {
  const template = readFileSync(OFFLINE_TEMPLATE, 'utf8');

  it('keeps production unchanged and points staging or local builds at their own server', () => {
    expect(renderOfflineHtml(template, PROD_URL)).toBe(template);
    const staging = renderOfflineHtml(template, 'https://staging.tillsamanas.se');
    expect(staging).toContain('<a id="retry" href="https://staging.tillsamanas.se">');
    expect(staging).not.toContain('id="retry" href="https://tillsamanas.se"');
    expect(staging).toContain('<a class="secondary" href="https://tillsamanas.se/privacy">');
    expect(staging).toContain('تلاش دوباره · Try again');

    const local = renderOfflineHtml(template, 'http://10.0.2.2:3344');
    expect(local).toContain('<a id="retry" href="http://10.0.2.2:3344">');
  });

  it('escapes URL characters for the href attribute', () => {
    expect(renderOfflineHtml(template, 'https://staging.tillsamanas.se/?a=1&b="2"')).toContain(
      'href="https://staging.tillsamanas.se/?a=1&amp;b=&quot;2&quot;"'
    );
  });

  it('fails when the template has no retry link', () => {
    expect(() => renderOfflineHtml('<a href="/">Try again</a>', PROD_URL)).toThrow(
      /missing the retry link/
    );
  });
});

describe('mobile sync platforms and output', () => {
  it('selects only the platforms passed to cap sync', () => {
    expect(selectPlatforms([])).toEqual(['android', 'ios']);
    expect(selectPlatforms(['android'])).toEqual(['android']);
    expect(selectPlatforms(['ios'])).toEqual(['ios']);
    expect(selectPlatforms(['android', 'ios', 'android'])).toEqual(['android', 'ios']);
    expect(selectPlatforms(['--no-open'])).toEqual(['android', 'ios']);
  });

  it('writes the synced platform offline page from its own config server.url', async () => {
    const root = createSyncFixture();
    const template = readFileSync(OFFLINE_TEMPLATE, 'utf8');

    const written = await writeOfflinePages(root, ['android'], template);
    expect(written).toEqual([{ platform: 'android', serverUrl: 'https://staging.tillsamanas.se' }]);
    const page = readFileSync(
      path.join(root, 'android/app/src/main/assets/public/offline.html'),
      'utf8'
    );
    expect(page).toContain('<a id="retry" href="https://staging.tillsamanas.se">');
    expect(page).toContain('href="https://tillsamanas.se/privacy"');
  });

  it('reports a missing synced config or offline page', async () => {
    const root = createSyncFixture();
    const template = readFileSync(OFFLINE_TEMPLATE, 'utf8');
    await expect(writeOfflinePages(root, ['ios'], template)).rejects.toThrow(
      /Synced Capacitor config not found: ios\/App\/App\/capacitor\.config\.json/
    );
    rmSync(path.join(root, 'android/app/src/main/assets/public/offline.html'));
    await expect(writeOfflinePages(root, ['android'], template)).rejects.toThrow(
      /Synced offline page not found: android\/app\/src\/main\/assets\/public\/offline\.html/
    );
  });
});
