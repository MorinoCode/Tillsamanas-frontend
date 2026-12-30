import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { api } from '@/lib/api';
import { DICTIONARY, interestLabel } from '@/lib/i18n';
import { OnboardingModal } from '@/components/app/modals/OnboardingModal';
import { OnboardingSteps } from '@/components/app/onboarding/OnboardingSteps';
import { CreateEventModal } from '@/components/app/modals/CreateEventModal';
import {
  CREATE_EVENT_COPY,
  validateAndBuildEventPayload,
} from '@/components/app/modals/create-event/createEventCopy';
import { ImageUploadField } from '@/components/app/ImageUploadField';
import { member } from './support/harness';
import type { User } from '@/lib/types';

describe('Onboarding, CreateEvent, and ImageUploadField component coverage', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('ImageUploadField', () => {
    it('validates file type/extension/size, handles upload success, errors, exceptions, and button click', async () => {
      const onUploaded = vi.fn();
      const uploadSpy = vi.spyOn(api, 'uploadImage');

      render(<ImageUploadField kind="avatar" lang="en" onUploaded={onUploaded} />);

      const input = document.querySelector('input[type="file"]') as HTMLInputElement;
      const inputClickSpy = vi.spyOn(input, 'click').mockImplementation(() => {});
      fireEvent.click(screen.getByRole('button', { name: 'Upload image (WebP)' }));
      expect(inputClickSpy).toHaveBeenCalled();

      // 1. No file selected -> returns early
      fireEvent.change(input, { target: { files: [] } });
      expect(uploadSpy).not.toHaveBeenCalled();

      // 2. Disallowed MIME type
      const pdfFile = new File(['abc'], 'doc.pdf', { type: 'application/pdf' });
      fireEvent.change(input, { target: { files: [pdfFile] } });
      expect(screen.getByRole('alert')).toHaveTextContent(
        'Only JPEG, PNG, and WebP images are supported.'
      );

      // 3. Empty MIME type with invalid extension
      const badExtFile = new File(['abc'], 'notes.txt', { type: '' });
      fireEvent.change(input, { target: { files: [badExtFile] } });
      expect(screen.getByRole('alert')).toHaveTextContent(
        'Only JPEG, PNG, and WebP images are supported.'
      );

      // 4. Oversized file (> 5 MB) with empty MIME but valid .jpg extension
      const bigFile = new File(['x'], 'camera.jpg', { type: '' });
      Object.defineProperty(bigFile, 'size', { value: 6 * 1024 * 1024 });
      fireEvent.change(input, { target: { files: [bigFile] } });
      expect(screen.getByRole('alert')).toHaveTextContent('Image must be 5 MB or smaller.');

      // 5. Valid file -> pending uploading state -> success
      let resolveUpload!: (v: { success: boolean; url?: string; error?: string }) => void;
      uploadSpy.mockReturnValueOnce(
        new Promise((r) => {
          resolveUpload = r;
        })
      );
      const validFile = new File(['img'], 'pic.webp', { type: 'image/webp' });
      fireEvent.change(input, { target: { files: [validFile] } });
      expect(await screen.findByRole('button', { name: 'Optimizing & uploading…' })).toBeDisabled();
      await act(async () => {
        resolveUpload({ success: true, url: '/uploads/pic.webp' });
      });
      await waitFor(() => expect(onUploaded).toHaveBeenCalledWith('/uploads/pic.webp'));

      // 6. API returns custom error
      uploadSpy.mockResolvedValueOnce({ success: false, error: 'Too corrupt' });
      fireEvent.change(input, { target: { files: [validFile] } });
      expect(await screen.findByRole('alert')).toHaveTextContent('Too corrupt');

      // 7. API returns failure without error message -> default copy.failed
      uploadSpy.mockResolvedValueOnce({ success: false });
      fireEvent.change(input, { target: { files: [validFile] } });
      expect(await screen.findByRole('alert')).toHaveTextContent(
        'Could not upload image. Please try again.'
      );

      // 8. API rejects -> catch -> copy.failed
      uploadSpy.mockRejectedValueOnce(new Error('network'));
      fireEvent.change(input, { target: { files: [validFile] } });
      expect(await screen.findByRole('alert')).toHaveTextContent(
        'Could not upload image. Please try again.'
      );
    });
  });

  describe('OnboardingModal', () => {
    it('steps through all 3 steps in fa, sv, and en, toggles interests/languages, picks avatar, and submits', async () => {
      const onComplete = vi.fn().mockResolvedValue(undefined);
      const onSkip = vi.fn();

      // Closed initially -> returns null
      const closed = render(
        <OnboardingModal open={false} user={member} lang="en" onComplete={onComplete} onSkip={onSkip} />
      );
      expect(closed.container.firstChild).toBeNull();
      closed.unmount();

      // Empty user fields to exercise fallbacks in state init and useEffect
      const bareUser: User = {
        ...member,
        city: '',
        interests: undefined as unknown as string[],
        languages: [],
        avatarUrl: '',
        bio: '',
      };

      for (const lang of ['fa', 'sv', 'en'] as const) {
        onComplete.mockClear();
        onSkip.mockClear();
        const isEn = lang === 'en';
        const { unmount } = render(
          <OnboardingModal
            open
            user={isEn ? bareUser : member}
            lang={lang}
            onComplete={onComplete}
            onSkip={onSkip}
          />
        );

        const nextLabel = lang === 'fa' ? 'مرحله بعد' : lang === 'sv' ? 'Nästa' : 'Next';
        const backLabel = lang === 'fa' ? 'قبلی' : lang === 'sv' ? 'Tillbaka' : 'Back';
        const finishLabel =
          lang === 'fa' ? 'تکمیل پروفایل' : lang === 'sv' ? 'Slutför profil' : 'Finish setup';

        // Step 1: city select (leave empty in en to hit empty city branch; select in fa/sv)
        if (!isEn) {
          fireEvent.change(screen.getByRole('combobox'), { target: { value: 'Uppsala' } });
        }
        fireEvent.click(screen.getByRole('button', { name: nextLabel }));

        // Step 2: toggle interest on & off, toggle languages
        const poetryBtn = screen.getByRole('button', {
          name: interestLabel('Poetry', lang),
        });
        fireEvent.click(poetryBtn);
        fireEvent.click(poetryBtn); // toggle back
        if (isEn) {
          // Deselect all 3 languages so finish falls back to ['FA', 'SV', 'EN']
          fireEvent.click(screen.getByRole('button', { name: 'FA' }));
          fireEvent.click(screen.getByRole('button', { name: 'SV' }));
          fireEvent.click(screen.getByRole('button', { name: 'EN' }));
        } else {
          // Toggle one language off and back on
          fireEvent.click(screen.getByRole('button', { name: 'SV' }));
          fireEvent.click(screen.getByRole('button', { name: 'SV' }));
        }

        // Go back to Step 1 and forward again (s === 3 ? 2 : 1 -> 1)
        fireEvent.click(screen.getByRole('button', { name: backLabel }));
        fireEvent.click(screen.getByRole('button', { name: nextLabel }));
        // Go to Step 3
        fireEvent.click(screen.getByRole('button', { name: nextLabel }));

        // Step 3: pick avatar preset, edit bio, test Back to Step 2 and Next back to Step 3
        const presetLabel =
          lang === 'fa' ? 'انتخاب تصویر 1' : lang === 'sv' ? 'Välj bild 1' : 'Choose avatar 1';
        fireEvent.click(screen.getByRole('button', { name: presetLabel }));
        fireEvent.change(screen.getByRole('textbox'), { target: { value: '  Hello Sweden!  ' } });

        fireEvent.click(screen.getByRole('button', { name: backLabel }));
        fireEvent.click(screen.getByRole('button', { name: nextLabel }));

        fireEvent.click(screen.getByRole('button', { name: finishLabel }));
        await waitFor(() => expect(onComplete).toHaveBeenCalledTimes(1));
        if (isEn) {
          expect(onComplete).toHaveBeenCalledWith(
            expect.objectContaining({
              languages: ['FA', 'SV', 'EN'],
              bio: 'Hello Sweden!',
              onboardingCompleted: true,
            })
          );
          expect(onComplete.mock.calls[0][0]).not.toHaveProperty('city');
        } else {
          expect(onComplete).toHaveBeenCalledWith(
            expect.objectContaining({
              city: 'Uppsala',
              bio: 'Hello Sweden!',
              onboardingCompleted: true,
            })
          );
        }

        unmount();
      }
    });
  });

  describe('OnboardingSteps', () => {
    it('covers custom initialAvatar, fa/sv age error and guidelines copy, weeklyDigest toggle, signOut, and invalid step-3 submit guard', async () => {
      // 1. Custom non-placeholder avatarUrl + fa/sv age errors + fa/sv guidelines + signOut
      for (const lang of ['fa', 'sv'] as const) {
        const onSignOut = vi.fn();
        const incomplete: User = {
          ...member,
          name: 'Sara',
          age: lang === 'sv' ? 29 : null,
          city: 'Stockholm',
          interests: ['Poetry'],
          avatarUrl: '/uploads/my-face.webp',
          guidelinesVersion: null,
        };
        const { unmount } = render(
          <OnboardingSteps
            lang={lang}
            user={incomplete}
            onComplete={vi.fn()}
            onSignOut={onSignOut}
          />
        );

        const ageInput = screen.getByPlaceholderText('16-99');
        fireEvent.change(ageInput, { target: { value: '12' } });
        fireEvent.blur(ageInput);
        expect(screen.getByRole('alert')).toHaveTextContent(
          lang === 'fa'
            ? 'سن باید بین ۱۶ تا ۹۹ سال باشد.'
            : 'Åldern måste vara mellan 16 och 99.'
        );

        fireEvent.click(screen.getByRole('button', { name: DICTIONARY[lang].logout }));
        expect(onSignOut).toHaveBeenCalledTimes(1);
        unmount();
      }

      // 2. Step 3 weeklyDigest toggle + rerender invalidating step 1 so handleFinish resets to step 1
      const onComplete = vi.fn();
      const { rerender } = render(
        <OnboardingSteps lang="en" onComplete={onComplete} />
      );

      fireEvent.change(screen.getByLabelText(/choose your city|pick your city/i), {
        target: { value: 'Stockholm' },
      });
      fireEvent.click(screen.getByRole('button', { name: 'Poetry' }));
      fireEvent.click(screen.getByRole('button', { name: 'Next' })); // -> step 2
      fireEvent.click(screen.getByRole('button', { name: 'Next' })); // -> step 3

      // Toggle weeklyDigest checkbox on step 3
      const digestCheckbox = screen.getByRole('checkbox');
      fireEvent.click(digestCheckbox);
      expect(digestCheckbox).toBeChecked();

      // Rerender with an incomplete user so canProceedStep1 becomes false while on step 3
      rerender(
        <OnboardingSteps
          lang="en"
          user={{ ...member, name: '', age: null, guidelinesVersion: null }}
          onComplete={onComplete}
        />
      );
      const submitBtn = screen.getByRole('button', { name: DICTIONARY.en.finishOnboarding });
      fireEvent.submit(submitBtn.closest('form')!);
      expect(onComplete).not.toHaveBeenCalled();
      // Returned to step 1 (city select visible again)
      expect(screen.getByLabelText(/choose your city|pick your city/i)).toBeInTheDocument();
    });
  });

  describe('CreateEventModal & createEventCopy Swish fields', () => {
    it('edits Swish number and recipient inputs across fa/sv/en and builds payload with and without recipient', () => {
      const closed = render(
        <CreateEventModal
          isOpen={false}
          lang="en"
          onClose={vi.fn()}
          onCreate={vi.fn().mockResolvedValue(true)}
        />
      );
      expect(closed.container.firstChild).toBeNull();
      closed.unmount();

      for (const lang of ['fa', 'sv', 'en'] as const) {
        const { unmount } = render(
          <CreateEventModal
            isOpen
            lang={lang}
            onClose={vi.fn()}
            onCreate={vi.fn().mockResolvedValue(true)}
          />
        );
        const priceInput = document.getElementById('event-price') as HTMLInputElement;
        fireEvent.change(priceInput, { target: { value: '120' } });

        const swishNum = document.getElementById('event-swish-number') as HTMLInputElement;
        const swishRec = document.getElementById('event-swish-recipient') as HTMLInputElement;
        expect(swishNum).toBeInTheDocument();
        expect(swishRec).toBeInTheDocument();
        fireEvent.change(swishNum, { target: { value: '0701234567' } });
        fireEvent.change(swishRec, { target: { value: 'Sara' } });
        expect(swishNum.value).toBe('0701234567');
        expect(swishRec.value).toBe('Sara');
        unmount();
      }

      const base = {
        title: 'Paid fika',
        category: 'CULTURE' as const,
        city: 'Stockholm',
        date: '2026-06-01',
        time: '18:00',
        endTime: '',
        priceSEK: 100,
        venue: 'Södermalm',
        capacity: '',
        privateVenue: '',
        privateDetails: '',
        joinPolicy: 'OPEN' as const,
        description: 'Come join us for fika!',
        imageUrl: '',
      };

      const withRecipient = validateAndBuildEventPayload(
        { ...base, swishNumber: '0701234567', swishRecipient: 'Sara' },
        CREATE_EVENT_COPY.en,
        null,
        Date.parse('2026-01-01T00:00:00Z')
      );
      expect(withRecipient.ok).toBe(true);
      if (withRecipient.ok) {
        expect(withRecipient.payload.swishNumber).toBe('0701234567');
        expect(withRecipient.payload.swishRecipient).toBe('Sara');
      }

      const withoutRecipient = validateAndBuildEventPayload(
        { ...base, swishNumber: '0701234567', swishRecipient: '   ' },
        CREATE_EVENT_COPY.en,
        null,
        Date.parse('2026-01-01T00:00:00Z')
      );
      expect(withoutRecipient.ok).toBe(true);
      if (withoutRecipient.ok) {
        expect(withoutRecipient.payload.swishNumber).toBe('0701234567');
        expect(withoutRecipient.payload.swishRecipient).toBeNull();
      }
    });
  });
});
