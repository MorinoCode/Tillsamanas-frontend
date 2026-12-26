import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { EVENT_PLACEHOLDER, SHARE_IMAGE_URL } from '@/lib/images';
import { shareImage } from '@/lib/siteMetadata';

const PUBLIC_DIR = path.resolve(process.cwd(), 'public');

async function readAsset(url: string) {
  const file = path.join(PUBLIC_DIR, url);
  const stat = fs.statSync(file);
  const meta = await sharp(file).metadata();
  return { bytes: stat.size, format: meta.format, width: meta.width, height: meta.height };
}

describe('image assets', () => {
  it('ships one 1200×630 JPEG share card per language under 100 KB', async () => {
    const urls = new Set<string>();
    for (const lang of ['fa', 'sv', 'en'] as const) {
      const image = shareImage(lang);
      expect(image.url).toBe(SHARE_IMAGE_URL[lang]);
      expect(image.width).toBe(1200);
      expect(image.height).toBe(630);
      urls.add(image.url);
      const asset = await readAsset(image.url);
      expect(asset).toMatchObject({ format: 'jpeg', width: 1200, height: 630 });
      expect(asset.bytes).toBeLessThanOrEqual(100 * 1024);
    }
    expect(urls.size).toBe(3);
  });

  it('keeps the placeholder PNGs at their display dimensions and byte budget', async () => {
    const eventPlaceholder = await readAsset(EVENT_PLACEHOLDER);
    expect(eventPlaceholder).toMatchObject({ format: 'png', width: 800, height: 500 });
    expect(eventPlaceholder.bytes).toBeLessThanOrEqual(3_500);

    const avatarPlaceholder = await readAsset('/assets/images/avatar-placeholder.png');
    expect(avatarPlaceholder).toMatchObject({ format: 'png', width: 600, height: 600 });
    expect(avatarPlaceholder.bytes).toBeLessThanOrEqual(3_500);
  });
});
