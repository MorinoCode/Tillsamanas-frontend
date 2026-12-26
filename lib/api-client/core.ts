import { ApiNetworkError, AuthTransportError } from './errors';
import { asRecordOrNull, readApiEnvelope } from './parse';
import { RateLimitTracker, type ApiRateLimit } from './rateLimit';
import { resolveRefreshTransport, type RefreshTransport } from './transportPolicy';

export type { ApiRateLimit } from './rateLimit';
export type { RefreshTransport } from './transportPolicy';

const API_BASE = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1').replace(
  /\/$/,
  ''
);

export const AUTH_ACCESS_KEY = 'tills_token';
const REFRESH_KEY = 'tills_refresh';
// Marks which tab-session owns the shared body-token keys. A stale tab must
// never delete or overwrite a newer account's stored credentials.
const SESSION_OWNER_KEY = 'tills_session';
// Cross-tab coordination. The lock serialises refreshes inside one browser;
// the channel shares the resulting access token and a sign-out. Neither is a
// security boundary: the server's rotation grace is what makes a concurrent
// refresh safe when a browser has no Web Locks support.
const REFRESH_LOCK = 'tills:auth-refresh';
const AUTH_CHANNEL = 'tills:auth';
// A stalled refresh would hold the cross-tab lock (and every waiting tab)
// until the network stack gives up. Abort it and let the next request retry.
const REFRESH_TIMEOUT_MS = 10_000;

type RefreshOutcome = 'success' | 'rejected' | 'temporary' | null;

/** A recovered connection can still show pre-outage data until a refetch. */
export interface ApiConnectionState {
  online: boolean;
  stale: boolean;
}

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
    reason?: TokenChangeReason,
    memberId?: string | null
  ): void;
  /** Monotonic boundary of the signed-in session, not bumped by a refresh. */
  getSessionGeneration(): number;
  /** Body/cookie core exposes this so boot can keep a temporarily failed session. */
  isRefreshTemporarilyUnavailable(): boolean;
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
  private readonly connectionListeners = new Set<(state: ApiConnectionState) => void>();
  private readonly rateLimits = new RateLimitTracker();
  // One in-flight refresh for every parallel 401: ten requests must not rotate
  // the same refresh token ten times (the second rotation would fail and log the
  // user out).
  private refreshPromise: Promise<boolean> | null = null;
  private lastRefreshOutcome: RefreshOutcome = null;
  // A request or refresh must not cross an account boundary. The generation
  // changes on sign-in/sign-out, never on a same-session token refresh.
  private sessionGeneration = 0;
  private sessionMemberId: string | null = null;
  private storageOwnerId: string | null = null;
  private refreshController: AbortController | null = null;
  private tokenListener:
    | ((token: string | null, reason: TokenChangeReason) => void)
    | null = null;
  private sessionEndedListener: (() => void) | null = null;
  private sessionSwitchListener: (() => void) | null = null;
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
    return this.rateLimits.isLimited(path);
  }

  public onRateLimit(listener: ((limit: ApiRateLimit | null) => void) | null): () => void {
    return this.rateLimits.subscribe(listener);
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
      localStorage.removeItem(SESSION_OWNER_KEY);
    } else {
      this.token = localStorage.getItem(AUTH_ACCESS_KEY);
      this.refreshToken = localStorage.getItem(REFRESH_KEY);
      this.storageOwnerId = localStorage.getItem(SESSION_OWNER_KEY);
      // Claim a legacy stored pair for this tab so its own sign-out can still
      // clear the shared keys.
      if ((this.token || this.refreshToken) && !this.storageOwnerId) {
        this.storageOwnerId = createStorageOwnerId();
        localStorage.setItem(SESSION_OWNER_KEY, this.storageOwnerId);
      }
      // A sibling tab ending the session removes the shared key. This event is
      // the body-token equivalent of the BroadcastChannel signal below.
      window.addEventListener('storage', this.onStorageCredentialRemoved);
    }

    if (transport === 'cookie' && typeof BroadcastChannel !== 'undefined') {
      this.channel = new BroadcastChannel(AUTH_CHANNEL);
      this.channel.onmessage = (event: MessageEvent) => {
        const message = event.data as {
          type?: string;
          token?: string;
          memberId?: string;
        } | null;
        if (message?.type === 'session') {
          if (this.hasSession()) {
            this.endLocalSession();
            this.sessionSwitchListener?.();
          }
          return;
        }
        if (message?.type === 'token' && message.token) {
          if (!this.hasSession()) return;
          if (message.memberId !== undefined && message.memberId !== this.sessionMemberId) {
            this.endLocalSession();
            return;
          }
          this.setTokens(message.token, null, 'refresh', message.memberId);
        } else if (message?.type === 'signout') {
          if (!this.hasSession()) return;
          if (message.memberId !== undefined && message.memberId !== this.sessionMemberId) {
            return;
          }
          this.setTokens(null, null);
          this.notifySessionEnded();
        }
      };
    }
  }

  private usesCookies(): boolean {
    return this.transport === 'cookie';
  }

  private async resolveTransport(): Promise<RefreshTransport> {
    try {
      const transport = await resolveRefreshTransport({
        apiBase: API_BASE,
        timeoutMs: REFRESH_TIMEOUT_MS,
        fetchApi: (path, init) => this.fetchApi(path, init),
      });
      this.transport = transport;
      this.transportError = null;
      this.applyTransportSetup(transport);
      return transport;
    } catch (error) {
      if (error instanceof AuthTransportError) {
        this.transportError = error.message;
      }
      throw error;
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

  public getSessionGeneration(): number {
    return this.sessionGeneration;
  }

  public setTokens(
    accessToken: string | null,
    refreshToken: string | null,
    reason: TokenChangeReason = 'session',
    memberId?: string | null
  ): void {
    const boundary = accessToken === null || reason !== 'refresh';
    if (boundary) this.sessionGeneration += 1;
    if (accessToken === null) {
      this.refreshController?.abort();
      this.refreshController = null;
      this.refreshPromise = null;
      this.sessionMemberId = null;
    } else if (reason === 'session') {
      this.sessionMemberId = memberId ?? null;
    } else if (memberId) {
      this.sessionMemberId = memberId;
    }

    this.token = accessToken;
    if (this.usesCookies()) {
      this.refreshToken = null;
      if (accessToken && reason === 'session') this.broadcast('session');
    } else {
      this.refreshToken = refreshToken;
      if (typeof window !== 'undefined') {
        if (accessToken) {
          if (reason === 'session') this.storageOwnerId = createStorageOwnerId();
          const ownsStoredSession =
            this.storageOwnerId !== null &&
            (reason === 'session' ||
              localStorage.getItem(SESSION_OWNER_KEY) === this.storageOwnerId);
          if (ownsStoredSession) {
            localStorage.setItem(AUTH_ACCESS_KEY, accessToken);
            if (refreshToken) localStorage.setItem(REFRESH_KEY, refreshToken);
            else localStorage.removeItem(REFRESH_KEY);
            localStorage.setItem(SESSION_OWNER_KEY, this.storageOwnerId as string);
          }
        } else if (
          this.storageOwnerId !== null &&
          localStorage.getItem(SESSION_OWNER_KEY) === this.storageOwnerId
        ) {
          localStorage.removeItem(AUTH_ACCESS_KEY);
          localStorage.removeItem(REFRESH_KEY);
          localStorage.removeItem(SESSION_OWNER_KEY);
        }
      }
      if (accessToken === null) this.storageOwnerId = null;
    }
    this.tokenListener?.(accessToken, accessToken ? reason : 'signout');
  }

  public onTokenChange(
    listener: ((token: string | null, reason: TokenChangeReason) => void) | null
  ): void {
    this.tokenListener = listener;
  }

  public isRefreshTemporarilyUnavailable(): boolean {
    return this.lastRefreshOutcome === 'temporary';
  }

  public onSessionEnded(listener: (() => void) | null): void {
    this.sessionEndedListener = listener;
  }

  public onSessionSwitch(listener: (() => void) | null): void {
    this.sessionSwitchListener = listener;
  }

  private onStorageCredentialRemoved = (event: StorageEvent): void => {
    if (event.key !== AUTH_ACCESS_KEY || event.newValue !== null) return;
    const storedOwner = localStorage.getItem(SESSION_OWNER_KEY);
    const ownerMatches = this.storageOwnerId !== null && storedOwner === this.storageOwnerId;
    const tokenMatches = event.oldValue ? event.oldValue === this.token : ownerMatches;
    if (!tokenMatches) return;
    this.setTokens(null, null);
    this.notifySessionEnded();
  };

  private notifySessionEnded(): void {
    this.sessionEndedListener?.();
  }

  private endLocalSession(): void {
    this.setTokens(null, null);
    this.notifySessionEnded();
  }

  public clearSession(): void {
    const memberId = this.sessionMemberId;
    this.setTokens(null, null);
    this.broadcast('signout', memberId);
  }

  private getHeaders(withBody: boolean): Record<string, string> {
    const headers: Record<string, string> = {};
    if (withBody) headers['Content-Type'] = 'application/json';
    if (this.token) headers['Authorization'] = `Bearer ${this.token}`;
    return headers;
  }

  private async refreshAccess(): Promise<boolean> {
    this.lastRefreshOutcome = null;
    const transport = await this.ensureTransport();
    const cookieMode = transport === 'cookie';
    if (!cookieMode && !this.refreshToken) return false;
    if (this.refreshPromise) return this.refreshPromise;

    const refreshToken = this.refreshToken;
    const tokenBeforeWait = this.token;
    const startGeneration = this.sessionGeneration;
    const promise = this.withRefreshLock(async () => {
      if (this.sessionGeneration !== startGeneration) return false;
      if (this.token && this.token !== tokenBeforeWait) {
        this.lastRefreshOutcome = 'success';
        return true;
      }
      const controller = new AbortController();
      this.refreshController = controller;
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
        if (this.sessionGeneration !== startGeneration) return false;
        if (!res.ok) {
          this.lastRefreshOutcome =
            res.status === 401 || res.status === 403 ? 'rejected' : 'temporary';
          if (this.lastRefreshOutcome === 'rejected') {
            const hadSession = Boolean(
              this.token || this.refreshToken || this.sessionMemberId
            );
            if (hadSession) {
              this.clearSession();
              this.notifySessionEnded();
            }
          }
          return false;
        }
        const json = await readApiEnvelope(res);
        if (this.sessionGeneration !== startGeneration) return false;
        const data = asRecordOrNull(json.data);
        const refreshedMember = asRecordOrNull(data?.user);
        const refreshedMemberId =
          typeof refreshedMember?.id === 'string' ? refreshedMember.id : null;
        if (
          refreshedMemberId &&
          this.sessionMemberId &&
          refreshedMemberId !== this.sessionMemberId
        ) {
          this.lastRefreshOutcome = 'rejected';
          this.endLocalSession();
          return false;
        }
        if (!json.success || typeof data?.token !== 'string' || !data.token) {
          this.clearSession();
          this.notifySessionEnded();
          return false;
        }
        this.setTokens(
          data.token,
          typeof data.refreshToken === 'string' ? data.refreshToken : null,
          'refresh',
          refreshedMemberId
        );
        this.lastRefreshOutcome = 'success';
        this.isOnline = true;
        this.broadcast('token');
        return true;
      } catch {
        if (this.sessionGeneration === startGeneration) {
          this.lastRefreshOutcome = 'temporary';
        }
        return false;
      } finally {
        clearTimeout(timeout);
        if (this.refreshController === controller) this.refreshController = null;
      }
    });
    this.refreshPromise = promise;
    const clearRefresh = (): void => {
      if (this.refreshPromise === promise) this.refreshPromise = null;
    };
    promise.then(clearRefresh, clearRefresh);
    return promise;
  }

  private withRefreshLock(run: () => Promise<boolean>): Promise<boolean> {
    const locks = typeof navigator !== 'undefined' ? navigator.locks : undefined;
    if (!this.usesCookies() || !locks) return run();
    return locks.request(REFRESH_LOCK, run) as unknown as Promise<boolean>;
  }

  private broadcast(
    type: 'token' | 'signout' | 'session',
    memberId: string | null = this.sessionMemberId
  ): void {
    if (!this.channel) return;
    if (type === 'signout') {
      this.channel.postMessage(memberId ? { type, memberId } : { type });
      return;
    }
    this.channel.postMessage({
      type,
      token: this.token,
      ...(memberId ? { memberId } : {}),
    });
  }

  private async fetchApi(path: string, init: RequestInit): Promise<Response> {
    try {
      const response = await fetch(`${API_BASE}${path}`, init);
      this.updateConnection(true, response.ok);
      if (response.status === 429) {
        this.rateLimits.report(path, response.headers.get('retry-after'));
      } else if (response.ok) {
        this.rateLimits.clear(path);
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
      return new Response(JSON.stringify({ success: false, message: 'Not signed in' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const requestGeneration = this.sessionGeneration;
    const response = await this.fetchApi(path, {
      ...init,
      credentials: init.credentials ?? (cookieMode ? 'include' : 'same-origin'),
      headers: {
        ...this.getHeaders(init.body !== undefined),
        ...(init.headers as Record<string, string> | undefined),
      },
    });

    if (
      response.status === 401 &&
      auth &&
      options.retry !== false &&
      (cookieMode || this.refreshToken) &&
      this.sessionGeneration === requestGeneration
    ) {
      const refreshed = await this.refreshAccess();
      if (refreshed && this.sessionGeneration === requestGeneration) {
        return this.request(path, init, { ...options, retry: false });
      }
    }

    return response;
  }

  protected getAuthInternals(): AuthTransportInternals {
    return {
      ensureTransport: () => this.ensureTransport(),
      fetchApi: (path, init) => this.fetchApi(path, init),
      refreshAccess: () => this.refreshAccess(),
      getRefreshToken: () => this.refreshToken,
    };
  }
}

let storageOwnerSequence = 0;

function createStorageOwnerId(): string {
  storageOwnerSequence += 1;
  return `${Date.now().toString(36)}-${storageOwnerSequence}-${Math.random()
    .toString(36)
    .slice(2, 10)}`;
}
