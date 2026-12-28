import React from 'react';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ProfileTab } from '@/components/app/ProfileTab';
import { api } from '@/lib/api';
import { member } from './support/harness';

const filesystemMock = vi.hoisted(() => ({ writeFile: vi.fn() }));
const shareMock = vi.hoisted(() => ({ share: vi.fn() }));

vi.mock('@capacitor/filesystem', () => ({
  Filesystem: filesystemMock,
  Directory: { Cache: 'CACHE' },
  Encoding: { UTF8: 'utf8' },
}));

vi.mock('@capacitor/share', () => ({ Share: shareMock }));

function setNativeRuntime(): void {
  Object.defineProperty(window, 'Capacitor', {
    value: { isNativePlatform: () => true },
    configurable: true,
    writable: true,
  });
}

afterEach(() => {
  Reflect.deleteProperty(window, 'Capacitor');
  filesystemMock.writeFile.mockReset();
  shareMock.share.mockReset();
});

function renderProfile(overrides: Partial<React.ComponentProps<typeof ProfileTab>> = {}) {
  const onEditProfile = vi.fn();
  const onTogglePrivateMode = vi.fn();
  const onToggleHosting = vi.fn();
  const onUpdateProfile = vi.fn();
  const onOpenAuthModal = vi.fn();
  const onLogout = vi.fn();
  const onLogoutAll = vi.fn().mockResolvedValue('success');
  const onSessionEnded = vi.fn();
  const view = render(
    <ProfileTab
      user={member}
      eventsCount={4}
      onEditProfile={onEditProfile}
      onTogglePrivateMode={onTogglePrivateMode}
      onToggleHosting={onToggleHosting}
      onUpdateProfile={onUpdateProfile}
      onOpenAuthModal={onOpenAuthModal}
      onLogout={onLogout}
      onLogoutAll={onLogoutAll}
      onSessionEnded={onSessionEnded}
      lang="en"
      {...overrides}
    />
  );
  return {
    ...view,
    onEditProfile,
    onTogglePrivateMode,
    onToggleHosting,
    onUpdateProfile,
    onOpenAuthModal,
    onLogout,
    onSessionEnded,
  };
}

describe('ProfileTab', () => {
  it('renders identity and wires the settings, edit, privacy and account controls', () => {
    const {
      onEditProfile,
      onTogglePrivateMode,
      onToggleHosting,
      onUpdateProfile,
      onOpenAuthModal,
      onLogout,
    } = renderProfile();

    expect(screen.getByRole('heading', { name: 'Sara, 31' })).toBeInTheDocument();
    expect(screen.getByText('Fika and poetry')).toBeInTheDocument();
    expect(screen.getByText('Coffee / Fika')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /edit profile/i }));
    expect(onEditProfile).toHaveBeenCalled();

    fireEvent.click(screen.getByRole('checkbox', { name: /private mode/i }));
    expect(onTogglePrivateMode).toHaveBeenCalledWith(true);
    fireEvent.click(screen.getByRole('checkbox', { name: /available to host/i }));
    expect(onToggleHosting).toHaveBeenCalledWith(true);

    fireEvent.click(screen.getByRole('button', { name: 'Switch account' }));
    expect(onOpenAuthModal).toHaveBeenCalledWith('login');
    fireEvent.click(screen.getByRole('button', { name: 'Log Out' }));
    expect(onLogout).toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Tillsamanas settings' }));
    const settings = screen.getByRole('dialog', { name: 'Tillsamanas settings' });
    expect(settings).toBeInTheDocument();
    fireEvent.click(within(settings).getByRole('checkbox', { name: 'Private mode' }));
    expect(onTogglePrivateMode).toHaveBeenCalledTimes(2);
    fireEvent.click(within(settings).getByRole('checkbox', { name: 'Email notifications' }));
    expect(onUpdateProfile).toHaveBeenCalledWith({ emailNotifications: false });
    fireEvent.click(within(settings).getByRole('checkbox', { name: 'Event reminders' }));
    expect(onUpdateProfile).toHaveBeenCalledWith({ eventReminders: false });
    fireEvent.click(within(settings).getByRole('checkbox', { name: 'Weekly email' }));
    expect(onUpdateProfile).toHaveBeenCalledWith({ weeklyDigest: true });
    fireEvent.click(screen.getByRole('button', { name: 'Edit details' }));
    expect(onEditProfile).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('opens the email-change form from settings with the current address', () => {
    renderProfile();

    fireEvent.click(screen.getByRole('button', { name: 'Tillsamanas settings' }));
    fireEvent.click(screen.getByRole('button', { name: 'Change email' }));

    const dialog = screen.getByRole('dialog', { name: 'Change email address' });
    expect(within(dialog).getByText(member.email!)).toBeInTheDocument();
    expect(within(dialog).getByText(member.email!)).toHaveAttribute('dir', 'ltr');

    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('replaces settings with the password form and returns focus to its trigger', async () => {
    renderProfile();

    fireEvent.click(screen.getByRole('button', { name: 'Tillsamanas settings' }));
    fireEvent.click(screen.getByRole('button', { name: 'Change password' }));

    const dialog = screen.getByRole('dialog', { name: 'Change password' });
    expect(within(dialog).getByLabelText('Current password')).toHaveAttribute(
      'autocomplete',
      'current-password'
    );
    expect(within(dialog).getByLabelText('New password')).toHaveAttribute(
      'autocomplete',
      'new-password'
    );
    expect(
      screen.queryByRole('dialog', { name: 'Tillsamanas settings' })
    ).not.toBeInTheDocument();

    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Tillsamanas settings' })).toHaveFocus()
    );
  });

  it('treats an already-verified resend as sent and reports a failed resend', async () => {
    const resend = vi
      .spyOn(api, 'resendVerification')
      .mockResolvedValueOnce({ sent: false, alreadyVerified: true })
      .mockResolvedValueOnce({ sent: false, alreadyVerified: false });
    renderProfile({ user: { ...member, isVerified: false } });

    fireEvent.click(screen.getByRole('button', { name: /resend verification email/i }));
    expect(await screen.findByText(/fresh link has been sent/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /resend verification email/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Could not send the verification email. Please try again.'
    );
    expect(resend).toHaveBeenCalledTimes(2);
  });

  it('handles unverified email, review, export and deletion flows', async () => {
    const resend = vi
      .spyOn(api, 'resendVerification')
      .mockResolvedValue({ sent: true, alreadyVerified: false });
    const review = vi.spyOn(api, 'requestHostReview').mockResolvedValue({ success: true });
    const exportData = vi.spyOn(api, 'exportData').mockResolvedValue({
      blob: new Blob(['{}']),
      filename: 'my-data.json',
    });
    const remove = vi.spyOn(api, 'deleteAccount').mockResolvedValue({
      success: false,
      message: 'Password incorrect',
    });
    Object.defineProperty(URL, 'createObjectURL', {
      configurable: true,
      value: vi.fn(() => 'blob:data'),
    });
    Object.defineProperty(URL, 'revokeObjectURL', {
      configurable: true,
      value: vi.fn(),
    });
    const onLogout = vi.fn();
    renderProfile({
      user: { ...member, isVerified: false, canHostOverride: false },
      onLogout,
    });

    expect(screen.getAllByText('Your email is not confirmed yet').length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole('button', { name: /resend verification email/i }));
    await waitFor(() =>
      expect(screen.getByText(/fresh link has been sent/i)).toBeInTheDocument()
    );

    fireEvent.click(screen.getByRole('button', { name: /request manual hosting review/i }));
    await waitFor(() =>
      expect(screen.getByText(/review request is queued/i)).toBeInTheDocument()
    );

    fireEvent.click(screen.getByRole('button', { name: 'Download my data' }));
    await waitFor(() => expect(screen.getByText('Your data file is ready.')).toBeInTheDocument());
    expect(exportData).toHaveBeenCalled();
    expect(URL.createObjectURL).toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Delete my account' }));
    const confirm = screen.getByRole('button', { name: 'Delete permanently' });
    expect(confirm).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'wrong' } });
    fireEvent.click(confirm);
    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent('That password is not correct.')
    );

    remove.mockResolvedValue({ success: true });
    fireEvent.click(confirm);
    await waitFor(() => expect(onLogout).toHaveBeenCalled());
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    expect(resend).toHaveBeenCalledWith('en');
    expect(review).toHaveBeenCalled();
  });

  it('handles settings and deletion cancellation without credentials', () => {
    const { onEditProfile, onOpenAuthModal, onTogglePrivateMode } = renderProfile();

    fireEvent.click(screen.getByRole('button', { name: 'Sign In / Register' }));
    expect(onOpenAuthModal).toHaveBeenCalledWith('login');

    fireEvent.click(screen.getByRole('button', { name: 'Tillsamanas settings' }));
    const settings = screen.getByRole('dialog', { name: 'Tillsamanas settings' });
    fireEvent.click(within(settings).getByRole('checkbox', { name: 'Private mode' }));
    expect(onTogglePrivateMode).toHaveBeenCalledWith(true);

    fireEvent.click(within(settings).getByRole('button', { name: 'Close settings' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Tillsamanas settings' }));
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Tillsamanas settings' }));
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Delete my account' }));
    const form = screen.getByLabelText('Password').closest('form') as HTMLFormElement;
    fireEvent.submit(form);
    expect(screen.getByRole('button', { name: 'Delete permanently' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Delete my account' }));
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(onEditProfile).not.toHaveBeenCalled();
  });

  it.each(['fa', 'sv'] as const)('renders the unverified profile fallbacks in %s', (lang) => {
    renderProfile({
      lang,
      user: {
        ...member,
        bio: '',
        city: '',
        isVerified: false,
        canHostOverride: false,
        interests: [],
        languages: [],
        eventsJoinedCount: 0,
      },
      onOpenAuthModal: undefined,
      onUpdateProfile: undefined,
      onLogout: undefined,
    });
    expect(screen.getByRole('heading', { name: /Sara/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /resend|ارسال|skicka/i })).toBeInTheDocument();
  });

  it('labels the language list and preset interests in Swedish', () => {
    renderProfile({
      lang: 'sv',
      user: { ...member, languages: ['svenska', 'engelska'] },
    });
    expect(screen.getByText('Språk')).toBeInTheDocument();
    expect(screen.getByText('Stockholm, Sverige')).toBeInTheDocument();
    expect(screen.queryByText('Stockholm, Sweden')).not.toBeInTheDocument();
    expect(screen.getByText('Fika och kaffe')).toBeInTheDocument();
    expect(screen.getByText('Poesi')).toBeInTheDocument();
    expect(screen.queryByText('Languages')).not.toBeInTheDocument();
    expect(screen.queryByText('Coffee / Fika')).not.toBeInTheDocument();
    expect(screen.queryByText('Poetry')).not.toBeInTheDocument();
  });

  it('renders empty identity fields and reports review and deletion failures', async () => {
    const review = vi.spyOn(api, 'requestHostReview').mockResolvedValue({ success: false });
    const remove = vi
      .spyOn(api, 'deleteAccount')
      .mockResolvedValue({ success: false, message: 'Server exploded' });
    renderProfile({
      user: {
        ...member,
        age: null,
        avatarUrl: '',
        email: '',
        city: '',
        bio: '',
        isVerified: false,
        canHostOverride: false,
        eventsJoinedCount: undefined,
        interests: null as unknown as string[],
        languages: null as unknown as string[],
      },
    });

    expect(screen.getByRole('heading', { name: 'Sara' })).toBeInTheDocument();
    expect(screen.getByText('FA · SV · EN')).toBeInTheDocument();
    expect(screen.getByText('—')).toBeInTheDocument();
    expect(screen.getAllByText('Unknown').length).toBeGreaterThan(0);
    expect(document.querySelector('img')?.getAttribute('src')).toContain(
      'avatar-placeholder'
    );

    fireEvent.click(screen.getByRole('button', { name: /request manual hosting review/i }));
    await waitFor(() =>
      expect(screen.getByText(/could not request a review/i)).toBeInTheDocument()
    );
    expect(review).toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Delete my account' }));
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'secret' } });
    fireEvent.submit(screen.getByLabelText('Password').closest('form') as HTMLFormElement);
    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent(
        'Could not delete the account. Please try again.'
      )
    );
    expect(remove).toHaveBeenCalledWith('secret', 'en');
  });

  it('opens the localized switch-account action in Persian', () => {
    const { onOpenAuthModal } = renderProfile({ lang: 'fa' });
    fireEvent.click(screen.getByRole('button', { name: 'ورود به حسابی دیگر' }));
    expect(onOpenAuthModal).toHaveBeenCalledWith('login');
  });

  it('drops a data export that resolves after the member switched or unmounted', async () => {
    let resolveExport!: (value: { blob: Blob; filename: string } | null) => void;
    vi.spyOn(api, 'exportData').mockReturnValue(
      new Promise((resolve) => {
        resolveExport = resolve;
      })
    );
    const createObjectURL = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:data');
    const view = renderProfile();
    fireEvent.click(screen.getByRole('button', { name: 'Download my data' }));

    // The same mounted tab now belongs to another member.
    view.rerender(
      <ProfileTab
        user={{ ...member, id: 'u2', name: 'Ali' }}
        eventsCount={0}
        onEditProfile={vi.fn()}
        onTogglePrivateMode={vi.fn()}
        onToggleHosting={vi.fn()}
        onLogout={vi.fn()}
        onLogoutAll={vi.fn().mockResolvedValue('success')}
        onSessionEnded={vi.fn()}
        lang="en"
      />
    );
    await act(async () => {
      resolveExport({ blob: new Blob(['{}']), filename: 'data.json' });
    });
    expect(createObjectURL).not.toHaveBeenCalled();
    expect(screen.queryByText(/data file is ready/i)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Download my data' })).toBeEnabled();
    view.unmount();

    // And a response after unmount is dropped as well.
    let resolveLate!: (value: { blob: Blob; filename: string } | null) => void;
    vi.spyOn(api, 'exportData').mockReturnValue(
      new Promise((resolve) => {
        resolveLate = resolve;
      })
    );
    const late = renderProfile();
    fireEvent.click(screen.getByRole('button', { name: 'Download my data' }));
    late.unmount();
    await act(async () => {
      resolveLate({ blob: new Blob(['{}']), filename: 'data.json' });
    });
    expect(createObjectURL).not.toHaveBeenCalled();
  });

  it('delivers a native data export through the system share sheet', async () => {
    setNativeRuntime();
    const exportData = vi.spyOn(api, 'exportData').mockResolvedValue({
      blob: new Blob(['{"me":true}']),
      filename: 'tillsamanas-export-2026-12-25.json',
    });
    filesystemMock.writeFile.mockResolvedValue({
      uri: 'file:///cache/tillsamanas-export-2026-12-25.json',
    });
    shareMock.share
      .mockResolvedValueOnce({})
      .mockRejectedValueOnce(new Error('Share canceled'))
      .mockRejectedValueOnce(new Error('Share failed'));
    const createObjectURL = vi.spyOn(URL, 'createObjectURL');
    renderProfile();
    const button = screen.getByRole('button', { name: 'Download my data' });

    fireEvent.click(button);
    await waitFor(() =>
      expect(screen.getByText('Your data file is ready.')).toBeInTheDocument()
    );
    expect(filesystemMock.writeFile).toHaveBeenCalledWith({
      path: 'tillsamanas-export-2026-12-25.json',
      data: '{"me":true}',
      directory: 'CACHE',
      encoding: 'utf8',
    });
    expect(shareMock.share).toHaveBeenCalledWith({
      title: 'tillsamanas-export-2026-12-25.json',
      files: ['file:///cache/tillsamanas-export-2026-12-25.json'],
      dialogTitle: 'Get a copy of my data',
    });
    expect(createObjectURL).not.toHaveBeenCalled();

    // Cancelling the sheet clears the old notice and shows no error.
    fireEvent.click(button);
    await waitFor(() => expect(shareMock.share).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(button).toBeEnabled());
    expect(screen.queryByText('Your data file is ready.')).not.toBeInTheDocument();
    expect(
      screen.queryByText('Could not fetch your data. Please try again.')
    ).not.toBeInTheDocument();

    // Any other delivery error shows the localized failure message.
    fireEvent.click(button);
    await waitFor(() =>
      expect(
        screen.getByText('Could not fetch your data. Please try again.')
      ).toBeInTheDocument()
    );
    expect(exportData).toHaveBeenCalledTimes(3);
  });

  it('drops a native export that finishes after the member switched or unmounted', async () => {
    setNativeRuntime();
    vi.spyOn(api, 'exportData').mockResolvedValue({
      blob: new Blob(['{}']),
      filename: 'data.json',
    });
    filesystemMock.writeFile.mockResolvedValue({ uri: 'file:///cache/data.json' });
    const pendingShares: Array<() => void> = [];
    shareMock.share.mockImplementation(
      () =>
        new Promise((resolve) => {
          pendingShares.push(() => resolve({}));
        })
    );
    const view = renderProfile();
    fireEvent.click(screen.getByRole('button', { name: 'Download my data' }));
    await waitFor(() => expect(shareMock.share).toHaveBeenCalledTimes(1));

    view.rerender(
      <ProfileTab
        user={{ ...member, id: 'u2', name: 'Ali' }}
        eventsCount={0}
        onEditProfile={vi.fn()}
        onTogglePrivateMode={vi.fn()}
        onToggleHosting={vi.fn()}
        onLogout={vi.fn()}
        onLogoutAll={vi.fn().mockResolvedValue('success')}
        onSessionEnded={vi.fn()}
        lang="en"
      />
    );
    await act(async () => {
      pendingShares[0]!();
    });
    expect(screen.queryByText('Your data file is ready.')).not.toBeInTheDocument();

    // An unmount while the sheet is opening is dropped as well.
    fireEvent.click(screen.getByRole('button', { name: 'Download my data' }));
    await waitFor(() => expect(shareMock.share).toHaveBeenCalledTimes(2));
    view.unmount();
    await act(async () => {
      pendingShares[1]!();
    });
    expect(shareMock.share).toHaveBeenCalledTimes(2);
  });

  it('covers fallbacks for malformed list fields and a failed export', async () => {
    vi.spyOn(api, 'exportData').mockResolvedValue(null);
    renderProfile({
      user: {
        ...member,
        city: '',
        interests: 'Poetry, Fika' as unknown as string[],
        languages: 'FA, EN' as unknown as string[],
      },
    });
    expect(screen.getAllByText('Unknown').length).toBeGreaterThan(0);
    expect(screen.getByText('Poetry')).toBeInTheDocument();
    expect(screen.getByText('FA · EN')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Download my data' }));
    await waitFor(() =>
      expect(screen.getByText(/could not fetch your data/i)).toBeInTheDocument()
    );
  });
});
