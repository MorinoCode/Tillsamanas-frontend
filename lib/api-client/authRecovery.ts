import type { Language } from '../i18n';
import type { AuthSessionPort, AuthTransportInternals } from './core';
import { asRecordOrNull, readApiEnvelope } from './parse';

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

export async function forgotPasswordRequest(
  internals: AuthTransportInternals,
  email: string,
  lang: Language
): Promise<boolean> {
  try {
    const res = await internals.fetchApi('/auth/forgot-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, lang }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function resetPasswordRequest(
  internals: AuthTransportInternals,
  token: string,
  password: string
): Promise<{ success: boolean; message?: string }> {
  try {
    const cookieMode = (await internals.ensureTransport()) === 'cookie';
    const res = await internals.fetchApi('/auth/reset-password', {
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

export async function confirmEmailChangeRequest(
  internals: AuthTransportInternals,
  token: string
): Promise<'pending' | 'changed' | 'invalid' | 'error'> {
  try {
    const cookieMode = (await internals.ensureTransport()) === 'cookie';
    const res = await internals.fetchApi('/auth/confirm-email-change', {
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

export async function requestEmailChangeCall(
  core: AuthSessionPort,
  newEmail: string,
  currentPassword: string,
  lang: Language
): Promise<EmailChangeRequestResult> {
  if (!core.getToken()) return { success: false, code: 'unavailable' };
  try {
    const res = await core.request('/users/me/email-change', {
      method: 'POST',
      body: JSON.stringify({ newEmail, currentPassword, lang }),
    });
    if (res.ok) return { success: true };
    if (res.status === 429) return { success: false, code: 'rate_limited' };
    if (res.status === 400) {
      const failure = await readApiEnvelope(res).catch(() => null);
      if (failure?.code === 'INVALID_CURRENT_PASSWORD') {
        return { success: false, code: 'wrong_password' };
      }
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

export async function changePasswordCall(
  core: AuthSessionPort,
  currentPassword: string,
  newPassword: string
): Promise<ChangePasswordResult> {
  if (!core.getToken()) return { success: false, code: 'unavailable' };
  try {
    const res = await core.request('/auth/change-password', {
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
        code:
          Array.isArray(validation) && validation.length > 0
            ? 'invalid_password'
            : 'wrong_password',
      };
    }
    return { success: false, code: 'unavailable' };
  } catch {
    return { success: false, code: 'unavailable' };
  }
}

export async function verifyEmailRequest(
  internals: AuthTransportInternals,
  token: string
): Promise<'success' | 'invalid' | 'error'> {
  try {
    const res = await internals.fetchApi('/auth/verify-email', {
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

export async function resendVerificationCall(
  core: AuthSessionPort,
  lang: Language
): Promise<{ sent: boolean; alreadyVerified: boolean }> {
  if (!core.getToken()) return { sent: false, alreadyVerified: false };
  try {
    const res = await core.request('/auth/resend-verification', {
      method: 'POST',
      body: JSON.stringify({ lang }),
    });
    if (!res.ok) return { sent: false, alreadyVerified: false };
    const json = await readApiEnvelope(res);
    const envelope = asRecordOrNull(json.body);
    const data = asRecordOrNull(json.data);
    return {
      sent: envelope?.sent === true || data?.sent === true,
      alreadyVerified:
        envelope?.alreadyVerified === true || data?.alreadyVerified === true,
    };
  } catch {
    return { sent: false, alreadyVerified: false };
  }
}
