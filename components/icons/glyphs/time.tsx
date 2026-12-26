import { Icon3D } from '../Icon3D';
import type { IconProps } from '../Icon3D';
import { extrude } from './parts';

export function Coffee(props: IconProps) {
  const cup = 'M6.6 11.2h18.8v8.6c0 4-3 7-6.8 7h-5.2c-3.8 0-6.8-3-6.8-7Z';
  return (
    <Icon3D {...props}>
      {(p) => (
        <>
          <path
            d="M11.6 9.4c-1.4-1.8 1.4-3 0-4.8M16 8.8c-1.4-1.8 1.4-3 0-4.8M20.4 9.4c-1.4-1.8 1.4-3 0-4.8"
            fill="none"
            stroke={p('teal')}
            strokeWidth="1.9"
            strokeLinecap="round"
          />
          <ellipse cx="16" cy="27.6" rx="11.8" ry="2.6" fill={p('porcelainDeep')} />
          <ellipse cx="16" cy="27" rx="10.8" ry="2" fill={p('porcelain')} />
          <circle cx="24.4" cy="19.2" r="3.4" fill="none" stroke={p('goldDeep')} strokeWidth="3.2" />
          <circle cx="24" cy="18.2" r="3.4" fill="none" stroke={p('gold')} strokeWidth="3.2" />
          <path transform={extrude(0.5, 1.4)} d={cup} fill={p('porcelainDeep')} stroke={p('porcelainDeep')} strokeWidth="1.6" strokeLinejoin="round" />
          <path d={cup} fill={p('porcelain')} stroke={p('porcelain')} strokeWidth="1.6" strokeLinejoin="round" />
          <ellipse cx="16" cy="11.4" rx="9.4" ry="2.9" fill={p('coffeeDeep')} />
          <ellipse cx="16" cy="11" rx="8.5" ry="2.4" fill={p('coffee')} />
          <path d="M11.4 11.2c2.2-1 5.2-1.2 7.2-.4" stroke="#fff" strokeOpacity=".55" strokeWidth="1.2" strokeLinecap="round" />
          <path d="M9.6 19.8c.6 2.4 2.4 4.4 4.8 4.9" stroke={p('porcelainDeep')} strokeWidth="1.6" strokeLinecap="round" opacity=".7" />
          <path d="M21.6 19.6 20.8 23" stroke={p('porcelainDeep')} strokeWidth="1.4" strokeLinecap="round" opacity=".55" />
          <path d="M9.8 15.4v3.2" stroke="#fff" strokeOpacity=".55" strokeWidth="1.4" strokeLinecap="round" />
        </>
      )}
    </Icon3D>
  );
}

export function Calendar(props: IconProps) {
  return (
    <Icon3D {...props}>
      {(p) => (
        <>
          <rect transform={extrude(0.4, 1.3)} x="10.4" y="3.8" width="3.2" height="7.6" rx="1.6" fill={p('goldDeep')} />
          <rect transform={extrude(0.4, 1.3)} x="18.6" y="3.8" width="3.2" height="7.6" rx="1.6" fill={p('goldDeep')} />
          <rect x="4.8" y="7.8" width="22.8" height="21.4" rx="5.2" fill={p('tealDeep')} />
          <rect x="4.4" y="6.4" width="22.8" height="21.6" rx="5.2" fill={p('teal')} />
          <path d="M4.4 13.8h22.8v9.2a5.2 5.2 0 0 1-5.2 5.2H9.6a5.2 5.2 0 0 1-5.2-5.2Z" fill={p('porcelain')} />
          <rect x="10.4" y="3.4" width="3.2" height="7.6" rx="1.6" fill={p('gold')} />
          <rect x="18.6" y="3.4" width="3.2" height="7.6" rx="1.6" fill={p('gold')} />
          <ellipse cx="10.6" cy="9.4" rx="3.6" ry="1.3" transform="rotate(-8 10.6 9.4)" fill={p('gloss')} opacity=".6" />
          <rect x="9.6" y="16.4" width="3.2" height="3.2" rx="1" fill={p('teal')} />
          <rect x="14.4" y="16.4" width="3.2" height="3.2" rx="1" fill={p('teal')} />
          <rect x="19.2" y="16.4" width="3.2" height="3.2" rx="1" fill={p('teal')} />
          <rect x="9.6" y="21.2" width="3.2" height="3.2" rx="1" fill={p('gold')} />
          <rect x="14.4" y="21.2" width="3.2" height="3.2" rx="1" fill={p('gold')} />
          <rect x="19.2" y="21.2" width="3.2" height="3.2" rx="1" fill={p('gold')} />
        </>
      )}
    </Icon3D>
  );
}

export function CalendarX(props: IconProps) {
  return (
    <Icon3D {...props}>
      {(p) => (
        <>
          <rect transform={extrude(0.4, 1.3)} x="10.4" y="3.8" width="3.2" height="7.6" rx="1.6" fill={p('goldDeep')} />
          <rect transform={extrude(0.4, 1.3)} x="18.6" y="3.8" width="3.2" height="7.6" rx="1.6" fill={p('goldDeep')} />
          <rect x="4.8" y="7.8" width="22.8" height="21.4" rx="5.2" fill={p('tealDeep')} />
          <rect x="4.4" y="6.4" width="22.8" height="21.6" rx="5.2" fill={p('teal')} />
          <path d="M4.4 13.8h22.8v9.2a5.2 5.2 0 0 1-5.2 5.2H9.6a5.2 5.2 0 0 1-5.2-5.2Z" fill={p('porcelain')} />
          <rect x="10.4" y="3.4" width="3.2" height="7.6" rx="1.6" fill={p('gold')} />
          <rect x="18.6" y="3.4" width="3.2" height="7.6" rx="1.6" fill={p('gold')} />
          <rect x="9.6" y="16.4" width="3.2" height="3.2" rx="1" fill={p('teal')} />
          <rect x="14.4" y="16.4" width="3.2" height="3.2" rx="1" fill={p('teal')} />
          <rect x="9.6" y="21.2" width="3.2" height="3.2" rx="1" fill={p('gold')} />
          <circle cx="23.6" cy="22.6" r="7.4" fill={p('porcelain')} />
          <circle cx="24" cy="23.6" r="6.2" fill={p('berryDeep')} />
          <circle cx="23.6" cy="22.4" r="6.2" fill={p('berry')} />
          <path d="M21 19.8 26.2 25M26.2 19.8 21 25" fill="none" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" />
          <ellipse cx="20.8" cy="19.4" rx="1.8" ry="1" transform="rotate(-35 20.8 19.4)" fill="#fff" opacity=".45" />
        </>
      )}
    </Icon3D>
  );
}

export function Clock3(props: IconProps) {
  return (
    <Icon3D {...props}>
      {(p) => (
        <>
          <circle cx="16" cy="17.4" r="11.8" fill={p('tealDeep')} />
          <circle cx="16" cy="15.6" r="11.8" fill={p('teal')} />
          <circle cx="16" cy="15.6" r="8.4" fill={p('porcelain')} />
          <ellipse cx="12" cy="11.2" rx="2.8" ry="1.6" transform="rotate(-35 12 11.2)" fill={p('gloss')} opacity=".7" />
          <path d="M16 15.6V10.2M16 15.6l4.6 2.8" fill="none" stroke={p('ink')} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="16" cy="16" r="2.4" fill={p('goldDeep')} />
          <circle cx="16" cy="15.6" r="1.9" fill={p('gold')} />
          <path d="M8.4 11.8a8.4 8.4 0 0 1 5.2-5" fill="none" stroke="#fff" strokeOpacity=".5" strokeWidth="1.4" strokeLinecap="round" />
        </>
      )}
    </Icon3D>
  );
}

const COCKTAIL_BOWL = 'M5.6 5.8h20.8L16 18.2Z';

export function Drink(props: IconProps) {
  return (
    <Icon3D {...props}>
      {(p) => (
        <>
          <rect transform={extrude(0.4, 1)} x="14.9" y="18.6" width="2.2" height="7.6" rx="1.1" fill={p('goldDeep')} />
          <rect transform={extrude(0.4, 1.1)} x="9.8" y="25.2" width="12.4" height="3.2" rx="1.6" fill={p('goldDeep')} />
          <rect x="14.9" y="18.6" width="2.2" height="7.6" rx="1.1" fill={p('gold')} />
          <rect x="9.8" y="25.2" width="12.4" height="3.2" rx="1.6" fill={p('gold')} />
          <path
            transform={extrude(0.4, 1.4)}
            d={COCKTAIL_BOWL}
            fill={p('porcelainDeep')}
            stroke={p('porcelainDeep')}
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <path d={COCKTAIL_BOWL} fill={p('porcelain')} stroke={p('porcelain')} strokeWidth="2.4" strokeLinejoin="round" />
          <path d="M8.2 8.6h15.6L16 16.9Z" fill={p('berry')} stroke={p('berry')} strokeWidth="1" strokeLinejoin="round" />
          <ellipse cx="12.4" cy="10.4" rx="1.8" ry=".8" fill={p('gloss')} opacity=".7" />
          <path d="M8.6 7.6h7" stroke="#fff" strokeOpacity=".6" strokeWidth="1.4" strokeLinecap="round" />
          <circle cx="24.2" cy="7.4" r="2.7" fill={p('teal')} stroke={p('teal')} strokeWidth="1" />
          <ellipse cx="23.5" cy="6.6" rx="1" ry=".6" transform="rotate(-35 23.5 6.6)" fill="#fff" opacity=".6" />
        </>
      )}
    </Icon3D>
  );
}

const DINNER_DOME = 'M5.8 23.8a10.2 10.2 0 0 1 20.4 0Z';

export function Dinner(props: IconProps) {
  return (
    <Icon3D {...props}>
      {(p) => (
        <>
          <ellipse cx="16.4" cy="26.2" rx="11.8" ry="3" fill={p('porcelainDeep')} />
          <ellipse cx="16" cy="25.2" rx="11.8" ry="3.1" fill={p('porcelain')} />
          <ellipse cx="16" cy="25.2" rx="8.5" ry="1.8" fill={p('porcelainDeep')} opacity=".55" />
          <path
            transform={extrude(0.4, 1.3)}
            d={DINNER_DOME}
            fill={p('goldDeep')}
            stroke={p('goldDeep')}
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <path d={DINNER_DOME} fill={p('gold')} stroke={p('gold')} strokeWidth="1.6" strokeLinejoin="round" />
          <circle cx="16.3" cy="13.4" r="2.6" fill={p('berryDeep')} />
          <circle cx="16" cy="12.4" r="2.5" fill={p('berry')} />
          <circle cx="15.2" cy="11.6" r=".8" fill="#fff" opacity=".7" />
          <ellipse cx="11.4" cy="17.6" rx="2.4" ry="4" transform="rotate(24 11.4 17.6)" fill={p('gloss')} opacity=".6" />
          <path d="M8.4 24.6h5.8" stroke="#fff" strokeOpacity=".45" strokeWidth="1.4" strokeLinecap="round" />
        </>
      )}
    </Icon3D>
  );
}
