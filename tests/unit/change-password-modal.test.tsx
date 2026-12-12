import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ChangePasswordModal } from '@/components/app/modals/ChangePasswordModal';
import { api } from '@/lib/api';
import type {
  ChangePasswordFailureCode,
  ChangePasswordResult,
} from '@/lib/api-client/auth';
import { DICTIONARY, type Language } from '@/lib/i18n';

const CURRENT = 'Playwright-pass1!';
const NEW = 'A-new-password-2!';

function renderModal(lang: Language = 'en') {
  const onClose = vi.fn();
  const view = render(
    <ChangePasswordModal open lang={lang} onClose={onClose} />
  );
  return { ...view, onClose };
}

function fill(current: string, next: string, confirm = next) {
  fireEvent.change(screen.getByLabelText('Current password'), {
    target: { value: current },
  });
  fireEvent.change(screen.getByLabelText('New password'), {
    target: { value: next },
  });
  fireEvent.change(screen.getByLabelText('Repeat new password'), {
    target: { value: confirm },
  });
}

function submit() {
  fireEvent.click(screen.getByRole('button', { name: 'Save new password' }));
}

describe('ChangePasswordModal', () => {
  it('validates every field locally before the API call and focuses the error', () => {
    const change = vi.spyOn(api, 'changePassword');
    renderModal();

    submit();
    expect(screen.getByRole('alert')).toHaveTextContent('Enter your current password.');
    expect(screen.getByLabelText('Current password')).toHaveFocus();

    fireEvent.change(screen.getByLabelText('Current password'), {
      target: { value: CURRENT },
    });
    submit();
    expect(screen.getByRole('alert')).toHaveTextContent('Enter a new password.');
    expect(screen.getByLabelText('New password')).toHaveFocus();

    fireEvent.change(screen.getByLabelText('New password'), {
      target: { value: 'short' },
    });
    submit();
    expect(screen.getByRole('alert')).toHaveTextContent(
      'The new password must be at least 8 characters.'
    );

    fireEvent.change(screen.getByLabelText('New password'), {
      target: { value: CURRENT },
    });
    submit();
    expect(screen.getByRole('alert')).toHaveTextContent(
      'The new password must be different from the current one.'
    );

    fireEvent.change(screen.getByLabelText('New password'), {
      target: { value: NEW },
    });
    submit();
    expect(screen.getByRole('alert')).toHaveTextContent('Repeat the new password.');
    expect(screen.getByLabelText('Repeat new password')).toHaveFocus();

    fireEvent.change(screen.getByLabelText('Repeat new password'), {
      target: { value: 'different-password' },
    });
    submit();
    expect(screen.getByRole('alert')).toHaveTextContent(
      'The repeated password does not match the new one.'
    );
    expect(screen.getByLabelText('New password')).toHaveAttribute(
      'aria-describedby',
      'change-password-hint'
    );
    expect(screen.getByLabelText('Repeat new password')).toHaveAttribute(
      'aria-describedby',
      'change-password-error'
    );
    expect(change).not.toHaveBeenCalled();
  });

  it('clears a rejected field error as soon as the member edits', () => {
    renderModal();
    submit();
    expect(screen.getByRole('alert')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Current password'), {
      target: { value: 'x' },
    });
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Current password')).not.toHaveAttribute(
      'aria-invalid'
    );
  });

  it.each<[Exclude<ChangePasswordFailureCode, 'wrong_password'>, string]>([
    ['invalid_password', 'The new password is not valid.'],
    ['rate_limited', 'Too many password change attempts. Try again later.'],
    ['unavailable', 'Could not change the password. Try again.'],
  ])('shows the localized %s refusal and keeps the fields', async (code, message) => {
    vi.spyOn(api, 'changePassword').mockResolvedValue({ success: false, code });
    renderModal();

    fill(CURRENT, NEW);
    submit();

    expect(await screen.findByRole('alert')).toHaveTextContent(message);
    expect(screen.getByLabelText('Current password')).toHaveValue(CURRENT);
    expect(screen.getByLabelText('New password')).toHaveValue(NEW);
    expect(screen.getByLabelText('Repeat new password')).toHaveValue(NEW);
  });

  it('focuses the current-password field when the API rejects the current password', async () => {
    vi.spyOn(api, 'changePassword').mockResolvedValue({
      success: false,
      code: 'wrong_password',
    });
    renderModal();

    fill(CURRENT, NEW);
    submit();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'That current password is not correct.'
    );
    expect(screen.getByLabelText('Current password')).toHaveFocus();
    expect(screen.getByLabelText('Current password')).toHaveAttribute(
      'aria-describedby',
      'change-password-error'
    );
    expect(screen.getByLabelText('New password')).toHaveAttribute(
      'aria-describedby',
      'change-password-hint'
    );
  });

  it('shows one success status, keeps the session, and focuses Done', async () => {
    const change = vi
      .spyOn(api, 'changePassword')
      .mockResolvedValue({ success: true });
    const { onClose } = renderModal();

    fill(CURRENT, NEW);
    submit();

    const status = await screen.findByRole('status');
    expect(status).toHaveTextContent('Password changed');
    expect(status).toHaveTextContent('Other devices were signed out.');
    expect(change).toHaveBeenCalledWith(CURRENT, NEW);
    expect(screen.getByRole('button', { name: 'Done' })).toHaveFocus();

    fireEvent.click(screen.getByRole('button', { name: 'Done' }));
    expect(onClose).toHaveBeenCalled();
  });

  it('keeps submit busy until the request settles', async () => {
    let resolve!: (result: ChangePasswordResult) => void;
    vi.spyOn(api, 'changePassword').mockReturnValue(
      new Promise((done) => {
        resolve = done;
      })
    );
    renderModal();

    fill(CURRENT, NEW);
    submit();

    const busy = screen.getByRole('button', { name: 'Saving…' });
    expect(busy).toBeDisabled();
    expect(busy).toHaveAttribute('aria-busy', 'true');

    await act(async () => {
      resolve({ success: true });
    });
    expect(screen.getByRole('status')).toHaveTextContent('Password changed');
  });

  it('ignores a result that settles after the dialog was closed and reopened', async () => {
    let resolve!: (result: ChangePasswordResult) => void;
    vi.spyOn(api, 'changePassword').mockReturnValue(
      new Promise((done) => {
        resolve = done;
      })
    );
    const { rerender, onClose } = renderModal();

    fill(CURRENT, NEW);
    submit();
    rerender(<ChangePasswordModal open={false} lang="en" onClose={onClose} />);
    rerender(<ChangePasswordModal open lang="en" onClose={onClose} />);
    expect(screen.getByLabelText('Current password')).toHaveValue('');

    await act(async () => {
      resolve({ success: true });
    });

    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Current password')).toHaveValue('');
  });

  it.each<Language>(['fa', 'sv', 'en'])(
    'renders the %s form with accessible labels and autocomplete',
    (lang) => {
      renderModal(lang);
      const copy = DICTIONARY[lang].changePassword;
      const dialog = screen.getByRole('dialog', { name: copy.title });

      expect(dialog).toBeInTheDocument();
      expect(screen.getByText(copy.description)).toBeInTheDocument();
      expect(screen.getByLabelText(copy.currentLabel)).toHaveAttribute(
        'autocomplete',
        'current-password'
      );
      expect(screen.getByLabelText(copy.currentLabel)).toBeRequired();
      expect(screen.getByLabelText(copy.newLabel)).toHaveAttribute(
        'autocomplete',
        'new-password'
      );
      expect(screen.getByLabelText(copy.newLabel)).toBeRequired();
      expect(screen.getByLabelText(copy.confirmLabel)).toHaveAttribute(
        'autocomplete',
        'new-password'
      );
      expect(screen.getByLabelText(copy.confirmLabel)).toBeRequired();
      expect(screen.getByRole('button', { name: copy.cancel })).toBeInTheDocument();
    }
  );
});
