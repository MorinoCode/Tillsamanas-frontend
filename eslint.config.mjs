import { dirname } from 'path';
import { fileURLToPath } from 'url';
import { FlatCompat } from '@eslint/eslintrc';

const __dirname = dirname(fileURLToPath(import.meta.url));
const compat = new FlatCompat({ baseDirectory: __dirname });

/**
 * ESLint 9 flat config.
 *
 * Next.js 15.5 does not ship a flat config for `eslint-config-next`; the
 * supported path is FlatCompat with the same `next/core-web-vitals` preset the
 * repository used under ESLint 8. Keeping the preset matters: it brings the
 * Next, React, hooks, import and jsx-a11y rules, not only TypeScript syntax.
 */
export default [
  ...compat.extends('next/core-web-vitals'),
  {
    ignores: [
      '.next/**',
      'node_modules/**',
      'out/**',
      'coverage/**',
      'playwright-report/**',
      'test-results/**',
      'next-env.d.ts',
    ],
  },
  {
    rules: {
      '@next/next/no-img-element': 'off',
    },
  },
];
