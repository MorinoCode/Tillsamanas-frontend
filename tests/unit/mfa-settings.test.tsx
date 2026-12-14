import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const browser = vi.hoisted(() => ({ startRegistration: vi.fn() }));
vi.mock('@simplewebauthn/browser', () => browser);

import { MfaSettings } from '@/components/app/MfaSettings';
import { api } from '@/lib/api';
import type { MfaStatus } from '@/lib/api-client/auth';

const OFF: MfaStatus = {
  enabled: false,
  totp: { confirmed: false, recoveryCodesRemaining: 0 },
  passkeys: [],
};

const ON: MfaStatus = {
  enabled: true,
  totp: { confirmed: true, recoveryCodesRemaining: 9 },
  passkeys: [{ id: 'cred1', name: 'Laptop', createdAt: '', lastUsedAt: null, deviceType: null, backedUp: false }],
};

async function open() {
  render(<MfaSettings lang="en" />);
  fireEvent.click(screen.getByRole('button', { name: 'Manage' }));
  await screen.findByRole('button', { name: 'Set up an authenticator app' });
}

describe('MfaSettings', () => {
  beforeEach(() => {
    browser.startRegistration.mockReset();
    vi.spyOn(api, 'getMfaStatus').mockResolvedValue(OFF);
    vi.spyOn(api, 'startTotpEnrollment').mockResolvedValue({
      secret: 'SECRET',
      uri: 'otpauth://totp/x',
      recoveryCodes: ['AAAA-BBBB', 'CCCC-DDDD'],
    });
    vi.spyOn(api, 'confirmTotp').mockResolvedValue(ON);
    vi.spyOn(api, 'passkeyRegistrationOptions').mockResolvedValue({
      challengeId: 'c1',
      options: { challenge: 'c' },
    });
    vi.spyOn(api, 'registerPasskey').mockResolvedValue(ON);
    vi.spyOn(api, 'disableMfa').mockResolvedValue(true);
  });

  it('reports a failed load and can be closed', async () => {
    vi.spyOn(api, 'getMfaStatus').mockResolvedValue(null);
    render(<MfaSettings lang="en" />);
    fireEvent.click(screen.getByRole('button', { name: 'Manage' }));
    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent(
        'Could not load the two-factor status.'
      )
    );
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('renders Persian and Swedish factor summaries', async () => {
    vi.spyOn(api, 'getMfaStatus').mockResolvedValue(ON);
    const fa = render(<MfaSettings lang="fa" />);
    fireEvent.click(screen.getByRole('button', { name: 'مدیریت' }));
    await screen.findByText(/کد بازیابی باقی مانده است/);
    fa.unmount();

    render(<MfaSettings lang="sv" />);
    fireEvent.click(screen.getByRole('button', { name: 'Hantera' }));
    await screen.findByText('9 återställningskoder kvar.');
  });

  it('starts TOTP enrollment and confirms a code', async () => {
    await open();
    fireEvent.click(screen.getByRole('button', { name: 'Set up an authenticator app' }));
    await screen.findByText('SECRET');
    expect(screen.getByText('otpauth://totp/x')).toBeInTheDocument();
    expect(screen.getByText('AAAA-BBBB')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Add a passkey' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Confirm code' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Enter the code.');

    vi.spyOn(api, 'confirmTotp').mockResolvedValueOnce(null);
    fireEvent.change(screen.getByLabelText('6-digit code'), { target: { value: '000000' } });
    fireEvent.click(screen.getByRole('button', { name: 'Confirm code' }));
    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent(
        'That code is wrong. Check the device clock.'
      )
    );

    fireEvent.change(screen.getByLabelText('6-digit code'), { target: { value: '123456' } });
    fireEvent.click(screen.getByRole('button', { name: 'Confirm code' }));
    await waitFor(() =>
      expect(screen.getByRole('status')).toHaveTextContent('The authenticator app is enabled.')
    );
    expect(screen.getByText('9 recovery codes left.')).toBeInTheDocument();
  });

  it('reports a failed TOTP setup', async () => {
    vi.spyOn(api, 'startTotpEnrollment').mockResolvedValue(null);
    await open();
    fireEvent.click(screen.getByRole('button', { name: 'Set up an authenticator app' }));
    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent(
        'That action could not be completed. Try again.'
      )
    );
  });

  it('adds a passkey and reports a cancelled or rejected registration', async () => {
    vi.spyOn(api, 'getMfaStatus').mockResolvedValue(ON);
    render(<MfaSettings lang="en" />);
    fireEvent.click(screen.getByRole('button', { name: 'Manage' }));
    await screen.findByText('Laptop');
    browser.startRegistration.mockResolvedValue({ id: 'cred1' });
    fireEvent.click(screen.getByRole('button', { name: 'Add a passkey' }));
    await waitFor(() =>
      expect(screen.getByRole('status')).toHaveTextContent('Passkey registered.')
    );
    expect(browser.startRegistration).toHaveBeenCalledWith({ optionsJSON: { challenge: 'c' } });

    vi.spyOn(api, 'registerPasskey').mockResolvedValueOnce(null);
    fireEvent.click(screen.getByRole('button', { name: 'Add a passkey' }));
    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent(
        'That action could not be completed. Try again.'
      )
    );

    browser.startRegistration.mockRejectedValueOnce(new Error('cancelled'));
    fireEvent.click(screen.getByRole('button', { name: 'Add a passkey' }));
    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent(
        'That action could not be completed. Try again.'
      )
    );
  });

  it('reports a rejected passkey-options request', async () => {
    vi.spyOn(api, 'passkeyRegistrationOptions').mockResolvedValue(null);
    vi.spyOn(api, 'getMfaStatus').mockResolvedValue(ON);
    render(<MfaSettings lang="en" />);
    fireEvent.click(screen.getByRole('button', { name: 'Manage' }));
    await screen.findByText('Laptop');
    fireEvent.click(screen.getByRole('button', { name: 'Add a passkey' }));
    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent(
        'That action could not be completed. Try again.'
      )
    );
  });

  it('disables TOTP with the password and a live code', async () => {
    vi.spyOn(api, 'getMfaStatus').mockResolvedValue(ON);
    render(<MfaSettings lang="en" />);
    fireEvent.click(screen.getByRole('button', { name: 'Manage' }));
    await screen.findByText('Laptop');

    fireEvent.click(screen.getByRole('button', { name: 'Turn off' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Enter your password.');

    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'secret' } });
    fireEvent.change(screen.getByLabelText('6-digit code'), { target: { value: '123456' } });
    fireEvent.click(screen.getByRole('button', { name: 'Turn off' }));
    await waitFor(() =>
      expect(screen.getByRole('status')).toHaveTextContent(
        'Two-factor authentication is off.'
      )
    );
    expect(api.disableMfa).toHaveBeenCalledWith('secret', '123456');
  });

  it('reports a rejected disable and then completes it', async () => {
    vi.spyOn(api, 'disableMfa').mockResolvedValueOnce(false);
    vi.spyOn(api, 'getMfaStatus').mockResolvedValue(ON);
    render(<MfaSettings lang="en" />);
    fireEvent.click(screen.getByRole('button', { name: 'Manage' }));
    await screen.findByText('Laptop');

    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'secret' } });
    fireEvent.change(screen.getByLabelText('6-digit code'), { target: { value: '123456' } });
    fireEvent.click(screen.getByRole('button', { name: 'Turn off' }));
    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent(
        'That action could not be completed. Try again.'
      )
    );

    fireEvent.click(screen.getByRole('button', { name: 'Turn off' }));
    await waitFor(() =>
      expect(screen.getByRole('status')).toHaveTextContent(
        'Two-factor authentication is off.'
      )
    );
  });
});
