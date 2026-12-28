'use client';

import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { useApp } from '@/context/AppContext';
import { User, type IconComponent } from '@/components/icons';
import { localizedHref } from '@/lib/routes';
import { avatarImage } from '@/lib/images';
import { guestNavLinks, memberNavLinks, useActiveNavIndex, type NavLink } from './navLinks';
import styles from './MobileNav.module.css';

const MAX_BADGE = 99;

const Swell: React.FC<{ side: string }> = ({ side }) => (
  <svg
    viewBox="0 0 16 80"
    preserveAspectRatio="none"
    className={`${styles.swell} ${side}`}
    aria-hidden="true"
  >
    <path d="M0 10C5 10 8 7 8 0h8v80H8c0-7-3-10-8-10Z" />
  </svg>
);

const TabIcon: React.FC<{ Icon: IconComponent; avatar?: string }> = ({ Icon, avatar }) =>
  avatar ? (
    <Image
      {...avatarImage(avatar)}
      alt=""
      width={26}
      height={26}
      sizes="26px"
      className="h-[26px] w-[26px] rounded-full border border-white/70 object-cover"
    />
  ) : (
    <Icon size={28} />
  );

/**
 * Floating bottom navigation for phones and tablets.
 *
 * A dark pill within thumb reach, like a native app: every tab is an icon, and
 * the current one sits under a gold glass lens with its label. The header keeps the
 * brand, the language switcher and the hamburger menu.
 */
export const MobileNav: React.FC = () => {
  const pathname = usePathname();
  const { isAuthenticated, t, pendingInvitesCount, unreadMessagesCount, currentUser, lang } =
    useApp();

  const links: (NavLink & { avatar?: string })[] = isAuthenticated
    ? [
        ...memberNavLinks(t, { invites: pendingInvitesCount, chat: unreadMessagesCount }),
        {
          href: '/profile',
          label: t.profile,
          Icon: User,
          avatar: currentUser.avatarUrl,
        },
      ]
    : guestNavLinks(t);
  const active = useActiveNavIndex(pathname, links);
  const isRtl = lang === 'fa';
  // The pill ends inside the lens on the outermost tabs, so nothing swells there.
  const endsLeft = active === (isRtl ? links.length - 1 : 0);
  const endsRight = active === (isRtl ? 0 : links.length - 1);

  return (
    <nav
      aria-label={t.mainNavigation}
      data-mobile-nav
      className={`${styles.bar} fixed inset-x-3 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-40 mx-auto max-w-md rounded-full px-1.5 lg:hidden`}
    >
      {active >= 0 ? (
        <div className={styles.track} aria-hidden="true">
          <div
            className={`${styles.slot} relative`}
            style={{
              width: `${100 / links.length}%`,
              transform: `translateX(${(isRtl ? -100 : 100) * active}%)`,
            }}
          >
            <div className={styles.lens}>
              <span
                className={`${styles.pill} ${endsLeft ? styles.endLeft : ''} ${
                  endsRight ? styles.endRight : ''
                }`}
              />
              {endsLeft ? null : <Swell side={styles.swellLeft} />}
              {endsRight ? null : <Swell side={styles.swellRight} />}
            </div>
          </div>
        </div>
      ) : null}

      <div className="relative flex h-[60px] items-stretch">
        {links.map(({ href, label, Icon, badge, avatar }, index) => {
          const isActive = index === active;
          return (
            <Link
              key={href}
              href={localizedHref(lang, href)}
              aria-current={isActive ? (href.includes('#') ? 'location' : 'page') : undefined}
              className={`${styles.tab} group flex min-w-0 flex-1 touch-manipulation select-none flex-col items-center justify-center gap-1 rounded-full`}
            >
              <span
                className="relative transition-transform duration-200 group-active:scale-90"
              >
                <TabIcon Icon={Icon} avatar={avatar} />
                {badge ? (
                  <span className="absolute -end-2.5 -top-1.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full border-2 border-[#152420] bg-[#c8101a] px-1 text-[10px] font-extrabold leading-none text-white">
                    {badge > MAX_BADGE ? `${MAX_BADGE}+` : badge}
                    <span className="sr-only"> {t.unreadBadge}</span>
                  </span>
                ) : null}
              </span>
              <span
                className={
                  isActive ? 'whitespace-nowrap text-[10px] font-bold leading-none' : 'sr-only'
                }
              >
                {label}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
};
