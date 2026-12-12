import { ApiNetworkError, AuthTransportError } from './errors';
import { asRecordOrNull, readApiEnvelope } from './parse';

const API_BASE = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1').replace(
  /\/$/,
  ''
);

export const AUTH_ACCESS_KEY = 'tills_token';
const REFRESH_KEY = 'tills_refresh';
// Cross-tab coordination. The lock serialises refreshes inside one browser;
// the channel shares the resulting access token and a sign-out. Neither is a
// security boundary: the server's rotation grace is what makes a concurrent
// refresh safe when a browser has no Web Locks support.
const REFRESH_LOCK = 'tills:auth-refresh';
const AUTH_CHANNEL = 'tills:auth';
// A stalled refresh would hold the cross-tab lock (and every waiting tab)
// until the network stack gives up. Abort it and let the next request retry.
const REFRESH_TIMEOUT_MS = 10_000;
const TRANSPORT_CAPABILITY_PATH = '/auth/capabilities';
// A 429 without a usable Retry-After still means "wait"; this is the shortest
// honest default. The server may cap its own window higher.
const DEFAULT_RETRY_AFTER_SECONDS = 30;
const MAX_RETRY_AFTER_SECONDS = 300;

type RefreshOutcome = 'success' | 'rejected' | 'temporary' | null;

/** The short wait the server asked for after a 429. */
export interface ApiRateLimit {
  retryAfterSeconds: number;
}

/** A recovered connection can still show pre-outage data until a refetch. */
export interface ApiConnectionState {
  online: boolean;
  stale: boolean;
}

/** The refresh transport the running API actually enforces. */
export type RefreshTransport = 'cookie' | 'body';

/** A token refresh keeps the socket rooms; a sign-in is an account boundary. */
export type TokenChangeReason = 'session' | 'refresh' | 'signout';

export interface ApiRequestOptions {
  auth?: boolean;
  retry?: boolean;
}

/** The surface a domain client may use without owning token state. */
export interface ApiTransportPort {
  isOnline: boolean;
  request(path: string, init?: RequestInit, options?: ApiRequestOptions): Promise<Response>;
  getToken(): string | null;
  hasSession(): boolean;
  clearSession(): void;
}

/** Session writes the auth domain needs, but other domains do not. */
export interface AuthSessionPort extends ApiTransportPort {
  setTokens(
    accessToken: string | null,
    refreshToken: string | null,
    reason?: TokenChangeReason
  ): void;
  /** Body/cookie core exposes this so boot can keep a temporarily failed session. */
  isRefreshTemporarilyUnavailable?(): boolean;
}

/**
 * Narrow transport operations the AuthClient needs. Closures keep the core
 * methods private while avoiding a second HTTP implementation.
 */
export interface AuthTransportInternals {
  ensureTransport(): Promise<RefreshTransport>;
  fetchApi(path: string, init: RequestInit): Promise<Response>;
  refreshAccess(): Promise<boolean>;
  getRefreshToken(): string | null;
}

/**
 * The website no longer picks cookie mode from a build flag. It asks the API
 * for the one capability the server enforces. A build may still *assert* what
 * it expects (`NEXT_PUBLIC_AUTH_TRANSPORT_EXPECT`) so a mismatched deploy fails
 * loudly in the browser, but that value is never the owner of the decision.
 */
export class ApiTransport implements AuthSessionPort {
  private token: string | null = null;
  private refreshToken: string | null = null;
  // null means "not resolved yet". No request may guess a transport: a guess
  // would silently produce a half-broken session when the API disagrees.
  private transport: RefreshTransport | null;
  private readonly fixedTransport: RefreshTransport | null;
  private transportPromise: Promise<RefreshTransport> | null = null;
  private transportSetupApplied = false;
  private transportError: string | null = null;
  // Connectivity is a live fact, not a one-time probe: the browser's events
  // and every failed fetch can each change it after the first success.
  private onlineState =
    typeof navigator === 'undefined' ? true : navigator.onLine !== false;
  // The browser can be online again while the page still holds old data. Keep
  // those two facts separate so the notice can say "back online, refresh".
  private staleState = false;
  private readonly onlineListeners = new Set<(online: boolean) => void>();
  private readonly connectionListeners = new Set<
    (state: ApiConnectionState) => void
  >();
  private readonly rateLimitListeners = new Set<(limit: ApiRateLimit | null) => void>();
  private rateLimit: ApiRateLimit | null = null;
  private rateLimitPath: string | null = null;
  private rateLimitExpiry: ReturnType<typeof setTimeout> | null = null;
  // One in-flight refresh for every parallel 401: ten requests must not rotate
  // the same refresh token ten times (the second rotation would fail and log the
  // user out).
  private refreshPromise: Promise<boolean> | null = null;
  private lastRefreshOutcome: RefreshOutcome = null;
  private tokenListener:
    | ((token: string | null, reason: TokenChangeReason) => void)
    | null = null;
  private sessionEndedListener: (() => void) | null = null;
  private channel: BroadcastChannel | null = null;

  /**
   * `cookieMode` is a test seam for deterministic unit tests. Production uses
   * the no-argument singleton, whose transport comes from the API capability.
   */
  constructor(cookieMode?: boolean) {
    this.fixedTransport = typeof cookieMode === 'boolean' ? (cookieMode ? 'cookie' : 'body') : null;
    this.transport = this.fixedTransport;
    if (typeof window !== 'undefined') {
      window.addEventListener('offline', this.handleBrowserOffline);
      window.addEventListener('online', this.handleBrowserOnline);
    }
    if (this.fixedTransport) this.applyTransportSetup(this.fixedTransport);
  }

  /**
   * A page can show stale data after a connection drop. Components subscribe
   * here so the notice changes at the same instant the browser or a failed
   * request does, instead of waiting for the next successful API call.
   */
  public get isOnline(): boolean {
    return this.onlineState;
  }

  public set isOnline(value: boolean) {
    // Callers assign true after a successful parse, so that is fresh data.
    this.updateConnection(value, value);
  }

  /** True after a drop until a request actually succeeds again. */
  public get isStale(): boolean {
    return this.staleState;
  }

  public onOnlineChange(listener: ((online: boolean) => void) | null): () => void {
    if (!listener) {
      this.onlineListeners.clear();
      return () => undefined;
    }
    this.onlineListeners.add(listener);
    listener(this.onlineState);
    return () => this.onlineListeners.delete(listener);
  }

  public onConnectionChange(
    listener: ((state: ApiConnectionState) => void) | null
  ): () => void {
    if (!listener) {
      this.connectionListeners.clear();
      return () => undefined;
    }
    this.connectionListeners.add(listener);
    listener({ online: this.onlineState, stale: this.staleState });
    return () => this.connectionListeners.delete(listener);
  }

  /** True while the exact API path is inside its server rate window. */
  public isRateLimited(path: string): boolean {
    return this.rateLimit !== null && this.rateLimitPath === path.split('?')[0];
  }

  /**
   * Rate limits are page-scoped: the same request must succeed before the
   * notice goes away, so a healthy background request cannot hide a blocked
   * list. The server's window ends it even when the member does not retry.
   */
  public onRateLimit(listener: ((limit: ApiRateLimit | null) => void) | null): () => void {
    if (!listener) {
      this.rateLimitListeners.clear();
      return () => undefined;
    }
    this.rateLimitListeners.add(listener);
    listener(this.rateLimit);
    return () => this.rateLimitListeners.delete(listener);
  }

  /** `fresh` is true only when an API response actually succeeded. */
  private updateConnection(online: boolean, fresh: boolean): void {
    const stale = fresh ? false : this.staleState || !online;
    if (this.onlineState === online && this.staleState === stale) return;
    this.onlineState = online;
    this.staleState = stale;
    const connection = { online, stale };
    for (const listener of [...this.onlineListeners]) listener(online);
    for (const listener of [...this.connectionListeners]) listener(connection);
  }

  private readonly handleBrowserOffline = (): void =>
    this.updateConnection(false, false);
  private readonly handleBrowserOnline = (): void =>
    // A browser event says the link is back, not that the page's data is.
    this.updateConnection(true, false);

  private notifyRateLimit(): void {
    for (const listener of [...this.rateLimitListeners]) listener(this.rateLimit);
  }

  private reportRateLimit(path: string, retryAfter: string | null): void {
    const retryAfterSeconds = parseRetryAfter(retryAfter);
    this.rateLimit = { retryAfterSeconds };
    this.rateLimitPath = path.split('?')[0];
    if (this.rateLimitExpiry) clearTimeout(this.rateLimitExpiry);
    this.rateLimitExpiry = setTimeout(() => {
      this.rateLimitExpiry = null;
      this.rateLimit = null;
      this.rateLimitPath = null;
      this.notifyRateLimit();
    }, retryAfterSeconds * 1000);
    this.notifyRateLimit();
  }

  /** A successful request to the blocked endpoint proves the wait is over. */
  private clearRateLimit(path: string): void {
    if (!this.rateLimit || this.rateLimitPath !== path.split('?')[0]) return;
    clearTimeout(this.rateLimitExpiry as ReturnType<typeof setTimeout>);
    this.rateLimitExpiry = null;
    this.rateLimit = null;
    this.rateLimitPath = null;
    this.notifyRateLimit();
  }

  /** Why the last capability resolution failed, for an explicit UI error. */
  public getAuthTransportError(): string | null {
    return this.transportError;
  }

  private applyTransportSetup(transport: RefreshTransport): void {
    if (this.transportSetupApplied) return;
    this.transportSetupApplied = true;
    if (typeof window === 'undefined') return;

    if (transport === 'cookie') {
      // An upgraded browser may still hold the legacy pair. Remove it instead
      // of leaving a usable 30-day credential behind.
      localStorage.removeItem(AUTH_ACCESS_KEY);
      localStorage.removeItem(REFRESH_KEY);
    } else {
      this.token = localStorage.getItem(AUTH_ACCESS_KEY);
      this.refreshToken = localStorage.getItem(REFRESH_KEY);
      // A sibling tab ending the session removes the shared key. This event is
      // the body-token equivalent of the BroadcastChannel signal below.
      window.addEventListener('storage', this.onStorageCredentialRemoved);
    }

    if (transport === 'cookie' && typeof BroadcastChannel !== 'undefined') {
      this.channel = new BroadcastChannel(AUTH_CHANNEL);
      this.channel.onmessage = (event: MessageEvent) => {
        const message = event.data as { type?: string; token?: string } | null;
        if (message?.type === 'token' && message.token) {
          this.setTokens(message.token, null, 'refresh');
        } else if (message?.type === 'signout') {
          this.setTokens(null, null);
          this.notifySessionEnded();
        }
      };
    }
  }

  private usesCookies(): boolean {
    return this.transport === 'cookie';
  }

  /**
   * Reads the API's enforced refresh policy exactly once per page load. A
   * failure is surfaced to the caller instead of falling back to body tokens,
   * because guessing would leave a cookie deployment silently signed out.
   */
  private async resolveTransport(): Promise<RefreshTransport> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), REFRESH_TIMEOUT_MS);
    try {
      const res = await this.fetchApi(TRANSPORT_CAPABILITY_PATH, {
        method: 'GET',
        // Discovery itself must not require Access-Control-Allow-Credentials:
        // the API answers this from its own flag, so a mismatch can be read and
        // reported instead of a generic CORS failure.
        credentials: 'omit',
        cache: 'no-store',
        headers: { Accept: 'application/json' },
        signal: controller.signal,
      });
      if (!res.ok) {
        throw new AuthTransportError(
          'unavailable',
          `The API's auth capability check returned HTTP ${res.status}; sign-in is blocked rather than guessing where the refresh token lives.`
        );
      }
      const json = asRecordOrNull(await res.json().catch(() => null));
      const data = asRecordOrNull(json?.data);
      const transport = parsedTransport(
        typeof data?.refreshTransport === 'string' ? data.refreshTransport : undefined
      );
      if (!transport) {
        throw new AuthTransportError(
          'invalid-policy',
          'The API returned an unusable refresh-transport capability; sign-in is blocked until its deployment is fixed.'
        );
      }

      if (EXPECTED_TRANSPORT && EXPECTED_TRANSPORT !== transport) {
        throw new AuthTransportError(
          'mismatch',
          `This web build expects ${EXPECTED_TRANSPORT} refresh, but the running API uses ${transport}. The deployment is mismatched; fix the API/web pair before signing in.`
        );
      }

      if (transport === 'cookie') {
        const cookie = asRecordOrNull(data?.cookie);
        if (
          !cookie ||
          typeof cookie.name !== 'string' ||
          !cookie.name ||
          typeof cookie.path !== 'string' ||
          !cookie.path.startsWith('/') ||
          String(cookie.sameSite).toLowerCase() !== 'strict' ||
          cookie.secure !== true ||
          cookie.httpOnly !== true
        ) {
          throw new AuthTransportError(
            'invalid-policy',
            'The API advertises cookie refresh without the required SameSite=Strict, Secure, HttpOnly attributes; refusing to start a broken session.'
          );
        }

        const sameOrigin =
          typeof window !== 'undefined' && new URL(API_BASE).origin === window.location.origin;
        const cors = asRecordOrNull(data?.cors);
        if (cors?.credentials !== true) {
          throw new AuthTransportError(
            'cors',
            'The API enforces cookie refresh but does not allow credentialed CORS; the browser would drop every refresh response. Enable credentials in CORS_ORIGIN or disable cookie mode.'
          );
        }
        if (!sameOrigin && cors?.requestOriginAllowed !== true) {
          throw new AuthTransportError(
            'cors',
            `The API does not allow the web origin ${window.location.origin} in CORS_ORIGIN; cookie-mode requests would be rejected by the browser.`
          );
        }
      }

      this.transport = transport;
      this.transportError = null;
      this.applyTransportSetup(transport);
      return transport;
    } catch (error) {
      if (error instanceof AuthTransportError) {
        this.transportError = error.message;
        throw error;
      }
      const message = `Could not read the API auth capability at ${API_BASE}${TRANSPORT_CAPABILITY_PATH}: ${(error as Error).message}. Check the API origin and credentialed CORS before retrying.`;
      this.transportError = message;
      throw new AuthTransportError('unavailable', message);
    } finally {
      clearTimeout(timeout);
    }
  }

  private async ensureTransport(): Promise<RefreshTransport> {
    if (this.transport) return this.transport;
    if (!this.transportPromise) {
      this.transportPromise = this.resolveTransport().finally(() => {
        this.transportPromise = null;
      });
    }
    return this.transportPromise;
  }

  public getToken(): string | null {
    return this.token;
  }

  public hasSession(): boolean {
    return Boolean(this.token || this.refreshToken);
  }

  public setToken(token: string | null): void {
    this.setTokens(token, token ? this.refreshToken : null);
  }

  public setTokens(
    accessToken: string | null,
    refreshToken: string | null,
    reason: TokenChangeReason = 'session'
  ): void {
    this.token = accessToken;
    if (this.usesCookies()) {
      // The refresh credential lives in an HttpOnly cookie; never mirror it in
      // this object or in web storage. The access token is memory-only.
      this.refreshToken = null;
    } else {
      this.refreshToken = refreshToken;
      if (typeof window !== 'undefined') {
        if (accessToken) localStorage.setItem(AUTH_ACCESS_KEY, accessToken);
        else localStorage.removeItem(AUTH_ACCESS_KEY);
        if (refreshToken) localStorage.setItem(REFRESH_KEY, refreshToken);
        else localStorage.removeItem(REFRESH_KEY);
      }
    }
    this.tokenListener?.(accessToken, accessToken ? reason : 'signout');
  }

  /**
   * AppContext uses this to keep Socket.IO in sync. A refresh keeps the member
   * rooms; a sign-in replaces them; clearing the token disconnects.
   */
  public onTokenChange(
    listener: ((token: string | null, reason: TokenChangeReason) => void) | null
  ): void {
    this.tokenListener = listener;
  }

  /**
   * Tells a boot-time probe whether the last refresh failed because the API
   * rejected the credential (401/403) or because it was temporarily unable to
   * answer (5xx/429/network). The session must survive the latter.
   */
  public isRefreshTemporarilyUnavailable(): boolean {
    return this.lastRefreshOutcome === 'temporary';
  }

  /** One listener for a sibling tab ending this browser session. */
  public onSessionEnded(listener: (() => void) | null): void {
    this.sessionEndedListener = listener;
  }

  private onStorageCredentialRemoved = (event: StorageEvent): void => {
    if (event.key !== AUTH_ACCESS_KEY || event.newValue !== null) return;
    this.setTokens(null, null);
    this.notifySessionEnded();
  };

  private notifySessionEnded(): void {
    this.sessionEndedListener?.();
  }

  /**
   * Clear the local session and tell sibling tabs. In body mode the storage
   * removal is the signal; in cookie mode the channel carries it.
   */
  public clearSession(): void {
    this.setTokens(null, null);
    this.broadcast('signout');
  }

  private getHeaders(withBody: boolean): Record<string, string> {
    const headers: Record<string, string> = {};
    if (withBody) headers['Content-Type'] = 'application/json';
    if (this.token) headers['Authorization'] = `Bearer ${this.token}`;
    return headers;
  }

  /**
   * Exchanges the refresh token for a new pair. Single-flight and silent: a
   * failure clears the session so the UI can show the signed-out state instead
   * of retrying forever.
   */
  private async refreshAccess(): Promise<boolean> {
    this.lastRefreshOutcome = null;
    const transport = await this.ensureTransport();
    const cookieMode = transport === 'cookie';
    if (!cookieMode && !this.refreshToken) return false;
    if (this.refreshPromise) return this.refreshPromise;

    const refreshToken = this.refreshToken;
    const tokenBeforeWait = this.token;
    this.refreshPromise = this.withRefreshLock(async () => {
      try {
        // Another tab may have completed a refresh while this one waited for
        // the lock. Adopt its token instead of rotating the token the server
        // just issued for the same browser session.
        if (this.token && this.token !== tokenBeforeWait) return true;
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), REFRESH_TIMEOUT_MS);
        try {
          const res = await this.fetchApi('/auth/refresh', {
            method: 'POST',
            credentials: cookieMode ? 'include' : 'same-origin',
            headers: cookieMode
              ? { 'X-Requested-With': 'fetch' }
              : { 'Content-Type': 'application/json' },
            signal: controller.signal,
            ...(cookieMode ? {} : { body: JSON.stringify({ refreshToken }) }),
          });
          if (!res.ok) {
            // Only an explicit rejection kills the credential. A 5xx or 429 is
            // temporary; clearing here signed the member out on an API blip.
            this.lastRefreshOutcome =
              res.status === 401 || res.status === 403 ? 'rejected' : 'temporary';
            if (this.lastRefreshOutcome === 'rejected') this.setTokens(null, null);
            return false;
          }
          const json = await readApiEnvelope(res);
          const data = asRecordOrNull(json.data);
          if (!json.success || typeof data?.token !== 'string' || !data.token) {
            this.setTokens(null, null);
            return false;
          }
          this.setTokens(
            data.token,
            typeof data.refreshToken === 'string' ? data.refreshToken : null,
            'refresh'
          );
          this.lastRefreshOutcome = 'success';
          this.isOnline = true;
          this.broadcast('token');
          return true;
        } catch {
          // Network failure or timeout: keep the session for the next attempt.
          this.lastRefreshOutcome = 'temporary';
          return false;
        } finally {
          clearTimeout(timeout);
        }
      } finally {
        this.refreshPromise = null;
      }
    });

    return this.refreshPromise;
  }

  /**
   * Serialises rotation across tabs. The lock is an optimization: browsers
   * without Web Locks fall through to the same request, and the server's
   * grace window keeps that request from invalidating the shared cookie.
   */
  private withRefreshLock(run: () => Promise<boolean>): Promise<boolean> {
    const locks = typeof navigator !== 'undefined' ? navigator.locks : undefined;
    if (!this.usesCookies() || !locks) return run();
    // The DOM lib models a promise-returning callback as Promise<Promise<T>>,
    // while Web Locks unwraps it at runtime. The cast restores the real shape.
    return locks.request(REFRESH_LOCK, run) as unknown as Promise<boolean>;
  }

  /** Best-effort fan-out; a browser without BroadcastChannel simply skips it. */
  private broadcast(type: 'token' | 'signout'): void {
    if (!this.channel) return;
    this.channel.postMessage(type === 'token' ? { type, token: this.token } : { type });
  }

  private async fetchApi(path: string, init: RequestInit): Promise<Response> {
    try {
      const response = await fetch(`${API_BASE}${path}`, init);
      // Any HTTP answer proves the network is up, but only a 2xx is fresh data.
      // A 500 or 429 must not hide a "may be out of date" notice while the page
      // still holds pre-outage rows.
      this.updateConnection(true, response.ok);
      // Every API call, including auth calls that bypass `request`, reports
      // its own rate window here. Otherwise a 429 on forgot/reset would still
      // render as a generic send failure.
      if (response.status === 429) {
        this.reportRateLimit(path, response.headers.get('retry-after'));
      } else if (response.ok) {
        this.clearRateLimit(path);
      }
      return response;
    } catch (error) {
      this.updateConnection(false, false);
      throw new ApiNetworkError(`The API request failed: ${String(error)}`);
    }
  }

  public async request(
    path: string,
    init: RequestInit = {},
    options: ApiRequestOptions = {}
  ): Promise<Response> {
    const transport = await this.ensureTransport();
    const cookieMode = transport === 'cookie';
    const auth = options.auth !== false;
    if (auth && !this.token && !this.refreshToken && !cookieMode) {
      // No credentials at all: skip the round trip, callers handle the 401.
      // Cookie mode cannot know from JavaScript whether the cookie exists; the
      // boot-time refresh is the probe.
      return new Response(JSON.stringify({ success: false, message: 'Not signed in' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const response = await this.fetchApi(path, {
      ...init,
      // Cookie mode must accept the clearing Set-Cookie on account deletion
      // and any other auth-adjacent response. Legacy mode keeps the browser
      // default and never sends a credential the body-token flow does not need.
      credentials: init.credentials ?? (cookieMode ? 'include' : 'same-origin'),
      headers: {
        ...this.getHeaders(init.body !== undefined),
        // Internal callers pass a plain record; keep it a record so the test
        // seams and the wire keep reading `init.headers.Authorization`.
        ...(init.headers as Record<string, string> | undefined),
      },
    });

    if (
      response.status === 401 &&
      auth &&
      options.retry !== false &&
      (cookieMode || this.refreshToken)
    ) {
      const refreshed = await this.refreshAccess();
      if (refreshed) return this.request(path, init, { ...options, retry: false });
    }

    return response;
  }

  /**
   * Hand the auth domain narrow closures instead of making these internals
   * public. The transport still owns exactly one HTTP path and one refresh.
   */
  protected getAuthInternals(): AuthTransportInternals {
    return {
      ensureTransport: () => this.ensureTransport(),
      fetchApi: (path, init) => this.fetchApi(path, init),
      refreshAccess: () => this.refreshAccess(),
      getRefreshToken: () => this.refreshToken,
    };
  }
}

function parseRetryAfter(value: string | null, now = Date.now()): number {
  const clamp = (seconds: number) =>
    Math.min(MAX_RETRY_AFTER_SECONDS, Math.max(1, Math.ceil(seconds)));
  if (!value) return DEFAULT_RETRY_AFTER_SECONDS;
  const seconds = Number(value);
  if (Number.isFinite(seconds) && seconds >= 0) return clamp(seconds);
  const at = Date.parse(value);
  if (Number.isFinite(at)) return clamp((at - now) / 1000);
  return DEFAULT_RETRY_AFTER_SECONDS;
}

function parsedTransport(value: string | undefined): RefreshTransport | null {
  const normalized = (value || '').trim().toLowerCase();
  if (normalized === 'cookie' || normalized === 'body') return normalized;
  return null;
}

const EXPECTED_TRANSPORT = parsedTransport(process.env.NEXT_PUBLIC_AUTH_TRANSPORT_EXPECT);
