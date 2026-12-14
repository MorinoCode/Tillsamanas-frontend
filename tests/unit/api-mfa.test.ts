import { beforeEach, describe, expect, it, vi } from 'vitest';

const fetchMock = vi.fn();

function response(status: number, body: unknown) {
  return {
    status,
    ok: status >= 200 && status < 300,
    json: async () => body,
    blob: async () => new Blob(['payload']),
    headers: { get: () => null },
  };
}

async function loadApi() {
  vi.resetModules();
  delete process.env.NEXT_PUBLIC_AUTH_TRANSPORT_EXPECT;
  const module = await import('../../lib/api');
  return new module.ApiService(false);
}

const userRow = { id: 'u1', name: 'Sara', isVerified: true, age: 31 };
const challenge = {
  mfaRequired: true,
  challengeId: 'challenge-1',
  expiresAt: '2026-12-13T12:05:00.000Z',
  methods: ['totp', 'recovery', 'passkey', 'bogus'],
  passkey: { options: { challenge: 'webauthn', rpId: 'localhost' } },
};

describe('member MFA API client', () => {
  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
    localStorage.clear();
  });

  it('returns a password-gated challenge instead of a session', async () => {
    const api = await loadApi();
    fetchMock.mockResolvedValueOnce(response(200, { success: true, data: challenge }));
    const result = await api.login({ email: 'a@example.test', password: 'x' });
    expect(result).toMatchObject({
      mfaRequired: true,
      challengeId: 'challenge-1',
      methods: ['totp', 'recovery', 'passkey'],
      passkey: { options: { challenge: 'webauthn' } },
    });
    expect(api.getToken()).toBeNull();
  });

  it('accepts a challenge without optional methods or passkey', async () => {
    const api = await loadApi();
    fetchMock.mockResolvedValueOnce(
      response(200, {
        success: true,
        data: {
          mfaRequired: true,
          challengeId: 'challenge-2',
          expiresAt: '2026-12-13T12:05:00.000Z',
          methods: 'totp',
        },
      })
    );
    const result = await api.login({ email: 'a@example.test', password: 'x' });
    expect(result).toMatchObject({ mfaRequired: true, methods: [] });
    expect(result && 'passkey' in result).toBe(false);
  });

  it('rejects a challenge without a challenge id', async () => {
    const api = await loadApi();
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    fetchMock.mockResolvedValueOnce(
      response(200, {
        success: true,
        data: { mfaRequired: true, expiresAt: '2026-12-13T12:05:00.000Z', methods: [] },
      })
    );
    await expect(api.login({ email: 'a@example.test', password: 'x' })).resolves.toBeNull();
    expect(api.getAuthError()).toMatchObject({ code: 'invalid-response' });
    log.mockRestore();
  });

  it('verifies a TOTP and stores the session', async () => {
    const api = await loadApi();
    fetchMock.mockResolvedValueOnce(
      response(200, {
        success: true,
        data: { token: 't', refreshToken: 'r', user: userRow },
      })
    );
    await expect(api.verifyMfa('challenge-1', '123456')).resolves.toMatchObject({
      token: 't',
      user: { id: 'u1' },
    });
    expect(api.getToken()).toBe('t');
    expect(fetchMock.mock.calls[0][0]).toContain('/auth/mfa/verify');
  });

  it('stores a cookie-mode MFA session without a refresh token', async () => {
    const api = await loadApi();
    fetchMock.mockResolvedValueOnce(
      response(200, { success: true, data: { token: 't', user: userRow } })
    );
    await expect(api.verifyMfa('challenge-1', '123456')).resolves.toMatchObject({ token: 't' });
  });

  it('rejects a wrong code, a malformed session and a network error', async () => {
    const api = await loadApi();
    fetchMock.mockResolvedValueOnce(response(401, { success: false, message: 'wrong' }));
    await expect(api.verifyMfa('challenge-1', '000000')).resolves.toBeNull();
    expect(api.getAuthError()).toMatchObject({ status: 401 });

    fetchMock.mockResolvedValueOnce(response(200, { success: true, data: {} }));
    await expect(api.verifyMfa('challenge-1', '123456')).resolves.toBeNull();
    expect(api.getAuthError()).toMatchObject({ code: 'invalid-response' });

    fetchMock.mockRejectedValueOnce(new Error('offline'));
    await expect(api.verifyMfa('challenge-1', '123456')).resolves.toBeNull();
    expect(api.getAuthError()).toMatchObject({ code: 'network' });
  });

  it('verifies a passkey assertion and reports rejection or transport failure', async () => {
    const api = await loadApi();
    fetchMock.mockResolvedValueOnce(
      response(200, { success: true, data: { token: 't', user: userRow } })
    );
    await expect(api.verifyPasskeyLogin('challenge-1', { id: 'cred1' })).resolves.toMatchObject({
      token: 't',
    });

    fetchMock.mockResolvedValueOnce(response(401, { success: false }));
    await expect(api.verifyPasskeyLogin('challenge-1', { id: 'cred1' })).resolves.toBeNull();

    fetchMock.mockRejectedValueOnce(new Error('offline'));
    await expect(api.verifyPasskeyLogin('challenge-1', { id: 'cred1' })).resolves.toBeNull();
    expect(fetchMock.mock.calls[2][0]).toContain('/auth/mfa/passkey/verify');
  });

  it('reads the factor status and returns null without a session or on failure', async () => {
    const api = await loadApi();
    await expect(api.getMfaStatus()).resolves.toBeNull();

    api.setTokens('t', null);
    fetchMock.mockResolvedValueOnce(
      response(200, {
        success: true,
        data: { enabled: true, totp: { confirmed: true, recoveryCodesRemaining: 9 }, passkeys: [] },
      })
    );
    await expect(api.getMfaStatus()).resolves.toMatchObject({ enabled: true });

    fetchMock.mockResolvedValueOnce(response(401, { success: false }));
    await expect(api.getMfaStatus()).resolves.toBeNull();

    fetchMock.mockResolvedValueOnce(response(200, { success: true, data: null }));
    await expect(api.getMfaStatus()).resolves.toBeNull();

    fetchMock.mockRejectedValueOnce(new Error('offline'));
    await expect(api.getMfaStatus()).resolves.toBeNull();
  });

  it('starts TOTP enrollment and surfaces a rejected request', async () => {
    const api = await loadApi();
    await expect(api.startTotpEnrollment()).resolves.toBeNull();

    api.setTokens('t', null);
    fetchMock.mockResolvedValueOnce(
      response(200, {
        success: true,
        data: { secret: 'SECRET', uri: 'otpauth://totp/x', recoveryCodes: ['AAAA-BBBB'] },
      })
    );
    await expect(api.startTotpEnrollment()).resolves.toMatchObject({ secret: 'SECRET' });

    fetchMock.mockResolvedValueOnce(response(409, { success: false, code: 'MFA_ALREADY_ENABLED' }));
    await expect(api.startTotpEnrollment()).resolves.toBeNull();
    expect(api.getAuthError()).toMatchObject({ status: 409 });
  });

  it('confirms TOTP, registers a passkey and reports network errors', async () => {
    const api = await loadApi();
    api.setTokens('t', null);

    fetchMock.mockResolvedValueOnce(
      response(200, {
        success: true,
        data: { enabled: true, totp: { confirmed: true, recoveryCodesRemaining: 10 }, passkeys: [] },
      })
    );
    await expect(api.confirmTotp('123456')).resolves.toMatchObject({ enabled: true });

    fetchMock.mockRejectedValueOnce(new Error('offline'));
    await expect(api.confirmTotp('123456')).resolves.toBeNull();
    expect(api.getAuthError()).toMatchObject({ code: 'network' });

    fetchMock.mockResolvedValueOnce(
      response(200, { success: true, data: { challengeId: 'c1', options: { challenge: 'c' } } })
    );
    await expect(api.passkeyRegistrationOptions()).resolves.toMatchObject({ challengeId: 'c1' });

    fetchMock.mockResolvedValueOnce(
      response(200, {
        success: true,
        data: { enabled: true, totp: { confirmed: true, recoveryCodesRemaining: 10 }, passkeys: [] },
      })
    );
    await expect(
      api.registerPasskey('c1', { id: 'cred1' }, 'Laptop')
    ).resolves.toMatchObject({ enabled: true });
    expect(fetchMock.mock.calls[3][1].body).toContain('"name":"Laptop"');
  });

  it('handles malformed MFA error bodies and a success envelope without data', async () => {
    const api = await loadApi();
    const badJson = (status: number) => ({
      status,
      ok: false,
      json: async () => {
        throw new Error('not json');
      },
      blob: async () => new Blob([]),
      headers: { get: () => null },
    });

    fetchMock.mockResolvedValueOnce(badJson(401));
    await expect(api.verifyMfa('challenge-1', '123456')).resolves.toBeNull();
    expect(api.getAuthError()).toMatchObject({ status: 401 });

    fetchMock.mockResolvedValueOnce(response(200, { success: true, data: null }));
    await expect(api.verifyMfa('challenge-1', '123456')).resolves.toBeNull();
    expect(api.getAuthError()).toMatchObject({ code: 'invalid-response' });

    fetchMock.mockResolvedValueOnce(badJson(401));
    await expect(api.verifyPasskeyLogin('challenge-1', {})).resolves.toBeNull();

    fetchMock.mockResolvedValueOnce(response(200, { success: true, data: {} }));
    await expect(api.verifyPasskeyLogin('challenge-1', {})).resolves.toBeNull();
    expect(api.getAuthError()).toMatchObject({ code: 'invalid-response' });

    api.setTokens('t', null);
    fetchMock.mockResolvedValueOnce(response(200, { success: true }));
    await expect(api.confirmTotp('123456')).resolves.toBeNull();

    fetchMock.mockResolvedValueOnce(badJson(401));
    await expect(api.confirmTotp('123456')).resolves.toBeNull();
    expect(api.getAuthError()).toMatchObject({ status: 401 });

    fetchMock.mockResolvedValueOnce({
      status: 200,
      ok: true,
      json: async () => {
        throw new Error('not json');
      },
      blob: async () => new Blob([]),
      headers: { get: () => null },
    });
    await expect(api.startTotpEnrollment()).resolves.toBeNull();
    expect(api.getAuthError()).toMatchObject({ code: 'invalid-response' });
  });

  it('disables MFA with and without a code and reports a rejected disable', async () => {
    const api = await loadApi();
    api.setTokens('t', null);

    fetchMock.mockResolvedValueOnce(
      response(200, { success: true, data: { enabled: false, revokedOtherSessions: 1 } })
    );
    await expect(api.disableMfa('secret', '123456')).resolves.toBe(true);
    expect(fetchMock.mock.calls[0][1].body).toContain('"code":"123456"');

    fetchMock.mockResolvedValueOnce(
      response(200, { success: true, data: { enabled: false, revokedOtherSessions: 0 } })
    );
    await expect(api.disableMfa('secret')).resolves.toBe(true);
    expect(fetchMock.mock.calls[1][1].body).not.toContain('"code"');

    fetchMock.mockResolvedValueOnce(response(401, { success: false }));
    await expect(api.disableMfa('secret')).resolves.toBe(false);
  });
});
