import React from 'react';
import { act, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { api } from '@/lib/api';
import { socketService } from '@/lib/socket';
import type { EventChatMessageItem, EventChatPage, EventItem } from '@/lib/types';
import { EventDetailFooter } from '@/components/app/modals/event-detail/EventDetailFooter';
import { SwishPaymentCard } from '@/components/app/modals/event-detail/SwishPaymentCard';
import { AttendeeDecisionPanel } from '@/components/app/modals/event-detail/AttendeeDecisionPanel';
import { EventGroupChat } from '@/components/app/modals/event-detail/EventGroupChat';
import { useEventConversation } from '@/components/app/modals/event-detail/useEventConversation';
import { MESSAGE_COPY } from '@/components/app/modals/event-detail/conversationCopy';
import { RemoveGuestForm } from '@/components/app/modals/event-detail/RemoveGuestForm';
import { EventDetailModal } from '@/components/app/modals/EventDetailModal';
import { invokeReactHandler, makeEvent } from './support/harness';

function makeMsg(overrides: Partial<EventChatMessageItem> = {}): EventChatMessageItem {
  return {
    id: 'm1',
    eventId: 'e1',
    channel: 'CHAT',
    senderId: 'u1',
    senderName: 'Sara',
    senderAvatar: '/assets/images/avatar-placeholder.png',
    text: 'Hello group',
    createdAt: new Date().toISOString(),
    ...overrides,
  };
}

describe('Event detail component coverage', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('conversationCopy', () => {
    it('formats replyingTo and joined copy in fa, sv, and en', () => {
      expect(MESSAGE_COPY.fa.replyingTo('سارا')).toBe('پاسخ به سارا');
      expect(MESSAGE_COPY.fa.joined('سارا')).toBe('سارا به رویداد پیوست');
      expect(MESSAGE_COPY.sv.replyingTo('Sara')).toBe('Svarar Sara');
      expect(MESSAGE_COPY.sv.joined('Sara')).toBe('Sara gick med');
      expect(MESSAGE_COPY.en.replyingTo('Sara')).toBe('Replying to Sara');
      expect(MESSAGE_COPY.en.joined('Sara')).toBe('Sara joined the event');
    });
  });

  describe('SwishPaymentCard', () => {
    it('renders across fa/sv/en, normalizes digits and fallback message, and handles copy success and failure', async () => {
      const writeText = vi.fn().mockResolvedValue(undefined);
      Object.defineProperty(navigator, 'clipboard', {
        value: { writeText },
        configurable: true,
      });

      for (const lang of ['fa', 'sv', 'en'] as const) {
        const { unmount } = render(
          <SwishPaymentCard
            swishNumber="070-123 45 67"
            swishRecipient="Sara"
            priceSEK={150}
            eventTitle="Fika"
            lang={lang}
          />
        );
        const btn = screen.getByRole('button');
        fireEvent.click(btn);
        await waitFor(() => expect(writeText).toHaveBeenCalledWith('0701234567'));
        expect(
          screen.getByText(lang === 'fa' ? 'کپی شد' : lang === 'sv' ? 'Kopierat' : 'Copied')
        ).toBeInTheDocument();
        unmount();
      }

      // Non-digit swishNumber, emoji-only title fallback ('Tillsamanas'), no recipient, clipboard failure
      writeText.mockRejectedValue(new Error('denied'));
      for (const lang of ['fa', 'sv', 'en'] as const) {
        const { unmount } = render(
          <SwishPaymentCard
            swishNumber="abc-def"
            swishRecipient={null}
            priceSEK={50}
            eventTitle="🎉✨"
            lang={lang}
          />
        );
        const link = screen.getByRole('link');
        expect(decodeURIComponent(link.getAttribute('href') || '')).toContain('"value":"Tillsamanas"');
        expect(decodeURIComponent(link.getAttribute('href') || '')).toContain('"value":"abcdef"');
        fireEvent.click(screen.getByRole('button'));
        await waitFor(() =>
          expect(
            screen.getByText(
              lang === 'fa'
                ? 'کپی ناموفق بود'
                : lang === 'sv'
                  ? 'Kunde inte kopiera'
                  : 'Could not copy'
            )
          ).toBeInTheDocument()
        );
        unmount();
      }
    });
  });

  describe('RemoveGuestForm', () => {
    it('shows the removing label while removal is in flight', async () => {
      let resolveRemove!: (v: boolean) => void;
      const onRemove = vi.fn().mockReturnValue(
        new Promise<boolean>((r) => {
          resolveRemove = r;
        })
      );
      render(<RemoveGuestForm lang="en" guestName="Ali" onRemove={onRemove} />);
      fireEvent.click(screen.getByRole('button', { name: /remove guest/i }));
      fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Venue limit' } });
      fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
      fireEvent.click(screen.getByRole('button', { name: /remove guest/i }));
      fireEvent.click(screen.getByRole('button', { name: 'Remove from event' }));
      expect(await screen.findByRole('button', { name: 'Removing…' })).toBeDisabled();
      await act(async () => {
        resolveRemove(true);
      });
    });
  });

  describe('EventDetailFooter', () => {
    it('handles bookmark, follow host, waitlist join/leave, concurrent busy guards, errors, copy, and fa/sv delete confirm', async () => {
      vi.spyOn(api, 'listFollowing').mockResolvedValue(['host-1']);

      // 1. Delete permanently confirm in fa, sv, and en + onCopy click + sv approval join label
      const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(true);
      const onDelete = vi.fn();
      const onCopy = vi.fn();
      for (const lang of ['fa', 'sv', 'en'] as const) {
        const ev = makeEvent({ id: `del-${lang}`, isHost: true, attendees: [] });
        const { unmount } = render(
          <EventDetailFooter
            event={ev}
            viewerIsAuthenticated
            canManage
            canShareEvent={false}
            isCancelled={false}
            hasEnded={false}
            lang={lang}
            onCopy={onCopy}
            onDelete={onDelete}
            onToggleRsvp={vi.fn()}
          />
        );
        fireEvent.click(
          screen.getByRole('button', {
            name:
              lang === 'fa'
                ? 'ساخت رویداد تازه از روی این'
                : lang === 'sv'
                  ? 'Skapa ett nytt utifrån det här'
                  : 'Create a new event from this one',
          })
        );
        expect(onCopy).toHaveBeenCalledWith(ev);
        fireEvent.click(
          screen.getByRole('button', {
            name:
              lang === 'fa'
                ? 'حذف کامل رویداد'
                : lang === 'sv'
                  ? 'Radera helt'
                  : 'Delete permanently',
          })
        );
        expect(onDelete).toHaveBeenCalledWith(ev.id);
        unmount();
      }
      expect(confirmSpy).toHaveBeenCalledTimes(3);

      // Swedish, Persian, and English APPROVAL join button labels + cancelled delete confirm
      for (const [lang, label] of [
        ['sv', 'Begär plats'],
        ['fa', 'درخواست پیوستن'],
        ['en', 'Request to join'],
      ] as const) {
        const approvalView = render(
          <EventDetailFooter
            event={makeEvent({ id: `${lang}-app`, isHost: false, isGoing: false, joinPolicy: 'APPROVAL' })}
            viewerIsAuthenticated
            canManage={false}
            canShareEvent={false}
            isCancelled={false}
            hasEnded={false}
            lang={lang}
            onToggleRsvp={vi.fn()}
          />
        );
        expect(screen.getByRole('button', { name: label })).toBeInTheDocument();
        approvalView.unmount();
      }

      confirmSpy.mockReturnValueOnce(false);
      onDelete.mockClear();
      const cancelDel = render(
        <EventDetailFooter
          event={makeEvent({ id: 'cancel-del', isHost: true, attendees: [] })}
          viewerIsAuthenticated
          canManage
          canShareEvent={false}
          isCancelled={false}
          hasEnded={false}
          lang="en"
          onDelete={onDelete}
          onToggleRsvp={vi.fn()}
        />
      );
      fireEvent.click(screen.getByRole('button', { name: 'Delete permanently' }));
      expect(onDelete).not.toHaveBeenCalled();
      cancelDel.unmount();

      // 2. Bookmark, follow host (preloaded via listFollowing), waitlist join/leave across fa/sv/en
      const setBookmarkSpy = vi.spyOn(api, 'setBookmark');
      const setFollowSpy = vi.spyOn(api, 'setFollowHost');
      const joinWaitlistSpy = vi.spyOn(api, 'joinWaitlist');
      const leaveWaitlistSpy = vi.spyOn(api, 'leaveWaitlist');

      for (const lang of ['fa', 'sv', 'en'] as const) {
        const fullEvent = makeEvent({
          id: `full-${lang}`,
          hostId: 'host-1',
          isHost: false,
          isGoing: false,
          spotsLeft: 3,
          attendeeCount: 3,
          joinPolicy: lang === 'fa' ? undefined : 'OPEN',
        });

        const { unmount } = render(
          <EventDetailFooter
            event={fullEvent}
            viewerIsAuthenticated
            canManage={false}
            canShareEvent={false}
            isCancelled={false}
            hasEnded={false}
            lang={lang}
            onToggleRsvp={vi.fn()}
          />
        );

        // Wait for listFollowing to mark host as followed
        const followingLabel =
          lang === 'fa' ? 'میزبان دنبال می‌شود ✓' : lang === 'sv' ? 'Följer värden ✓' : 'Following host ✓';
        const followLabel =
          lang === 'fa' ? 'دنبال کردن میزبان +' : lang === 'sv' ? 'Följ värden +' : 'Follow host +';
        const saveLabel =
          lang === 'fa' ? 'ذخیره ایونت ☆' : lang === 'sv' ? 'Spara evenemang ☆' : 'Save event ☆';
        const savedLabel =
          lang === 'fa' ? 'ذخیره شد ★' : lang === 'sv' ? 'Sparad ★' : 'Saved ★';
        const joinWlLabel =
          lang === 'fa'
            ? 'ظرفیت تکمیل است — عضویت در لیست انتظار'
            : lang === 'sv'
              ? 'Fullbokat — gå med i väntelistan'
              : 'Event is full — join waitlist';
        const leaveWlLabel =
          lang === 'fa'
            ? 'در لیست انتظار هستید — خروج از لیست انتظار'
            : lang === 'sv'
              ? 'Du står på väntelistan — lämna väntelistan'
              : 'You are on the waitlist — leave waitlist';

        await waitFor(() => expect(screen.getByRole('button', { name: followingLabel })).toBeInTheDocument());

        // Bookmark success -> Saved ★
        setBookmarkSpy.mockResolvedValueOnce(true);
        fireEvent.click(screen.getByRole('button', { name: saveLabel }));
        await waitFor(() => expect(screen.getByRole('button', { name: savedLabel })).toBeInTheDocument());

        // Unfollow host success -> Follow host +
        setFollowSpy.mockResolvedValueOnce(true);
        fireEvent.click(screen.getByRole('button', { name: followingLabel }));
        await waitFor(() => expect(screen.getByRole('button', { name: followLabel })).toBeInTheDocument());

        // Join waitlist success -> Leave waitlist
        joinWaitlistSpy.mockResolvedValueOnce({ success: true });
        fireEvent.click(screen.getByRole('button', { name: joinWlLabel }));
        await waitFor(() => expect(screen.getByRole('button', { name: leaveWlLabel })).toBeInTheDocument());

        // Leave waitlist success -> Join waitlist
        leaveWaitlistSpy.mockResolvedValueOnce(true);
        fireEvent.click(screen.getByRole('button', { name: leaveWlLabel }));
        await waitFor(() => expect(screen.getByRole('button', { name: joinWlLabel })).toBeInTheDocument());

        unmount();
      }

      // 3. Failure paths and busyAction re-entry guards (bookmark, follow, waitlist)
      const fullEv = makeEvent({
        id: 'err-ev',
        hostId: 'host-1',
        isHost: false,
        isGoing: false,
        spotsLeft: 2,
        attendeeCount: 2,
        joinPolicy: 'OPEN',
      });
      render(
        <EventDetailFooter
          event={fullEv}
          viewerIsAuthenticated
          canManage={false}
          canShareEvent={false}
          isCancelled={false}
          hasEnded={false}
          lang="en"
          onToggleRsvp={vi.fn()}
        />
      );
      await waitFor(() =>
        expect(screen.getByRole('button', { name: 'Following host ✓' })).toBeInTheDocument()
      );

      // Start a pending bookmark; while busyAction === 'bookmark', clicking Follow & Waitlist hits their guards
      let resolveBookmark!: (v: boolean) => void;
      setBookmarkSpy.mockReturnValueOnce(
        new Promise<boolean>((r) => {
          resolveBookmark = r;
        })
      );
      fireEvent.click(screen.getByRole('button', { name: 'Save event ☆' }));
      fireEvent.click(screen.getByRole('button', { name: 'Following host ✓' }));
      fireEvent.click(screen.getByRole('button', { name: 'Event is full — join waitlist' }));
      expect(setFollowSpy).not.toHaveBeenCalledTimes(4);
      await act(async () => {
        resolveBookmark(false);
      });
      expect(await screen.findByRole('alert')).toHaveTextContent('Action failed. Please try again.');

      // Start a pending follow; while busyAction === 'follow', clicking Bookmark hits handleBookmark guard
      let resolveFollow!: (v: boolean) => void;
      setFollowSpy.mockReturnValueOnce(
        new Promise<boolean>((r) => {
          resolveFollow = r;
        })
      );
      fireEvent.click(screen.getByRole('button', { name: 'Following host ✓' }));
      fireEvent.click(screen.getByRole('button', { name: 'Save event ☆' }));
      await act(async () => {
        resolveFollow(false);
      });
      expect(await screen.findByRole('alert')).toHaveTextContent('Action failed. Please try again.');

      // Waitlist join failure
      joinWaitlistSpy.mockResolvedValueOnce({ success: false });
      fireEvent.click(screen.getByRole('button', { name: 'Event is full — join waitlist' }));
      expect(await screen.findByRole('alert')).toHaveTextContent('Action failed. Please try again.');

      // Join waitlist succeeds, then leave waitlist fails
      joinWaitlistSpy.mockResolvedValueOnce({ success: true });
      fireEvent.click(screen.getByRole('button', { name: 'Event is full — join waitlist' }));
      const leaveBtn = await screen.findByRole('button', {
        name: 'You are on the waitlist — leave waitlist',
      });
      leaveWaitlistSpy.mockResolvedValueOnce(false);
      fireEvent.click(leaveBtn);
      expect(await screen.findByRole('alert')).toHaveTextContent('Action failed. Please try again.');
    });
  });

  describe('AttendeeDecisionPanel', () => {
    it('returns null without attendees and handles check-in success, busy guard, API failure, and network error across fa/sv/en', async () => {
      const noAttendeesView = render(
        <AttendeeDecisionPanel event={makeEvent({ attendees: undefined })} canDecide lang="en" />
      );
      expect(noAttendeesView.container.firstChild).toBeNull();
      noAttendeesView.unmount();

      const checkInSpy = vi.spyOn(api, 'checkInAttendee');

      for (const lang of ['fa', 'sv', 'en'] as const) {
        const ev = makeEvent({
          id: `ci-${lang}`,
          attendees: [
            {
              id: 'a1',
              name: 'Nima',
              age: 30,
              avatarUrl: '/assets/images/avatar-placeholder.png',
              status: 'APPROVED',
              isVerified: true,
              deleted: false,
            },
          ],
        });

        const onRemoveAttendee = vi.fn().mockResolvedValue(true);
        const { unmount } = render(
          <AttendeeDecisionPanel
            event={ev}
            canDecide
            lang={lang}
            onRemoveAttendee={onRemoveAttendee}
          />
        );
        if (lang === 'en') {
          fireEvent.click(screen.getByRole('button', { name: /remove guest/i }));
          fireEvent.click(screen.getByRole('button', { name: 'Remove from event' }));
          await waitFor(() =>
            expect(onRemoveAttendee).toHaveBeenCalledWith(`ci-${lang}`, 'a1', undefined)
          );
        }

        const checkInLabel = lang === 'fa' ? 'ثبت حضور' : lang === 'sv' ? 'Checka in' : 'Check in';
        const checkedInLabel =
          lang === 'fa' ? 'حاضر ✓' : lang === 'sv' ? 'Incheckad ✓' : 'Checked in ✓';

        // 1. In-flight busy guard + success -> Checked in ✓
        let resolveCheckIn!: (v: { success: boolean; checkedIn?: boolean }) => void;
        checkInSpy.mockReturnValueOnce(
          new Promise((r) => {
            resolveCheckIn = r;
          })
        );
        const btn = screen.getByRole('button', { name: checkInLabel });
        fireEvent.click(btn);
        // Invoke handler directly while checkingIn[key] is true
        await act(async () => {
          invokeReactHandler(btn, 'onClick');
        });
        expect(checkInSpy).toHaveBeenCalledTimes(1);
        await act(async () => {
          resolveCheckIn({ success: true, checkedIn: true });
        });
        await waitFor(() =>
          expect(screen.getByRole('button', { name: checkedInLabel })).toBeInTheDocument()
        );

        // 2. API returns success: false -> localized error
        checkInSpy.mockResolvedValueOnce({ success: false });
        fireEvent.click(screen.getByRole('button', { name: checkedInLabel }));
        expect(await screen.findByRole('alert')).toHaveTextContent(
          lang === 'fa'
            ? 'ثبت حضور انجام نشد. دوباره تلاش کنید.'
            : lang === 'sv'
              ? 'Kunde inte uppdatera incheckningen. Försök igen.'
              : 'Could not update check-in. Please try again.'
        );

        // 3. API rejects -> localized network error
        checkInSpy.mockRejectedValueOnce(new Error('offline'));
        fireEvent.click(screen.getByRole('button', { name: checkedInLabel }));
        expect(await screen.findByRole('alert')).toHaveTextContent(
          lang === 'fa'
            ? 'خطا در اتصال هنگام ثبت حضور.'
            : lang === 'sv'
              ? 'Anslutningsfel vid incheckning.'
              : 'Network error while updating check-in.'
        );

        checkInSpy.mockClear();
        unmount();
      }

      // Cover onDecideAttendee returning false (saved === false) and clicking attendee with full context
      const onOpenUser = vi.fn();
      const onDecideAttendee = vi.fn().mockResolvedValue(false);
      render(
        <AttendeeDecisionPanel
          event={makeEvent({
            id: 'ctx-ev',
            attendees: [
              {
                id: 'p1',
                name: 'Darius',
                age: 33,
                avatarUrl: '/assets/images/avatar-placeholder.png',
                status: 'PENDING',
                isVerified: true,
                deleted: false,
                context: {
                  city: 'Uppsala',
                  bio: 'Loves tea',
                  interests: ['Poetry'],
                  languages: ['FA', 'SV'],
                  memberSince: '2024-01-01T00:00:00Z',
                  hostedEventCount: 1,
                  approvedRsvpCount: 2,
                  sharedEventCount: 0,
                  sharedEvents: [],
                },
              },
              {
                id: 'p2',
                name: 'NoCtx',
                age: 25,
                avatarUrl: '/assets/images/avatar-placeholder.png',
                status: 'APPROVED',
                isVerified: false,
                deleted: false,
              },
            ],
          })}
          canDecide
          lang="en"
          onOpenUser={onOpenUser}
          onDecideAttendee={onDecideAttendee}
        />
      );
      fireEvent.click(screen.getByRole('button', { name: /darius/i }));
      expect(onOpenUser).toHaveBeenCalledWith(
        expect.objectContaining({ id: 'p1', city: 'Uppsala', bio: 'Loves tea' })
      );
      fireEvent.click(screen.getByRole('button', { name: /noctx/i }));
      expect(onOpenUser).toHaveBeenCalledWith(
        expect.objectContaining({ id: 'p2', city: '', bio: '', interests: [], languages: [] })
      );
      fireEvent.click(screen.getByRole('button', { name: 'Approve' }));
      await waitFor(() => expect(onDecideAttendee).toHaveBeenCalledWith('ctx-ev', 'p1', true, undefined));
    });
  });

  describe('EventGroupChat & useEventConversation', () => {
    it('covers busy guard, empty submit, non-Enter keydown, composer cancel, deleting unrelated message, and loadingOlder/scrollHeight fallback', async () => {
      vi.spyOn(socketService, 'joinEventChat').mockImplementation(() => {});
      vi.spyOn(socketService, 'leaveEventChat').mockImplementation(() => {});
      vi.spyOn(socketService, 'onEventChatMessage').mockReturnValue(() => {});
      vi.spyOn(socketService, 'onEventChatChanged').mockReturnValue(() => {});

      const msg1 = makeMsg({ id: 'm1', senderId: 'u1', senderName: 'Sara', text: 'First' });
      const msg2 = makeMsg({ id: 'm2', senderId: 'u1', senderName: 'Sara', text: 'Second' });
      const getChatSpy = vi.spyOn(api, 'getEventChat').mockResolvedValueOnce({
        eventId: 'e1',
        messages: [msg1, msg2],
        hasMore: true,
        nextCursor: 'cur-1',
        archived: false,
        muted: false,
      });

      render(<EventGroupChat eventId="e1" lang="en" currentUserId="u1" />);
      fireEvent.click(screen.getByRole('button', { name: 'Open chat' }));
      await screen.findByText('First');

      const input = screen.getByRole('textbox', { name: 'Message the group…' });

      // Non-Enter keydown (false branch of Enter check)
      fireEvent.keyDown(input, { key: 'a' });

      // Enter with empty/whitespace draft -> hits `if (!text || archived) return;`
      await act(async () => {
        fireEvent.keyDown(input, { key: 'Enter' });
      });

      // Start reply on msg1, then click Cancel button (covers line 282)
      const replyButtons = screen.getAllByRole('button', { name: /^reply/i });
      fireEvent.click(replyButtons[0]);
      expect(screen.getByText('Replying to Sara')).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
      expect(screen.queryByText('Replying to Sara')).not.toBeInTheDocument();

      // Reply to msg1, then delete msg2 (unrelated message -> false branch of composer?.message.id === message.id)
      fireEvent.click(screen.getAllByRole('button', { name: /^reply/i })[0]);
      vi.spyOn(window, 'confirm').mockReturnValue(true);
      vi.spyOn(api, 'deleteEventMessage').mockResolvedValueOnce({ success: true });
      getChatSpy.mockResolvedValueOnce({
        eventId: 'e1',
        messages: [msg1],
        hasMore: true,
        nextCursor: 'cur-1',
        archived: false,
        muted: false,
      });
      fireEvent.click(screen.getAllByRole('button', { name: /^delete/i })[1]);
      await waitFor(() => expect(api.deleteEventMessage).toHaveBeenCalledWith('e1', 'm2'));

      // Busy guard: send message, press Enter again before it resolves
      let resolveSend!: (v: { success: boolean; message?: EventChatMessageItem }) => void;
      const sendSpy = vi.spyOn(api, 'sendEventChatMessage').mockReturnValueOnce(
        new Promise((r) => {
          resolveSend = r;
        })
      );
      fireEvent.change(input, { target: { value: 'Hi there' } });
      fireEvent.keyDown(input, { key: 'Enter' });
      fireEvent.keyDown(input, { key: 'Enter' }); // hits `if (busyRef.current) return;`
      expect(sendSpy).toHaveBeenCalledTimes(1);
      await act(async () => {
        resolveSend({ success: true, message: makeMsg({ id: 'm3', text: 'Hi there' }) });
      });

      // Loading older: make listRef.scrollHeight undefined to cover `?? null`, and check loadingOlder label
      const logEl = screen.getByRole('log');
      Object.defineProperty(logEl, 'scrollHeight', { value: undefined, configurable: true });
      let resolveOlder!: (v: EventChatPage | null) => void;
      getChatSpy.mockReturnValueOnce(
        new Promise((r) => {
          resolveOlder = r;
        })
      );
      fireEvent.click(screen.getByRole('button', { name: 'Older messages' }));
      expect(await screen.findByRole('button', { name: 'Loading messages…' })).toBeDisabled();
      await act(async () => {
        resolveOlder({ eventId: 'e1', messages: [], hasMore: false, nextCursor: null, archived: false, muted: false });
      });
    });

    it('covers useEventConversation null-page socket/patch/loadOlder guards and stale loadOlder race', async () => {
      let msgHandler: ((msg: EventChatMessageItem) => void) | undefined;
      vi.spyOn(socketService, 'joinEventChat').mockImplementation(() => {});
      vi.spyOn(socketService, 'leaveEventChat').mockImplementation(() => {});
      vi.spyOn(socketService, 'onEventChatMessage').mockImplementation((cb) => {
        msgHandler = cb;
        return () => {};
      });
      vi.spyOn(socketService, 'onEventChatChanged').mockReturnValue(() => {});

      let resolveInitial!: (v: EventChatPage | null) => void;
      const getChatSpy = vi.spyOn(api, 'getEventChat').mockReturnValueOnce(
        new Promise((r) => {
          resolveInitial = r;
        })
      );

      const { result } = renderHook(() => useEventConversation('e1', 'CHAT', true));

      // Before initial page lands (page === null):
      // 1. Socket message arrives -> returns current (null)
      act(() => {
        msgHandler?.(makeMsg({ id: 'early', eventId: 'e1' }));
      });
      // 2. patch when page === null -> returns current (null)
      act(() => {
        result.current.patch((c) => c);
      });
      // 3. loadOlder when !page?.nextCursor -> returns true immediately
      await expect(result.current.loadOlder()).resolves.toBe(true);

      // Resolve initial page with nextCursor
      await act(async () => {
        resolveInitial({
          eventId: 'e1',
          messages: [makeMsg({ id: 'm1' })],
          hasMore: true,
          nextCursor: 'c1',
          archived: false,
          muted: false,
        });
      });
      expect(result.current.page?.messages).toHaveLength(1);

      // 4. Stale loadOlder race: start loadOlder, trigger reload() before older resolves
      let resolveOlderStale!: (v: EventChatPage | null) => void;
      getChatSpy.mockReturnValueOnce(
        new Promise((r) => {
          resolveOlderStale = r;
        })
      );
      let olderStalePromise!: Promise<boolean>;
      act(() => {
        olderStalePromise = result.current.loadOlder();
      });

      getChatSpy.mockResolvedValueOnce({
        eventId: 'e1',
        messages: [makeMsg({ id: 'm1' })],
        hasMore: true,
        nextCursor: 'c1',
        archived: false,
        muted: false,
      });
      await act(async () => {
        await result.current.reload();
      });
      await act(async () => {
        resolveOlderStale({
          eventId: 'e1',
          messages: [makeMsg({ id: 'm0' })],
          hasMore: false,
          nextCursor: null,
          archived: false,
          muted: false,
        });
      });
      await expect(olderStalePromise).resolves.toBe(true);

      // 5. loadOlder resolves after page was patched to null -> hits `if (!current) return current;`
      let resolveOlderNull!: (v: EventChatPage | null) => void;
      getChatSpy.mockReturnValueOnce(
        new Promise((r) => {
          resolveOlderNull = r;
        })
      );
      let olderNullPromise!: Promise<boolean>;
      act(() => {
        olderNullPromise = result.current.loadOlder();
      });
      act(() => {
        result.current.patch(() => null as unknown as EventChatPage);
      });
      await act(async () => {
        resolveOlderNull({
          eventId: 'e1',
          messages: [makeMsg({ id: 'm0' })],
          hasMore: false,
          nextCursor: null,
          archived: false,
          muted: false,
        });
      });
      await expect(olderNullPromise).resolves.toBe(true);
    });
  });

  describe('EventDetailModal', () => {
    it('renders SwishPaymentCard for paid events with Swish and Swedish guest comment prompt', () => {
      const paidEvent: EventItem = makeEvent({
        id: 'paid-1',
        priceSEK: 120,
        isFree: false,
        swishNumber: '0701234567',
        swishRecipient: 'Sara',
      });
      const { unmount } = render(
        <EventDetailModal
          event={paidEvent}
          lang="en"
          viewerIsAuthenticated
          onClose={vi.fn()}
          onToggleRsvp={vi.fn()}
        />
      );
      expect(screen.getByText('Swish · 120 kr')).toBeInTheDocument();
      expect(screen.getByText('0701234567')).toBeInTheDocument();
      unmount();

      // Null event returns null
      const nullView = render(
        <EventDetailModal
          event={null}
          lang="en"
          viewerIsAuthenticated
          onClose={vi.fn()}
          onToggleRsvp={vi.fn()}
        />
      );
      expect(nullView.container.firstChild).toBeNull();
      nullView.unmount();

      // Guest comment sign-in prompt across fa, sv, en
      for (const [lang, label] of [
        ['fa', 'برای دیدن و نوشتن نظر وارد شوید'],
        ['sv', 'Logga in för att läsa och skriva'],
        ['en', 'Sign in to read and write comments'],
      ] as const) {
        const guestView = render(
          <EventDetailModal
            event={makeEvent({ id: `guest-${lang}`, isDemo: false })}
            lang={lang}
            viewerIsAuthenticated={false}
            onSignIn={vi.fn()}
            onClose={vi.fn()}
            onToggleRsvp={vi.fn()}
          />
        );
        expect(screen.getByRole('button', { name: label })).toBeInTheDocument();
        guestView.unmount();
      }
    });
  });
});
