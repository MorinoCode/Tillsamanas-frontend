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
import {
  changePasswordCall,
  confirmEmailChangeRequest,
  forgotPasswordRequest,
  requestEmailChangeCall,
  resendVerificationCall,
  resetPasswordRequest,
  verifyEmailRequest,
  type ChangePasswordFailureCode,
  type ChangePasswordResult,
  type EmailChangeFailureCode,
  type EmailChangeRequestResult,
} from './authRecovery';

export type {
  ChangePasswordFailureCode,
  ChangePasswordResult,
  EmailChangeFailureCode,
  EmailChangeRequestResult,
};

export interface AuthFailure {
  status: number;
  code?: string;
  message?: string;
}

/** Lets a dialog cancel a sign-in attempt or reject a late response. */
export interface AuthAttemptOptions {
  signal?: AbortSignal;
  isCurrent?: () => boolean;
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

export type LoginResult = { token: string; user: User };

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
  guidelinesVersion: string;
}

export class AuthClient {
  private lastAuthStatus: number | null = null;
  private lastAuthError: AuthFailure | null = null;

  constructor(
    private readonly core: AuthSessionPort,
    private readonly internals: AuthTransportInternals
  ) {}

  getAuthError(): AuthFailure | null {
    return this.lastAuthError;
  }

  private attemptIsCurrent(options?: AuthAttemptOptions): boolean {
    if (!options) return true;
    if (options.signal && options.signal.aborted) return false;
    return options.isCurrent ? options.isCurrent() : true;
  }

  private cancelAttempt(): null {
    this.lastAuthError = {
      status: 0,
      code: 'cancelled',
      message: 'The sign-in attempt was cancelled.',
    };
    return null;
  }

  private sessionGeneration(): number {
    return this.core.getSessionGeneration();
  }

  private sessionChanged(generation: number): boolean {
    return this.sessionGeneration() !== generation;
  }

  private isAuthRejection(status: number): boolean {
    return status === 401 || status === 403;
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
      reportShapeError(err, 'loading the current member');
      this.lastAuthStatus = null;
    }
    return null;
  }

  async initAuth(): Promise<{ token: string; user: User } | null> {
    const transport = await this.internals.ensureTransport();
    if (!this.core.getToken() && transport === 'cookie') {
      const refreshed = await this.internals.refreshAccess();
      if (!refreshed) return null;
    }
    if (this.core.getToken()) {
      const user = await this.getMe();
      if (user) {
        return { token: this.core.getToken()!, user };
      }
      if (
        (this.lastAuthStatus === 401 || this.lastAuthStatus === 403) &&
        this.core.isRefreshTemporarilyUnavailable?.() !== true
      ) {
        this.core.setTokens(null, null);
      }
    }
    return null;
  }

  async register(
    params: RegisterParams,
    options?: AuthAttemptOptions
  ): Promise<{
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
        signal: options?.signal,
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
        if (!this.attemptIsCurrent(options)) return this.cancelAttempt();
        const token = asString(data.token, 'data.token');
        const user = normalizeUser(asUser(data.user, 'data.user'));
        this.core.setTokens(
          token,
          typeof data.refreshToken === 'string' ? data.refreshToken : null,
          'session',
          user.id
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
      if (!this.attemptIsCurrent(options)) return this.cancelAttempt();
      if (!(err instanceof AuthTransportError)) {
        console.error('register error:', err);
        this.lastAuthError = {
          status: 0,
          code: err instanceof ApiNetworkError ? 'network' : 'invalid-response',
          message: (err as Error).message,
        };
      }
    }
    return null;
  }

  async login(
    params: { email: string; password: string },
    options?: AuthAttemptOptions
  ): Promise<LoginResult | null> {
    this.lastAuthError = null;
    try {
      const cookieMode = (await this.internals.ensureTransport()) === 'cookie';
      const res = await this.internals.fetchApi('/auth/login', {
        method: 'POST',
        credentials: cookieMode ? 'include' : 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(params),
        signal: options?.signal,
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
        if (!this.attemptIsCurrent(options)) return this.cancelAttempt();
        const token = asString(data.token, 'data.token');
        const user = normalizeUser(asUser(data.user, 'data.user'));
        this.core.setTokens(
          token,
          typeof data.refreshToken === 'string' ? data.refreshToken : null,
          'session',
          user.id
        );
        this.core.isOnline = true;
        return { token, user };
      }
      this.lastAuthError = { status: res.status, code: 'invalid-response', message: json.message };
    } catch (err) {
      if (!this.attemptIsCurrent(options)) return this.cancelAttempt();
      if (!(err instanceof AuthTransportError)) {
        console.error('login error:', err);
        this.lastAuthError = {
          status: 0,
          code: err instanceof ApiNetworkError ? 'network' : 'invalid-response',
          message: (err as Error).message,
        };
      }
    }
    return null;
  }

  forgotPassword(email: string, lang: Language): Promise<boolean> {
    return forgotPasswordRequest(this.internals, email, lang);
  }

  resetPassword(token: string, password: string): Promise<{ success: boolean; message?: string }> {
    return resetPasswordRequest(this.internals, token, password);
  }

  confirmEmailChange(token: string): Promise<'pending' | 'changed' | 'invalid' | 'error'> {
    return confirmEmailChangeRequest(this.internals, token);
  }

  requestEmailChange(
    newEmail: string,
    currentPassword: string,
    lang: Language
  ): Promise<EmailChangeRequestResult> {
    return requestEmailChangeCall(this.core, newEmail, currentPassword, lang);
  }

  changePassword(currentPassword: string, newPassword: string): Promise<ChangePasswordResult> {
    return changePasswordCall(this.core, currentPassword, newPassword);
  }

  verifyEmail(token: string): Promise<'success' | 'invalid' | 'error'> {
    return verifyEmailRequest(this.internals, token);
  }

  resendVerification(lang: Language): Promise<{ sent: boolean; alreadyVerified: boolean }> {
    return resendVerificationCall(this.core, lang);
  }

  async logout(): Promise<boolean> {
    let transport;
    try {
      transport = await this.internals.ensureTransport();
    } catch {
      return false;
    }
    const refreshToken = this.internals.getRefreshToken();
    const generation = this.sessionGeneration();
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
      if (!this.sessionChanged(generation)) this.core.clearSession();
      return true;
    }

    try {
      await this.core.request(
        '/auth/logout',
        { method: 'POST', body: JSON.stringify({ refreshToken }) },
        { retry: false }
      );
    } catch {
      // Legacy signing out is a local promise: clear storage even if offline.
    }
    if (!this.sessionChanged(generation)) this.core.clearSession();
    return true;
  }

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

    const generation = this.sessionGeneration();
    let res = await send();
    if (!res) return 'failed';
    if (this.sessionChanged(generation)) return 'failed';
    if (res.ok) {
      this.core.clearSession();
      return 'success';
    }
    if (res.status !== 401) return 'failed';

    const refreshed = await this.internals.refreshAccess();
    if (!refreshed) {
      if (this.sessionChanged(generation)) {
        return this.core.getToken() ? 'failed' : 'expired';
      }
      if (this.core.isRefreshTemporarilyUnavailable()) return 'failed';
      this.core.clearSession();
      return 'expired';
    }
    if (this.sessionChanged(generation)) return 'failed';

    res = await send();
    if (!res) return 'failed';
    if (this.sessionChanged(generation)) return 'failed';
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

  async revalidateSession(): Promise<boolean> {
    const probe = async (): Promise<Response | null> => {
      try {
        return await this.core.request('/users/me', {}, { retry: false });
      } catch {
        return null;
      }
    };
    let res = await probe();
    if (!res) return true;
    if (this.isAuthRejection(res.status)) {
      const refreshed = await this.internals.refreshAccess();
      if (!refreshed) {
        if (this.core.isRefreshTemporarilyUnavailable()) return true;
        if (this.core.getToken()) this.core.clearSession();
        return false;
      }
      res = await probe();
      if (!res) return true;
    }
    if (res.ok) return true;
    if (this.isAuthRejection(res.status)) {
      this.core.clearSession();
      return false;
    }
    return true;
  }

  async acceptGuidelines(version: string): Promise<AcceptGuidelinesResult> {
    if (!this.core.getToken()) return { success: false, code: 'expired' };
    const send = async (): Promise<Response | null> => {
      try {
        return await this.core.request(
          '/auth/accept-guidelines',
          { method: 'POST', body: JSON.stringify({ version }) },
          { retry: false }
        );
      } catch {
        return null;
      }
    };

    const generation = this.sessionGeneration();
    let res = await send();
    if (!res) return { success: false, code: 'unavailable' };
    if (res.status === 401) {
      if (this.sessionChanged(generation)) {
        return { success: false, code: 'unavailable' };
      }
      const refreshed = await this.internals.refreshAccess();
      if (!refreshed) {
        if (this.sessionChanged(generation)) {
          return {
            success: false,
            code: this.core.getToken() ? 'unavailable' : 'expired',
          };
        }
        if (this.core.isRefreshTemporarilyUnavailable()) {
          return { success: false, code: 'unavailable' };
        }
        this.core.clearSession();
        return { success: false, code: 'expired' };
      }
      if (this.sessionChanged(generation)) {
        return { success: false, code: 'unavailable' };
      }
      res = await send();
      if (!res) return { success: false, code: 'unavailable' };
      if (this.sessionChanged(generation)) {
        return { success: false, code: 'unavailable' };
      }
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

  async loginWithGoogle(
    idToken: string,
    acceptGuidelines?: boolean,
    lang?: Language,
    options?: AuthAttemptOptions
  ): Promise<{ user: User; token: string; isNewUser: boolean } | null> {
    this.lastAuthError = null;
    try {
      const cookieMode = (await this.internals.ensureTransport()) === 'cookie';
      const res = await this.internals.fetchApi('/auth/google', {
        method: 'POST',
        credentials: cookieMode ? 'include' : 'same-origin',
        headers: {
          'Content-Type': 'application/json',
          ...(cookieMode ? { 'X-Requested-With': 'fetch' } : {}),
        },
        body: JSON.stringify({
          idToken,
          ...(typeof acceptGuidelines === 'boolean' ? { acceptGuidelines } : {}),
          ...(lang ? { lang } : {}),
        }),
        signal: options?.signal,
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
      if (json.success && data && typeof data.token === 'string' && data.user) {
        if (!this.attemptIsCurrent(options)) return this.cancelAttempt();
        const user = normalizeUser(asUser(data.user, 'data.user'));
        this.core.setTokens(
          data.token,
          !cookieMode && typeof data.refreshToken === 'string'
            ? data.refreshToken
            : null,
          'session',
          user.id
        );
        this.core.isOnline = true;
        return {
          token: data.token,
          user,
          isNewUser: data.isNewUser === true,
        };
      }
      this.lastAuthError = {
        status: res.status,
        code: 'invalid-response',
        message: json.message,
      };
    } catch (err) {
      if (!this.attemptIsCurrent(options)) return this.cancelAttempt();
      if (!(err instanceof AuthTransportError)) {
        this.lastAuthError = {
          status: 0,
          code: err instanceof ApiNetworkError ? 'network' : 'invalid-response',
          message: (err as Error).message,
        };
      }
    }
    return null;
  }

  async loginWithApple(
    params: {
      idToken: string;
      name?: string;
      acceptGuidelines?: boolean;
      lang?: Language;
    },
    options?: AuthAttemptOptions
  ): Promise<{ user: User; token: string; isNewUser: boolean } | null> {
    this.lastAuthError = null;
    try {
      const cookieMode = (await this.internals.ensureTransport()) === 'cookie';
      const res = await this.internals.fetchApi('/auth/apple', {
        method: 'POST',
        credentials: cookieMode ? 'include' : 'same-origin',
        headers: {
          'Content-Type': 'application/json',
          ...(cookieMode ? { 'X-Requested-With': 'fetch' } : {}),
        },
        body: JSON.stringify({
          idToken: params.idToken,
          ...(params.name ? { name: params.name } : {}),
          ...(typeof params.acceptGuidelines === 'boolean'
            ? { acceptGuidelines: params.acceptGuidelines }
            : {}),
          ...(params.lang ? { lang: params.lang } : {}),
        }),
        signal: options?.signal,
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
      if (json.success && data && typeof data.token === 'string' && data.user) {
        if (!this.attemptIsCurrent(options)) return this.cancelAttempt();
        const user = normalizeUser(asUser(data.user, 'data.user'));
        this.core.setTokens(
          data.token,
          !cookieMode && typeof data.refreshToken === 'string'
            ? data.refreshToken
            : null,
          'session',
          user.id
        );
        this.core.isOnline = true;
        return {
          token: data.token,
          user,
          isNewUser: data.isNewUser === true,
        };
      }
      this.lastAuthError = {
        status: res.status,
        code: 'invalid-response',
        message: json.message,
      };
    } catch (err) {
      if (!this.attemptIsCurrent(options)) return this.cancelAttempt();
      if (!(err instanceof AuthTransportError)) {
        this.lastAuthError = {
          status: 0,
          code: err instanceof ApiNetworkError ? 'network' : 'invalid-response',
          message: (err as Error).message,
        };
      }
    }
    return null;
  }
}
