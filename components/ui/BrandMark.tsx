import React, { useId } from 'react';

interface BrandMarkProps {
  className?: string;
  /** Inverted mark: saffron tile with high-contrast emblem, for use on ink surfaces. */
  inverted?: boolean;
}

/**
 * Tillsamanas emblem: two interlocking woven loops uniting Iran (green, white,
 * red) and Sweden (Nordic blue & yellow) around a golden meeting spark —
 * symbolizing "Tillsammans" (together) for Iranians in Sweden.
 */
export const BrandMark: React.FC<BrandMarkProps> = ({
  className = 'w-8 h-8',
  inverted = false,
}) => {
  const uid = useId().replace(/:/g, '');
  const iranGradId = `tm-iran-${uid}`;
  const swedenGradId = `tm-sweden-${uid}`;

  const bgFill = inverted ? '#c98a2b' : '#152420';
  const iranGreen = '#24A848';
  const iranWhite = '#FFFFFF';
  const iranRed = '#E0242B';
  const swedenBlue = inverted ? '#005B96' : '#1D87D4';
  const swedenYellow = inverted ? '#FFF3B0' : '#FECC02';

  return (
    <span
      className={`${className} inline-flex shrink-0 items-center justify-center overflow-hidden rounded-[10px] ${
        inverted
          ? 'bg-saffron text-ink'
          : 'bg-[#152420] text-white ring-1 ring-inset ring-white/15'
      }`}
      aria-hidden="true"
    >
      <svg viewBox="0 0 64 64" fill="none" className="h-full w-full">
        <defs>
          {/* Iran tricolor (Green / White / Red) */}
          <linearGradient id={iranGradId} x1="23.5" y1="16.5" x2="23.5" y2="47.5" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={iranGreen} />
            <stop offset="34%" stopColor={iranGreen} />
            <stop offset="36%" stopColor={iranWhite} />
            <stop offset="64%" stopColor={iranWhite} />
            <stop offset="66%" stopColor={iranRed} />
            <stop offset="100%" stopColor={iranRed} />
          </linearGradient>

          {/* Sweden flag colors (Nordic Blue with Yellow horizontal bar) */}
          <linearGradient id={swedenGradId} x1="40.5" y1="16.5" x2="40.5" y2="47.5" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={swedenBlue} />
            <stop offset="36%" stopColor={swedenBlue} />
            <stop offset="38%" stopColor={swedenYellow} />
            <stop offset="62%" stopColor={swedenYellow} />
            <stop offset="64%" stopColor={swedenBlue} />
            <stop offset="100%" stopColor={swedenBlue} />
          </linearGradient>
        </defs>

        {/* Right loop: Sweden (Nordic Blue + Yellow bar) */}
        <circle cx="40.5" cy="32" r="13" stroke={`url(#${swedenGradId})`} strokeWidth="5.6" />

        {/* Left loop: Iran (Green / White / Red) */}
        <circle cx="23.5" cy="32" r="13" stroke={`url(#${iranGradId})`} strokeWidth="5.6" />

        {/* Top weave: Iran's green upper arc passes OVER Sweden's blue arc */}
        <path
          d="M 27.52 19.64 A 13 13 0 0 1 35.18 26.30"
          stroke={bgFill}
          strokeWidth="9.4"
          strokeLinecap="butt"
        />
        <path
          d="M 27.52 19.64 A 13 13 0 0 1 35.18 26.30"
          stroke={`url(#${iranGradId})`}
          strokeWidth="5.6"
          strokeLinecap="round"
        />

        {/* Bottom weave: Sweden's blue lower arc passes OVER Iran's red arc */}
        <path
          d="M 36.48 44.36 A 13 13 0 0 1 28.82 37.70"
          stroke={bgFill}
          strokeWidth="9.4"
          strokeLinecap="butt"
        />
        <path
          d="M 36.48 44.36 A 13 13 0 0 1 28.82 37.70"
          stroke={`url(#${swedenGradId})`}
          strokeWidth="5.6"
          strokeLinecap="round"
        />

        {/* Golden Nordic-Persian spark at the shared meeting center */}
        <path d="M32 28.4 L33.4 32 L32 35.6 L30.6 32 Z" fill={swedenYellow} />
      </svg>
    </span>
  );
};
