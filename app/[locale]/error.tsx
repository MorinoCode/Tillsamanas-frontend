'use client';

// Every root layout owns its boundary: a boundary above the <html> layout can
// only render a div as a child of the document, which breaks hydration.
export { AppError as default } from '@/components/AppError';
