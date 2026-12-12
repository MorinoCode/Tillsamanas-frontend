import type { Language } from '../i18n';
import type { User } from '../types';
import type { AuthSessionPort, AuthTransportInternals } from './core';
import { ApiNetworkError, AuthTransportError } from './errors';
import { normalizeUser } from './normalize';
import {
  asRecordOrNull,
  asString,
  asUser,
  readApiEnvelope,
  reportShapeError,
} from './parse';

export interface AuthFailure {
  status: number;
  code?: string;
  message?: string;
}

/**
 * A 401 after the refresh attempt proves this session is gone, but it does not
 * prove other devices were revoked. Only `success` may announce that every
 * device signed out.
 */
export type LogoutAllResult = 'success' | 'expired' | 'failed';

/** The server owns the current version; an outdated client must reload. */
export type AcceptGuidelinesResult =
  | { success: true; user: User }
  | { success: false; code: 'outdated' | 'expired' | 'unavailable' };

export type EmailChangeFailureCode =
  | 'invalid_email'
  | 'wrong_password'
  | 'rate_limited'
  | 'unavailable';

export type EmailChangeRequestResult =
  | { success: true }
  | { success: false; code: EmailChangeFailureCode };

export type ChangePasswordFailureCode =
  | 'wrong_password'
  | 'invalid_password'
  | 'rate_limited'
  | 'unavailable';

export type ChangePasswordResult =
  | { success: true }
  | { success: false; code: ChangePasswordFailureCode };

export interface RegisterParams {
  email: string;
  password: string;
  name: string;
  age: number;
  city?: string;
  bio?: string;
  interests?: string[];
  languages?: string[];
  avatarUrl?: string;
  lang?: Language;
  acceptGuidelines: true;
}

export class AuthClient {
  // Status of the last /users/me probe. A network failure must not destroy a
  // valid session; only an explicit 401/403 means the session is dead.
  private lastAuthStatus: number | null = null;
  // The last login/register refusal, so the form can show the API's real
  // reason (suspended, duplicate email, rate limit) instead of "wrong password".
  private lastAuthError: AuthFailure | null = null;

  constructor(
    private readonly core: AuthSessionPort,
    private readonly internals: AuthTransportInternals
  ) {}

  getAuthError(): AuthFailure | null {
    return this.lastAuthError;
  }

  async getMe(): Promise<User | null> {
    if (!this.core.getToken()) return null;
    try {
      const res = await this.core.request('/users/me');
      this.lastAuthStatus = res.status;
      const json = await readApiEnvelope(res);
      if (json.success && json.data) {
        this.core.isOnline = true;
        return normalizeUser(asUser(json.data, 'data'));
      }
    } catch (err) {
      // offline, server unreachable, or an unexpected response shape
      reportShapeError(err, 'loading the current member');
      this.lastAuthStatus = null;
    }
    return null;
  }

  async initAuth(): Promise<{ token: string; user: User } | null> {
    const transport = await this.internals.ensureTransport();
    // Cookie mode has no readable credential at boot: ask the API to restore
    // the session from the HttpOnly cookie, then probe /users/me.
    if (!this.core.getToken() && transport === 'cookie') {
      const refreshed = await this.internals.refreshAccess();
      if (!refreshed) return null;
    }
    if (this.core.getToken()) {
      const user = await this.getMe();
      if (user) {
        return { token: this.core.getToken()!, user };
      }
      // Only a rejected session ends here; a timeout, 5xx or 429 keeps it.
      // The 401 seen by getMe can be the *original* response after a refresh
      // failed temporarily, so inspect the refresh outcome before clearing.
      if (
        (this.lastAuthStatus === 401 || this.lastAuthStatus === 403) &&
        this.core.isRefreshTemporarilyUnavailable?.() !== true
      ) {
        this.core.setTokens(null, null);
      }
    }
    return null;
  }

  async register(params: RegisterParams): Promise<{
    token: string;
    user: User;
    isNewUser: boolean;
    emailVerificationSent: boolean;
  } | null> {
    this.lastAuthError = null;
    try {
      const cookieMode = (await this.internals.ensureTransport()) === 'cookie';
      const res = await this.internals.fetchApi('/auth/register', {
        method: 'POST',
        credentials: cookieMode ? 'include' : 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(params),
      });
      if (!res.ok) {
        const failure = await readApiEnvelope(res).catch(() => null);
        this.lastAuthError = {
          status: res.status,
          code: failure?.code,
          message: failure?.message,
        };
        return null;
      }
      const json = await readApiEnvelope(res);
      const data = asRecordOrNull(json.data);
      if (json.success && data) {
        const token = asString(data.token, 'data.token');
        // Validate the member before persisting credentials: a malformed user
        // must not leave a token that starts a half-validated session.
        const user = normalizeUser(asUser(data.user, 'data.user'));
        this.core.setTokens(
          token,
          typeof data.refreshToken === 'string' ? data.refreshToken : null
        );
        this.core.isOnline = true;
        return {
          token,
          user,
          isNewUser: data.isNewUser === true,
          emailVerificationSent: data.emailVerificationSent === true,
        };
      }
      this.lastAuthError = { status: res.status, code: 'invalid-response', message: json.message };
    } catch (err) {
      // The capability error is retained on the service and shown next to the
      // form; returning null keeps the caller's loading state recoverable.
      if (!(err instanceof AuthTransportError)) {
        console.error('register error:', err);
        // Keep the same contract classification as login: a reply that arrived
        // but did not match the registration envelope is not a network failure.
        this.lastAuthError = {
          status: 0,
          code: err instanceof ApiNetworkError ? 'network' : 'invalid-response',
          message: (err as Error).message,
        };
      }
    }
    return null;
  }

  async login(params: { email: string; password: string }): Promise<{ token: string; user: User } | null> {
    this.lastAuthError = null;
    try {
      const cookieMode = (await this.internals.ensureTransport()) === 'cookie';
      const res = await this.internals.fetchApi('/auth/login', {
        method: 'POST',
        credentials: cookieMode ? 'include' : 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(params),
      });
      if (!res.ok) {
        const failure = await readApiEnvelope(res).catch(() => null);
        this.lastAuthError = {
          status: res.status,
          code: failure?.code,
          message: failure?.message,
        };
        return null;
      }
      const json = await readApiEnvelope(res);
      const data = asRecordOrNull(json.data);
      if (json.success && data) {
        const token = asString(data.token, 'data.token');
        // Validate the member before persisting credentials: a malformed user
        // must not leave a token that starts a half-validated session.
        const user = normalizeUser(asUser(data.user, 'data.user'));
        this.core.setTokens(
          token,
          typeof data.refreshToken === 'string' ? data.refreshToken : null
        );
        this.core.isOnline = true;
        return { token, user };
      }
      this.lastAuthError = { status: res.status, code: 'invalid-response', message: json.message };
    } catch (err) {
      if (!(err instanceof AuthTransportError)) {
        console.error('login error:', err);
        // A reply that arrived but did not match the login contract is not a
        // transport failure. Classifying it as network hid the real bug behind
        // "check your connection" and invited the member to retry a broken API.
        this.lastAuthError = {
          status: 0,
          code: err instanceof ApiNetworkError ? 'network' : 'invalid-response',
          message: (err as Error).message,
        };
      }
    }
    return null;
  }

  async forgotPassword(email: string, lang: Language): Promise<boolean> {
    try {
      const res = await this.internals.fetchApi('/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, lang }),
      });
      return res.ok;
    } catch {
      return false;
    }
  }

  async resetPassword(token: string, password: string): Promise<{ success: boolean; message?: string }> {
    try {
      const cookieMode = (await this.internals.ensureTransport()) === 'cookie';
      const res = await this.internals.fetchApi('/auth/reset-password', {
        method: 'POST',
        credentials: cookieMode ? 'include' : 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, password }),
      });
      const json = await readApiEnvelope(res).catch(() => null);
      return { success: res.ok && json?.success === true, message: json?.message };
    } catch {
      return { success: false };
    }
  }

  async confirmEmailChange(token: string): Promise<'pending' | 'changed' | 'invalid' | 'error'> {
    try {
      const cookieMode = (await this.internals.ensureTransport()) === 'cookie';
      const res = await this.internals.fetchApi('/auth/confirm-email-change', {
        method: 'POST',
        credentials: cookieMode ? 'include' : 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token }),
      });
      if (!res.ok) return res.status >= 500 ? 'error' : 'invalid';
      const json = await readApiEnvelope(res).catch(() => null);
      if (json?.success !== true) return 'invalid';
      const data = asRecordOrNull(json.data);
      if (data?.changed === true) return 'changed';
      if (data?.pending === true) return 'pending';
      return 'invalid';
    } catch {
      return 'error';
    }
  }

  /**
   * Starts the password-confirmed, two-sided email change. The API deliberately
   * answers 200 for a taken address too, so the UI always shows the neutral
   * "check both inboxes" state instead of leaking another member's address.
   */
  async requestEmailChange(
    newEmail: string,
    currentPassword: string,
    lang: Language
  ): Promise<EmailChangeRequestResult> {
    if (!this.core.getToken()) return { success: false, code: 'unavailable' };
    try {
      const res = await this.core.request('/users/me/email-change', {
        method: 'POST',
        body: JSON.stringify({ newEmail, currentPassword, lang }),
      });
      if (res.ok) return { success: true };
      if (res.status === 429) return { success: false, code: 'rate_limited' };
      if (res.status === 400) {
        const failure = await readApiEnvelope(res).catch(() => null);
        // Zod validation is the only 400 that carries an `errors` array. The
        // wrong-password 400 has just a message, so the shape decides without
        // depending on the API's English prose.
        const validationErrors = failure?.body.errors;
        const isValidation =
          Array.isArray(validationErrors) && validationErrors.length > 0;
        return {
          success: false,
          code: isValidation ? 'invalid_email' : 'wrong_password',
        };
      }
      return { success: false, code: 'unavailable' };
    } catch {
      return { success: false, code: 'unavailable' };
    }
  }

  /**
   * Rotates the password. The API keeps this session and revokes the others;
   * a stable error code tells the form which field the member must correct.
   */
  async changePassword(
    currentPassword: string,
    newPassword: string
  ): Promise<ChangePasswordResult> {
    if (!this.core.getToken()) return { success: false, code: 'unavailable' };
    try {
      const res = await this.core.request('/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      if (res.ok) return { success: true };
      if (res.status === 429) return { success: false, code: 'rate_limited' };
      if (res.status === 400) {
        const failure = await readApiEnvelope(res).catch(() => null);
        if (failure?.code === 'INVALID_CURRENT_PASSWORD') {
          return { success: false, code: 'wrong_password' };
        }
        const validation = failure?.body.errors;
        return {
          success: false,
          code: Array.isArray(validation) && validation.length > 0
            ? 'invalid_password'
            : 'wrong_password',
        };
      }
      return { success: false, code: 'unavailable' };
    } catch {
      return { success: false, code: 'unavailable' };
    }
  }

  async verifyEmail(token: string): Promise<'success' | 'invalid' | 'error'> {
    try {
      const res = await this.internals.fetchApi('/auth/verify-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token }),
      });
      if (res.ok) return 'success';
      return res.status >= 500 ? 'error' : 'invalid';
    } catch {
      return 'error';
    }
  }

  async resendVerification(
    lang: Language
  ): Promise<{ sent: boolean; alreadyVerified: boolean }> {
    if (!this.core.getToken()) return { sent: false, alreadyVerified: false };
    try {
      const res = await this.core.request('/auth/resend-verification', {
        method: 'POST',
        body: JSON.stringify({ lang }),
      });
      if (!res.ok) return { sent: false, alreadyVerified: false };
      const json = await readApiEnvelope(res);
      const envelope = asRecordOrNull(json.body);
      const data = asRecordOrNull(json.data);
      // The API puts these flags at the top level; older payloads nested them.
      return {
        sent: envelope?.sent === true || data?.sent === true,
        alreadyVerified:
          envelope?.alreadyVerified === true || data?.alreadyVerified === true,
      };
    } catch {
      return { sent: false, alreadyVerified: false };
    }
  }

  /**
   * Revokes the refresh session on the server, then clears local credentials.
   * In cookie mode the HttpOnly credential can only be cleared by the server,
   * so a failed request must keep the session and let the UI surface the error;
   * clearing memory would paint a false signed-out state that a reload undoes.
   */
  async logout(): Promise<boolean> {
    // Resolve the transport first: in body mode the refresh token is loaded
    // from storage during transport setup, so reading it earlier sent null.
    let transport;
    try {
      transport = await this.internals.ensureTransport();
    } catch {
      return false;
    }
    const refreshToken = this.internals.getRefreshToken();
    if (transport === 'cookie') {
      try {
        const res = await this.core.request(
          '/auth/logout',
          {
            method: 'POST',
            credentials: 'include',
            headers: { 'X-Requested-With': 'fetch' },
          },
          { retry: false }
        );
        if (!res.ok) return false;
      } catch {
        return false;
      }
      this.core.clearSession();
      return true;
    }

    try {
      // The endpoint is authenticated by the refresh token, so this still works
      // after the access token has expired.
      await this.core.request(
        '/auth/logout',
        { method: 'POST', body: JSON.stringify({ refreshToken }) },
        { retry: false }
      );
    } catch {
      // Legacy signing out is a local promise: clear storage even if offline.
    }
    this.core.clearSession();
    return true;
  }

  /**
   * Revokes every session, including this one. The server clears the refresh
   * cookie; local credentials are cleared only after a confirmed 200, so a
   * failed request never paints a signed-out state that a reload would undo.
   * A stale access token gets one refresh-and-retry. If that still returns 401,
   * this session is gone but other devices may not be: report `expired`, never
   * a global success. A 403 or temporary refresh failure is `failed` and keeps
   * the session so the member can retry.
   */
  async logoutAll(): Promise<LogoutAllResult> {
    const send = async (): Promise<Response | null> => {
      try {
        return await this.core.request(
          '/auth/logout-all',
          { method: 'POST' },
          { retry: false }
        );
      } catch {
        return null;
      }
    };

    let res = await send();
    if (!res) return 'failed';
    if (res.ok) {
      this.core.clearSession();
      return 'success';
    }
    if (res.status !== 401) return 'failed';

    const refreshed = await this.internals.refreshAccess();
    if (!refreshed) {
      if (this.core.isRefreshTemporarilyUnavailable?.() === true) return 'failed';
      this.core.clearSession();
      return 'expired';
    }

    res = await send();
    if (!res) return 'failed';
    if (res.ok) {
      this.core.clearSession();
      return 'success';
    }
    if (res.status === 401) {
      this.core.clearSession();
      return 'expired';
    }
    return 'failed';
  }

  async acceptGuidelines(version: string): Promise<AcceptGuidelinesResult> {
    if (!this.core.getToken()) return { success: false, code: 'expired' };
    const send = async (): Promise<Response | null> => {
      try {
        // The transport must not make its own implicit refresh here: this
        // method owns the one refresh so it can tell a rejected credential
        // from a temporary failure even when no refresh token exists.
        return await this.core.request(
          '/auth/accept-guidelines',
          { method: 'POST', body: JSON.stringify({ version }) },
          { retry: false }
        );
      } catch {
        return null;
      }
    };

    let res = await send();
    if (!res) return { success: false, code: 'unavailable' };
    if (res.status === 401) {
      const refreshed = await this.internals.refreshAccess();
      if (!refreshed) {
        // A temporary refresh failure must keep the session so the member can
        // retry. A rejected credential ends it and removes the local tokens so
        // a reload cannot revive it.
        if (this.core.isRefreshTemporarilyUnavailable?.() === true) {
          return { success: false, code: 'unavailable' };
        }
        this.core.clearSession();
        return { success: false, code: 'expired' };
      }
      res = await send();
      if (!res) return { success: false, code: 'unavailable' };
      if (res.status === 401) {
        this.core.clearSession();
        return { success: false, code: 'expired' };
      }
    }
    if (res.status === 409) return { success: false, code: 'outdated' };
    if (!res.ok) return { success: false, code: 'unavailable' };
    try {
      const json = await readApiEnvelope(res);
      if (json.success && json.data) {
        return {
          success: true,
          user: normalizeUser(asUser(json.data, 'data')),
        };
      }
      return { success: false, code: 'unavailable' };
    } catch (err) {
      reportShapeError(err, 'accepting the community guidelines');
      return { success: false, code: 'unavailable' };
    }
  }
}
