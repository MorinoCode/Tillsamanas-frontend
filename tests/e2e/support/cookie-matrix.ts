import ports from '../../../cookie-matrix.config.json';

export type CookieMatrixMode = 'http' | 'tls';

/**
 * The default mode is the CI path: plain HTTP on one origin pair and Chromium.
 * TLS mode is the release proof for WebKit, because WebKit does not send a
 * Secure cookie over http://localhost. The shell entrypoint sets this one
 * variable; the port numbers live in cookie-matrix.config.json.
 */
export const COOKIE_MATRIX_MODE: CookieMatrixMode =
  process.env.COOKIE_MATRIX_MODE === 'tls' ? 'tls' : 'http';

export const isTlsMode = COOKIE_MATRIX_MODE === 'tls';

export const WEB_PORT = isTlsMode ? ports.tlsWebPort : ports.webPort;
export const API_PORT = isTlsMode ? ports.tlsApiPort : ports.apiPort;
export const WEB_ORIGIN = (
  process.env.PLAYWRIGHT_BASE_URL ||
  `${isTlsMode ? 'https' : 'http'}://localhost:${WEB_PORT}`
).replace(/\/$/, '');
export const COOKIE_API_ORIGIN = (
  process.env.COOKIE_API_ORIGIN ||
  `${isTlsMode ? 'https' : 'http'}://localhost:${API_PORT}`
).replace(/\/$/, '');
export const API_BASE = `${COOKIE_API_ORIGIN}/api/v1`;
export const COOKIE_URL = `${API_BASE}/auth/refresh`;
export const CLOCK_URL = `${API_BASE}/auth/capabilities`;
