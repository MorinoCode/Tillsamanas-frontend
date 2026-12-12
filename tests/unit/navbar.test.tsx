import React from 'react';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { Navbar } from '@/components/Navbar';
import { AppProvider } from '@/context/AppContext';
import { api } from '@/lib/api';
import {
  invokeReactHandler,
  member,
  renderWithApp,
  routerMock,
  setPathname,
} from './support/harness';
import { stubGuestBoundary, stubMemberBoundary } from './support/boundaries';
import type { NotificationItem } from '@/lib/types';

function stubGuest(): void {
  stubGuestBoundary();
}

function notifications(): NotificationItem[] {
  const now = new Date().toISOString();
  return [
    {
      id: 'n1',
      type: 'EVENT_CANCELLED',
      data: { title: 'Poetry' },
      readAt: null,
      createdAt: now,
    },
    {
      id: 'n2',
      type: 'INVITE_RECEIVED',
      data: { senderName: 'Nima' },
      readAt: now,
      createdAt: now,
    },
    {
      id: 'n3',
      type: 'EVENT_RSVP_APPROVED',
      data: { eventTitle: 'Fika', reason: 'Bring a book' },
      readAt: null,
      createdAt: now,
    },
    {
      id: 'n4',
      type: 'REPORT_RESOLVED',
      data: {},
      readAt: now,
      createdAt: now,
    },
  ];
}

async function stubMember(items: NotificationItem[] = notifications()): Promise<void> {
  stubMemberBoundary({ notifications: items });
}

describe('Navbar', () => {
  it('renders guest navigation, language links and mobile auth entry points', async () => {
    stubGuest();
    await renderWithApp(<Navbar />, { pathname: '/en/events' });

    expect(screen.getByRole('navigation', { name: /main/i })).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: /language/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /events/i })).toHaveAttribute(
      'href',
      '/en/events'
    );
    expect(screen.getByRole('link', { name: /^en/i })).toHaveAttribute('aria-current', 'true');
    expect(
      screen.queryByRole('button', { name: 'Notifications' })
    ).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /open menu/i }));
    const menu = document.getElementById('mobile-menu') as HTMLElement;
    expect(menu).toBeInTheDocument();
    expect(within(menu).getByRole('link', { name: /events/i })).toBeInTheDocument();
    fireEvent.click(within(menu).getByRole('button', { name: 'Sign In' }));
    expect(menu).not.toBeInTheDocument();
    expect(await screen.findByRole('dialog', { name: 'Sign In' })).toBeInTheDocument();
  });

  it('renders Swedish guest navigation and opens auth from the mobile menu', async () => {
    stubGuest();
    await renderWithApp(<Navbar />, { pathname: '/sv/events' });
    expect(screen.getByRole('link', { name: /Evenemang/i })).toHaveAttribute(
      'href',
      '/sv/events'
    );
    fireEvent.click(screen.getByRole('button', { name: /öppna menyn/i }));
    const menu = document.getElementById('mobile-menu') as HTMLElement;
    fireEvent.click(within(menu).getByRole('button', { name: 'Logga in' }));
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
  });

  it('opens guest auth buttons and closes via the dialog', async () => {
    stubGuest();
    await renderWithApp(<Navbar />, { pathname: '/events' });

    fireEvent.click(screen.getByRole('button', { name: /ورود/ }));
    const dialog = await screen.findByRole('dialog', { name: /ورود/ });
    fireEvent.click(within(dialog).getByRole('button', { name: 'بستن' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /ثبت‌نام/ }));
    expect(await screen.findByRole('dialog', { name: /ثبت‌نام/ })).toBeInTheDocument();
  });

  it('renders member badges, notification routing and the profile menu', async () => {
    await stubMember();
    await renderWithApp(<Navbar />, { pathname: '/en/invites' });

    const profile = await screen.findByRole('button', { name: /Sara/i });
    expect(screen.getByRole('link', { name: /invites/i })).toHaveAttribute(
      'aria-current',
      'page'
    );
    expect(screen.getByRole('link', { name: /events/i })).not.toHaveAttribute('aria-current');
    expect(screen.getByRole('button', { name: /create event|host/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Notifications' }));
    expect(document.getElementById('notifications-panel')).toHaveClass(
      'fixed',
      'inset-x-2',
      'sm:w-[min(20rem,calc(100vw-1rem))]'
    );
    expect(screen.getByText('“Poetry” was cancelled')).toBeInTheDocument();
    expect(screen.getByText('Nima invited you')).toBeInTheDocument();
    expect(screen.getByText('Your request for “Fika” was approved')).toBeInTheDocument();
    expect(screen.getByText('Host’s reason: Bring a book')).toBeInTheDocument();
    // Opening the bell must not clear unseen rows.
    expect(api.markAllNotificationsRead).not.toHaveBeenCalled();
    expect(api.markNotificationRead).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: /mark all read/i }));
    await waitFor(() => expect(api.markAllNotificationsRead).toHaveBeenCalled());
    expect(api.markNotificationRead).not.toHaveBeenCalled();

    fireEvent.click(profile);
    const dropdown = document.getElementById('profile-disclosure') as HTMLElement;
    expect(within(dropdown).getByText('Sara')).toBeInTheDocument();
    expect(within(dropdown).getByText('Stockholm, Sweden')).toBeInTheDocument();
    fireEvent.click(within(dropdown).getByRole('button', { name: 'Log Out' }));
    expect(api.logout).toHaveBeenCalled();
  });

  it('labels the member city country in Swedish', async () => {
    await stubMember([]);
    await renderWithApp(<Navbar />, { pathname: '/sv/events' });
    const profile = await screen.findByRole('button', { name: /Sara/i });
    fireEvent.click(profile);
    const dropdown = document.getElementById('profile-disclosure') as HTMLElement;
    expect(within(dropdown).getByText('Stockholm, Sverige')).toBeInTheDocument();
    expect(within(dropdown).queryByText('Stockholm, Sweden')).not.toBeInTheDocument();
  });

  it('closes the profile menu on Escape and outside pointer events', async () => {
    await stubMember([]);
    await renderWithApp(<Navbar />, { pathname: '/en/events' });
    const profile = await screen.findByRole('button', { name: /Sara/i });

    fireEvent.click(profile);
    expect(document.getElementById('profile-disclosure')).toBeInTheDocument();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(document.getElementById('profile-disclosure')).not.toBeInTheDocument();
    expect(profile).toHaveFocus();

    fireEvent.click(profile);
    fireEvent.mouseDown(document.body);
    expect(document.getElementById('profile-disclosure')).not.toBeInTheDocument();

    fireEvent.click(profile);
    fireEvent.touchStart(document.body);
    expect(document.getElementById('profile-disclosure')).not.toBeInTheDocument();
  });

  it('keeps the profile menu open for a pointer event without a target', async () => {
    await stubMember([]);
    await renderWithApp(<Navbar />, { pathname: '/en/events' });
    const profile = await screen.findByRole('button', { name: /Sara/i });

    fireEvent.click(profile);
    expect(document.getElementById('profile-disclosure')).toBeInTheDocument();

    const event = new MouseEvent('mousedown', { bubbles: true });
    Object.defineProperty(event, 'target', { value: null });
    document.dispatchEvent(event);

    expect(document.getElementById('profile-disclosure')).toBeInTheDocument();
  });

  it('routes every notification type and closes the menus from their links', async () => {
    await stubMember([
      { id: 'n5', type: 'EVENT_UPDATED', data: { title: 'Moved' }, readAt: null, createdAt: new Date().toISOString() },
      { id: 'n6', type: 'EVENT_RSVP_REJECTED', data: { eventTitle: 'Fika', reason: 'Full' }, readAt: null, createdAt: new Date().toISOString() },
      { id: 'n7', type: 'INVITE_ACCEPTED', data: { acceptedByName: 'Ali' }, readAt: null, createdAt: new Date().toISOString() },
      { id: 'n8', type: 'HOST_REVIEW_APPROVED', data: {}, readAt: null, createdAt: new Date().toISOString() },
      { id: 'n9', type: 'HOST_REVIEW_REJECTED', data: {}, readAt: null, createdAt: new Date().toISOString() },
      { id: 'n10', type: 'REPORT_DISMISSED', data: {}, readAt: null, createdAt: new Date().toISOString() },
    ]);
    await renderWithApp(<Navbar />, { pathname: '/sv/events' });
    const profile = await screen.findByRole('button', { name: /Sara/i });
    fireEvent.click(profile);
    const dropdown = document.getElementById('profile-disclosure') as HTMLElement;
    fireEvent.keyDown(document, { key: 'Enter' });
    expect(document.getElementById('profile-disclosure')).toBeInTheDocument();
    fireEvent.mouseDown(within(dropdown).getByText('Sara'));
    expect(document.getElementById('profile-disclosure')).toBeInTheDocument();
    fireEvent.mouseDown(profile);
    expect(document.getElementById('profile-disclosure')).toBeInTheDocument();
    fireEvent.click(within(dropdown).getByRole('link', { name: /Profil/i }));
    expect(document.getElementById('profile-disclosure')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Aviseringar' }));
    const panel = document.querySelector('.max-h-80') as HTMLElement;
    const expectedCopy = [
      '“Moved” ändrades',
      'Din begäran till “Fika” avslogs',
      'Ali accepterade din inbjudan',
      'Din värdansökan godkändes',
      'Din värdansökan godkändes inte',
      'Din anmälan granskades; inga åtgärder behövdes',
    ];
    for (const copy of expectedCopy) {
      expect(within(panel).getByText(copy)).toBeInTheDocument();
    }
    expect(within(panel).getByText('“Moved” ändrades').closest('a')).toHaveAttribute(
      'href',
      '/sv/events'
    );
    expect(within(panel).getByText('Ali accepterade din inbjudan').closest('a')).toHaveAttribute(
      'href',
      '/sv/chat'
    );
    fireEvent.click(within(panel).getByText('Ali accepterade din inbjudan'));
    await waitFor(() => expect(document.querySelector('.max-h-80')).toBeNull());
    expect(api.markNotificationRead).toHaveBeenCalledWith('n7');

    fireEvent.click(screen.getByRole('button', { name: /öppna menyn|open menu/i }));
    const menu = document.getElementById('mobile-menu') as HTMLElement;
    fireEvent.click(within(menu).getByRole('link', { name: /Evenemang/i }));
    expect(document.getElementById('mobile-menu')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /öppna menyn|open menu/i }));
    const reopened = document.getElementById('mobile-menu') as HTMLElement;
    fireEvent.click(within(reopened).getByRole('link', { name: /Profil/i }));
    expect(document.getElementById('mobile-menu')).not.toBeInTheDocument();
  });

  it.each([
    ['en', 'Ali asked to join “Fika”', '/en/events'],
    ['fa', 'Ali درخواست شرکت در «Fika» را داد', '/events'],
    ['sv', 'Ali vill delta i “Fika”', '/sv/events'],
  ])('routes a host RSVP request to events in %s', async (lang, copy, href) => {
    await stubMember([
      {
        id: 'request-1',
        type: 'EVENT_RSVP_REQUESTED',
        data: { eventTitle: 'Fika', requesterName: 'Ali' },
        readAt: null,
        createdAt: new Date().toISOString(),
      },
    ]);
    await renderWithApp(<Navbar />, { pathname: `/${lang}/events` });
    await screen.findByRole('button', { name: /Sara/i });
    fireEvent.click(
      screen.getByRole('button', {
        name: lang === 'fa' ? 'اعلان‌ها' : lang === 'sv' ? 'Aviseringar' : 'Notifications',
      })
    );
    const notice = screen.getByText(copy);
    expect(notice.closest('a')).toHaveAttribute('href', href);
  });

  it.each([
    ['en', 'A member asked to join “the event”', 'Notifications'],
    ['sv', 'En medlem vill delta i “evenemanget”', 'Aviseringar'],
    ['fa', 'یک عضو درخواست شرکت در «رویداد» را داد', 'اعلان‌ها'],
  ])('falls back to generic names in a %s RSVP request', async (lang, copy, bell) => {
    await stubMember([
      {
        id: `request-${lang}`,
        type: 'EVENT_RSVP_REQUESTED',
        data: {},
        readAt: null,
        createdAt: new Date().toISOString(),
      },
    ]);
    await renderWithApp(<Navbar />, { pathname: `/${lang}/events` });
    await screen.findByRole('button', { name: /Sara/i });
    fireEvent.click(screen.getByRole('button', { name: bell }));
    expect(screen.getByText(copy)).toBeInTheDocument();
  });

  it('renders every Persian notification copy and target', async () => {
    const first: NotificationItem[] = [
      { id: 'p1', type: 'EVENT_CANCELLED', data: { title: 'Poetry' }, readAt: null, createdAt: new Date().toISOString() },
      { id: 'p2', type: 'EVENT_UPDATED', data: { title: 'Moved' }, readAt: null, createdAt: new Date().toISOString() },
      { id: 'p3', type: 'INVITE_RECEIVED', data: { senderName: 'Nima' }, readAt: null, createdAt: new Date().toISOString() },
      { id: 'p4', type: 'EVENT_RSVP_APPROVED', data: { eventTitle: 'Fika', reason: 'Bring a book' }, readAt: null, createdAt: new Date().toISOString() },
      { id: 'p5', type: 'EVENT_RSVP_REJECTED', data: { eventTitle: 'Fika', reason: 'Full' }, readAt: null, createdAt: new Date().toISOString() },
      { id: 'p6', type: 'REPORT_RESOLVED', data: {}, readAt: null, createdAt: new Date().toISOString() },
      { id: 'p7', type: 'REPORT_DISMISSED', data: {}, readAt: null, createdAt: new Date().toISOString() },
      { id: 'p8', type: 'HOST_REVIEW_APPROVED', data: {}, readAt: null, createdAt: new Date().toISOString() },
    ];
    await stubMember(first);
    const view = await renderWithApp(<Navbar />, { pathname: '/fa/events' });
    await screen.findByRole('button', { name: /Sara/i });
    fireEvent.click(screen.getByRole('button', { name: 'اعلان‌ها' }));
    const panel = document.querySelector('.max-h-80') as HTMLElement;
    const copies = [
      '«Poetry» لغو شد',
      '«Moved» تغییر کرد',
      'Nima تو را دعوت کرد',
      'درخواستت برای «Fika» تأیید شد',
      'درخواستت برای «Fika» رد شد',
      'گزارش شما بررسی شد و اقدام لازم انجام گرفت',
      'گزارش شما بررسی شد؛ در این مرحله اقدامی لازم نبود',
      'درخواست میزبانی شما تأیید شد',
    ];
    for (const copy of copies) {
      expect(within(panel).getByText(copy)).toBeInTheDocument();
    }
    expect(within(panel).getByText('Nima تو را دعوت کرد').closest('a')).toHaveAttribute(
      'href',
      '/invites'
    );
    view.unmount();

    await stubMember([
      { id: 'p9', type: 'HOST_REVIEW_REJECTED', data: {}, readAt: null, createdAt: new Date().toISOString() },
      { id: 'p10', type: 'INVITE_ACCEPTED', data: { acceptedByName: 'Ali' }, readAt: null, createdAt: new Date().toISOString() },
    ]);
    await renderWithApp(<Navbar />, { pathname: '/fa/events' });
    await screen.findByRole('button', { name: /Sara/i });
    fireEvent.click(screen.getByRole('button', { name: 'اعلان‌ها' }));
    expect(screen.getByText('درخواست میزبانی شما تأیید نشد')).toBeInTheDocument();
    expect(screen.getByText('Ali دعوتت را پذیرفت')).toBeInTheDocument();
  });

  it('opens both auth modes from the mobile menu', async () => {
    stubGuest();
    await renderWithApp(<Navbar />, { pathname: '/en/events' });

    fireEvent.click(screen.getByRole('button', { name: /open menu/i }));
    let menu = document.getElementById('mobile-menu') as HTMLElement;
    fireEvent.click(within(menu).getByRole('button', { name: 'Create Account' }));
    expect(await screen.findByRole('dialog', { name: /Create Account|Register/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));

    fireEvent.click(screen.getByRole('button', { name: /open menu/i }));
    menu = document.getElementById('mobile-menu') as HTMLElement;
    fireEvent.click(within(menu).getByRole('button', { name: 'Sign In' }));
    expect(await screen.findByRole('dialog', { name: /Sign In/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
  });

  it.each(['en', 'fa', 'sv'] as const)('renders the empty notification panel and closes it in %s', async (lang) => {
    stubMemberBoundary({
      notifications: [],
      invites: {
        received: [
          {
            id: 'i1',
            type: 'EVENT',
            status: 'PENDING',
            timestamp: 'Now',
            sender: member,
          },
        ],
        sent: [],
      },
    });
    await renderWithApp(<Navbar />, { pathname: `/${lang}/events` });
    await screen.findByRole('button', { name: /Sara/i });
    const trigger = screen.getByRole('button', {
      name: lang === 'fa' ? 'اعلان‌ها' : lang === 'sv' ? 'Aviseringar' : 'Notifications',
    });
    expect(screen.getAllByText('1').length).toBeGreaterThan(0);
    fireEvent.click(trigger);
    expect(
      screen.getByText(
        lang === 'fa'
          ? 'اعلانی ندارید.'
          : lang === 'sv'
            ? 'Inga aviseringar än.'
            : 'No notifications yet.'
      )
    ).toBeInTheDocument();
    fireEvent.click(trigger);
    expect(document.querySelector('.max-h-80')).toBeNull();

    if (lang === 'en') {
      fireEvent.click(screen.getByRole('button', { name: /open menu/i }));
      const menu = document.getElementById('mobile-menu') as HTMLElement;
      expect(within(menu).getByText('1')).toBeInTheDocument();
    }
  });

  it.each(['en', 'fa', 'sv'] as const)('renders the empty-city profile fallback in %s', async (lang) => {
    stubMemberBoundary({
      user: { ...member, city: '', avatarUrl: '' },
      notifications: [],
    });
    await renderWithApp(<Navbar />, { pathname: `/${lang}/events` });
    const profile = await screen.findByRole('button', { name: /Sara/i });
    fireEvent.click(profile);
    const dropdown = document.getElementById('profile-disclosure') as HTMLElement;
    expect(
      within(dropdown).getByText(
        lang === 'fa' ? 'شهر نامعلوم' : lang === 'sv' ? 'Okänd stad' : 'City not set'
      )
    ).toBeInTheDocument();
    expect(document.querySelector('img')?.getAttribute('src')).toContain(
      'avatar-placeholder'
    );
  });

  it.each(['en', 'fa', 'sv'] as const)('renders every notification fallback copy in %s', async (lang) => {
    const emptyData = new Date().toISOString();
    const types = [
      'EVENT_CANCELLED',
      'EVENT_UPDATED',
      'INVITE_RECEIVED',
      'EVENT_RSVP_APPROVED',
      'EVENT_RSVP_REJECTED',
      'INVITE_ACCEPTED',
    ] as const;
    await stubMember(
      types.map((type, index) => ({
        id: `fallback-${index}`,
        type,
        data: index === 0 ? (null as never) : {},
        readAt: null,
        createdAt: emptyData,
      }))
    );
    await renderWithApp(<Navbar />, { pathname: `/${lang}/events` });
    await screen.findByRole('button', { name: /Sara/i });
    fireEvent.click(
      screen.getByRole('button', {
        name: lang === 'fa' ? 'اعلان‌ها' : lang === 'sv' ? 'Aviseringar' : 'Notifications',
      })
    );
    const panel = document.querySelector('.max-h-80') as HTMLElement;
    const copies =
      lang === 'fa'
        ? [
            '«رویداد» لغو شد',
            '«رویداد» تغییر کرد',
            'یک عضو تو را دعوت کرد',
            'درخواستت برای «رویداد» تأیید شد',
            'درخواستت برای «رویداد» رد شد',
            'طرف مقابل دعوتت را پذیرفت',
          ]
        : lang === 'sv'
          ? [
              '“Evenemanget” ställdes in',
              '“Evenemanget” ändrades',
              'En medlem bjöd in dig',
              'Din begäran till “evenemanget” godkändes',
              'Din begäran till “evenemanget” avslogs',
              'Någon accepterade din inbjudan',
            ]
          : [
              '“Event” was cancelled',
              '“Event” changed',
              'A member invited you',
              'Your request for “the event” was approved',
              'Your request for “the event” was declined',
              'They accepted your invitation',
            ];
    for (const copy of copies) {
      expect(within(panel).getByText(copy)).toBeInTheDocument();
    }
  });

  it('covers the member mobile menu and unread badge cap', async () => {
    await stubMember(
      Array.from({ length: 10 }, (_, index) => ({
        id: `n${index}`,
        type: 'INVITE_ACCEPTED' as const,
        data: { acceptedByName: 'Nima' },
        readAt: null,
        createdAt: new Date().toISOString(),
      }))
    );
    await renderWithApp(<Navbar />, { pathname: '/en/events' });
    await screen.findByRole('button', { name: /Sara/i });
    expect(screen.getByText('9+')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /open menu/i }));
    const menu = document.getElementById('mobile-menu') as HTMLElement;
    expect(within(menu).getByRole('link', { name: /profile/i })).toBeInTheDocument();
    fireEvent.click(within(menu).getByRole('button', { name: 'Log Out' }));
    expect(api.logout).toHaveBeenCalled();
  });

  it('uses the server unread count when the loaded list is shorter', async () => {
    await stubMember([
      {
        id: 'n1',
        type: 'INVITE_ACCEPTED' as const,
        data: { acceptedByName: 'Nima' },
        readAt: null,
        createdAt: new Date().toISOString(),
      },
    ]);
    vi.mocked(api.getNotifications).mockResolvedValue({
      items: [
        {
          id: 'n1',
          type: 'INVITE_ACCEPTED',
          data: { acceptedByName: 'Nima' },
          readAt: null,
          createdAt: new Date().toISOString(),
        },
      ],
      unreadCount: 12,
    });
    await renderWithApp(<Navbar />, { pathname: '/en/events' });
    await screen.findByRole('button', { name: /Sara/i });
    expect(screen.getByText('9+')).toBeInTheDocument();
  });

  it('marks one unread row read, decrements the count and opens its target', async () => {
    await stubMember();
    routerMock.push.mockClear();
    await renderWithApp(<Navbar />, { pathname: '/en/events' });
    const bell = await screen.findByRole('button', { name: 'Notifications' });
    expect(bell).toHaveAccessibleDescription('2 unread notifications');

    fireEvent.click(bell);
    expect(api.markNotificationRead).not.toHaveBeenCalled();
    expect(api.markAllNotificationsRead).not.toHaveBeenCalled();

    const row = screen.getByText('“Poetry” was cancelled').closest('a') as HTMLElement;
    expect(row).toHaveAccessibleName(/Unread: “Poetry” was cancelled/);
    fireEvent.click(row);

    await waitFor(() => expect(api.markNotificationRead).toHaveBeenCalledWith('n1'));
    expect(routerMock.push).toHaveBeenCalledWith('/en/events');
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Notifications' })).toHaveAccessibleDescription(
        '1 unread notification'
      )
    );
  });

  it('shows one inline alert and restores the unread row when the read fails', async () => {
    await stubMember();
    routerMock.push.mockClear();
    vi.mocked(api.markNotificationRead).mockResolvedValueOnce(false);
    await renderWithApp(<Navbar />, { pathname: '/en/events' });
    const bell = await screen.findByRole('button', { name: 'Notifications' });
    fireEvent.click(bell);

    fireEvent.click(screen.getByText('“Poetry” was cancelled'));

    const panel = document.getElementById('notifications-panel') as HTMLElement;
    const alert = await within(panel).findByRole('alert');
    expect(alert).toHaveTextContent(
      'Could not update the notification. Check your connection and try again.'
    );
    expect(alert).toHaveFocus();
    expect(within(panel).getAllByRole('alert')).toHaveLength(1);
    expect(routerMock.push).not.toHaveBeenCalled();
    expect(panel).toBeInTheDocument();
    expect(bell).toHaveAccessibleDescription('2 unread notifications');
    expect(screen.getByText('“Poetry” was cancelled').closest('a')).toHaveAccessibleName(
      /Unread: “Poetry” was cancelled/
    );
  });

  it('does not rewrite a row that is already read', async () => {
    await stubMember();
    vi.mocked(api.markNotificationRead).mockClear();
    await renderWithApp(<Navbar />, { pathname: '/en/events' });
    fireEvent.click(await screen.findByRole('button', { name: 'Notifications' }));

    fireEvent.click(screen.getByText('Nima invited you'));

    await waitFor(() =>
      expect(document.getElementById('notifications-panel')).not.toBeInTheDocument()
    );
    expect(api.markNotificationRead).not.toHaveBeenCalled();
    expect(routerMock.push).toHaveBeenCalledWith('/en/invites');
  });

  it('focuses the destination heading after a cross-page notification', async () => {
    await stubMember();
    routerMock.push.mockClear();
    const view = await renderWithApp(
      <>
        <main>
          <h1>Events</h1>
        </main>
        <Navbar />
      </>,
      { pathname: '/en/events' }
    );
    fireEvent.click(await screen.findByRole('button', { name: 'Notifications' }));
    fireEvent.click(screen.getByText('Nima invited you'));
    await waitFor(() => expect(routerMock.push).toHaveBeenCalledWith('/en/invites'));

    setPathname('/en/invites');
    view.rerender(
      <AppProvider>
        <main>
          <h1>Invites</h1>
        </main>
        <Navbar />
      </AppProvider>
    );
    await waitFor(() =>
      expect(screen.getByRole('heading', { name: 'Invites' })).toHaveFocus()
    );
  });

  it('sends one request and keeps a late failure visible after the panel closes', async () => {
    await stubMember();
    routerMock.push.mockClear();
    let resolveRead!: (value: boolean) => void;
    vi.mocked(api.markNotificationRead).mockReturnValueOnce(
      new Promise((resolve) => {
        resolveRead = resolve;
      })
    );
    await renderWithApp(<Navbar />, { pathname: '/en/events' });
    fireEvent.click(await screen.findByRole('button', { name: 'Notifications' }));
    const row = screen.getByText('“Poetry” was cancelled').closest('a') as HTMLElement;

    fireEvent.click(row);
    fireEvent.click(row);
    expect(api.markNotificationRead).toHaveBeenCalledTimes(1);

    fireEvent.keyDown(document, { key: 'Escape' });
    await waitFor(() =>
      expect(document.getElementById('notifications-panel')).not.toBeInTheDocument()
    );
    await act(async () => {
      resolveRead(false);
    });
    expect(routerMock.push).not.toHaveBeenCalled();
    expect(
      screen.getByRole('button', { name: 'Notifications' })
    ).toHaveAccessibleDescription('2 unread notifications');

    fireEvent.click(screen.getByRole('button', { name: 'Notifications' }));
    const panel = document.getElementById('notifications-panel') as HTMLElement;
    expect(await within(panel).findByRole('alert')).toHaveFocus();
  });

  it('does not navigate when a successful read resolves after the panel closes', async () => {
    await stubMember();
    routerMock.push.mockClear();
    let resolveRead!: (value: boolean) => void;
    vi.mocked(api.markNotificationRead).mockReturnValueOnce(
      new Promise((resolve) => {
        resolveRead = resolve;
      })
    );
    await renderWithApp(<Navbar />, { pathname: '/en/events' });
    fireEvent.click(await screen.findByRole('button', { name: 'Notifications' }));
    fireEvent.click(screen.getByText('“Poetry” was cancelled'));
    fireEvent.keyDown(document, { key: 'Escape' });
    await waitFor(() =>
      expect(document.getElementById('notifications-panel')).not.toBeInTheDocument()
    );

    await act(async () => {
      resolveRead(true);
    });
    expect(routerMock.push).not.toHaveBeenCalled();
  });

  it('keeps bulk read explicit, single-shot and recoverable', async () => {
    await stubMember();
    let resolveAll!: (value: boolean) => void;
    vi.mocked(api.markAllNotificationsRead).mockReturnValueOnce(
      new Promise((resolve) => {
        resolveAll = resolve;
      })
    );
    await renderWithApp(<Navbar />, { pathname: '/en/events' });
    fireEvent.click(await screen.findByRole('button', { name: 'Notifications' }));
    const markAll = screen.getByRole('button', { name: 'Mark all read' });

    invokeReactHandler(markAll, 'onClick');
    invokeReactHandler(markAll, 'onClick');
    expect(api.markAllNotificationsRead).toHaveBeenCalledTimes(1);

    await act(async () => {
      resolveAll(false);
    });
    const panel = document.getElementById('notifications-panel') as HTMLElement;
    expect(await within(panel).findByRole('alert')).toHaveTextContent(
      'Could not update the notification. Check your connection and try again.'
    );

    vi.mocked(api.markAllNotificationsRead).mockResolvedValueOnce(true);
    fireEvent.click(screen.getByRole('button', { name: 'Mark all read' }));
    await waitFor(() =>
      expect(within(panel).queryByRole('alert')).not.toBeInTheDocument()
    );
    expect(
      screen.getByRole('button', { name: 'Notifications' })
    ).not.toHaveAccessibleDescription();
  });

  it('closes the notification bell on Escape and outside pointers', async () => {
    await stubMember([]);
    await renderWithApp(<Navbar />, { pathname: '/en/events' });
    await screen.findByRole('button', { name: /Sara/i });
    const bell = screen.getByRole('button', { name: 'Notifications' });

    fireEvent.click(bell);
    const panel = document.getElementById('notifications-panel') as HTMLElement;
    fireEvent.keyDown(document, { key: 'Enter' });
    expect(document.getElementById('notifications-panel')).toBeInTheDocument();
    fireEvent.mouseDown(panel);
    expect(document.getElementById('notifications-panel')).toBeInTheDocument();
    fireEvent.mouseDown(bell);
    expect(document.getElementById('notifications-panel')).toBeInTheDocument();

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(document.getElementById('notifications-panel')).not.toBeInTheDocument();
    expect(bell).toHaveFocus();

    fireEvent.click(bell);
    fireEvent.mouseDown(document.body);
    expect(document.getElementById('notifications-panel')).not.toBeInTheDocument();

    fireEvent.click(bell);
    fireEvent.touchStart(document.body);
    expect(document.getElementById('notifications-panel')).not.toBeInTheDocument();

    fireEvent.click(bell);
    const event = new MouseEvent('mousedown', { bubbles: true });
    Object.defineProperty(event, 'target', { value: null });
    document.dispatchEvent(event);
    expect(document.getElementById('notifications-panel')).toBeInTheDocument();
  });

  it('closes the mobile menu on Escape and returns focus', async () => {
    stubGuest();
    await renderWithApp(<Navbar />, { pathname: '/en/events' });
    const toggle = screen.getByRole('button', { name: /open menu/i });

    fireEvent.click(toggle);
    expect(document.getElementById('mobile-menu')).toBeInTheDocument();
    fireEvent.keyDown(document, { key: 'Enter' });
    expect(document.getElementById('mobile-menu')).toBeInTheDocument();

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(document.getElementById('mobile-menu')).not.toBeInTheDocument();
    expect(toggle).toHaveFocus();
  });

  it('keeps the query string when switching language', async () => {
    stubGuest();
    window.history.replaceState({}, '', '/en/events?redirect=%2Fen%2Fnearby');
    try {
      await renderWithApp(<Navbar />, { pathname: '/en/events' });
      expect(screen.getByRole('link', { name: /^sv/i })).toHaveAttribute(
        'href',
        '/sv/events?redirect=%2Fen%2Fnearby'
      );
    } finally {
      window.history.replaceState({}, '', '/');
    }
  });

  it('does not navigate away when the profile-menu logout fails', async () => {
    await stubMember([]);
    await renderWithApp(<Navbar />, { pathname: '/en/events' });
    vi.mocked(api.logout).mockResolvedValueOnce(false);
    fireEvent.click(await screen.findByRole('button', { name: /Sara/i }));
    const dropdown = document.getElementById('profile-disclosure') as HTMLElement;
    fireEvent.click(within(dropdown).getByRole('button', { name: 'Log Out' }));
    await waitFor(() => expect(api.logout).toHaveBeenCalled());
    expect(screen.getByRole('button', { name: /Sara/i })).toBeInTheDocument();
  });

  it('does not navigate away when the mobile-menu logout fails', async () => {
    await stubMember([]);
    await renderWithApp(<Navbar />, { pathname: '/en/events' });
    vi.mocked(api.logout).mockResolvedValueOnce(false);
    fireEvent.click(await screen.findByRole('button', { name: /open menu/i }));
    const menu = document.getElementById('mobile-menu') as HTMLElement;
    fireEvent.click(within(menu).getByRole('button', { name: 'Log Out' }));
    await waitFor(() => expect(api.logout).toHaveBeenCalled());
    expect(screen.getByRole('button', { name: /Sara/i })).toBeInTheDocument();
  });

  it('composes the extracted notification bell for a member', async () => {
    await stubMember([]);
    await renderWithApp(<Navbar />, { pathname: '/en/events' });
    const bell = await screen.findByRole('button', { name: 'Notifications' });

    fireEvent.click(bell);
    expect(document.getElementById('notifications-panel')).toBeInTheDocument();
  });
});
