import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { AuthModal } from '@/components/app/modals/AuthModal';
import { api } from '@/lib/api';
import { COMMUNITY_GUIDELINES_VERSION } from '@/lib/guidelines';
import { member } from './support/harness';

function renderModal(overrides: Partial<React.ComponentProps<typeof AuthModal>> = {}) {
  const onClose = vi.fn();
  const onSuccess = vi.fn();
  const view = render(
    <AuthModal
      isOpen
      onClose={onClose}
      onSuccess={onSuccess}
      lang="en"
      initialMode="login"
      {...overrides}
    />
  );
  return { ...view, onClose, onSuccess };
}

function submit() {
  fireEvent.click(document.querySelector('button[type="submit"]') as HTMLButtonElement);
}

describe('AuthModal', () => {
  it('validates login fields and reports invalid credentials', async () => {
    vi.spyOn(api, 'login').mockResolvedValue(null);
    const { onSuccess } = renderModal();

    submit();
    expect(screen.getByRole('alert')).toHaveTextContent('Please enter your email address');

    fireEvent.change(screen.getByLabelText('Email Address'), { target: { value: 'sara@example.test' } });
    submit();
    expect(screen.getByRole('alert')).toHaveTextContent('Please enter your password');

    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'secret123' } });
    submit();
    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent('Invalid email or password')
    );
    expect(onSuccess).not.toHaveBeenCalled();
  });

  it('maps suspended, rate-limited and duplicate-email failures', async () => {
    vi.spyOn(api, 'login').mockResolvedValue(null);
    vi.spyOn(api, 'register').mockResolvedValue(null);
    const transport = vi.spyOn(api, 'getAuthTransportError').mockReturnValue('API mismatch');
    const failure = vi.spyOn(api, 'getAuthError');

    const login = renderModal();
    fireEvent.change(screen.getByLabelText('Email Address'), { target: { value: 'sara@example.test' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'secret123' } });
    submit();
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('API mismatch'));

    transport.mockReturnValue(null);
    failure.mockReturnValue({ status: 0, code: 'network', message: '' });
    submit();
    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent(
        'Could not reach the server. Check your connection and try again.'
      )
    );

    failure.mockReturnValue({ status: 403, code: 'ACCOUNT_SUSPENDED', message: '' });
    submit();
    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent(
        'This account is suspended. Check the account email for a review link.'
      )
    );

    failure.mockReturnValue({ status: 429, code: 'RATE_LIMITED', message: '' });
    submit();
    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent(
        'Too many attempts. Try again in a moment.'
      )
    );
    login.unmount();

    renderModal({ initialMode: 'register' });
    fireEvent.change(screen.getByLabelText('Email Address'), { target: { value: 'new@example.test' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'longenough' } });
    fireEvent.change(screen.getByLabelText('Full Name'), { target: { value: 'Niloofar' } });
    fireEvent.change(screen.getByLabelText('Age'), { target: { value: '32' } });
    fireEvent.click(screen.getByRole('checkbox'));
    failure.mockReturnValue({ status: 409, code: 'EMAIL_TAKEN', message: '' });
    submit();
    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent(
        'An account with this email already exists. Sign in instead.'
      )
    );
  });

  it('signs in and hands the session to the provider', async () => {
    vi.spyOn(api, 'login').mockResolvedValue({ user: member, token: 'access-token' });
    const { onClose, onSuccess } = renderModal();

    fireEvent.change(screen.getByLabelText('Email Address'), { target: { value: ' sara@example.test ' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'secret123' } });
    submit();

    await waitFor(() => expect(onSuccess).toHaveBeenCalledWith(member, 'access-token'));
    expect(api.login).toHaveBeenCalledWith(
      {
        email: 'sara@example.test',
        password: 'secret123',
      },
      expect.objectContaining({
        signal: expect.any(AbortSignal),
        isCurrent: expect.any(Function),
      })
    );
    expect(onClose).toHaveBeenCalled();
  });

  it('validates every registration field before calling the API', async () => {
    const register = vi.spyOn(api, 'register').mockResolvedValue(null);
    renderModal({ initialMode: 'register' });

    const submitRegister = () => submit();

    submitRegister();
    expect(screen.getByRole('alert')).toHaveTextContent('Please enter your email address');

    fireEvent.change(screen.getByLabelText('Email Address'), { target: { value: 'not-an-email' } });
    submitRegister();
    expect(screen.getByRole('alert')).toHaveTextContent('Invalid email address');

    fireEvent.change(screen.getByLabelText('Email Address'), { target: { value: 'new@example.test' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'short' } });
    submitRegister();
    expect(screen.getByRole('alert')).toHaveTextContent('Password must be at least 8 characters');

    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'longenough' } });
    submitRegister();
    expect(screen.getByRole('alert')).toHaveTextContent('Please enter your name');

    fireEvent.change(screen.getByLabelText('Full Name'), { target: { value: 'A' } });
    submitRegister();
    expect(screen.getByRole('alert')).toHaveTextContent('Name must be at least 2 characters.');

    fireEvent.change(screen.getByLabelText('Full Name'), { target: { value: 'Niloofar' } });
    fireEvent.change(screen.getByLabelText('Age'), { target: { value: '15' } });
    submitRegister();
    expect(screen.getByRole('alert')).toHaveTextContent('Age must be between 16 and 99.');

    fireEvent.change(screen.getByLabelText('Age'), { target: { value: '32' } });
    submitRegister();
    expect(screen.getByRole('alert')).toHaveTextContent(
      'You must accept the community guidelines.'
    );
    expect(register).not.toHaveBeenCalled();
  });

  it('registers a new member and surfaces an API failure', async () => {
    const register = vi.spyOn(api, 'register').mockResolvedValue(null);
    const { onSuccess } = renderModal({ initialMode: 'register' });

    fireEvent.change(screen.getByLabelText('Email Address'), { target: { value: 'new@example.test' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'longenough' } });
    fireEvent.change(screen.getByLabelText('Full Name'), { target: { value: 'Niloofar' } });
    fireEvent.change(screen.getByLabelText('Age'), { target: { value: '32' } });
    fireEvent.click(screen.getByRole('checkbox'));
    submit();
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('Failed to create account'));

    register.mockResolvedValue({
      user: { ...member, id: 'u2' },
      token: 'new-token',
      isNewUser: true,
      emailVerificationSent: true,
    });
    submit();
    await waitFor(() =>
      expect(onSuccess).toHaveBeenCalledWith({ ...member, id: 'u2' }, 'new-token', true)
    );
    expect(register).toHaveBeenCalledWith(
      {
        email: 'new@example.test',
        password: 'longenough',
        name: 'Niloofar',
        age: 32,
        lang: 'en',
        acceptGuidelines: true,
        guidelinesVersion: COMMUNITY_GUIDELINES_VERSION,
      },
      expect.objectContaining({
        signal: expect.any(AbortSignal),
        isCurrent: expect.any(Function),
      })
    );
  });

  it('ignores a second submit while the first login is pending', async () => {
    let resolveLogin: ((value: { user: typeof member; token: string }) => void) | undefined;
    const login = vi.spyOn(api, 'login').mockReturnValue(
      new Promise((resolve) => (resolveLogin = resolve))
    );
    renderModal();
    fireEvent.change(screen.getByLabelText('Email Address'), {
      target: { value: 'sara@example.test' },
    });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'secret123' } });
    submit();
    expect(document.querySelector('button[type="submit"]')).toBeDisabled();
    fireEvent.submit(document.querySelector('form') as HTMLFormElement);
    expect(login).toHaveBeenCalledTimes(1);
    resolveLogin?.({ user: member, token: 'token' });
    await waitFor(() => expect(login).toHaveBeenCalledTimes(1));
  });

  it.each(['fa', 'sv'] as const)('renders the auth copy in %s', (lang) => {
    const view = renderModal({ lang });
    expect(
      screen.getByRole('heading', { name: lang === 'fa' ? 'ورود' : 'Logga in' })
    ).toBeInTheDocument();
    expect(
      screen.getByLabelText(lang === 'fa' ? 'پست الکترونیک' : 'E-postadress')
    ).toBeInTheDocument();
    view.unmount();
    renderModal({ lang, initialMode: 'register' });
    expect(
      screen.getByRole('heading', { name: lang === 'fa' ? 'ثبت‌نام' : 'Skapa konto' })
    ).toBeInTheDocument();
    expect(
      screen.getByLabelText(lang === 'fa' ? 'نام و نام‌خانوادگی' : 'För- och efternamn')
    ).toBeInTheDocument();
  });

  it.each(['fa', 'sv'] as const)('validates every %s field and reports both API failures', async (lang) => {
    const register = vi.spyOn(api, 'register').mockResolvedValue(null);
    const login = vi.spyOn(api, 'login').mockResolvedValue(null);
    renderModal({ lang, initialMode: 'register' });
    const emailLabel = lang === 'fa' ? 'پست الکترونیک' : 'E-postadress';
    const passwordLabel = lang === 'fa' ? 'رمز عبور' : 'Lösenord';
    const nameLabel = lang === 'fa' ? 'نام و نام‌خانوادگی' : 'För- och efternamn';
    const ageLabel = lang === 'fa' ? 'سن' : 'Ålder';
    const submitButton = () =>
      fireEvent.click(document.querySelector('button[type="submit"]') as HTMLButtonElement);

    submitButton();
    expect(screen.getByRole('alert')).toHaveTextContent(
      lang === 'fa'
        ? 'لطفاً پست الکترونیک خود را وارد کنید'
        : lang === 'sv'
          ? 'Ange din e-postadress.'
          : 'Please enter your email address'
    );

    fireEvent.change(screen.getByLabelText(emailLabel), { target: { value: 'bad' } });
    submitButton();
    expect(screen.getByRole('alert')).toHaveTextContent(
      lang === 'fa'
        ? 'آدرس ایمیل معتبر نیست'
        : lang === 'sv'
          ? 'Ogiltig e-postadress.'
          : 'Invalid email address'
    );

    fireEvent.change(screen.getByLabelText(emailLabel), {
      target: { value: 'new@example.test' },
    });
    fireEvent.change(screen.getByLabelText(passwordLabel), { target: { value: 'short' } });
    submitButton();
    expect(screen.getByRole('alert')).toHaveTextContent(
      lang === 'fa'
        ? 'رمز عبور باید حداقل ۸ کاراکتر باشد'
        : lang === 'sv'
          ? 'Lösenordet måste vara minst 8 tecken.'
          : 'Password must be at least 8 characters'
    );

    fireEvent.change(screen.getByLabelText(passwordLabel), { target: { value: 'longenough' } });
    submitButton();
    expect(screen.getByRole('alert')).toHaveTextContent(
      lang === 'fa'
        ? 'لطفاً نام خود را وارد کنید'
        : lang === 'sv'
          ? 'Ange ditt namn.'
          : 'Please enter your name'
    );

    fireEvent.change(screen.getByLabelText(nameLabel), { target: { value: 'Niloofar' } });
    fireEvent.change(screen.getByLabelText(ageLabel), { target: { value: '15' } });
    submitButton();
    expect(screen.getByRole('alert')).toHaveTextContent(
      lang === 'fa' ? 'سن باید بین ۱۶ تا ۹۹ سال باشد.' : 'Åldern måste vara mellan 16 och 99.'
    );

    fireEvent.change(screen.getByLabelText(ageLabel), { target: { value: '32' } });
    submitButton();
    expect(screen.getByRole('alert')).toHaveTextContent(
      lang === 'fa' ? 'برای ساخت حساب، قواعد جامعه را بپذیرید.' : 'Du måste godkänna gemenskapsreglerna.'
    );

    fireEvent.click(screen.getByRole('checkbox'));
    submitButton();
    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent(
        lang === 'fa'
          ? 'خطا در ایجاد حساب کاربری'
          : lang === 'sv'
            ? 'Det gick inte att skapa kontot.'
            : 'Failed to create account'
      )
    );
    expect(register).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getAllByRole('button', { name: lang === 'fa' ? 'ورود' : 'Logga in' })[0]);
    fireEvent.change(screen.getByLabelText(emailLabel), { target: { value: '' } });
    submitButton();
    expect(screen.getByRole('alert')).toHaveTextContent(
      lang === 'fa'
        ? 'لطفاً پست الکترونیک خود را وارد کنید'
        : lang === 'sv'
          ? 'Ange din e-postadress.'
          : 'Please enter your email address'
    );

    fireEvent.change(screen.getByLabelText(emailLabel), {
      target: { value: 'sara@example.test' },
    });
    fireEvent.change(screen.getByLabelText(passwordLabel), { target: { value: '' } });
    submitButton();
    expect(screen.getByRole('alert')).toHaveTextContent(
      lang === 'fa'
        ? 'لطفاً رمز عبور خود را وارد کنید'
        : lang === 'sv'
          ? 'Ange ditt lösenord.'
          : 'Please enter your password'
    );

    fireEvent.change(screen.getByLabelText(passwordLabel), { target: { value: 'secret123' } });
    submitButton();
    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent(
        lang === 'fa'
          ? 'ایمیل یا رمز عبور نادرست است'
          : lang === 'sv'
            ? 'Fel e-postadress eller lösenord.'
            : 'Invalid email or password'
      )
    );
    expect(login).toHaveBeenCalledTimes(1);
  });

  it('asks for a reload when the guidelines changed during registration', async () => {
    vi.spyOn(api, 'register').mockResolvedValue(null);
    vi.spyOn(api, 'getAuthTransportError').mockReturnValue(null);
    vi.spyOn(api, 'getAuthError').mockReturnValue({
      status: 409,
      code: 'GUIDELINES_OUTDATED',
      message: 'changed',
    });
    renderModal({ initialMode: 'register' });
    fireEvent.change(screen.getByLabelText('Email Address'), { target: { value: 'new@example.test' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'longenough' } });
    fireEvent.change(screen.getByLabelText('Full Name'), { target: { value: 'Niloofar' } });
    fireEvent.change(screen.getByLabelText('Age'), { target: { value: '32' } });
    fireEvent.click(screen.getByRole('checkbox'));
    submit();
    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent(
        'The community guidelines changed. Reload the page and read the current version.'
      )
    );
  });

  it('switches modes, clears errors, and closes from its buttons', () => {
    const { onClose } = renderModal();
    fireEvent.click(screen.getByRole('button', { name: 'Create Account' }));
    expect(screen.getByRole('heading', { name: 'Create Account' })).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole('button', { name: 'Sign In' })[0]);
    expect(screen.getByRole('heading', { name: 'Sign In' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(onClose).toHaveBeenCalled();
  });
});
