/**
 * Spec sets shared by the default and cookie Playwright configs.
 *
 * A new cookie spec is added here once, not in two config files.
 */
const DEPLOYMENT_FILES =
  'auth-cookie(?:-lifecycle|-expiry|-sessions)?\\.spec\\.ts|auth-cross-tab\\.spec\\.ts|auth-mismatch\\.spec\\.ts|auth-cors\\.spec\\.ts';

export const COOKIE_SPECS =
  /auth-(cookie|cookie-lifecycle|cookie-expiry|cookie-sessions|cross-tab)\.spec\.ts/;

export const DEPLOYMENT_SPECS = new RegExp(DEPLOYMENT_FILES);

export const DESKTOP_SPEC_IGNORE = new RegExp(
  `mobile\\.spec\\.ts|moderator-console\\.spec\\.ts|${DEPLOYMENT_FILES}`
);
