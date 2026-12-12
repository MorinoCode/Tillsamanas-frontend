import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  ConnectionNotice,
  ConnectionNoticeView,
} from '@/components/app/ConnectionNotice';
import { api } from '@/lib/api';

const COPY = {
  fa: {
    offline: 'اتصال قطع شده است',
    rate: 'درخواست‌های زیادی فرستاده شد',
  },
  sv: {
    offline: 'Anslutningen är bruten',
    rate: 'För många förfrågningar',
  },
  en: {
    offline: 'You are offline',
    rate: 'Too many requests',
    stale: 'You are back online',
  },
} as const;

describe('ConnectionNoticeView', () => {
  it('renders localized offline copy with a working retry button', async () => {
    const user = userEvent.setup();
    const onRetry = vi.fn().mockResolvedValue(undefined);
    const { rerender } = render(
      <ConnectionNoticeView online={false} rateLimit={null} lang="en" onRetry={onRetry} />
    );

    expect(screen.getByTestId('connection-notice')).toHaveTextContent(COPY.en.offline);
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(onRetry).toHaveBeenCalledTimes(1);

    rerender(<ConnectionNoticeView online={false} rateLimit={null} lang="fa" onRetry={onRetry} />);
    expect(screen.getByTestId('connection-notice')).toHaveTextContent(COPY.fa.offline);
    rerender(<ConnectionNoticeView online={false} rateLimit={null} lang="sv" onRetry={onRetry} />);
    expect(screen.getByTestId('connection-notice')).toHaveTextContent(COPY.sv.offline);
  });

  it('keeps the retry visible after the browser reconnects but data is stale', async () => {
    const user = userEvent.setup();
    const onRetry = vi.fn();
    const { rerender } = render(
      <ConnectionNoticeView
        online
        stale
        rateLimit={null}
        lang="en"
        onRetry={onRetry}
        inline
      />
    );

    expect(screen.getByTestId('connection-notice')).toHaveTextContent(COPY.en.stale);
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(onRetry).toHaveBeenCalledTimes(1);

    rerender(
      <ConnectionNoticeView online stale rateLimit={null} lang="fa" onRetry={onRetry} />
    );
    expect(screen.getByTestId('connection-notice')).toHaveTextContent('اتصال دوباره برقرار شد');
    rerender(
      <ConnectionNoticeView online stale rateLimit={null} lang="sv" onRetry={onRetry} />
    );
    expect(screen.getByTestId('connection-notice')).toHaveTextContent('Anslutningen är tillbaka');
  });

  it('gives a rate limit its own copy and keeps the inline variant inside dialogs', async () => {
    const user = userEvent.setup();
    const onRetry = vi.fn();
    const { rerender } = render(
      <ConnectionNoticeView
        online
        rateLimit={{ retryAfterSeconds: 30 }}
        lang="en"
        onRetry={onRetry}
        inline
      />
    );

    const notice = screen.getByTestId('connection-notice');
    expect(notice).toHaveTextContent(COPY.en.rate);
    expect(notice).toHaveTextContent('Wait a moment');
    expect(screen.getByRole('button', { name: 'Try again' })).toHaveClass('min-h-11');

    rerender(
      <ConnectionNoticeView
        online
        stale
        rateLimit={{ retryAfterSeconds: 30 }}
        lang="en"
        onRetry={onRetry}
      />
    );
    // A failed retry after reconnect is a rate refusal, not a stale success.
    expect(screen.getByTestId('connection-notice')).toHaveTextContent(COPY.en.rate);
    expect(screen.getByTestId('connection-notice')).not.toHaveTextContent(COPY.en.stale);

    rerender(
      <ConnectionNoticeView
        online
        rateLimit={{ retryAfterSeconds: 30 }}
        lang="sv"
        onRetry={onRetry}
      />
    );
    expect(screen.getByTestId('connection-notice')).toHaveTextContent(COPY.sv.rate);
  });

  it('renders nothing while the connection is healthy', () => {
    render(<ConnectionNoticeView online rateLimit={null} lang="en" onRetry={vi.fn()} />);
    expect(screen.queryByTestId('connection-notice')).not.toBeInTheDocument();
  });
});

let probeSucceeds = false;

describe('ConnectionNotice live subscription', () => {
  beforeEach(() => {
    probeSucceeds = false;
    vi.stubGlobal(
      'fetch',
      vi.fn((input: string | URL | Request) => {
        if (String(input).endsWith('/auth/capabilities')) {
          return Promise.resolve({
            status: 200,
            ok: true,
            headers: { get: () => null },
            json: async () => ({
              success: true,
              data: {
                refreshTransport: 'body',
                cookie: null,
                cors: {
                  credentials: false,
                  requestOriginAllowed: false,
                  allowedOrigins: [],
                },
              },
            }),
          });
        }
        if (probeSucceeds && String(input).endsWith('/probe')) {
          return Promise.resolve({
            status: 200,
            ok: true,
            headers: { get: () => null },
            json: async () => ({ success: true }),
          });
        }
        return Promise.resolve({
          status: 429,
          ok: false,
          headers: { get: (name: string) => (name === 'retry-after' ? '30' : null) },
          json: async () => ({ success: false }),
        });
      })
    );
  });

  it('appears offline, stays until fresh data arrives, then disappears', async () => {
    api.setTokens('token', 'refresh');
    render(<ConnectionNotice lang="en" onRetry={vi.fn()} />);
    expect(screen.queryByTestId('connection-notice')).not.toBeInTheDocument();

    act(() => {
      window.dispatchEvent(new Event('offline'));
    });
    expect(screen.getByTestId('connection-notice')).toHaveTextContent(COPY.en.offline);

    act(() => {
      window.dispatchEvent(new Event('online'));
    });
    expect(screen.getByTestId('connection-notice')).toHaveTextContent(COPY.en.stale);
    expect(screen.getByRole('button', { name: 'Try again' })).toBeVisible();

    probeSucceeds = true;
    await act(async () => {
      await api.request('/probe');
    });
    expect(screen.queryByTestId('connection-notice')).not.toBeInTheDocument();
  });

  it('surfaces a live 429 and clears it after the retried endpoint succeeds', async () => {
    api.setTokens('token', 'refresh');
    render(<ConnectionNotice lang="en" onRetry={vi.fn()} />);

    await act(async () => {
      await api.request('/users/nearby?limit=60');
    });
    expect(screen.getByTestId('connection-notice')).toHaveTextContent(COPY.en.rate);

    vi.mocked(fetch).mockResolvedValueOnce({
      status: 200,
      ok: true,
      headers: { get: () => null },
      json: async () => ({ success: true }),
    } as unknown as Response);
    await act(async () => {
      await api.request('/users/nearby?limit=60');
    });
    expect(screen.queryByTestId('connection-notice')).not.toBeInTheDocument();
  });
});
