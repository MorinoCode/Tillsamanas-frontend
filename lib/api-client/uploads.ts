import type { ApiTransportPort } from './core';
import { asRecordOrNull, readApiEnvelope } from './parse';

export type UploadImageKind = 'avatar' | 'event';

export class UploadsClient {
  constructor(private readonly core: ApiTransportPort) {}

  async uploadImage(
    file: File,
    kind: UploadImageKind
  ): Promise<{ success: boolean; url?: string; error?: string }> {
    if (!this.core.getToken()) return { success: false, error: 'Authentication required' };
    try {
      const contentType =
        file.type === 'image/jpeg' || file.type === 'image/png' || file.type === 'image/webp'
          ? file.type
          : 'application/octet-stream';
      const res = await this.core.request(`/uploads/image?kind=${encodeURIComponent(kind)}`, {
        method: 'POST',
        headers: { 'Content-Type': contentType },
        body: file,
      });
      const json = await readApiEnvelope(res).catch(() => null);
      const data = asRecordOrNull(json?.data);
      if (res.ok && json?.success && typeof data?.url === 'string' && data.url) {
        return { success: true, url: data.url };
      }
      return { success: false, error: json?.message || 'Upload failed' };
    } catch {
      return { success: false, error: 'Upload failed' };
    }
  }
}
