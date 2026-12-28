import React from 'react';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { notFound } from 'next/navigation';
import { EditProfileModal } from '@/components/app/modals/EditProfileModal';
import { ReportModal } from '@/components/app/modals/ReportModal';
import { UserProfileModal } from '@/components/app/modals/UserProfileModal';
import { InviteToEventModal } from '@/components/app/modals/InviteToEventModal';
import { SuggestPlanModal } from '@/components/app/modals/SuggestPlanModal';
import { AppError } from '@/components/AppError';
import GlobalError from '@/app/global-error';
import LocaleLandingPage, {
  generateMetadata as landingMetadata,
  generateStaticParams as landingParams,
} from '@/app/[locale]/page';
import LocalizedRoutePage, {
  generateMetadata as routeMetadata,
  generateStaticParams as routeParams,
} from '@/app/[locale]/[...slug]/page';
import { LoginView } from '@/components/auth/LoginView';
import { RegisterView } from '@/components/auth/RegisterView';
import { ForgotPasswordView } from '@/components/auth/ForgotPasswordView';
import { ResetPasswordView } from '@/components/auth/ResetPasswordView';
import { VerifyEmailView } from '@/components/auth/VerifyEmailView';
import { EmailChangeView } from '@/components/auth/EmailChangeView';
import { LandingClient } from '@/components/app/LandingClient';
import { JsonLd } from '@/components/JsonLd';
import { makeEvent, renderWithApp, routerMock, setPathname } from './support/harness';
import { stubGuestBoundary } from './support/boundaries';
import { member } from './support/harness';
import type { User } from '@/lib/types';

const fullUser: User = {
  ...member,
  city: 'Stockholm',
  distanceKm: 4.2,
  isBlockedByMe: false,
};

describe('EditProfileModal', () => {
  it('validates age, saves trimmed fields and selects a preset avatar', () => {
    const onSave = vi.fn();
    const onClose = vi.fn();
    const { container } = render(
      <EditProfileModal user={fullUser} isOpen onClose={onClose} onSave={onSave} lang="en" />
    );

    const textInputs = container.querySelectorAll('input[type="text"]');
    const age = screen.getByRole('spinbutton');
    const bio = container.querySelector('textarea') as HTMLTextAreaElement;
    const city = screen.getByRole('combobox');

    fireEvent.change(age, { target: { value: '15' } });
    fireEvent.submit(container.querySelector('form') as HTMLFormElement);
    expect(screen.getByRole('alert')).toHaveTextContent('Age must be between 16 and 99.');
    expect(onSave).not.toHaveBeenCalled();

    fireEvent.change(textInputs[0], { target: { value: '  Sara  ' } });
    fireEvent.change(age, { target: { value: '31' } });
    fireEvent.change(city, { target: { value: 'Göteborg' } });
    fireEvent.change(bio, { target: { value: '  New bio  ' } });
    fireEvent.change(textInputs[1], { target: { value: 'Poetry, Fika, , Music' } });
    fireEvent.click(screen.getByRole('button', { name: 'Choose avatar 2' }));
    fireEvent.submit(container.querySelector('form') as HTMLFormElement);

    expect(onSave).toHaveBeenCalledWith({
      name: 'Sara',
      city: 'Göteborg',
      age: 31,
      bio: 'New bio',
      avatarUrl: expect.stringContaining('photo-1539571696357'),
      interests: ['Poetry', 'Fika', 'Music'],
    });
    expect(onClose).toHaveBeenCalled();
  });

  it('closes, resets when reopened with a new user, and handles string interests', () => {
    const onClose = vi.fn();
    const { container, rerender } = render(
      <EditProfileModal user={fullUser} isOpen={false} onClose={onClose} onSave={vi.fn()} lang="fa" />
    );
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    rerender(
      <EditProfileModal user={fullUser} isOpen onClose={onClose} onSave={vi.fn()} lang="fa" />
    );
    expect(screen.getByText('ویرایش پروفایل کاربری')).toBeInTheDocument();
    expect(screen.getByText('درباره من (بیوگرافی)')).toBeInTheDocument();
    expect(screen.queryByText('درباره من (Bio)')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'بستن' }));
    expect(onClose).toHaveBeenCalled();

    rerender(
      <EditProfileModal
        user={{ ...fullUser, name: 'New name', interests: 'One, Two' as unknown as string[] }}
        isOpen
        onClose={onClose}
        onSave={vi.fn()}
        lang="en"
      />
    );
    const interests = container.querySelectorAll('input[type="text"]')[1] as HTMLInputElement;
    expect(interests.value).toBe('One, Two');
  });
});

describe('EditProfileModal fallbacks', () => {
  it.each(['fa', 'sv'] as const)('renders empty editable fields and localized city copy in %s', (lang) => {
    const onClose = vi.fn();
    const { container } = render(
      <EditProfileModal
        user={{
          ...fullUser,
          city: '',
          age: null,
          bio: '',
          avatarUrl: '',
          interests: null as unknown as string[],
        }}
        isOpen
        onClose={onClose}
        onSave={vi.fn()}
        lang={lang}
      />
    );
    const city = screen.getByRole('combobox') as HTMLSelectElement;
    expect(city.value).toBe('');
    expect(
      screen.getByText(lang === 'fa' ? 'نامعلوم' : 'Ej angiven')
    ).toBeInTheDocument();
    expect(screen.getByRole('spinbutton')).toHaveValue(null);
    expect(container.querySelector('textarea')).toHaveValue('');
    fireEvent.change(screen.getByRole('spinbutton'), { target: { value: '15' } });
    fireEvent.submit(container.querySelector('form') as HTMLFormElement);
    expect(screen.getByRole('alert')).toHaveTextContent(
      lang === 'fa' ? 'سن باید بین ۱۶ تا ۹۹ سال باشد.' : 'Åldern måste vara mellan 16 och 99.'
    );
    expect(
      screen.getByRole('button', {
        name: lang === 'fa' ? 'ذخیره تغییرات' : 'Spara ändringar',
      })
    ).toBeInTheDocument();
    expect(
      screen.getByPlaceholderText(
        lang === 'fa'
          ? 'درباره خودتان و رویدادهایی که دوست دارید...'
          : 'Berätta om dig själv och vilka evenemang du gillar...'
      )
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: lang === 'fa' ? 'بستن' : 'Stäng' }));
    expect(onClose).toHaveBeenCalled();
  });

  it('renders every editor label and placeholder in Swedish', () => {
    const onSave = vi.fn();
    const { container } = render(
      <EditProfileModal user={fullUser} isOpen onClose={vi.fn()} onSave={onSave} lang="sv" />
    );
    expect(screen.getByRole('dialog', { name: 'Redigera profil' })).toBeInTheDocument();
    expect(screen.getByText('Profilbild')).toBeInTheDocument();
    expect(screen.getByText('Namn')).toBeInTheDocument();
    expect(screen.getByText('Ålder')).toBeInTheDocument();
    expect(screen.getByText('Stad i Sverige')).toBeInTheDocument();
    expect(screen.getByText('Om mig (biografi)')).toBeInTheDocument();
    expect(screen.getByText('Intressen (kommaseparerade)')).toBeInTheDocument();
    expect(
      screen.getByPlaceholderText('Fika, iransk musik, poesi, natur')
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Välj bild 1' })).toBeInTheDocument();
    expect(screen.queryByText(/Save Changes|Profile Picture|City in Sweden/)).not.toBeInTheDocument();

    // Stored preset values are English; the editor shows and saves them in the
    // page language without changing their canonical values.
    const interests = screen.getByDisplayValue('Fika och kaffe, Poesi');
    expect(interests).toBeInTheDocument();
    fireEvent.change(interests, { target: { value: 'Fika och kaffe, Custom' } });
    fireEvent.submit(container.querySelector('form') as HTMLFormElement);
    expect(onSave).toHaveBeenCalledWith(
      expect.objectContaining({ interests: ['Coffee / Fika', 'Custom'] })
    );
  });
});

describe('InviteToEventModal', () => {
  it.each(['fa', 'sv'] as const)('renders event context and sends the chosen invite in %s', (lang) => {
    const onClose = vi.fn();
    const onSendInvite = vi.fn();
    render(
      <InviteToEventModal
        user={fullUser}
        events={[
          makeEvent({ id: 'e1', title: 'Demo fika', isDemo: true, hostId: 'u1' }),
          makeEvent({ id: 'e2', title: 'Paid dinner', priceSEK: 75, isFree: false, hostId: 'u1' }),
        ]}
        currentUserId="u1"
        onClose={onClose}
        onSendInvite={onSendInvite}
        lang={lang}
      />
    );
    expect(
      screen.getByRole('dialog', {
        name: lang === 'fa' ? 'دعوت به ایونت' : 'Bjud in till evenemang',
      })
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        lang === 'fa'
          ? `دعوت ${fullUser.name} به ایونت`
          : `Bjud in ${fullUser.name} till ett evenemang`
      )
    ).toBeInTheDocument();
    expect(screen.getByText(/75 kr/)).toBeInTheDocument();
    fireEvent.click(
      screen.getAllByRole('button', { name: lang === 'fa' ? 'ارسال' : 'Bjud in' })[0]
    );
    expect(onSendInvite).toHaveBeenCalledWith('u1', 'e1');
    expect(onClose).toHaveBeenCalled();
  });

  it('uses the placeholder image when an invitable event has no image', () => {
    render(
      <InviteToEventModal
        user={fullUser}
        events={[makeEvent({ id: 'no-image', title: 'No image', imageUrl: '', hostId: 'u1' })]}
        currentUserId="u1"
        onClose={vi.fn()}
        onSendInvite={vi.fn()}
        lang="en"
      />
    );

    const image = screen.getByRole('dialog').querySelector('img');
    expect(image?.getAttribute('src')).toContain('event-placeholder.png');
  });
});

describe('SuggestPlanModal', () => {
  it.each(['fa', 'sv'] as const)('renders localized plan copy and sends an empty note in %s', (lang) => {
    const onClose = vi.fn();
    const onSendPlan = vi.fn();
    const { container } = render(
      <SuggestPlanModal user={fullUser} onClose={onClose} onSendPlan={onSendPlan} lang={lang} />
    );
    expect(
      screen.getByRole('dialog', {
        name: lang === 'fa' ? 'پیشنهاد قرار' : 'Föreslå en plan',
      })
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        lang === 'fa'
          ? `پیشنهاد قرار با ${fullUser.name}`
          : `Föreslå en plan med ${fullUser.name}`
      )
    ).toBeInTheDocument();
    expect(screen.getByText(lang === 'fa' ? 'نوع برنامه' : 'Typ av plan')).toBeInTheDocument();
    expect(screen.getByText(lang === 'fa' ? 'زمان پیشنهادی' : 'Föreslagen tid')).toBeInTheDocument();
    fireEvent.change(container.querySelector('input[type="text"]') as HTMLInputElement, {
      target: { value: 'Cafe' },
    });
    fireEvent.submit(container.querySelector('form') as HTMLFormElement);
    expect(onSendPlan).toHaveBeenCalledWith('u1', {
      type: 'Coffee / Fika',
      when: 'This weekend',
      location: 'Cafe',
      note: undefined,
    });
    expect(onClose).toHaveBeenCalled();
  });

  it('rejects a blank location instead of sending a plan', () => {
    const onSendPlan = vi.fn();
    const { container } = render(
      <SuggestPlanModal user={fullUser} onClose={vi.fn()} onSendPlan={onSendPlan} lang="en" />
    );
    fireEvent.change(container.querySelector('input[type="text"]') as HTMLInputElement, {
      target: { value: '   ' },
    });
    fireEvent.submit(container.querySelector('form') as HTMLFormElement);
    expect(onSendPlan).not.toHaveBeenCalled();
  });

  it('trims a non-empty personal note before sending', () => {
    const onSendPlan = vi.fn();
    const { container } = render(
      <SuggestPlanModal user={fullUser} onClose={vi.fn()} onSendPlan={onSendPlan} lang="en" />
    );
    fireEvent.change(container.querySelector('input[type="text"]') as HTMLInputElement, {
      target: { value: 'Cafe' },
    });
    fireEvent.change(container.querySelector('textarea') as HTMLTextAreaElement, {
      target: { value: '  See you  ' },
    });
    fireEvent.submit(container.querySelector('form') as HTMLFormElement);
    expect(onSendPlan).toHaveBeenCalledWith(
      'u1',
      expect.objectContaining({ note: 'See you' })
    );
  });
});

describe('ReportModal', () => {
  it('requires a target, submits reason/details, closes on success and shows failure', async () => {
    const onClose = vi.fn();
    const onSubmit = vi.fn().mockResolvedValueOnce(true).mockResolvedValueOnce(false);
    const { container, rerender } = render(
      <ReportModal target={null} onClose={onClose} onSubmit={onSubmit} lang="en" />
    );
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    rerender(
      <ReportModal
        target={{ targetType: 'PROFILE', targetId: 'u2', label: 'Ali' }}
        onClose={onClose}
        onSubmit={onSubmit}
        lang="en"
      />
    );
    expect(screen.getByText('Ali')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('radio', { name: /Spam/ }));
    fireEvent.change(screen.getByLabelText(/More details/), {
      target: { value: '  Spam links  ' },
    });
    fireEvent.submit(container.querySelector('form') as HTMLFormElement);
    await waitFor(() =>
      expect(onSubmit).toHaveBeenCalledWith({
        targetType: 'PROFILE',
        targetId: 'u2',
        reason: 'SPAM',
        details: 'Spam links',
      })
    );
    expect(onClose).toHaveBeenCalled();

    rerender(
      <ReportModal
        target={{ targetType: 'EVENT', targetId: 'e1' }}
        onClose={onClose}
        onSubmit={onSubmit}
        lang="en"
      />
    );
    fireEvent.submit(container.querySelector('form') as HTMLFormElement);
    expect(await screen.findByText('Could not send the report. Please try again.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it('renders the close control and Persian copy', () => {
    render(
      <ReportModal
        target={{ targetType: 'EVENT', targetId: 'e1' }}
        onClose={vi.fn()}
        onSubmit={vi.fn().mockResolvedValue(true)}
        lang="fa"
      />
    );
    expect(screen.getByText('گزارش تخلف')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'بستن' }));
  });

  it('closes the Swedish report dialog with Swedish copy', () => {
    const onClose = vi.fn();
    render(
      <ReportModal
        target={{ targetType: 'MESSAGE', targetId: 'm1', label: 'Hej' }}
        onClose={onClose}
        onSubmit={vi.fn().mockResolvedValue(true)}
        lang="sv"
      />
    );
    expect(screen.getByText('Anmäl ett regelbrott')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Stäng' }));
    expect(onClose).toHaveBeenCalled();
  });
});

describe('UserProfileModal', () => {
  it('opens invite/plan/report/block actions and toggles blocked copy', () => {
    const onClose = vi.fn();
    const onInvite = vi.fn();
    const onPlan = vi.fn();
    const onBlock = vi.fn();
    const onReport = vi.fn();
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    const { rerender } = render(
      <UserProfileModal
        user={fullUser}
        onClose={onClose}
        onInviteToEvent={onInvite}
        onSuggestPlan={onPlan}
        onBlock={onBlock}
        onReport={onReport}
        lang="en"
      />
    );
    expect(screen.getByText(/Stockholm · 4.2 km/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Invite to Event/ }));
    expect(onClose).toHaveBeenCalled();
    expect(onInvite).toHaveBeenCalledWith(fullUser);

    fireEvent.click(screen.getByRole('button', { name: /Suggest Plan/ }));
    expect(onPlan).toHaveBeenCalledWith(fullUser);
    fireEvent.click(screen.getByRole('button', { name: /Report profile/ }));
    expect(onReport).toHaveBeenCalledWith(fullUser);
    fireEvent.click(screen.getByRole('button', { name: 'Block' }));
    expect(onBlock).toHaveBeenCalledWith('u1', true);
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));

    rerender(
      <UserProfileModal
        user={{ ...fullUser, isBlockedByMe: true, city: '', languages: undefined as never }}
        onClose={onClose}
        onInviteToEvent={onInvite}
        onSuggestPlan={onPlan}
        onBlock={onBlock}
        lang="en"
      />
    );
    expect(screen.queryByRole('button', { name: /Invite to Event/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Suggest Plan/ })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Unblock' }));
    expect(onBlock).toHaveBeenLastCalledWith('u1', false);
    expect(screen.getByText(/Unknown/)).toBeInTheDocument();
  });

  it('omits the suffix for a same-city distance', () => {
    render(
      <UserProfileModal
        user={{ ...fullUser, distanceKm: 0.5 }}
        onClose={vi.fn()}
        onInviteToEvent={vi.fn()}
        onSuggestPlan={vi.fn()}
        lang="en"
      />
    );
    expect(screen.getByText(/Stockholm · Same city$/)).toBeInTheDocument();
  });
});

describe('UserProfileModal localized fallbacks', () => {
  it.each(['fa', 'sv'] as const)('renders empty profile data without blocking on cancel in %s', (lang) => {
    const onClose = vi.fn();
    const onReport = vi.fn();
    const onBlock = vi.fn();
    vi.spyOn(window, 'confirm').mockReturnValue(false);
    const { rerender } = render(
      <UserProfileModal
        user={{
          ...fullUser,
          age: null,
          city: '',
          distanceKm: null,
          avatarUrl: '',
          interests: 'Poetry' as unknown as string[],
          languages: 'SV' as unknown as string[],
        }}
        onClose={onClose}
        onInviteToEvent={vi.fn()}
        onSuggestPlan={vi.fn()}
        onBlock={onBlock}
        onReport={onReport}
        lang={lang}
      />
    );
    expect(
      screen.getByText(lang === 'fa' ? 'نامعلوم' : 'Okänd')
    ).toBeInTheDocument();
    expect(
      screen.getByText(lang === 'fa' ? 'علاقه‌مندی‌ها' : 'Intressen')
    ).toBeInTheDocument();
    expect(screen.getByText(lang === 'fa' ? 'زبان‌ها' : 'Språk')).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole('button', {
        name: lang === 'fa' ? 'بلاک کردن' : lang === 'sv' ? 'Blockera' : 'Block',
      })
    );
    expect(onBlock).not.toHaveBeenCalled();
    fireEvent.click(
      screen.getByRole('button', {
        name: lang === 'fa' ? 'گزارش پروفایل' : 'Anmäl profil',
      })
    );
    expect(onReport).toHaveBeenCalledWith(expect.objectContaining({ id: 'u1' }));

    // Unblocking asks in the reader's language too.
    vi.mocked(window.confirm).mockReturnValue(true);
    rerender(
      <UserProfileModal
        user={{ ...fullUser, isBlockedByMe: true }}
        onClose={onClose}
        onInviteToEvent={vi.fn()}
        onSuggestPlan={vi.fn()}
        onBlock={onBlock}
        onReport={onReport}
        lang={lang}
      />
    );
    fireEvent.click(
      screen.getByRole('button', {
        name: lang === 'fa' ? 'برداشتن بلاک' : 'Häv blockeringen',
      })
    );
    expect(window.confirm).toHaveBeenLastCalledWith(
      lang === 'fa' ? 'بلاک این کاربر برداشته شود؟' : 'Häv blockeringen för den här medlemmen?'
    );
    expect(onBlock).toHaveBeenCalledWith('u1', false);
  });
});

describe('AppError and GlobalError', () => {
  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.mocked(notFound).mockReset();
  });

  it('renders a Swedish route error with digest and reset action', () => {
    setPathname('/sv');
    const error = Object.assign(new Error('boom'), { digest: 'digest-1' });
    const reset = vi.fn();
    render(<AppError error={error} reset={reset} />);
    expect(screen.getByText('Något gick fel')).toBeInTheDocument();
    expect(screen.getByText('digest-1')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Till startsidan' })).toHaveAttribute(
      'href',
      '/sv'
    );
    routerMock.refresh.mockClear();
    fireEvent.click(screen.getByRole('button', { name: /Försök igen/ }));
    expect(reset).toHaveBeenCalled();
    // Without fresh server data the same crash would repeat.
    expect(routerMock.refresh).toHaveBeenCalledTimes(1);
  });

  it('renders the root error document in Persian and retries', () => {
    setPathname('/');
    const error = Object.assign(new Error('root'), { digest: 'digest-root' });
    const reset = vi.fn();
    render(<GlobalError error={error} reset={reset} />);
    expect(screen.getByText('اپ موقتاً در دسترس نیست')).toBeInTheDocument();
    expect(document.querySelector('meta[name="viewport"]')).toHaveAttribute(
      'content',
      'width=device-width, initial-scale=1'
    );
    fireEvent.click(screen.getByRole('button', { name: /تلاش دوباره/ }));
    expect(reset).toHaveBeenCalled();
  });

  it('logs only a placeholder when no server digest exists', () => {
    setPathname('/sv');
    const error = new Error('plain failure');
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const route = render(<AppError error={error} reset={vi.fn()} />);
    expect(consoleError).toHaveBeenCalledWith('[route error]', 'no-digest');
    route.unmount();

    setPathname('/');
    render(<GlobalError error={error} reset={vi.fn()} />);
    expect(consoleError).toHaveBeenCalledWith('[global error]', 'no-digest');
  });
});

describe('localized pages', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.mocked(notFound).mockReset();
  });

  it('maps landing metadata, static params, valid locale and invalid locale', async () => {
    expect(landingParams()).toEqual([{ locale: 'sv' }, { locale: 'en' }]);
    const meta = await landingMetadata({ params: Promise.resolve({ locale: 'sv' }) });
    expect(meta.title).toBeTruthy();
    const fallback = await landingMetadata({ params: Promise.resolve({ locale: 'de' }) });
    expect(fallback.title).toBeTruthy();

    const landingResponse = (await LocaleLandingPage({
      params: Promise.resolve({ locale: 'en' }),
    })) as React.ReactElement<{ children: React.ReactNode }>;
    const landingChildren = React.Children.toArray(landingResponse.props.children);
    const landing = landingChildren.find(
      (child): child is React.ReactElement<{ lang: string }> =>
        React.isValidElement(child) && child.type === LandingClient
    );
    expect(landing?.props.lang).toBe('en');
    expect(
      landingChildren.some((child) => React.isValidElement(child) && child.type === JsonLd)
    ).toBe(true);

    vi.mocked(notFound).mockImplementation(() => {
      throw new Error('NEXT_NOT_FOUND');
    });
    await expect(
      LocaleLandingPage({ params: Promise.resolve({ locale: 'de' }) })
    ).rejects.toThrow('NEXT_NOT_FOUND');
  });

  it('resolves every localized auth route and app route', async () => {
    const params = routeParams();
    expect(params.length).toBeGreaterThan(0);
    const cases = [
      ['login', LoginView],
      ['register', RegisterView],
      ['forgot', ForgotPasswordView],
      ['reset', ResetPasswordView],
      ['verify', VerifyEmailView],
      ['email-change', EmailChangeView],
    ] as const;
    for (const [route, component] of cases) {
      const element = (await LocalizedRoutePage({
        params: Promise.resolve({ locale: 'en', slug: ['auth', route] }),
      })) as React.ReactElement;
      expect(element.type).toBe(component);
    }
    const events = await LocalizedRoutePage({
      params: Promise.resolve({ locale: 'en', slug: ['events'] }),
    });
    expect(events).toBeTruthy();
  });

  it('serves metadata for every resolvable route and 404 for a plain unknown slug', async () => {
    expect(
      await routeMetadata({ params: Promise.resolve({ locale: 'en', slug: ['events'] }) })
    ).toEqual(expect.objectContaining({ title: expect.any(String) }));
    const authMeta = await routeMetadata({
      params: Promise.resolve({ locale: 'en', slug: ['auth', 'login'] }),
    });
    expect(authMeta.title).not.toContain('404');
    expect(authMeta.title).not.toBe(
      (await routeMetadata({ params: Promise.resolve({ locale: 'en', slug: ['events'] }) })).title
    );
    expect(
      await routeMetadata({ params: Promise.resolve({ locale: 'en', slug: ['bogus'] }) })
    ).toEqual({ title: '404 | Tillsamanas', robots: { index: false, follow: false } });
    expect(
      await routeMetadata({
        params: Promise.resolve({ locale: 'en', slug: undefined as unknown as string[] }),
      })
    ).toEqual({ title: '404 | Tillsamanas', robots: { index: false, follow: false } });
  });

  it('returns 404 metadata and throws for unknown locale/slug shapes', async () => {
    expect(await routeMetadata({ params: Promise.resolve({ locale: 'de', slug: ['events'] }) })).toEqual({
      title: '404 | Tillsamanas',
      robots: { index: false, follow: false },
    });
    expect(
      await routeMetadata({
        params: Promise.resolve({ locale: 'en', slug: ['auth', 'login', 'extra'] }),
      })
    ).toEqual({ title: '404 | Tillsamanas', robots: { index: false, follow: false } });

    vi.mocked(notFound).mockImplementation(() => {
      throw new Error('NEXT_NOT_FOUND');
    });
    await expect(
      LocalizedRoutePage({ params: Promise.resolve({ locale: 'de', slug: ['events'] }) })
    ).rejects.toThrow('NEXT_NOT_FOUND');
    await expect(
      LocalizedRoutePage({
        params: Promise.resolve({ locale: 'en', slug: ['auth', 'login', 'extra'] }),
      })
    ).rejects.toThrow('NEXT_NOT_FOUND');
    await expect(
      LocalizedRoutePage({ params: Promise.resolve({ locale: 'en', slug: ['bogus'] }) })
    ).rejects.toThrow('NEXT_NOT_FOUND');
  });

  it('renders a localized auth element inside the app provider', async () => {
    stubGuestBoundary();
    const element = (await LocalizedRoutePage({
      params: Promise.resolve({ locale: 'en', slug: ['auth', 'forgot'] }),
    })) as React.ReactElement;
    window.history.replaceState({}, '', '/en/auth/forgot');
    await renderWithApp(element, { pathname: '/en/auth/forgot' });
    expect(screen.getByRole('heading', { name: 'Reset your password' })).toBeInTheDocument();
  });
});
