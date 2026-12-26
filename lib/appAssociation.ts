/**
 * Domain association files that let iOS and Android open tillsamanas.se links
 * in the app and share passkeys between the site and the app.
 *
 * Both files are generated only from real signing identifiers (Apple Team ID,
 * Android signing certificate SHA-256). Without them the routes answer 404, so
 * a half-configured deployment never publishes a placeholder association.
 */

export const APP_BUNDLE_ID = 'se.tillsamanas.app';

/**
 * Public pages that open in the app. Keep these in sync with the Android
 * intent-filter in android/app/src/main/AndroidManifest.xml.
 */
export const APP_LINK_PATHS = [
  '/events/*',
  '/sv/events/*',
  '/en/events/*',
  '/guides',
  '/guides/*',
  '/sv/guides',
  '/sv/guides/*',
  '/en/guides',
  '/en/guides/*',
  '/cities/*',
  '/sv/cities/*',
  '/en/cities/*',
] as const;

const TEAM_ID_PATTERN = /^[A-Z0-9]{10}$/;
const SHA256_FINGERPRINT_PATTERN = /^(?:[0-9A-F]{2}:){31}[0-9A-F]{2}$/;

/**
 * Apple App Site Association: Universal Links (`applinks`) and passkeys or
 * saved credentials (`webcredentials`). Returns null without a real Team ID.
 */
export function appleAppSiteAssociation(rawTeamId: string | undefined) {
  const teamId = (rawTeamId ?? '').trim().toUpperCase();
  if (!TEAM_ID_PATTERN.test(teamId)) return null;
  const appId = `${teamId}.${APP_BUNDLE_ID}`;
  return {
    applinks: {
      details: [
        {
          appIDs: [appId],
          components: APP_LINK_PATHS.map((path) => ({ '/': path })),
        },
      ],
    },
    webcredentials: { apps: [appId] },
  };
}

/**
 * Android Digital Asset Links: App Links and passkeys (`get_login_creds`) for
 * the release app. Accepts a comma-separated list so the Play App Signing
 * certificate and the upload/debug certificate can both be listed. Returns
 * null when no valid SHA-256 certificate fingerprint is configured.
 */
export function androidAssetLinks(rawFingerprints: string | undefined) {
  const fingerprints = (rawFingerprints ?? '')
    .split(',')
    .map((value) => value.trim().toUpperCase())
    .filter((value) => value.length > 0);
  if (
    fingerprints.length === 0 ||
    !fingerprints.every((value) => SHA256_FINGERPRINT_PATTERN.test(value))
  ) {
    return null;
  }
  return [
    {
      relation: [
        'delegate_permission/common.handle_all_urls',
        'delegate_permission/common.get_login_creds',
      ],
      target: {
        namespace: 'android_app',
        package_name: APP_BUNDLE_ID,
        sha256_cert_fingerprints: fingerprints,
      },
    },
  ];
}
