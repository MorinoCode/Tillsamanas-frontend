import React from 'react';
import { render } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

const { reportWebVital } = vi.hoisted(() => ({ reportWebVital: vi.fn() }));
let captured: ((metric: { name: string; value: number }) => void) | undefined;

vi.mock('next/web-vitals', () => ({
  useReportWebVitals: (callback: typeof captured) => {
    captured = callback;
  },
}));

vi.mock('@/lib/sentry', () => ({
  initClientSentry: vi.fn(),
  reportWebVital,
}));

import { Telemetry } from '@/components/Telemetry';

describe('Telemetry', () => {
  it('forwards every web-vital report to the Sentry adapter', () => {
    const view = render(<Telemetry />);
    expect(view.container).toBeEmptyDOMElement();
    captured?.({ name: 'LCP', value: 1200 });
    expect(reportWebVital).toHaveBeenCalledWith({ name: 'LCP', value: 1200 });
  });
});
