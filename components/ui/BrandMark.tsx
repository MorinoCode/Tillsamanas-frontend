import React from 'react';

interface BrandMarkProps {
  className?: string;
  /** Inverted mark: apricot tile with pine star, for use on ink surfaces. */
  inverted?: boolean;
}

/**
 * Eight-point girih star: a Persian tile motif that also reads as a
 * compass/meeting point. Used as the single brand mark across the app.
 */
export const BrandMark: React.FC<BrandMarkProps> = ({ className = 'w-8 h-8', inverted = false }) => (
  <span
    className={`${className} inline-flex shrink-0 items-center justify-center rounded-[10px] ${
      inverted ? 'bg-saffron text-ink' : 'bg-brand text-paper'
    }`}
    aria-hidden="true"
  >
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.3"
      className="h-[64%] w-[64%]"
    >
      <path d="M12 2.4 21.6 12 12 21.6 2.4 12Z" />
      <rect x="6.1" y="6.1" width="11.8" height="11.8" />
      <circle cx="12" cy="12" r="2" fill="currentColor" stroke="none" />
    </svg>
  </span>
);
