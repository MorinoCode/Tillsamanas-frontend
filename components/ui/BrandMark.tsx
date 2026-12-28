import React, { useId } from 'react';

interface BrandMarkProps {
  className?: string;
}

const IRAN = { green: '#24A848', white: '#FFFFFF', red: '#E0242B' };
const SWEDEN = { blue: '#1D87D4', yellow: '#FECC02' };
/** Keeps the white and yellow bands readable on the site's light surfaces. */
const OUTLINE = 'rgba(21, 36, 32, 0.4)';

const WHOLE = <rect width="64" height="64" fill="white" />;

/**
 * Tillsamanas emblem: two interlocking woven loops uniting Iran (green, white,
 * red) and Sweden (Nordic blue & yellow) around a golden meeting spark —
 * symbolizing "Tillsammans" (together) for Iranians in Sweden.
 *
 * It has no tile behind it: the gaps in the weave are cut out, not painted.
 */
export const BrandMark: React.FC<BrandMarkProps> = ({ className = 'w-8 h-8' }) => {
  const uid = useId().replace(/:/g, '');
  const iranGradId = `tm-iran-${uid}`;
  const swedenGradId = `tm-sweden-${uid}`;
  const topGapId = `tm-top-${uid}`;
  const bottomGapId = `tm-bottom-${uid}`;

  return (
    <span
      className={`${className} inline-flex shrink-0 items-center justify-center`}
      aria-hidden="true"
    >
      <svg viewBox="6 6 52 52" fill="none" className="h-full w-full">
        <defs>
          {/* Iran tricolor (Green / White / Red) */}
          <linearGradient id={iranGradId} x1="23.5" y1="16.5" x2="23.5" y2="47.5" gradientUnits="userSpaceOnUse">
            <stop offset="34%" stopColor={IRAN.green} />
            <stop offset="36%" stopColor={IRAN.white} />
            <stop offset="64%" stopColor={IRAN.white} />
            <stop offset="66%" stopColor={IRAN.red} />
          </linearGradient>

          {/* Sweden flag colors (Nordic Blue with Yellow horizontal bar) */}
          <linearGradient id={swedenGradId} x1="40.5" y1="16.5" x2="40.5" y2="47.5" gradientUnits="userSpaceOnUse">
            <stop offset="36%" stopColor={SWEDEN.blue} />
            <stop offset="38%" stopColor={SWEDEN.yellow} />
            <stop offset="62%" stopColor={SWEDEN.yellow} />
            <stop offset="64%" stopColor={SWEDEN.blue} />
          </linearGradient>

          {/* Top weave: Iran's green arc passes OVER Sweden's loop */}
          <mask id={topGapId} maskUnits="userSpaceOnUse" x="0" y="0" width="64" height="64">
            {WHOLE}
            <path d="M 27.52 19.64 A 13 13 0 0 1 35.18 26.30" stroke="black" strokeWidth="9.4" />
          </mask>

          {/* Bottom weave: Sweden's blue arc passes OVER Iran's loop */}
          <mask id={bottomGapId} maskUnits="userSpaceOnUse" x="0" y="0" width="64" height="64">
            {WHOLE}
            <path d="M 36.48 44.36 A 13 13 0 0 1 28.82 37.70" stroke="black" strokeWidth="9.4" />
          </mask>
        </defs>

        {/* Right loop: Sweden */}
        <g mask={`url(#${topGapId})`}>
          <circle cx="40.5" cy="32" r="13" stroke={OUTLINE} strokeWidth="7" />
          <circle cx="40.5" cy="32" r="13" stroke={`url(#${swedenGradId})`} strokeWidth="5.6" />
        </g>

        {/* Left loop: Iran */}
        <g mask={`url(#${bottomGapId})`}>
          <circle cx="23.5" cy="32" r="13" stroke={OUTLINE} strokeWidth="7" />
          <circle cx="23.5" cy="32" r="13" stroke={`url(#${iranGradId})`} strokeWidth="5.6" />
        </g>

        {/* Golden Nordic-Persian spark at the shared meeting center */}
        <path d="M32 28.4 L33.4 32 L32 35.6 L30.6 32 Z" fill={SWEDEN.yellow} />
      </svg>
    </span>
  );
};
