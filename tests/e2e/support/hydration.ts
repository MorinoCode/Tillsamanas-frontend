import type { Page } from '@playwright/test';

/**
 * WebKit hydrates the login form visibly later than Chromium. Filling a
 * controlled input before hydration lets React mount with empty state and
 * silently clear the email, so the form never submits. Waiting for React's
 * fiber marker is deterministic and does not use a fixed sleep. The marker is
 * test-only: it is never shipped to the browser.
 */
export async function waitForHydration(page: Page, selector: string): Promise<void> {
  await page.locator(selector).waitFor({ state: 'visible' });
  await page.waitForFunction(
    (target) => {
      const input = document.querySelector(target);
      return Boolean(
        input && Object.keys(input).some((key) => key.startsWith('__reactFiber$'))
      );
    },
    selector,
    { timeout: 20_000 }
  );
}

export function waitForLoginHydration(page: Page): Promise<void> {
  return waitForHydration(page, '#login-email');
}
