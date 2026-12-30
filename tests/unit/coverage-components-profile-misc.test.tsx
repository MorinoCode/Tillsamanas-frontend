import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { api } from '@/lib/api';
import * as pushNotifications from '@/lib/pushNotifications';
import { ProfileSettingsModal } from '@/components/app/profile/ProfileSettingsModal';
import { getProfileAccountCopy } from '@/components/app/profile/profileCopy';
import { ProfileTab } from '@/components/app/ProfileTab';
import { MyEventsPageView } from '@/components/app/pages/MyEventsPageView';
import { notificationText, type NotificationType } from '@/components/notifications/copy';
import { GuestMembers } from '@/components/app/GuestMembers';
import { NearbyTab } from '@/components/app/NearbyTab';
import { screenFor } from '@/components/app/screens';
import { EventCard } from '@/components/app/EventCard';
import { invokeReactHandler, makeEvent, member, renderWithApp } from './support/harness';
import { stubAppBoundary } from './support/boundaries';
import type { EventItem, User } from '@/lib/types';

describe('Profile, MyEvents, Notifications, and Misc component coverage', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('notifications/copy.ts', () => {
    it('covers fallback placeholders when notification data fields are missing across fa, sv, and en', () => {
      const types: NotificationType[] = [
        'EVENT_WAITLIST_PROMOTED',
        'HOST_NEW_EVENT',
        'EVENT_MESSAGE_REPLY',
        'EVENT_HOST_MESSAGE',
        'EVENT_COMMENT',
        'EVENT_GUEST_REMOVED',
      ];
      for (const type of types) {
        for (const lang of ['fa', 'sv', 'en'] as const) {
          const text = notificationText({ type, data: {} }, lang);
          expect(text.length).toBeGreaterThan(0);
        }
      }
    });
  });

  describe('screens.tsx', () => {
    it('returns views for my-events, terms, child-safety, account-deletion, and guidelines routes', () => {
      for (const route of ['my-events', 'terms', 'child-safety', 'account-deletion', 'guidelines'] as const) {
        expect(React.isValidElement(screenFor(route, 'en'))).toBe(true);
      }
    });
  });

  describe('GuestMembers', () => {
    it('renders localized locked card synopsis in fa and sv', async () => {
      vi.spyOn(api, 'getMemberPreviews').mockResolvedValue([
        {
          name: 'Nima',
          city: 'Stockholm',
          avatarUrl: '/assets/images/avatar-placeholder.png',
          interests: ['Poetry'],
        },
      ]);

      for (const lang of ['fa', 'sv'] as const) {
        const { unmount } = render(<GuestMembers lang={lang} onSignIn={vi.fn()} />);
        await screen.findByText('Nima');
        unmount();
      }
    });
  });

  describe('NearbyTab', () => {
    it('renders unverified members without a bio using the fallback synopsis', () => {
      const bareMember: User = {
        ...member,
        id: 'u-bare',
        name: 'Kaveh',
        isVerified: false,
        bio: '   ',
      };
      render(
        <NearbyTab
          users={[bareMember]}
          lang="en"
          onOpenUser={vi.fn()}
          onInviteToEvent={vi.fn()}
        />
      );
      expect(screen.getByText('Kaveh')).toBeInTheDocument();
      expect(screen.getByText('Has not written a bio yet.')).toBeInTheDocument();
    });
  });

  describe('EventCard', () => {
    it('opens event details when the host clicks the Manage action button', () => {
      const onOpenDetails = vi.fn();
      const onToggleRsvp = vi.fn();
      const hosted = makeEvent({ id: 'h-card', title: 'Host gathering', isHost: true });

      render(
        <EventCard
          event={hosted}
          lang="en"
          onOpenDetails={onOpenDetails}
          onToggleRsvp={onToggleRsvp}
        />
      );

      fireEvent.click(screen.getByRole('button', { name: /manage — host gathering/i }));
      expect(onOpenDetails).toHaveBeenCalledWith(hosted);
      expect(onToggleRsvp).not.toHaveBeenCalled();
    });
  });

  describe('ProfileSettingsModal', () => {
    it('covers push status loading/unsupported/toggling guards, enable/disable outcomes across fa/sv/en, and weeklyDigest checked state', async () => {
      const statusSpy = vi.spyOn(pushNotifications, 'getWebPushStatus');
      const enableSpy = vi.spyOn(pushNotifications, 'enableWebPushNotifications');
      const disableSpy = vi.spyOn(pushNotifications, 'disableWebPushNotifications');

      const baseProps = {
        open: true,
        user: { ...member, weeklyDigest: true, emailNotifications: true },
        onClose: vi.fn(),
        onTogglePrivateMode: vi.fn(),
        onUpdateProfile: vi.fn(),
        onOpenEmailChange: vi.fn(),
        onOpenPasswordChange: vi.fn(),
        onEditProfile: vi.fn(),
        onLogoutAll: vi.fn().mockResolvedValue('success' as const),
        onSessionEnded: vi.fn(),
      };

      // 1. Loading & unsupported early returns in handleTogglePush
      let resolveStatus!: (v: 'unsupported' | 'denied' | 'subscribed' | 'unsubscribed') => void;
      statusSpy.mockReturnValueOnce(
        new Promise((r) => {
          resolveStatus = r;
        })
      );
      const loadingView = render(
        <ProfileSettingsModal
          {...baseProps}
          lang="en"
          accountCopy={getProfileAccountCopy('en')}
        />
      );
      const enableBtn = screen.getByRole('button', { name: 'Enable' });
      // Click while pushState === 'loading'
      await act(async () => {
        invokeReactHandler(enableBtn, 'onClick');
      });
      expect(enableSpy).not.toHaveBeenCalled();

      // Resolve to 'unsupported', click again -> still returns early
      await act(async () => {
        resolveStatus('unsupported');
      });
      await act(async () => {
        invokeReactHandler(enableBtn, 'onClick');
      });
      expect(enableSpy).not.toHaveBeenCalled();
      loadingView.unmount();

      // 2. Enable (ok, denied, unavailable), Disable (true, false), and togglingPush guard across fa/sv/en
      for (const lang of ['fa', 'sv', 'en'] as const) {
        statusSpy.mockResolvedValueOnce('unsubscribed');
        const { unmount } = render(
          <ProfileSettingsModal
            {...baseProps}
            lang={lang}
            accountCopy={getProfileAccountCopy(lang)}
          />
        );

        const enableLabel = lang === 'fa' ? 'فعال‌سازی' : lang === 'sv' ? 'Aktivera' : 'Enable';
        const disableLabel = lang === 'fa' ? 'غیرفعال‌سازی' : lang === 'sv' ? 'Stäng av' : 'Disable';

        await waitFor(() =>
          expect(screen.getByRole('button', { name: enableLabel })).not.toBeDisabled()
        );

        // Enable unsupported
        enableSpy.mockResolvedValueOnce({ ok: false, reason: 'unsupported' });
        fireEvent.click(screen.getByRole('button', { name: enableLabel }));
        expect(await screen.findByRole('status')).toHaveTextContent(
          lang === 'fa'
            ? 'پوش نوتیفیکیشن در این دستگاه یا سرور فعال نیست.'
            : lang === 'sv'
              ? 'Push-aviseringar är inte tillgängliga här ännu.'
              : 'Push notifications are not available here yet.'
        );

        // Enable denied
        enableSpy.mockResolvedValueOnce({ ok: false, reason: 'denied' });
        fireEvent.click(screen.getByRole('button', { name: enableLabel }));
        expect(await screen.findByRole('status')).toHaveTextContent(
          lang === 'fa'
            ? 'اجازه اعلان در مرورگر رد شده است.'
            : lang === 'sv'
              ? 'Aviseringar blockerades i webbläsaren.'
              : 'Notification permission was denied.'
        );

        // Enable ok (with togglingPush guard check in 'en')
        let resolveEnable!: (v: { ok: boolean }) => void;
        enableSpy.mockReturnValueOnce(
          new Promise((r) => {
            resolveEnable = r;
          })
        );
        const btn = screen.getByRole('button', { name: enableLabel });
        fireEvent.click(btn);
        if (lang === 'en') {
          await act(async () => {
            invokeReactHandler(btn, 'onClick');
          });
        }
        await act(async () => {
          resolveEnable({ ok: true });
        });
        expect(await screen.findByRole('status')).toHaveTextContent(
          lang === 'fa'
            ? 'اعلان‌های فوری (Push) فعال شد.'
            : lang === 'sv'
              ? 'Push-aviseringar är nu aktiva.'
              : 'Push notifications enabled.'
        );

        // Disable fails
        disableSpy.mockResolvedValueOnce(false);
        fireEvent.click(screen.getByRole('button', { name: disableLabel }));
        expect(await screen.findByRole('status')).toHaveTextContent(
          lang === 'fa'
            ? 'غیرفعال‌سازی پوش نوتیفیکیشن ناموفق بود.'
            : lang === 'sv'
              ? 'Kunde inte stänga av push-aviseringar.'
              : 'Could not disable push notifications.'
        );

        // Disable succeeds
        disableSpy.mockResolvedValueOnce(true);
        fireEvent.click(screen.getByRole('button', { name: disableLabel }));
        expect(await screen.findByRole('status')).toHaveTextContent(
          lang === 'fa'
            ? 'اعلان‌های فوری (Push) غیرفعال شد.'
            : lang === 'sv'
              ? 'Push-aviseringar är nu avstängda.'
              : 'Push notifications disabled.'
        );

        unmount();
      }
    });
  });

  describe('ProfileTab', () => {
    it('handles passwordless account deletion confirmation phrase and onboarding banner open/skip/complete across fa/sv/en', async () => {
      const deleteSpy = vi.spyOn(api, 'deleteAccount').mockResolvedValue({ success: true });
      const onAccountDeleted = vi.fn();
      const onUpdateProfile = vi.fn().mockResolvedValue(undefined);

      // 1. Onboarding banner in fa and sv
      for (const lang of ['fa', 'sv'] as const) {
        const incompleteUser: User = {
          ...member,
          city: '',
          onboardingCompletedAt: null,
        };
        const { unmount } = render(
          <ProfileTab
            user={incompleteUser}
            lang={lang}
            eventsCount={0}
            onEditProfile={vi.fn()}
            onUpdateProfile={onUpdateProfile}
            onTogglePrivateMode={vi.fn()}
            onToggleHosting={vi.fn()}
            onLogoutAll={vi.fn().mockResolvedValue('success')}
            onSessionEnded={vi.fn()}
          />
        );
        expect(
          screen.getByRole('button', { name: lang === 'fa' ? 'شروع' : 'Starta' })
        ).toBeInTheDocument();
        unmount();
      }

      // 2. Onboarding modal open -> skip, then re-open -> finish setup, plus passwordless delete
      const oauthUser: User = {
        ...member,
        city: '',
        onboardingCompletedAt: null,
        hasPassword: false,
      };
      render(
        <ProfileTab
          user={oauthUser}
          lang="en"
          eventsCount={1}
          onEditProfile={vi.fn()}
          onUpdateProfile={onUpdateProfile}
          onTogglePrivateMode={vi.fn()}
          onToggleHosting={vi.fn()}
          onLogoutAll={vi.fn().mockResolvedValue('success')}
          onSessionEnded={vi.fn()}
          onAccountDeleted={onAccountDeleted}
        />
      );

      // Open OnboardingModal via Start button and Skip it
      fireEvent.click(screen.getByRole('button', { name: 'Start' }));
      expect(await screen.findByRole('dialog', { name: 'Welcome to Tillsamanas' })).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: 'Skip for now' }));
      await waitFor(() =>
        expect(screen.queryByRole('dialog', { name: 'Welcome to Tillsamanas' })).not.toBeInTheDocument()
      );

      // Re-open OnboardingModal and complete all 3 steps
      fireEvent.click(screen.getByRole('button', { name: 'Start' }));
      fireEvent.click(await screen.findByRole('button', { name: 'Next' }));
      fireEvent.click(screen.getByRole('button', { name: 'Next' }));
      fireEvent.click(screen.getByRole('button', { name: 'Finish setup' }));
      await waitFor(() => expect(onUpdateProfile).toHaveBeenCalled());
      await waitFor(() =>
        expect(screen.queryByRole('dialog', { name: 'Welcome to Tillsamanas' })).not.toBeInTheDocument()
      );

      // Passwordless account deletion: wrong phrase is ignored, failed API shows error, then 'delete' succeeds
      fireEvent.click(screen.getByRole('button', { name: 'Delete my account' }));
      const confirmInput = await screen.findByPlaceholderText('DELETE');
      fireEvent.change(confirmInput, { target: { value: 'NOPE' } });
      fireEvent.submit(confirmInput.closest('form')!);
      expect(deleteSpy).not.toHaveBeenCalled();

      deleteSpy.mockResolvedValueOnce({ success: false, message: 'Server error' });
      fireEvent.change(confirmInput, { target: { value: 'delete' } });
      fireEvent.submit(confirmInput.closest('form')!);
      expect(await screen.findByRole('alert')).toBeInTheDocument();

      deleteSpy.mockResolvedValueOnce({ success: false, message: 'Invalid password' });
      fireEvent.submit(confirmInput.closest('form')!);
      expect(await screen.findByRole('alert')).toBeInTheDocument();

      fireEvent.submit(confirmInput.closest('form')!);
      await waitFor(() =>
        expect(deleteSpy).toHaveBeenCalledWith({ confirmPhrase: 'DELETE' }, 'en')
      );
      expect(onAccountDeleted).toHaveBeenCalled();

      // When onAccountDeleted is omitted, deletion falls back to onLogout
      const onLogout = vi.fn();
      const logoutView = render(
        <ProfileTab
          user={{ ...oauthUser, id: 'oauth-logout' }}
          lang="en"
          eventsCount={0}
          onEditProfile={vi.fn()}
          onTogglePrivateMode={vi.fn()}
          onToggleHosting={vi.fn()}
          onLogout={onLogout}
          onLogoutAll={vi.fn().mockResolvedValue('success')}
          onSessionEnded={vi.fn()}
        />
      );
      const delButtons = screen.getAllByRole('button', { name: 'Delete my account' });
      fireEvent.click(delButtons[delButtons.length - 1]);
      const phraseInputs = await screen.findAllByPlaceholderText('DELETE');
      const phraseInput = phraseInputs[phraseInputs.length - 1];
      fireEvent.change(phraseInput, { target: { value: 'DELETE' } });
      fireEvent.submit(phraseInput.closest('form')!);
      await waitFor(() => expect(onLogout).toHaveBeenCalled());
      logoutView.unmount();
    });
  });

  describe('MyEventsPageView', () => {
    it('covers fa/sv/en request counts, RTL keyboard nav, copy event, empty hosting CTA, failed reload on empty list, and stale/concurrent load guards', async () => {
      stubAppBoundary({ auth: 'member' });
      vi.spyOn(api, 'getEventById').mockResolvedValue(null);

      // 1. Persian RTL tab keyboard navigation + fa pendingRequests(2)
      const listSpy = vi.spyOn(api, 'listMyEvents').mockResolvedValue({
        data: [makeEvent({ id: 'fa-h1', isHost: true, isGoing: true, pendingRequests: 2 })],
        nextCursor: null,
      });
      window.history.replaceState(null, '', '/my-events?tab=hosting');
      const faView = await renderWithApp(<MyEventsPageView />, { pathname: '/my-events' });
      expect(await screen.findByRole('button', { name: /درخواست در انتظار پاسخ شما/ })).toBeInTheDocument();

      // Clicking already-selected tab hits `if (next === tab) return;`
      const selectedTab = screen.getByRole('tab', { selected: true });
      fireEvent.click(selectedTab);

      // RTL ArrowLeft moves forward (hosting -> waiting), ArrowRight moves back (waiting -> hosting)
      await act(async () => {
        fireEvent.keyDown(screen.getByRole('tab', { selected: true }), { key: 'ArrowLeft' });
      });
      expect(screen.getByRole('tab', { selected: true })).toHaveTextContent('در انتظار');
      await act(async () => {
        fireEvent.keyDown(screen.getByRole('tab', { selected: true }), { key: 'ArrowRight' });
      });
      expect(screen.getByRole('tab', { selected: true })).toHaveTextContent('میزبانم');
      faView.unmount();

      // 2. Swedish singular (1) and plural (2) request counts + copy event click
      listSpy.mockResolvedValueOnce({
        data: [
          makeEvent({ id: 'sv-1', isHost: true, isGoing: true, pendingRequests: 1 }),
          makeEvent({ id: 'sv-2', isHost: true, isGoing: true, pendingRequests: 2 }),
        ],
        nextCursor: null,
      });
      window.history.replaceState(null, '', '/sv/my-events?tab=hosting');
      const svView = await renderWithApp(<MyEventsPageView />, { pathname: '/sv/my-events' });
      expect(
        await screen.findByRole('button', { name: '1 förfrågan väntar på ditt svar' })
      ).toBeInTheDocument();
      expect(
        screen.getByRole('button', { name: '2 förfrågningar väntar på ditt svar' })
      ).toBeInTheDocument();
      fireEvent.click(screen.getAllByRole('button', { name: 'Skapa ett nytt utifrån det här' })[0]);
      expect(await screen.findByRole('dialog')).toBeInTheDocument();
      svView.unmount();

      // 3. English singular (1) request count, empty hosting create CTA, failed reload keeping empty items, stale load/loadMore, and null-items loadMore fallback
      listSpy.mockReset();
      listSpy.mockResolvedValueOnce({
        data: [makeEvent({ id: 'en-1', isHost: true, isGoing: true, pendingRequests: 1 })],
        nextCursor: null,
      });
      window.history.replaceState(null, '', '/en/my-events?tab=hosting');
      const enView = await renderWithApp(<MyEventsPageView />, { pathname: '/en/my-events' });
      expect(
        await screen.findByRole('button', { name: '1 request is waiting for you' })
      ).toBeInTheDocument();
      enView.unmount();

      // Empty hosting tab -> open Create dialog -> close it -> reload fails while items === [] (hits failed ? null on line 312 & hosting create CTA on line 316)
      listSpy.mockResolvedValueOnce({ data: [], nextCursor: null });
      window.history.replaceState(null, '', '/en/my-events?tab=hosting');
      const emptyHostView = await renderWithApp(<MyEventsPageView />, { pathname: '/en/my-events' });
      expect(await screen.findByText('You have not created an event yet.')).toBeInTheDocument();
      // Click Create event CTA inside empty hosting panel
      const createButtons = screen.getAllByRole('button', { name: 'Create event' });
      listSpy.mockResolvedValueOnce(null); // fail on dialog close reload
      fireEvent.click(createButtons[createButtons.length - 1]);
      expect(await screen.findByRole('dialog')).toBeInTheDocument();
      fireEvent.keyDown(document, { key: 'Escape' });
      expect(await screen.findByText('Your events could not be loaded.')).toBeInTheDocument();
      expect(screen.queryByText('You have not created an event yet.')).toBeNull();
      emptyHostView.unmount();

      // Stale initial load, concurrent loadMore guard, stale loadMore after tab switch, and null current items fallback
      let resolveFirstLoad!: (v: { data: EventItem[]; nextCursor: string | null } | null) => void;
      listSpy.mockReturnValueOnce(
        new Promise((r) => {
          resolveFirstLoad = r;
        })
      );
      window.history.replaceState(null, '', '/en/my-events');
      const raceView = await renderWithApp(<MyEventsPageView />, { pathname: '/en/my-events' });
      await screen.findByRole('tablist');

      // Switch tab while initial load is still in flight -> first load resolves stale (line 165)
      listSpy.mockResolvedValueOnce({
        data: null as unknown as EventItem[],
        nextCursor: 'cur-null',
      });
      fireEvent.click(screen.getByRole('tab', { name: 'Saved' }));
      await act(async () => {
        resolveFirstLoad({ data: [makeEvent({ id: 'stale' })], nextCursor: null });
      });

      // Now items is null while cursor === 'cur-null'; click Show more -> exercises `current ?? []` (line 237) + concurrent loadMore guard (line 224)
      const showMoreBtn = await screen.findByRole('button', { name: 'Show more' });
      let resolveMore1!: (v: { data: EventItem[]; nextCursor: string | null } | null) => void;
      listSpy.mockReturnValueOnce(
        new Promise((r) => {
          resolveMore1 = r;
        })
      );
      fireEvent.click(showMoreBtn);
      // Invoke handler directly while loadingMore === true -> hits line 224
      await act(async () => {
        invokeReactHandler(showMoreBtn, 'onClick');
      });
      await act(async () => {
        resolveMore1({ data: [makeEvent({ id: 'from-null', title: 'From Null' })], nextCursor: 'cur-2' });
      });
      expect(await screen.findByRole('heading', { name: 'From Null' })).toBeInTheDocument();

      // Start another loadMore, then switch tab before it resolves -> hits stale loadMore (line 229)
      let resolveMoreStale!: (v: { data: EventItem[]; nextCursor: string | null } | null) => void;
      listSpy.mockReturnValueOnce(
        new Promise((r) => {
          resolveMoreStale = r;
        })
      );
      fireEvent.click(screen.getByRole('button', { name: 'Show more' }));
      listSpy.mockResolvedValueOnce({ data: [], nextCursor: null });
      fireEvent.click(screen.getByRole('tab', { name: 'Past' }));
      await act(async () => {
        resolveMoreStale({ data: [makeEvent({ id: 'ignored' })], nextCursor: null });
      });
      expect(await screen.findByText('You have no past events yet.')).toBeInTheDocument();
      raceView.unmount();
    });
  });
});
