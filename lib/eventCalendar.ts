import { deliverFile } from './fileDelivery';
import type { Language } from './i18n';

/** Labels shared by the event modal and the public event page calendar action. */
export interface EventCalendarLabels {
  action: string;
  error: string;
}

export const EVENT_CALENDAR_LABELS: Record<Language, EventCalendarLabels> = {
  fa: {
    action: 'افزودن به تقویم (ICS)',
    error: 'دریافت فایل تقویم ناموفق بود. دوباره تلاش کنید.',
  },
  sv: {
    action: 'Lägg till i kalendern (ICS)',
    error: 'Kunde inte hämta kalenderfilen. Försök igen.',
  },
  en: {
    action: 'Add to calendar (ICS)',
    error: 'Could not download the calendar file. Please try again.',
  },
};

/**
 * Download an event calendar file and deliver it to the user: a blob download
 * in browsers, or the system save/share sheet inside the Capacitor app.
 * Returns false when the API returns nothing, the session changed, or delivery
 * fails, so the caller can show its localized error message. A cancelled
 * native share sheet is not an error.
 */
export async function saveEventCalendar(
  download: (id: string) => Promise<{ blob: Blob; filename: string } | null>,
  id: string,
  options: { isCurrent?: () => boolean; dialogTitle: string }
): Promise<boolean> {
  try {
    const file = await download(id);
    if (!file) return false;
    // A response for an ended or switched session must not deliver private
    // meeting details onto a shared device.
    if (options.isCurrent && !options.isCurrent()) return false;
    const result = await deliverFile(file, options.dialogTitle);
    return result !== 'failed';
  } catch {
    return false;
  }
}
