/** Classes shared by the full-width landing sections, so their columns line up down the page. */
export const LANDING_COLUMN = 'px-5 sm:px-10 lg:px-14 xl:px-20';
/**
 * Phones: as large as the screen allows while the longest title and its button still share one line.
 * The numbers are the paddings plus the button, and that title's width in em; Persian titles are shorter.
 */
export const LANDING_TITLE_PHONE =
  'max-sm:text-[length:clamp(15px,calc((100vw-128px)/15.2),24px)] max-sm:rtl:text-[length:clamp(15px,calc((100vw-124px)/12.4),24px)]';
export const LANDING_TITLE = `display text-balance [-webkit-text-stroke:0.025em_currentColor] sm:text-3xl lg:text-5xl 2xl:text-6xl ${LANDING_TITLE_PHONE}`;
/** Running text: 15px on a phone, 16px from there up. */
export const LANDING_BODY = 'text-[15px] leading-7 sm:text-base sm:leading-8';
const BUTTON =
  'btn-primary shrink-0 whitespace-nowrap rounded-full bg-[#a06517] text-white hover:bg-[#8a5510] sm:px-7 sm:py-3.5 sm:text-base';
export const LANDING_BUTTON = `${BUTTON} min-h-11 px-5 py-2 text-sm`;
/** Beside a title; on phones it looks 36px tall but keeps a 44px touch area. */
export const LANDING_TITLE_BUTTON = `${BUTTON} relative min-h-9 px-3.5 py-1.5 text-xs after:absolute after:-inset-1 sm:after:hidden`;
