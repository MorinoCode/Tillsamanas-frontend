/**
 * Same-origin path from a Universal Link or Android App Link to load inside
 * the app. External links, protocol-relative paths, malformed URLs and the
 * page that is already open return null, so the link listener never reloads
 * the current screen or navigates away from the site.
 */
export function appLinkPath(raw: string | null | undefined): string | null {
  const value = raw?.trim();
  if (!value) return null;
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return null;
  }
  if (url.origin !== window.location.origin) return null;
  // `new URL('https://site//evil.example/x').pathname` is `//evil.example/x`,
  // and assigning that to an anchor href would leave the origin.
  if (url.pathname.startsWith('//')) return null;
  const target = `${url.pathname}${url.search}${url.hash}`;
  const current = `${window.location.pathname}${window.location.search}${window.location.hash}`;
  return target === current ? null : target;
}

/**
 * Follow an incoming app link inside the WebView. A same-origin anchor click
 * performs a full document navigation, which keeps the remote site's server
 * rendering and routing in charge of the destination page.
 */
export function openAppLink(raw: string | null | undefined): void {
  const path = appLinkPath(raw);
  if (!path) return;
  const anchor = document.createElement('a');
  anchor.href = path;
  anchor.click();
}

const HANDLED_LAUNCH_KEY = 'tillsamanas:handled-launch-url';

// Fallback for WebViews where sessionStorage is disabled. It only has to
// protect same-page remounts (for example switching between the Persian and
// Swedish layouts), which keep this module instance alive.
let memoryHandledLaunchUrl: string | null = null;

/**
 * Cold-start launch URLs come from Capacitor's persistent `lastURL` / intent
 * URI on every mount. Claim the URL once per WebView session so a later
 * remount (language switch, layout change) does not navigate to the old link.
 */
export function claimLaunchUrl(raw: string | null | undefined): boolean {
  const value = raw?.trim();
  if (!value) return false;
  try {
    if (window.sessionStorage.getItem(HANDLED_LAUNCH_KEY) === value) return false;
    window.sessionStorage.setItem(HANDLED_LAUNCH_KEY, value);
    return true;
  } catch {
    if (memoryHandledLaunchUrl === value) return false;
    memoryHandledLaunchUrl = value;
    return true;
  }
}
