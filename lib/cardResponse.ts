import { readFile } from 'node:fs/promises';
import path from 'node:path';
import type { ReactElement } from 'react';
import { ImageResponse } from 'next/og';
import { EVENT_CARD_HEIGHT, EVENT_CARD_WIDTH } from './eventCard';

interface CardFont {
  name: string;
  data: ArrayBuffer;
  weight: 400 | 700;
  style: 'normal';
}

// The fonts are read once per server process. They live under public/ so the
// standalone server image already ships them next to the app.
let cachedFonts: CardFont[] | null = null;

async function cardFonts(): Promise<CardFont[]> {
  if (!cachedFonts) {
    const fontDir = path.join(process.cwd(), 'public', 'assets', 'fonts');
    const [regular, bold] = await Promise.all([
      readFile(path.join(fontDir, 'Vazirmatn-Regular.ttf')),
      readFile(path.join(fontDir, 'Vazirmatn-Bold.ttf')),
    ]);
    cachedFonts = [
      { name: 'Vazirmatn', data: new Uint8Array(regular).buffer, weight: 400, style: 'normal' },
      { name: 'Vazirmatn', data: new Uint8Array(bold).buffer, weight: 700, style: 'normal' },
    ];
  }
  return cachedFonts;
}

/** Plain-text error for a card route; never cached so crawlers retry later. */
export function cardErrorResponse(status: number, message: string): Response {
  return new Response(message, {
    status,
    headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' },
  });
}

/** Render one card element to a cacheable 1200×630 PNG. */
export async function cardImageResponse(element: ReactElement): Promise<Response> {
  const image = new ImageResponse(element, {
    width: EVENT_CARD_WIDTH,
    height: EVENT_CARD_HEIGHT,
    fonts: await cardFonts(),
  });
  image.headers.set('cache-control', 'public, max-age=3600, stale-while-revalidate=86400');
  return image;
}
