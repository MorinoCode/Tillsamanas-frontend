'use client';

import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { Calendar, Compass, Mail, MessageCircle, User as UserIcon } from '@/components/icons';
import { useApp } from '@/context/AppContext';
import { localizedHref, pathWithoutLocale } from '@/lib/routes';
import { avatarImage } from '@/lib/images';

/**
 * App-style bottom tab bar for signed-in members on phones and tablets.
 *
 * The header keeps the brand and the hamburger menu; navigation lives within
 * thumb reach here, like a native app. Guests get the landing header only, so
 * nothing renders for them.
 */
export const MobileNav: React.FC = () => {
  const pathname = usePathname();
  const { isAuthenticated, t, pendingInvitesCount, unreadMessagesCount, currentUser, lang } =
    useApp();

  if (!isAuthenticated) {
    return null;
  }

  const navItems = [
    { href: '/events', label: t.events, icon: Calendar },
    { href: '/nearby', label: t.nearby, icon: Compass },
    { href: '/invites', label: t.invites, icon: Mail, badge: pendingInvitesCount },
    { href: '/chat', label: t.chat, icon: MessageCircle, badge: unreadMessagesCount },
    {
      href: '/profile',
      label: t.profile,
      icon: UserIcon,
      avatar: currentUser.avatarUrl,
    },
  ];

  return (
    <nav
      aria-label={t.mainNavigation}
      data-mobile-nav
      className="fixed inset-x-0 bottom-0 z-40 border-t border-line/80 bg-paper/95 pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] shadow-[0_-10px_28px_-20px_rgba(21,36,32,0.5)] backdrop-blur-xl lg:hidden"
    >
      <div className="mx-auto flex h-14 max-w-lg items-stretch justify-around px-2">
        {navItems.map((item) => {
          const Icon = item.icon;
          const avatar = item.avatar;
          const normalizedPath = pathWithoutLocale(pathname);
          const isActive =
            normalizedPath === item.href ||
            (item.href !== '/' && normalizedPath.startsWith(`${item.href}/`));

          return (
            <Link
              key={item.href}
              href={localizedHref(lang, item.href)}
              aria-current={isActive ? 'page' : undefined}
              className={`group relative flex h-full flex-1 touch-manipulation select-none items-center justify-center transition ${
                isActive ? 'text-brand' : 'text-ink/65 hover:text-ink'
              }`}
            >
              <span className="sr-only">{item.label}</span>
              <span
                className={`relative flex h-9 w-12 items-center justify-center rounded-full transition duration-200 group-active:scale-90 ${
                  isActive ? 'bg-brand-wash' : ''
                }`}
              >
                {avatar ? (
                  <Image
                    {...avatarImage(avatar)}
                    alt=""
                    width={26}
                    height={26}
                    sizes="26px"
                    className={`h-[26px] w-[26px] rounded-full object-cover transition ${
                      isActive
                        ? 'ring-2 ring-brand ring-offset-2 ring-offset-paper'
                        : 'border border-line'
                    }`}
                  />
                ) : (
                  <Icon
                    className={`h-6 w-6 transition-transform duration-200 ${
                      isActive ? 'scale-110' : ''
                    }`}
                    aria-hidden="true"
                  />
                )}
                {item.badge && item.badge > 0 ? (
                  <span className="absolute -end-0.5 -top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full border-2 border-paper bg-[#c8101a] px-1 text-[10px] font-extrabold leading-none text-white">
                    {item.badge > 99 ? '99+' : item.badge}
                    <span className="sr-only"> {t.unreadBadge}</span>
                  </span>
                ) : null}
              </span>
              {isActive ? (
                <span
                  className="absolute bottom-1 h-1 w-1 rounded-full bg-brand"
                  aria-hidden="true"
                />
              ) : null}
            </Link>
          );
        })}
      </div>
    </nav>
  );
};
