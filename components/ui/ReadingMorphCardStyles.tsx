'use client';

import { READING_MORPH_CARD_CSS } from './reading-morph-card';

/**
 * The ReadingMorphCard stylesheet, mounted once per document by AppShell.
 *
 * The card used to inline its own `<style>` block, so a feed of 46 events
 * shipped 46 identical copies (~318 KB of CSS in the `/events` HTML). One
 * sheet per page keeps the markup lean and the first paint faster.
 */
export function ReadingMorphCardStyles() {
  return <style>{READING_MORPH_CARD_CSS}</style>;
}
