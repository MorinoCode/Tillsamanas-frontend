import type { ReportReason, ReportTargetType } from '../types';
import type { ApiTransportPort } from './core';
import { readApiEnvelope } from './parse';

export class SafetyClient {
  constructor(private readonly core: ApiTransportPort) {}

  async report(input: {
    targetType: ReportTargetType;
    targetId: string;
    reason: ReportReason;
    details?: string;
  }): Promise<{ success: boolean; message?: string }> {
    if (!this.core.getToken()) return { success: false };
    try {
      const res = await this.core.request('/reports', {
        method: 'POST',
        body: JSON.stringify(input),
      });
      const json = await readApiEnvelope(res).catch(() => null);
      return { success: res.ok && json?.success === true, message: json?.message };
    } catch {
      return { success: false };
    }
  }
}
