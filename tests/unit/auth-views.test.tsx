import React from 'react';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LoginView } from '@/components/auth/LoginView';
import { RegisterView } from '@/components/auth/RegisterView';
import { ResetPasswordView } from '@/components/auth/ResetPasswordView';
import { VerifyEmailView } from '@/components/auth/VerifyEmailView';
import { useApp } from '@/context/AppContext';
import { api } from '@/lib/api';
import { COMMUNITY_GUIDELINES_VERSION } from '@/lib/guidelines';
import { member, renderWithApp, routerMock } from './support/harness';
import { stubGuestBoundary, stubMemberBoundary } from './support/boundaries';

function submit() {
  fireEvent.submit(document.querySelector('form') as HTMLFormElement);
}

describe('auth views', () => {
  beforeEach(() => {
    window.history.replaceState({}, '', '/en/auth/login');
    stubGuestBoundary();
  });
  afterEach(() => window.history.replaceState({}, '', '/'));

  it('validates and submits the login form, including a safe redirect', async () => {
    const login = vi.spyOn(api, 'login').mockResolvedValue(null);
    window.history.replaceState({}, '', '/en/auth/login?redirect=/en/nearby');
    await renderWithApp(<LoginView />, { pathname: '/en/auth/login' });

    submit();
    expect(screen.getByText('Please enter your email.')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Email Address'), {
      target: { value: 'sara@example.test' },
    });
    submit();
    expect(screen.getByText('Please enter your password.')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'secret123' } });
    submit();
    await waitFor(() =>
      expect(screen.getByText('Invalid email or password.')).toBeInTheDocument()
    );

    login.mockResolvedValue({ user: member, token: 'token' });
    submit();
    await waitFor(() => expect(routerMock.replace).toHaveBeenCalledWith('/en/nearby'));
  });

  it('rejects an auth-screen redirect and maps suspended and rate-limit failures', async () => {
    const login = vi.spyOn(api, 'login').mockResolvedValue(null);
    const failure = vi.spyOn(api, 'getAuthError');
    window.history.replaceState({}, '', '/en/auth/login?redirect=/en/auth/login');
    await renderWithApp(<LoginView />, { pathname: '/en/auth/login' });
    fireEvent.change(screen.getByLabelText('Email Address'), {
      target: { value: 'sara@example.test' },
    });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'secret123' } });

    failure.mockReturnValue({ status: 403, code: 'ACCOUNT_SUSPENDED', message: '' });
    submit();
    await waitFor(() =>
      expect(
        screen.getByText(
          'This account is suspended. Check the account email for a review link.'
        )
      ).toBeInTheDocument()
    );

    failure.mockReturnValue({ status: 429, code: 'RATE_LIMITED', message: '' });
    submit();
    await waitFor(() =>
      expect(screen.getByText('Too many attempts. Try again in a moment.')).toBeInTheDocument()
    );

    failure.mockReturnValue({ status: 0, code: 'network', message: 'offline' });
    submit();
    await waitFor(() =>
      expect(
        screen.getByText('Could not reach the server. Check your connection and try again.')
      ).toBeInTheDocument()
    );

    login.mockResolvedValue({ user: member, token: 'token' });
    submit();
    await waitFor(() => expect(routerMock.replace).toHaveBeenCalledWith('/en/events'));
  });

  it.each([
    [
      { status: 0, code: 'network', message: 'offline' },
      'Could not reach the server. Check your connection and try again.',
    ],
    [
      { status: 403, code: 'ACCOUNT_SUSPENDED', message: '' },
      'This account is suspended. Check the account email for a review link.',
    ],
    [{ status: 429, code: 'RATE_LIMITED', message: '' }, 'Too many attempts. Try again in a moment.'],
    [
      { status: 409, code: 'EMAIL_TAKEN', message: '' },
      'An account with this email already exists. Sign in instead.',
    ],
  ] as const)('maps a register failure %o', async (error, copy) => {
    vi.spyOn(api, 'register').mockResolvedValue(null);
    vi.spyOn(api, 'getAuthError').mockReturnValue(error);
    vi.spyOn(api, 'getAuthTransportError').mockReturnValue(null);
    await renderWithApp(<RegisterView />, { pathname: '/en/auth/register' });
    fireEvent.change(screen.getByLabelText('Email Address'), {
      target: { value: 'new@example.test' },
    });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'longenough' } });
    fireEvent.change(screen.getByLabelText('Full Name'), { target: { value: 'Nima' } });
    fireEvent.change(screen.getByLabelText('Age'), { target: { value: '30' } });
    fireEvent.click(screen.getByRole('checkbox'));
    submit();
    await waitFor(() => expect(screen.getByText(copy)).toBeInTheDocument());
  });

  it('surfaces a deployment transport error instead of invalid credentials', async () => {
    vi.spyOn(api, 'login').mockResolvedValue(null);
    vi.spyOn(api, 'getAuthTransportError').mockReturnValue('API transport mismatch');
    await renderWithApp(<LoginView />, { pathname: '/en/auth/login' });
    fireEvent.change(screen.getByLabelText('Email Address'), {
      target: { value: 'sara@example.test' },
    });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'secret123' } });
    submit();
    await waitFor(() => expect(screen.getByText('API transport mismatch')).toBeInTheDocument());
  });

  it('surfaces a deployment transport error instead of a generic registration failure', async () => {
    vi.spyOn(api, 'register').mockResolvedValue(null);
    vi.spyOn(api, 'getAuthTransportError').mockReturnValue('API transport mismatch');
    await renderWithApp(<RegisterView />, { pathname: '/en/auth/register' });
    fireEvent.change(screen.getByLabelText('Email Address'), {
      target: { value: 'new@example.test' },
    });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'longenough' } });
    fireEvent.change(screen.getByLabelText('Full Name'), { target: { value: 'Nima' } });
    fireEvent.change(screen.getByLabelText('Age'), { target: { value: '30' } });
    fireEvent.click(screen.getByRole('checkbox'));
    submit();
    await waitFor(() => expect(screen.getByText('API transport mismatch')).toBeInTheDocument());
  });

  it('rejects protocol-relative redirects and falls back to events', async () => {
    vi.spyOn(api, 'login').mockResolvedValue({ user: member, token: 'token' });
    window.history.replaceState({}, '', '/en/auth/login?redirect=//evil.example');
    await renderWithApp(<LoginView />, { pathname: '/en/auth/login' });
    fireEvent.change(screen.getByLabelText('Email Address'), {
      target: { value: 'sara@example.test' },
    });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'secret123' } });
    submit();
    await waitFor(() => expect(routerMock.replace).toHaveBeenCalledWith('/en/events'));
  });

  it.each([
    ['/\t/evil.example', '/en/events'],
    ['https://evil.example/phish', '/en/events'],
    ['//[', '/en/events'],
    ['/en/nearby?tab=requests#list', '/en/nearby?tab=requests#list'],
  ])('resolves the redirect %s safely to %s', async (redirect, expected) => {
    vi.spyOn(api, 'login').mockResolvedValue({ user: member, token: 'token' });
    window.history.replaceState(
      {},
      '',
      `/en/auth/login?redirect=${encodeURIComponent(redirect)}`
    );
    await renderWithApp(<LoginView />, { pathname: '/en/auth/login' });
    fireEvent.change(screen.getByLabelText('Email Address'), {
      target: { value: 'sara@example.test' },
    });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'secret123' } });
    submit();
    await waitFor(() => expect(routerMock.replace).toHaveBeenCalledWith(expected));
  });

  it('validates every registration branch and reports API failure/success', async () => {
    const register = vi.spyOn(api, 'register').mockResolvedValue(null);
    await renderWithApp(<RegisterView />, { pathname: '/en/auth/register' });

    submit();
    expect(screen.getByText('Please enter your email.')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Email Address'), { target: { value: 'bad' } });
    submit();
    expect(screen.getByText('Invalid email address.')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Email Address'), {
      target: { value: 'new@example.test' },
    });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'short' } });
    submit();
    expect(screen.getByText('Password must be at least 8 characters.')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'longenough' } });
    submit();
    expect(screen.getByText('Please enter your full name.')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Full Name'), { target: { value: 'A' } });
    submit();
    expect(screen.getByText('Name must be at least 2 characters.')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Full Name'), { target: { value: 'Nima' } });
    fireEvent.change(screen.getByLabelText('Age'), { target: { value: '10' } });
    submit();
    expect(screen.getByText('Age must be between 16 and 99.')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Age'), { target: { value: '30' } });
    submit();
    expect(
      screen.getByText('You must accept the community guidelines to create an account.')
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('checkbox'));
    submit();
    await waitFor(() =>
      expect(screen.getByText('Failed to create account.')).toBeInTheDocument()
    );

    register.mockResolvedValue({
      user: member,
      token: 'token',
      isNewUser: false,
      emailVerificationSent: true,
    });
    submit();
    await waitFor(() => expect(register).toHaveBeenCalledTimes(2));
    expect(register).toHaveBeenLastCalledWith(
      expect.objectContaining({ guidelinesVersion: COMMUNITY_GUIDELINES_VERSION })
    );
  });

  it('asks for a reload when registration meets newer guidelines', async () => {
    vi.spyOn(api, 'register').mockResolvedValue(null);
    vi.spyOn(api, 'getAuthError').mockReturnValue({
      status: 409,
      code: 'GUIDELINES_OUTDATED',
      message: 'changed',
    });
    vi.spyOn(api, 'getAuthTransportError').mockReturnValue(null);
    await renderWithApp(<RegisterView />, { pathname: '/en/auth/register' });
    fireEvent.change(screen.getByLabelText('Email Address'), {
      target: { value: 'new@example.test' },
    });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'longenough' } });
    fireEvent.change(screen.getByLabelText('Full Name'), { target: { value: 'Nima' } });
    fireEvent.change(screen.getByLabelText('Age'), { target: { value: '30' } });
    fireEvent.click(screen.getByRole('checkbox'));
    submit();
    await waitFor(() =>
      expect(
        screen.getByText(
          'The community guidelines changed. Reload the page and read the current version.'
        )
      ).toBeInTheDocument()
    );
  });

  it('clears a signed-in session after a successful password reset', async () => {
    window.history.replaceState({}, '', '/en/auth/reset?token=abc');
    stubMemberBoundary({ user: member });
    vi.spyOn(api, 'resetPassword').mockResolvedValue({ success: true });
    const clear = vi.spyOn(api, 'clearSession');
    function Probe() {
      const app = useApp();
      return <span>{app.isAuthenticated ? 'signed-in' : 'guest'}</span>;
    }
    await renderWithApp(
      <>
        <ResetPasswordView />
        <Probe />
      </>
      ,
      { pathname: '/en/auth/reset' }
    );
    await waitFor(() => expect(screen.getByText('signed-in')).toBeInTheDocument());
    await waitFor(() => expect(screen.getByRole('button', { name: 'Save new password' })).toBeEnabled());
    fireEvent.change(screen.getByLabelText('New password'), { target: { value: 'longenough' } });
    fireEvent.change(screen.getByLabelText('Confirm password'), { target: { value: 'longenough' } });
    submit();
    expect(await screen.findByText(/Password saved/)).toBeInTheDocument();
    await waitFor(() => expect(screen.getByText('guest')).toBeInTheDocument());
    expect(clear).toHaveBeenCalled();
  });

  it('clears a signed-in session when an email change completes', async () => {
    const { EmailChangeView } = await import('@/components/auth/EmailChangeView');
    window.history.replaceState({}, '', '/en/auth/email-change?token=abc');
    stubMemberBoundary({ user: member });
    vi.spyOn(api, 'confirmEmailChange').mockResolvedValue('changed');
    const clear = vi.spyOn(api, 'clearSession');
    function Probe() {
      const app = useApp();
      return <span>{app.isAuthenticated ? 'signed-in' : 'guest'}</span>;
    }
    await renderWithApp(
      <>
        <EmailChangeView />
        <Probe />
      </>,
      { pathname: '/en/auth/email-change' }
    );
    expect(await screen.findByText(/every session was signed out/)).toBeInTheDocument();
    await waitFor(() => expect(screen.getByText('guest')).toBeInTheDocument());
    expect(clear).toHaveBeenCalled();
  });

  it.each([
    ['fa', 'سن', 'برای ساخت حساب، قواعد جامعه را بپذیرید.', /قواعد جامعه/],
    ['sv', 'Ålder', 'Du måste godkänna gemenskapsreglerna för att skapa ett konto.', /gemenskapsreglerna/],
  ] as const)('validates the %s registration copy and guideline gate', async (lang, ageLabel, warning, terms) => {
    await renderWithApp(<RegisterView />, { pathname: `/${lang}/auth/register` });
    fireEvent.change(document.querySelector('#register-email') as HTMLInputElement, {
      target: { value: 'new@example.test' },
    });
    fireEvent.change(document.querySelector('#register-password') as HTMLInputElement, {
      target: { value: 'longenough' },
    });
    fireEvent.change(document.querySelector('#register-name') as HTMLInputElement, {
      target: { value: 'Nima' },
    });
    fireEvent.change(document.querySelector('#register-age') as HTMLInputElement, {
      target: { value: '30' },
    });
    expect(screen.getByText(ageLabel)).toBeInTheDocument();
    expect(screen.getByText(terms)).toBeInTheDocument();
    submit();
    expect(screen.getByText(warning)).toBeInTheDocument();
  });

  it.each(['fa', 'sv'] as const)('renders the reset form with %s direction and copy', async (lang) => {
    window.history.replaceState({}, '', `/${lang}/auth/reset?token=abc`);
    await renderWithApp(<ResetPasswordView />, { pathname: `/${lang}/auth/reset` });
    expect(
      await screen.findByRole('button', {
        name: lang === 'fa' ? 'ذخیرهٔ رمز تازه' : 'Spara nytt lösenord',
      })
    ).toBeEnabled();
  });

  it('updates the signed-in badge after the verification link succeeds', async () => {
    window.history.replaceState({}, '', '/en/auth/verify?token=valid-token');
    stubMemberBoundary({ user: { ...member, isVerified: false } });
    vi.spyOn(api, 'verifyEmail').mockResolvedValue('success');
    const me = vi.spyOn(api, 'getMe').mockResolvedValue({ ...member, isVerified: true });
    function VerifiedProbe() {
      const app = useApp();
      return <span>{app.currentUser.isVerified ? 'verified' : 'unverified'}</span>;
    }

    await renderWithApp(
      <>
        <VerifyEmailView />
        <VerifiedProbe />
      </>,
      { pathname: '/en/auth/verify' }
    );

    expect(await screen.findByText(/Your email is confirmed/)).toBeInTheDocument();
    await waitFor(() => expect(screen.getByText('verified')).toBeInTheDocument());
    expect(me).toHaveBeenCalled();
  });

  it('renders the RTL success arrow after resetting in Persian', async () => {
    window.history.replaceState({}, '', '/fa/auth/reset?token=abc');
    vi.spyOn(api, 'resetPassword').mockResolvedValue({ success: true });
    await renderWithApp(<ResetPasswordView />, { pathname: '/fa/auth/reset' });
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'ذخیرهٔ رمز تازه' })).toBeEnabled()
    );
    fireEvent.change(screen.getByLabelText('رمز تازه'), { target: { value: 'longenough' } });
    fireEvent.change(screen.getByLabelText('تکرار رمز'), { target: { value: 'longenough' } });
    submit();
    expect(await screen.findByText(/رمز تازه ذخیره شد/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /ورود با رمز تازه/ })).toBeInTheDocument();
  });

  it('validates the reset form and handles invalid, failed and successful tokens', async () => {
    const reset = vi.spyOn(api, 'resetPassword').mockResolvedValue({ success: false });
    const missingToken = await renderWithApp(<ResetPasswordView />, {
      pathname: '/en/auth/reset',
    });
    expect(screen.getByText(/This link is invalid or expired/)).toBeInTheDocument();
    // A tokenless link has no recoverable form; the invalid state is the whole
    // screen, not a permanently disabled submit beside editable fields.
    expect(screen.queryByRole('button', { name: 'Save new password' })).not.toBeInTheDocument();
    expect(document.querySelector('form')).toBeNull();
    expect(api.resetPassword).not.toHaveBeenCalled();
    missingToken.unmount();

    window.history.replaceState({}, '', '/en/auth/reset?token=abc');
    await renderWithApp(<ResetPasswordView />, { pathname: '/en/auth/reset' });
    await waitFor(() => expect(screen.getByRole('button', { name: 'Save new password' })).toBeEnabled());
    fireEvent.change(screen.getByLabelText('New password'), { target: { value: 'short' } });
    submit();
    expect(screen.getByText('Password must be at least 8 characters.')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('New password'), { target: { value: 'longenough' } });
    fireEvent.change(screen.getByLabelText('Confirm password'), {
      target: { value: 'different' },
    });
    submit();
    expect(screen.getByText('The passwords do not match.')).toBeInTheDocument();

    reset.mockResolvedValueOnce({ success: false, message: 'invalid token' });
    fireEvent.change(screen.getByLabelText('Confirm password'), {
      target: { value: 'longenough' },
    });
    submit();
    await waitFor(() =>
      expect(screen.getByText(/This link is invalid or expired/)).toBeInTheDocument()
    );

    reset.mockResolvedValueOnce({ success: false, message: 'server down' });
    submit();
    await waitFor(() =>
      expect(screen.getByText(/Could not save the password/)).toBeInTheDocument()
    );

    reset.mockResolvedValueOnce({ success: false });
    vi.spyOn(api, 'isRateLimited').mockReturnValueOnce(true);
    submit();
    await waitFor(() =>
      expect(
        screen.getByText('Too many requests. Wait a moment, then try again.')
      ).toBeInTheDocument()
    );

    reset.mockResolvedValueOnce({ success: true });
    submit();
    expect(await screen.findByText(/Password saved/)).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: /sign in/i }).length).toBeGreaterThan(0);
  });
});
