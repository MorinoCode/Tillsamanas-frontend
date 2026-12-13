import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const browser = vi.hoisted(() => ({ startAuthentication: vi.fn() }));
vi.mock('@simplewebauthn/browser', () => browser);

import { MfaChallenge } from '@/components/auth/MfaChallenge';
import { api } from '@/lib/api';
import type { MfaChallengePayload } from '@/lib/api-client/auth';
import { member } from './support/harness';

function challenge(overrides: Partial<MfaChallengePayload> = {}): MfaChallengePayload {
  return {
    mfaRequired: true,
    challengeId: 'challenge-1',
    expiresAt: '2026-12-13T12:05:00.000Z',
    methods: ['totp', 'recovery'],
    ...overrides,
  };
}

function renderChallenge(payload = challenge(), lang: 'fa' | 'sv' | 'en' = 'en') {
  const onSuccess = vi.fn();
  const view = render(
    <MfaChallenge challenge={payload} lang={lang} onSuccess={onSuccess} />
  );
  return { ...view, onSuccess };
}

function submit() {
  fireEvent.click(document.querySelector('button[type="submit"]') as HTMLButtonElement);
}

describe('MfaChallenge', () => {
  beforeEach(() => {
    browser.startAuthentication.mockReset();
  });

  it('requires a code and reports a rejected code', async () => {
    vi.spyOn(api, 'verifyMfa').mockResolvedValue(null);
    const { onSuccess } = renderChallenge();

    submit();
    expect(screen.getByRole('alert')).toHaveTextContent('Enter the code.');

    fireEvent.change(screen.getByLabelText('6-digit code'), {
      target: { value: '000000' },
    });
    submit();
    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent('That code is wrong or has expired.')
    );
    expect(onSuccess).not.toHaveBeenCalled();
  });

  it('signs the member in after a verified TOTP', async () => {
    vi.spyOn(api, 'verifyMfa').mockResolvedValue({ token: 't', user: member });
    const { onSuccess } = renderChallenge();

    fireEvent.change(screen.getByLabelText('6-digit code'), {
      target: { value: '123456' },
    });
    submit();
    await waitFor(() => expect(onSuccess).toHaveBeenCalledWith(member, 't'));
  });

  it('toggles the recovery-code mode', async () => {
    renderChallenge();

    fireEvent.click(screen.getByRole('button', { name: 'Use a recovery code' }));
    expect(screen.getByLabelText('Use a recovery code')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Use the authenticator app' }));
    expect(screen.getByLabelText('6-digit code')).toBeInTheDocument();
  });

  it('verifies a passkey and reports a rejected or cancelled assertion', async () => {
    vi.spyOn(api, 'verifyPasskeyLogin').mockResolvedValue({ token: 'p', user: member });
    browser.startAuthentication.mockResolvedValue({ id: 'cred1' });
    const { onSuccess } = renderChallenge(
      challenge({ methods: ['passkey'], passkey: { options: { challenge: 'c' } } })
    );

    // A passkey-only challenge has no code form.
    expect(screen.queryByLabelText('6-digit code')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Sign in with a passkey' }));
    await waitFor(() => expect(onSuccess).toHaveBeenCalledWith(member, 'p'));
    expect(browser.startAuthentication).toHaveBeenCalledWith({
      optionsJSON: { challenge: 'c' },
    });

    vi.spyOn(api, 'verifyPasskeyLogin').mockResolvedValue(null);
    fireEvent.click(screen.getByRole('button', { name: 'Sign in with a passkey' }));
    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent(
        'The passkey could not be verified. Try again or use a code.'
      )
    );

    browser.startAuthentication.mockRejectedValue(new Error('cancelled'));
    fireEvent.click(screen.getByRole('button', { name: 'Sign in with a passkey' }));
    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent(
        'The passkey could not be verified. Try again or use a code.'
      )
    );
  });

  it('renders Swedish copy', () => {
    renderChallenge(challenge(), 'sv');
    expect(screen.getByText('Tvåstegsverifiering')).toBeInTheDocument();
  });
});
