import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { GuidelinesUpdateModal } from '@/components/legal/GuidelinesUpdateModal';

const VERSION = '2026-12-01';

function renderModal(
  onAccept: (
    version: string
  ) => Promise<'success' | 'expired' | 'outdated' | 'failed'> = vi
    .fn()
    .mockResolvedValue('success'),
  onSignOut: () => Promise<boolean> = vi.fn().mockResolvedValue(true)
) {
  return render(
    <GuidelinesUpdateModal
      lang="en"
      version={VERSION}
      onAccept={onAccept}
      onSignOut={onSignOut}
    />
  );
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('GuidelinesUpdateModal', () => {
  it('is a described blocking dialog that cannot be dismissed with Escape', async () => {
    renderModal();

    const dialog = screen.getByRole('dialog', {
      name: 'Community guidelines have changed',
    });
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(dialog).toHaveAccessibleDescription(
      /We updated the rules for a respectful meetup/
    );
    const link = screen.getByRole('link', { name: 'Read the community guidelines' });
    expect(link).toHaveAttribute('href', '/en/guidelines');
    expect(link).toHaveAttribute('target', '_blank');
    expect(screen.getByText(`(${VERSION})`)).toBeInTheDocument();

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(dialog).toBeInTheDocument();
    fireEvent.click(dialog.parentElement as HTMLElement);
    expect(dialog).toBeInTheDocument();
  });

  it('requires the checkbox and binds the error to that field', async () => {
    const onAccept = vi.fn().mockResolvedValue('success');
    renderModal(onAccept);

    fireEvent.click(screen.getByRole('button', { name: 'Accept and continue' }));

    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent(
      'You must accept the community guidelines to continue.'
    );
    const checkbox = screen.getByRole('checkbox', {
      name: 'I have read and accept the updated community guidelines.',
    });
    expect(checkbox).toHaveAttribute('aria-invalid', 'true');
    expect(checkbox).toHaveAttribute('aria-describedby', 'guidelines-update-error');
    await waitFor(() => expect(checkbox).toHaveFocus());
    expect(onAccept).not.toHaveBeenCalled();

    fireEvent.click(checkbox);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(checkbox).not.toHaveAttribute('aria-invalid');
    expect(checkbox).not.toHaveAttribute('aria-describedby');

    fireEvent.click(screen.getByRole('button', { name: 'Accept and continue' }));
    await waitFor(() => expect(onAccept).toHaveBeenCalledWith(VERSION));
  });

  it('keeps the dialog open with one focused alert after a failed save', async () => {
    const onAccept = vi.fn().mockResolvedValue('failed');
    renderModal(onAccept);
    const checkbox = screen.getByRole('checkbox');
    fireEvent.click(checkbox);
    fireEvent.click(screen.getByRole('button', { name: 'Accept and continue' }));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(
      'Could not save your acceptance. Check your connection and try again.'
    );
    await waitFor(() => expect(alert).toHaveFocus());
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(checkbox).toBeChecked();
    expect(screen.queryByText('Community guidelines accepted.')).not.toBeInTheDocument();
  });

  it('explains an outdated version instead of claiming success', async () => {
    const onAccept = vi.fn().mockResolvedValue('outdated');
    renderModal(onAccept);
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(screen.getByRole('button', { name: 'Accept and continue' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'The guidelines changed again. Reload the page and read the newest version.'
    );
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('sends one request for a double submit and disables both actions', async () => {
    const pending = deferred<'success'>();
    const onAccept = vi.fn().mockReturnValue(pending.promise);
    renderModal(onAccept);
    fireEvent.click(screen.getByRole('checkbox'));
    const form = screen.getByRole('form', {
      name: 'Community guidelines have changed',
    });

    fireEvent.submit(form);
    fireEvent.submit(form);
    expect(onAccept).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: 'Saving…' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Sign out instead' })).toBeDisabled();
    expect(form).toHaveAttribute('aria-busy', 'true');

    pending.resolve('success');
    await waitFor(() => expect(onAccept).toHaveBeenCalledTimes(1));
  });

  it('offers a real sign-out path and ignores a second click', async () => {
    const pending = deferred<boolean>();
    const onSignOut = vi.fn().mockReturnValue(pending.promise);
    renderModal(undefined, onSignOut);
    const button = screen.getByRole('button', { name: 'Sign out instead' });

    // Dispatch in one act so the disabled attribute has not flushed between
    // clicks; the synchronous guard must still make the second click inert.
    act(() => {
      button.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      button.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    expect(onSignOut).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: 'Signing out…' })).toBeDisabled();

    pending.resolve(false);
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Sign out instead' })).toBeEnabled()
    );
    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent(
      'Sign out failed. Check your connection and try again.'
    );
    expect(alert).toHaveFocus();
    expect(screen.getByRole('checkbox')).not.toHaveAttribute('aria-invalid');

    onSignOut.mockResolvedValueOnce(true);
    fireEvent.click(screen.getByRole('button', { name: 'Sign out instead' }));
    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument());
  });

  it.each([
    ['fa', 'قواعد جامعه به‌روز شده است'],
    ['sv', 'Gemenskapsreglerna har ändrats'],
  ] as const)('renders the dialog in %s', (lang, title) => {
    render(
      <GuidelinesUpdateModal
        lang={lang}
        version={VERSION}
        onAccept={vi.fn()}
        onSignOut={vi.fn()}
      />
    );
    expect(screen.getByRole('dialog', { name: title })).toBeInTheDocument();
  });
});
