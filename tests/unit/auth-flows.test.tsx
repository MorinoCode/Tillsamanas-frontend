import React from 'react';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ForgotPasswordView } from '@/components/auth/ForgotPasswordView';
import { VerifyEmailView } from '@/components/auth/VerifyEmailView';
import { EmailChangeView } from '@/components/auth/EmailChangeView';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { api } from '@/lib/api';
import { renderWithApp, routerMock } from './support/harness';
import { stubGuestBoundary, stubMemberBoundary } from './support/boundaries';

function submit() {
  fireEvent.submit(document.querySelector('form') as HTMLFormElement);
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

describe('ForgotPasswordView', () => {
  beforeEach(() => stubGuestBoundary());
  afterEach(() => window.history.replaceState({}, '', '/'));

  it('validates, loads, and shows the neutral sent state', async () => {
    window.history.replaceState({}, '', '/en/auth/forgot');
    const forgot = vi.spyOn(api, 'forgotPassword').mockResolvedValue(false);
    const view = await renderWithApp(<ForgotPasswordView />, { pathname: '/en/auth/forgot' });

    submit();
    expect(screen.getByText('Please enter your email.')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Email Address'), { target: { value: 'bad' } });
    submit();
    expect(screen.getByText('Invalid email address.')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Email Address'), {
      target: { value: 'sara@example.test' },
    });
    const pending = deferred<boolean>();
    forgot.mockReturnValueOnce(pending.promise);
    submit();
    expect(document.querySelector('button[type="submit"]')).toBeDisabled();
    pending.resolve(true);
    expect(
      await screen.findByText(/If that address has an account, a reset link is on its way/)
    ).toBeInTheDocument();
    expect(forgot).toHaveBeenCalledWith('sara@example.test', 'en');

    view.unmount();
    window.history.replaceState({}, '', '/en/auth/forgot');
    forgot.mockResolvedValueOnce(false);
    await renderWithApp(<ForgotPasswordView />, { pathname: '/en/auth/forgot' });
    fireEvent.change(screen.getByLabelText('Email Address'), {
      target: { value: 'sara@example.test' },
    });
    submit();
    expect(
      await screen.findByText('Could not send the request. Please try again.')
    ).toBeInTheDocument();

    forgot.mockResolvedValueOnce(false);
    vi.spyOn(api, 'isRateLimited').mockReturnValueOnce(true);
    submit();
    expect(
      await screen.findByText('Too many reset requests. Wait a moment, then try again.')
    ).toBeInTheDocument();
  });

  it('renders the Persian and Swedish copy and their back links', async () => {
    const fa = await renderWithApp(<ForgotPasswordView />, { pathname: '/auth/forgot' });
    expect(screen.getByRole('heading', { name: 'بازیابی رمز عبور' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'بازگشت به ورود' })).toHaveAttribute(
      'href',
      '/auth/login'
    );
    fa.unmount();

    await renderWithApp(<ForgotPasswordView />, { pathname: '/sv/auth/forgot' });
    expect(screen.getByRole('heading', { name: 'Återställ lösenordet' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Tillbaka till inloggning' })).toHaveAttribute(
      'href',
      '/sv/auth/login'
    );
  });
});

describe('VerifyEmailView', () => {
  afterEach(() => window.history.replaceState({}, '', '/'));

  it('reports a missing token without calling the API', async () => {
    stubGuestBoundary();
    window.history.replaceState({}, '', '/en/auth/verify');
    const verify = vi.spyOn(api, 'verifyEmail');
    await renderWithApp(<VerifyEmailView />, { pathname: '/en/auth/verify' });
    expect(screen.getByText(/No verification link was found/)).toBeInTheDocument();
    expect(verify).not.toHaveBeenCalled();
    expect(screen.getByRole('link', { name: /sign in/i })).toHaveAttribute(
      'href',
      '/en/auth/login'
    );
  });

  it('drops a verification result that arrives after unmount', async () => {
    stubGuestBoundary();
    window.history.replaceState({}, '', '/en/auth/verify?token=slow');
    let resolveVerify: ((value: 'success' | 'invalid' | 'error') => void) | undefined;
    vi.spyOn(api, 'verifyEmail').mockReturnValue(
      new Promise<'success' | 'invalid' | 'error'>((resolve) => {
        resolveVerify = resolve;
      })
    );
    const view = await renderWithApp(<VerifyEmailView />, { pathname: '/en/auth/verify' });
    view.unmount();
    resolveVerify?.('success');
    await Promise.resolve();
    expect(screen.queryByText(/Your email is confirmed/)).not.toBeInTheDocument();
  });

  it('shows success and invalid results from the token endpoint', async () => {
    stubGuestBoundary();
    window.history.replaceState({}, '', '/en/auth/verify?token=ok');
    vi.spyOn(api, 'verifyEmail').mockResolvedValueOnce('success');
    const success = await renderWithApp(<VerifyEmailView />, { pathname: '/en/auth/verify' });
    expect(await screen.findByText(/Your email is confirmed/)).toBeInTheDocument();
    success.unmount();

    window.history.replaceState({}, '', '/en/auth/verify?token=bad');
    vi.spyOn(api, 'verifyEmail').mockResolvedValueOnce('invalid');
    await renderWithApp(<VerifyEmailView />, { pathname: '/en/auth/verify' });
    expect(await screen.findByText(/This link is invalid or has expired/)).toBeInTheDocument();

    window.history.replaceState({}, '', '/en/auth/verify?token=err');
    vi.spyOn(api, 'verifyEmail').mockResolvedValueOnce('error');
    await renderWithApp(<VerifyEmailView />, { pathname: '/en/auth/verify' });
    expect(await screen.findByText(/Could not reach the server/)).toBeInTheDocument();
  });

  it('links verified members to events and supports Swedish', async () => {
    stubMemberBoundary();
    window.history.replaceState({}, '', '/sv/auth/verify?token=ok');
    vi.spyOn(api, 'verifyEmail').mockResolvedValue('success');
    await renderWithApp(<VerifyEmailView />, { pathname: '/sv/auth/verify' });
    expect(await screen.findByRole('link', { name: /Se evenemang/ })).toHaveAttribute(
      'href',
      '/sv/events'
    );
    expect(screen.getByRole('heading', { name: 'Bekräfta e-post' })).toBeInTheDocument();
  });
});

describe('EmailChangeView', () => {
  afterEach(() => window.history.replaceState({}, '', '/'));

  it('reports a missing token and pending/changed/invalid outcomes', async () => {
    stubGuestBoundary();
    window.history.replaceState({}, '', '/en/auth/email-change');
    const first = await renderWithApp(<EmailChangeView />, { pathname: '/en/auth/email-change' });
    expect(screen.getByText(/This link is invalid, expired/)).toBeInTheDocument();
    first.unmount();

    window.history.replaceState({}, '', '/en/auth/email-change?token=one');
    const confirm = vi.spyOn(api, 'confirmEmailChange').mockResolvedValueOnce('pending');
    const pending = await renderWithApp(<EmailChangeView />, {
      pathname: '/en/auth/email-change',
    });
    expect(await screen.findByText(/One side is confirmed/)).toBeInTheDocument();
    pending.unmount();

    window.history.replaceState({}, '', '/en/auth/email-change?token=two');
    confirm.mockResolvedValueOnce('changed');
    const changed = await renderWithApp(<EmailChangeView />, {
      pathname: '/en/auth/email-change',
    });
    expect(await screen.findByText(/The account email changed/)).toBeInTheDocument();
    changed.unmount();

    window.history.replaceState({}, '', '/en/auth/email-change?token=three');
    confirm.mockResolvedValueOnce('invalid');
    await renderWithApp(<EmailChangeView />, { pathname: '/en/auth/email-change' });
    expect(await screen.findByText(/This link is invalid, expired/)).toBeInTheDocument();

    window.history.replaceState({}, '', '/en/auth/email-change?token=err');
    confirm.mockResolvedValueOnce('error');
    await renderWithApp(<EmailChangeView />, { pathname: '/en/auth/email-change' });
    expect(await screen.findByText(/Could not reach the server/)).toBeInTheDocument();
  });

  it('does not update state after unmounting while the confirmation is pending', async () => {
    stubGuestBoundary();
    window.history.replaceState({}, '', '/en/auth/email-change?token=slow');
    const pending = deferred<'changed'>();
    vi.spyOn(api, 'confirmEmailChange').mockReturnValueOnce(pending.promise);
    const view = await renderWithApp(<EmailChangeView />, {
      pathname: '/en/auth/email-change',
    });
    view.unmount();
    pending.resolve('changed');
    await Promise.resolve();
  });

  it('renders the Persian checking state and back link', async () => {
    stubGuestBoundary();
    window.history.replaceState({}, '', '/auth/email-change?token=slow');
    const pending = deferred<'pending'>();
    vi.spyOn(api, 'confirmEmailChange').mockReturnValue(pending.promise);
    await renderWithApp(<EmailChangeView />, { pathname: '/auth/email-change' });
    expect(screen.getByText('در حال بررسی لینک…')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /ورود به حساب/ })).toHaveAttribute(
      'href',
      '/auth/login'
    );
  });
});

describe('ProtectedRoute', () => {
  afterEach(() => window.history.replaceState({}, '', '/'));

  it('shows checking while auth loads, then redirects a guest to the localized login', async () => {
    stubGuestBoundary();
    const auth = deferred<null>();
    vi.mocked(api.initAuth).mockReturnValueOnce(auth.promise);
    routerMock.replace.mockClear();

    await renderWithApp(
      <ProtectedRoute>
        <p>Private area</p>
      </ProtectedRoute>,
      { pathname: '/sv/nearby' }
    );
    expect(screen.getByText('Kontrollerar inloggning...')).toBeInTheDocument();

    auth.resolve(null);
    await waitFor(() =>
      expect(routerMock.replace).toHaveBeenCalledWith(
        '/sv/auth/login?redirect=%2Fsv%2Fnearby'
      )
    );
    expect(screen.getByRole('heading', { name: 'Inloggning krävs' })).toBeInTheDocument();
    expect(screen.queryByText('Private area')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Logga in/ }));
    expect(await screen.findByRole('dialog', { name: /Logga in/ })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Stäng' }));

    fireEvent.click(screen.getByRole('button', { name: /Skapa konto/ }));
    expect(await screen.findByRole('dialog', { name: /Skapa konto/ })).toBeInTheDocument();
  });

  it('keeps the current query and hash in the login redirect', async () => {
    stubGuestBoundary();
    window.history.replaceState({}, '', '/en/nearby?tab=requests#list');
    routerMock.replace.mockClear();
    await renderWithApp(
      <ProtectedRoute>
        <p>Private area</p>
      </ProtectedRoute>,
      { pathname: '/en/nearby' }
    );
    await waitFor(() =>
      expect(routerMock.replace).toHaveBeenCalledWith(
        '/en/auth/login?redirect=%2Fen%2Fnearby%3Ftab%3Drequests%23list'
      )
    );
  });

  it('renders children for a signed-in member without redirecting', async () => {
    stubMemberBoundary();
    routerMock.replace.mockClear();
    await renderWithApp(
      <ProtectedRoute>
        <p>Private area</p>
      </ProtectedRoute>,
      { pathname: '/en/profile' }
    );
    expect(await screen.findByText('Private area')).toBeInTheDocument();
    expect(routerMock.replace).not.toHaveBeenCalled();
  });
});
