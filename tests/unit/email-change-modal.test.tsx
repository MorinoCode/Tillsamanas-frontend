import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { EmailChangeModal } from '@/components/app/modals/EmailChangeModal';
import { api } from '@/lib/api';
import type {
  EmailChangeFailureCode,
  EmailChangeRequestResult,
} from '@/lib/api-client/auth';
import { DICTIONARY, type Language } from '@/lib/i18n';

const CURRENT_EMAIL = 'sara@example.test';

function renderModal(lang: Language = 'en') {
  const onClose = vi.fn();
  const view = render(
    <EmailChangeModal
      open
      currentEmail={CURRENT_EMAIL}
      lang={lang}
      onClose={onClose}
    />
  );
  return { ...view, onClose };
}

function fillForm(email: string, password: string) {
  fireEvent.change(screen.getByLabelText('New email address'), {
    target: { value: email },
  });
  fireEvent.change(screen.getByLabelText('Current password'), {
    target: { value: password },
  });
}

function submit() {
  fireEvent.click(screen.getByRole('button', { name: 'Send confirmation links' }));
}

describe('EmailChangeModal', () => {
  it('validates the address and password locally before the API call', () => {
    const request = vi.spyOn(api, 'requestEmailChange');
    renderModal();

    submit();
    expect(screen.getByRole('alert')).toHaveTextContent('Enter a valid email address.');

    fillForm('not-an-email', 'secret');
    submit();
    expect(screen.getByRole('alert')).toHaveTextContent('Enter a valid email address.');
    expect(screen.getByLabelText('New email address')).toHaveAttribute(
      'aria-invalid',
      'true'
    );

    fillForm(CURRENT_EMAIL.toUpperCase(), 'secret');
    submit();
    expect(screen.getByRole('alert')).toHaveTextContent(
      'This is already your email address.'
    );

    fillForm('new@example.test', '');
    submit();
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Enter your current password.'
    );
    expect(screen.getByLabelText('Current password')).toHaveAttribute(
      'aria-invalid',
      'true'
    );

    expect(request).not.toHaveBeenCalled();
  });

  it('clears a rejected field error as soon as the field changes', () => {
    renderModal();
    submit();
    expect(screen.getByRole('alert')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('New email address'), {
      target: { value: 'new@example.test' },
    });
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByLabelText('New email address')).toHaveAttribute(
      'aria-invalid',
      'false'
    );
  });

  it.each<[EmailChangeFailureCode, string]>([
    ['wrong_password', 'That current password is not correct.'],
    ['rate_limited', 'Too many email change attempts. Try again later.'],
    ['unavailable', 'Could not send the confirmation links. Try again.'],
    ['invalid_email', 'Enter a valid email address.'],
  ])('shows the localized %s refusal and keeps the fields', async (code, message) => {
    vi.spyOn(api, 'requestEmailChange').mockResolvedValue({ success: false, code });
    renderModal();

    fillForm('new@example.test', 'secret');
    submit();

    expect(await screen.findByRole('alert')).toHaveTextContent(message);
    expect(screen.getByLabelText('New email address')).toHaveValue(
      'new@example.test'
    );
    expect(screen.getByLabelText('Current password')).toHaveValue('secret');
  });

  it('trims and lowercases the address, then waits for both confirmations', async () => {
    const request = vi
      .spyOn(api, 'requestEmailChange')
      .mockResolvedValue({ success: true });
    const { onClose } = renderModal('fa');
    const copy = DICTIONARY.fa.emailChange;

    fireEvent.change(screen.getByLabelText(copy.newLabel), {
      target: { value: ' NEW@Example.test ' },
    });
    fireEvent.change(screen.getByLabelText(copy.passwordLabel), {
      target: { value: 'secret' },
    });
    fireEvent.click(screen.getByRole('button', { name: copy.submit }));

    expect(await screen.findByRole('status')).toHaveTextContent(copy.pendingTitle);
    expect(screen.getByRole('status')).toHaveTextContent(copy.pendingBody);
    expect(request).toHaveBeenCalledWith('new@example.test', 'secret', 'fa');
    expect(
      screen.queryByRole('button', { name: copy.submit })
    ).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: copy.done }));
    expect(onClose).toHaveBeenCalled();
  });

  it('keeps the submit control busy until the request settles', async () => {
    let resolve!: (result: EmailChangeRequestResult) => void;
    vi.spyOn(api, 'requestEmailChange').mockReturnValue(
      new Promise((done) => {
        resolve = done;
      })
    );
    renderModal();

    fillForm('new@example.test', 'secret');
    submit();

    const busy = screen.getByRole('button', { name: 'Sending links...' });
    expect(busy).toBeDisabled();
    expect(busy).toHaveAttribute('aria-busy', 'true');

    await act(async () => {
      resolve({ success: true });
    });
    expect(screen.getByRole('status')).toHaveTextContent('Check both inboxes');
  });

  it('ignores a request that settles after the form was reopened', async () => {
    let resolve!: (result: EmailChangeRequestResult) => void;
    vi.spyOn(api, 'requestEmailChange').mockReturnValue(
      new Promise((done) => {
        resolve = done;
      })
    );
    const { rerender, onClose } = renderModal();

    fillForm('new@example.test', 'secret');
    submit();

    rerender(
      <EmailChangeModal
        open={false}
        currentEmail={CURRENT_EMAIL}
        lang="en"
        onClose={onClose}
      />
    );
    rerender(
      <EmailChangeModal
        open
        currentEmail={CURRENT_EMAIL}
        lang="en"
        onClose={onClose}
      />
    );
    expect(screen.getByLabelText('New email address')).toHaveValue('');

    await act(async () => {
      resolve({ success: true });
    });

    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(screen.getByLabelText('New email address')).toHaveValue('');
  });

  it.each<Language>(['fa', 'sv', 'en'])(
    'renders the %s copy with accessible labels',
    (lang) => {
      renderModal(lang);
      const copy = DICTIONARY[lang].emailChange;

      expect(screen.getByRole('dialog', { name: copy.title })).toBeInTheDocument();
      expect(screen.getByText(copy.currentLabel)).toBeInTheDocument();
      expect(screen.getByText(copy.description)).toBeInTheDocument();
      expect(screen.getByLabelText(copy.newLabel)).toHaveAttribute(
        'autocomplete',
        'email'
      );
      expect(screen.getByLabelText(copy.passwordLabel)).toHaveAttribute(
        'autocomplete',
        'current-password'
      );
      expect(screen.getByRole('button', { name: copy.cancel })).toBeInTheDocument();
    }
  );
});
