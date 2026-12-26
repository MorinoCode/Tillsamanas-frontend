import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { AuthModal } from '@/components/app/modals/AuthModal';
import { LoginView } from '@/components/auth/LoginView';
import { api } from '@/lib/api';
import { member, renderWithApp } from './support/harness';
import { stubGuestBoundary } from './support/boundaries';

type RequestGuard = { signal: AbortSignal; isCurrent: () => boolean };

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

function renderModal(overrides: Partial<React.ComponentProps<typeof AuthModal>> = {}) {
  const onClose = vi.fn();
  const onSuccess = vi.fn();
  const view = renderAuthModal({ onClose, onSuccess, ...overrides });
  return { ...view, onClose, onSuccess };
}

function renderAuthModal(
  props: Partial<React.ComponentProps<typeof AuthModal>> & {
    onClose: () => void;
    onSuccess: (user: typeof member, token: string, isNewUser?: boolean) => void;
  }
) {
  const element = (open: boolean, extra: typeof props = props) => (
    <AuthModal isOpen={open} lang="en" initialMode="login" {...extra} />
  );
  const utils = render(element(true));
  return {
    ...utils,
    setOpen: (open: boolean) => utils.rerender(element(open)),
  };
}

function fillLogin() {
  fireEvent.change(screen.getByLabelText('Email Address'), {
    target: { value: 'sara@example.test' },
  });
  fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'secret123' } });
  fireEvent.click(document.querySelector('button[type="submit"]') as HTMLButtonElement);
}

function fillRegister() {
  fireEvent.change(screen.getByLabelText('Email Address'), {
    target: { value: 'new@example.test' },
  });
  fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'longenough' } });
  fireEvent.change(screen.getByLabelText('Full Name'), { target: { value: 'Nima' } });
  fireEvent.change(screen.getByLabelText('Age'), { target: { value: '30' } });
  fireEvent.click(screen.getByRole('checkbox'));
  fireEvent.click(document.querySelector('button[type="submit"]') as HTMLButtonElement);
}

describe('late auth attempts', () => {
  it('ignores a login response after the dialog was closed and aborts the request', async () => {
    const pending = deferred<{ user: typeof member; token: string }>();
    const login = vi.spyOn(api, 'login').mockReturnValue(pending.promise);
    const { onSuccess, onClose, setOpen } = renderModal();
    fillLogin();
    const guard = login.mock.calls[0]![1] as RequestGuard;
    expect(guard.isCurrent()).toBe(true);

    act(() => setOpen(false));
    expect(guard.signal.aborted).toBe(true);
    expect(guard.isCurrent()).toBe(false);
    await act(async () => {
      pending.resolve({ user: member, token: 'late-token' });
    });
    expect(onSuccess).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('ignores a registration response after switching to the login form', async () => {
    const pending = deferred<{
      user: typeof member;
      token: string;
      isNewUser: boolean;
      emailVerificationSent: boolean;
    }>();
    const register = vi.spyOn(api, 'register').mockReturnValue(pending.promise);
    const { onSuccess, onClose } = renderModal({ initialMode: 'register' });
    fillRegister();
    const guard = register.mock.calls[0]![1] as RequestGuard;

    fireEvent.click(screen.getAllByRole('button', { name: 'Sign In' })[0]!);
    expect(guard.signal.aborted).toBe(true);
    expect(guard.isCurrent()).toBe(false);
    expect(document.querySelector('button[type="submit"]')).toBeEnabled();
    await act(async () => {
      pending.resolve({
        user: member,
        token: 'late-token',
        isNewUser: false,
        emailVerificationSent: false,
      });
    });
    expect(onSuccess).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('ignores a late login response after the login page unmounts', async () => {
    stubGuestBoundary();
    const pending = deferred<{ user: typeof member; token: string }>();
    const login = vi.spyOn(api, 'login').mockReturnValue(pending.promise);
    window.history.replaceState({}, '', '/en/auth/login');
    const view = await renderWithApp(<LoginView />, { pathname: '/en/auth/login' });
    fillLogin();
    const guard = login.mock.calls[0]![1] as RequestGuard;
    view.unmount();
    expect(guard.signal.aborted).toBe(true);
    await act(async () => {
      pending.resolve({ user: member, token: 'late-token' });
    });
    expect(guard.isCurrent()).toBe(false);
  });

  it('uses a fresh guard for a retry after a cancelled attempt', async () => {
    const first = deferred<null>();
    const login = vi
      .spyOn(api, 'login')
      .mockReturnValueOnce(first.promise)
      .mockResolvedValueOnce({ user: member, token: 'fresh-token' });
    const { onSuccess } = renderModal();
    fillLogin();
    const firstGuard = login.mock.calls[0]![1] as RequestGuard;
    act(() => {
      fireEvent.click(screen.getAllByRole('button', { name: 'Create Account' })[0]!);
      fireEvent.click(screen.getAllByRole('button', { name: 'Sign In' })[0]!);
    });
    expect(firstGuard.signal.aborted).toBe(true);
    await act(async () => {
      first.resolve(null);
    });
    fillLogin();
    await waitFor(() => expect(onSuccess).toHaveBeenCalledWith(member, 'fresh-token'));
    expect(onSuccess).toHaveBeenCalledTimes(1);
    const secondGuard = login.mock.calls[1]![1] as RequestGuard;
    expect(secondGuard).not.toBe(firstGuard);
    expect(secondGuard.isCurrent()).toBe(true);
  });
});
