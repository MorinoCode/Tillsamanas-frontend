import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import PersianTermsPage, { metadata as persianTermsMetadata } from '@/app/(fa)/terms/page';
import PersianChildSafetyPage, {
  metadata as persianChildSafetyMetadata,
} from '@/app/(fa)/child-safety/page';
import { TermsOfService, TERMS_COPY } from '@/components/legal/TermsOfService';
import { ChildSafetyStandards, CHILD_SAFETY_COPY } from '@/components/legal/ChildSafetyStandards';
import { DeleteAccountModal } from '@/components/app/profile/DeleteAccountModal';
import { getProfileAccountCopy } from '@/components/app/profile/profileCopy';
import { Footer } from '@/components/Footer';
import { LANGUAGES, appRouteMetadata } from '@/lib/routes';
import { SAFETY_EMAIL } from '@/lib/siteConfig';

describe('Apple App Store & Google Play store compliance pages and controls', () => {
  it('publishes Terms of Service (EULA) in fa, sv, and en with zero-tolerance, 24h SLA, and Swish disclosure', () => {
    expect(persianTermsMetadata).toEqual(appRouteMetadata('terms', 'fa'));
    for (const lang of LANGUAGES) {
      const copy = TERMS_COPY[lang];
      const serialized = JSON.stringify(copy);
      expect(serialized).toContain(SAFETY_EMAIL);
      expect(serialized).toContain('Swish');
      expect(serialized).toMatch(/24|۲۴/);
      const { unmount } = render(<TermsOfService lang={lang} />);
      expect(screen.getByRole('heading', { level: 1, name: copy.title })).toBeInTheDocument();
      unmount();
    }
    const { unmount } = render(<PersianTermsPage />);
    expect(screen.getByRole('heading', { level: 1, name: TERMS_COPY.fa.title })).toBeInTheDocument();
    unmount();
  });

  it('publishes Child Safety Standards (CSAE) in fa, sv, and en with Polisen/NCMEC and safety contact', () => {
    expect(persianChildSafetyMetadata).toEqual(appRouteMetadata('child-safety', 'fa'));
    for (const lang of LANGUAGES) {
      const copy = CHILD_SAFETY_COPY[lang];
      const serialized = JSON.stringify(copy);
      expect(serialized).toContain('CSAE');
      expect(serialized).toContain('NCMEC');
      const { unmount } = render(<ChildSafetyStandards lang={lang} />);
      expect(screen.getByRole('heading', { level: 1, name: copy.title })).toBeInTheDocument();
      expect(screen.getByText(SAFETY_EMAIL)).toBeInTheDocument();
      unmount();
    }
    const { unmount } = render(<PersianChildSafetyPage />);
    expect(
      screen.getByRole('heading', { level: 1, name: CHILD_SAFETY_COPY.fa.title })
    ).toBeInTheDocument();
    unmount();
  });

  it('links Terms of Service and Child Safety from the Footer in all three languages', () => {
    for (const lang of LANGUAGES) {
      const prefix = lang === 'fa' ? '' : `/${lang}`;
      const { unmount } = render(<Footer lang={lang} />);
      expect(document.querySelector(`footer a[href="${prefix}/terms"]`)).toBeTruthy();
      expect(document.querySelector(`footer a[href="${prefix}/child-safety"]`)).toBeTruthy();
      unmount();
    }
  });

  it('allows passwordless Apple/Google accounts to delete their account in-app by typing DELETE', () => {
    const onSubmit = vi.fn((e: React.FormEvent) => e.preventDefault());
    const onPasswordChange = vi.fn();
    const copy = getProfileAccountCopy('en');

    const { rerender } = render(
      <DeleteAccountModal
        open
        accountCopy={copy}
        hasPassword={false}
        password=""
        error={null}
        deleting={false}
        onPasswordChange={onPasswordChange}
        onClose={vi.fn()}
        onSubmit={onSubmit}
      />
    );

    const input = screen.getByLabelText(/type delete/i);
    expect(input).toHaveAttribute('type', 'text');
    expect(screen.getByRole('button', { name: copy.confirm })).toBeDisabled();

    fireEvent.change(input, { target: { value: 'DELETE' } });
    expect(onPasswordChange).toHaveBeenCalledWith('DELETE');

    rerender(
      <DeleteAccountModal
        open
        accountCopy={copy}
        hasPassword={false}
        password="DELETE"
        error={null}
        deleting={false}
        onPasswordChange={onPasswordChange}
        onClose={vi.fn()}
        onSubmit={onSubmit}
      />
    );
    const submitBtn = screen.getByRole('button', { name: copy.confirm });
    expect(submitBtn).toBeEnabled();
    fireEvent.click(submitBtn);
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });
});
