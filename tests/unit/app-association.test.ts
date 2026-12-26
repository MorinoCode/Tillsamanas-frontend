import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  APP_BUNDLE_ID,
  APP_LINK_PATHS,
  androidAssetLinks,
  appleAppSiteAssociation,
} from '@/lib/appAssociation';
import { GET as getAasa } from '@/app/.well-known/apple-app-site-association/route';
import { GET as getAssetLinks } from '@/app/.well-known/assetlinks.json/route';

const FINGERPRINT_A = `AA:${'01:'.repeat(30)}BB`;
const FINGERPRINT_B = `CC:${'02:'.repeat(30)}DD`;

describe('Android manifest App Links parity', () => {
  it('keeps every intent-filter path prefix in sync with APP_LINK_PATHS', () => {
    const manifest = readFileSync('android/app/src/main/AndroidManifest.xml', 'utf8');
    const prefixes = [...manifest.matchAll(/android:pathPrefix="([^"]+)"/g)]
      .map((match) => match[1])
      .sort();
    const appPaths: readonly string[] = APP_LINK_PATHS;
    const expected = [
      ...new Set(APP_LINK_PATHS.map((path) => (path.endsWith('/*') ? path.slice(0, -1) : path))),
    ]
      .filter((prefix) => !prefix.endsWith('/') || !appPaths.includes(prefix.slice(0, -1)))
      .sort();
    expect(prefixes).toEqual(expected);
  });
});

describe('Android manifest hardening', () => {
  const manifest = readFileSync('android/app/src/main/AndroidManifest.xml', 'utf8');
  const filePaths = readFileSync('android/app/src/main/res/xml/file_paths.xml', 'utf8');
  const backupRules = readFileSync('android/app/src/main/res/xml/backup_rules.xml', 'utf8');
  const extractionRules = readFileSync('android/app/src/main/res/xml/data_extraction_rules.xml', 'utf8');
  const domains = [
    'root',
    'file',
    'database',
    'sharedpref',
    'external',
    'device_root',
    'device_file',
    'device_database',
    'device_sharedpref',
  ];

  it('disables backups and excludes every domain from backup and transfer', () => {
    expect(manifest).toContain('android:allowBackup="false"');
    expect(manifest).toContain('android:fullBackupContent="@xml/backup_rules"');
    expect(manifest).toContain('android:dataExtractionRules="@xml/data_extraction_rules"');
    for (const domain of domains) {
      expect(backupRules).toContain(`<exclude domain="${domain}" path="." />`);
    }
    const cloud = extractionRules.match(/<cloud-backup>([\s\S]*?)<\/cloud-backup>/)?.[1];
    const transfer = extractionRules.match(/<device-transfer>([\s\S]*?)<\/device-transfer>/)?.[1];
    expect(cloud).toBeDefined();
    expect(transfer).toBeDefined();
    for (const domain of domains) {
      expect(cloud).toContain(`<exclude domain="${domain}" path="." />`);
      expect(transfer).toContain(`<exclude domain="${domain}" path="." />`);
    }
  });

  it('limits the FileProvider to the app cache directory', () => {
    const roots = [...filePaths.matchAll(/<([a-z-]+)-path\b/g)].map((match) => match[1]);
    expect(roots).toEqual(['cache']);
  });
});

describe('Apple App Site Association', () => {
  it('builds Universal Links and webcredentials from a Team ID', () => {
    const aasa = appleAppSiteAssociation(' ab12cd34ef ');
    expect(aasa).not.toBeNull();
    expect(aasa?.webcredentials).toEqual({ apps: [`AB12CD34EF.${APP_BUNDLE_ID}`] });
    expect(aasa?.applinks.details[0].appIDs).toEqual([`AB12CD34EF.${APP_BUNDLE_ID}`]);
    expect(aasa?.applinks.details[0].components).toEqual(
      APP_LINK_PATHS.map((path) => ({ '/': path }))
    );
  });

  it('rejects a missing or malformed Team ID', () => {
    expect(appleAppSiteAssociation(undefined)).toBeNull();
    expect(appleAppSiteAssociation('')).toBeNull();
    expect(appleAppSiteAssociation('short')).toBeNull();
    expect(appleAppSiteAssociation('AB12CD34E!')).toBeNull();
  });

  it('serves JSON only when APPLE_TEAM_ID is configured', async () => {
    vi.stubEnv('APPLE_TEAM_ID', 'AB12CD34EF');
    const res = await getAasa();
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toBe('application/json');
    expect(res.headers.get('cache-control')).toBe('public, max-age=3600');
    const json = (await res.json()) as {
      applinks: { details: Array<{ appIDs: string[] }> };
      webcredentials: { apps: string[] };
    };
    expect(json.applinks.details[0].appIDs).toEqual([`AB12CD34EF.${APP_BUNDLE_ID}`]);
    expect(json.webcredentials.apps).toEqual([`AB12CD34EF.${APP_BUNDLE_ID}`]);

    vi.stubEnv('APPLE_TEAM_ID', '');
    const missing = await getAasa();
    expect(missing.status).toBe(404);
    expect(missing.headers.get('content-type')).toBe('text/plain; charset=utf-8');
    expect(missing.headers.get('cache-control')).toBe('no-store');
    await expect(missing.text()).resolves.toBe('Not found');
  });
});

describe('Android Digital Asset Links', () => {
  it('lists App Links, passkeys and every configured certificate fingerprint', () => {
    const links = androidAssetLinks(` ${FINGERPRINT_A.toLowerCase()}, ${FINGERPRINT_B}, `);
    expect(links).toEqual([
      {
        relation: [
          'delegate_permission/common.handle_all_urls',
          'delegate_permission/common.get_login_creds',
        ],
        target: {
          namespace: 'android_app',
          package_name: APP_BUNDLE_ID,
          sha256_cert_fingerprints: [FINGERPRINT_A, FINGERPRINT_B],
        },
      },
    ]);
  });

  it('rejects missing, empty and malformed fingerprints', () => {
    expect(androidAssetLinks(undefined)).toBeNull();
    expect(androidAssetLinks(' , ')).toBeNull();
    expect(androidAssetLinks('AA:BB:CC')).toBeNull();
    expect(androidAssetLinks(`${FINGERPRINT_A},not-a-fingerprint`)).toBeNull();
    expect(androidAssetLinks('GG:'.repeat(32))).toBeNull();
  });

  it('serves JSON only when ANDROID_CERT_SHA256 is configured', async () => {
    vi.stubEnv('ANDROID_CERT_SHA256', FINGERPRINT_A);
    const res = await getAssetLinks();
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toBe('application/json');
    expect(res.headers.get('cache-control')).toBe('public, max-age=3600');
    const json = (await res.json()) as Array<{
      target: { package_name: string; sha256_cert_fingerprints: string[] };
    }>;
    expect(json[0].target.package_name).toBe(APP_BUNDLE_ID);
    expect(json[0].target.sha256_cert_fingerprints).toEqual([FINGERPRINT_A]);

    vi.stubEnv('ANDROID_CERT_SHA256', '');
    const missing = await getAssetLinks();
    expect(missing.status).toBe(404);
    expect(missing.headers.get('content-type')).toBe('text/plain; charset=utf-8');
    expect(missing.headers.get('cache-control')).toBe('no-store');
    await expect(missing.text()).resolves.toBe('Not found');
  });
});

afterEach(() => {
  vi.unstubAllEnvs();
});
