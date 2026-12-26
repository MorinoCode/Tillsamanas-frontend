import { describe, expect, it } from 'vitest';
import { flowErrorMessage } from '@/lib/flowErrors';

describe('flowErrorMessage', () => {
  it('maps the actionable refusal codes in all three languages', () => {
    expect(
      flowErrorMessage('INVITE_ALREADY_PENDING', 'en', undefined, 'fallback')
    ).toBe('There is already a pending invitation between you two.');
    expect(
      flowErrorMessage('INVITE_ALREADY_PENDING', 'fa', undefined, 'fallback')
    ).toBe('بین شما و این عضو یک دعوت‌نامه در انتظار پاسخ است.');
    expect(
      flowErrorMessage('INVITE_ALREADY_PENDING', 'sv', undefined, 'fallback')
    ).toBe('Det finns redan en inbjudan som väntar på svar mellan er.');

    expect(flowErrorMessage('EVENT_INVITE_ONLY', 'en', undefined, 'fallback')).toBe(
      'This event is invitation only.'
    );
    expect(flowErrorMessage('EVENT_INVITE_ONLY', 'fa', undefined, 'fallback')).toBe(
      'شرکت در این رویداد فقط با دعوت‌نامه ممکن است.'
    );
    expect(flowErrorMessage('EVENT_INVITE_ONLY', 'sv', undefined, 'fallback')).toBe(
      'Det här evenemanget är endast för inbjudna.'
    );
    expect(flowErrorMessage('EVENT_ENDED', 'en', undefined, 'fallback')).toBe(
      'This event has already ended.'
    );
    expect(flowErrorMessage('EVENT_ENDED', 'fa', undefined, 'fallback')).toBe(
      'این رویداد به پایان رسیده است.'
    );
    expect(flowErrorMessage('EVENT_ENDED', 'sv', undefined, 'fallback')).toBe(
      'Det här evenemanget har redan slutat.'
    );
    expect(flowErrorMessage('RSVP_HOST_DECLINED', 'en', undefined, 'fallback')).toBe(
      'The host declined your request.'
    );
    expect(flowErrorMessage('RSVP_HOST_DECLINED', 'fa', undefined, 'fallback')).toBe(
      'میزبان درخواست شما را رد کرده است.'
    );
    expect(flowErrorMessage('RSVP_HOST_DECLINED', 'sv', undefined, 'fallback')).toBe(
      'Värden har avslagit din förfrågan.'
    );
    expect(flowErrorMessage('RECIPIENT_BLOCKED', 'en', undefined, 'fallback')).toBe(
      'You cannot invite this member.'
    );
    expect(flowErrorMessage('RECIPIENT_BLOCKED', 'fa', undefined, 'fallback')).toBe(
      'امکان دعوت این عضو وجود ندارد.'
    );
    expect(flowErrorMessage('RECIPIENT_BLOCKED', 'sv', undefined, 'fallback')).toBe(
      'Det går inte att bjuda in den här medlemmen.'
    );
    expect(flowErrorMessage('RECIPIENT_PRIVATE', 'en', undefined, 'fallback')).toBe(
      'This member is not accepting invitations right now.'
    );
    expect(flowErrorMessage('RECIPIENT_PRIVATE', 'fa', undefined, 'fallback')).toBe(
      'این عضو در حال حاضر دعوت‌نامه نمی‌پذیرد.'
    );
    expect(flowErrorMessage('RECIPIENT_PRIVATE', 'sv', undefined, 'fallback')).toBe(
      'Den här medlemmen tar inte emot inbjudningar just nu.'
    );
    expect(flowErrorMessage('EXCLUSIVE_CATEGORY_RESERVED', 'en', undefined, 'fallback')).toBe(
      'The Tillsamanas Exclusive category is only for Tillsamanas events.'
    );
    expect(flowErrorMessage('EXCLUSIVE_CATEGORY_RESERVED', 'fa', undefined, 'fallback')).toBe(
      'دستهٔ «ویژهٔ تیل‌ساماناس» فقط برای رویدادهای خود پلتفرم است.'
    );
    expect(flowErrorMessage('EXCLUSIVE_CATEGORY_RESERVED', 'sv', undefined, 'fallback')).toBe(
      'Kategorin "Tillsamanas exclusive" är bara för Tillsamanas egna evenemang.'
    );
  });

  it('falls back to the API message, then to the action fallback', () => {
    expect(flowErrorMessage('UNKNOWN_CODE', 'en', 'API reason', 'fallback')).toBe('API reason');
    expect(flowErrorMessage(undefined, 'en', undefined, 'fallback')).toBe('fallback');
  });
});
