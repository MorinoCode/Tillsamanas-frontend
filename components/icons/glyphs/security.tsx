import { Icon3D } from '../Icon3D';
import type { IconProps } from '../Icon3D';
import { extrude } from './parts';

const SHACKLE = 'M10.4 14.4V11a5.6 5.6 0 0 1 11.2 0v3.4';

export function Lock(props: IconProps) {
  return (
    <Icon3D {...props}>
      {(p) => (
        <>
          <path
            transform={extrude(0.4, 1.2)}
            d={SHACKLE}
            fill="none"
            stroke={p('goldDeep')}
            strokeWidth="4.6"
            strokeLinecap="round"
          />
          <path d={SHACKLE} fill="none" stroke={p('gold')} strokeWidth="4.6" strokeLinecap="round" />
          <rect x="5.2" y="15.4" width="21.6" height="14.2" rx="5" fill={p('tealDeep')} />
          <rect x="5" y="13.8" width="21.6" height="14.2" rx="5" fill={p('teal')} />
          <ellipse cx="10.4" cy="17.4" rx="3.4" ry="1.5" transform="rotate(-18 10.4 17.4)" fill={p('gloss')} opacity=".65" />
          <g transform={extrude(0.2, 0.7)} opacity=".45">
            <circle cx="15.8" cy="20.2" r="2.5" fill={p('tealDeep')} />
            <rect x="14.5" y="21.3" width="2.6" height="4.2" rx="1.3" fill={p('tealDeep')} />
          </g>
          <circle cx="15.8" cy="19.8" r="2.5" fill={p('porcelain')} />
          <rect x="14.5" y="21" width="2.6" height="4.4" rx="1.3" fill={p('porcelain')} />
        </>
      )}
    </Icon3D>
  );
}

export function KeyRound(props: IconProps) {
  return (
    <Icon3D {...props}>
      {(p) => (
        <g transform="rotate(-45 16 16)">
          <g transform={extrude(0.6, 1.2)} fill={p('goldDeep')}>
            <circle cx="16" cy="9.4" r="5.8" />
            <rect x="14.2" y="14" width="3.6" height="13.2" rx="1.8" />
            <rect x="16.6" y="20.6" width="5.4" height="3.2" rx="1.5" />
            <rect x="16.6" y="24.6" width="4.4" height="3.2" rx="1.5" />
          </g>
          <rect x="14.2" y="14" width="3.6" height="13.2" rx="1.8" fill={p('gold')} />
          <rect x="16.6" y="20.6" width="5.4" height="3.2" rx="1.5" fill={p('gold')} />
          <rect x="16.6" y="24.6" width="4.4" height="3.2" rx="1.5" fill={p('gold')} />
          <circle cx="16" cy="9.4" r="5.8" fill={p('gold')} />
          <circle cx="16" cy="9.4" r="2.7" fill={p('goldDeep')} />
          <circle cx="16" cy="9.8" r="1.9" fill="#3A1F09" />
          <ellipse cx="13.2" cy="6.6" rx="1.9" ry="1" transform="rotate(-40 13.2 6.6)" fill="#fff" opacity=".55" />
          <path d="M15 16v8" stroke="#fff" strokeOpacity=".4" strokeWidth="1.1" strokeLinecap="round" />
        </g>
      )}
    </Icon3D>
  );
}

const SHIELD = 'M16 4 26.2 7.5v7c0 6-4.1 10.6-10.2 13.2C9.9 25.1 5.8 20.5 5.8 14.5v-7Z';

export function Shield(props: IconProps) {
  return (
    <Icon3D {...props}>
      {(p) => (
        <>
          <path
            transform={extrude(0.4, 1.5)}
            d={SHIELD}
            fill={p('lapisDeep')}
            stroke={p('lapisDeep')}
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <path d={SHIELD} fill={p('lapis')} stroke={p('lapis')} strokeWidth="2.4" strokeLinejoin="round" />
          <path d="M16 7.2c2.9.9 5.4 1.6 7.6 2.1v5c0 4.7-3.1 8.4-7.6 10.6Z" fill="#fff" opacity=".16" />
          <ellipse cx="10.8" cy="9.6" rx="2.2" ry="3.4" transform="rotate(22 10.8 9.6)" fill={p('gloss')} opacity=".6" />
        </>
      )}
    </Icon3D>
  );
}

export function ShieldCheck(props: IconProps) {
  return (
    <Icon3D {...props}>
      {(p) => (
        <>
          <path
            transform={extrude(0.4, 1.5)}
            d={SHIELD}
            fill={p('tealDeep')}
            stroke={p('tealDeep')}
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <path d={SHIELD} fill={p('teal')} stroke={p('teal')} strokeWidth="2.4" strokeLinejoin="round" />
          <ellipse cx="10.8" cy="9.6" rx="2.2" ry="3.4" transform="rotate(22 10.8 9.6)" fill={p('gloss')} opacity=".6" />
          <path
            transform={extrude(0.2, 0.8)}
            d="M10.8 15.4 14.4 19 21.4 11.4"
            fill="none"
            stroke={p('tealDeep')}
            strokeOpacity=".6"
            strokeWidth="3.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M10.8 15.4 14.4 19 21.4 11.4"
            fill="none"
            stroke="#fff"
            strokeWidth="3.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      )}
    </Icon3D>
  );
}

export function ShieldAlert(props: IconProps) {
  return (
    <Icon3D {...props}>
      {(p) => (
        <>
          <path
            transform={extrude(0.4, 1.5)}
            d={SHIELD}
            fill={p('goldDeep')}
            stroke={p('goldDeep')}
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <path d={SHIELD} fill={p('gold')} stroke={p('gold')} strokeWidth="2.4" strokeLinejoin="round" />
          <ellipse cx="10.8" cy="9.6" rx="2.2" ry="3.4" transform="rotate(22 10.8 9.6)" fill={p('gloss')} opacity=".6" />
          <g transform={extrude(0.2, 0.8)} opacity=".45">
            <rect x="14.5" y="10.4" width="3" height="7.2" rx="1.5" fill={p('goldDeep')} />
            <circle cx="16" cy="20.8" r="1.7" fill={p('goldDeep')} />
          </g>
          <rect x="14.5" y="10.4" width="3" height="7.2" rx="1.5" fill="#fff" />
          <circle cx="16" cy="20.8" r="1.7" fill="#fff" />
        </>
      )}
    </Icon3D>
  );
}

const GLASS = 'M13 5.4h6v6l6.8 12.4a2.2 2.2 0 0 1-1.9 3.3H8.1a2.2 2.2 0 0 1-1.9-3.3L13 11.4Z';
const LIQUID = 'M10.5 17.6h11l4.2 7a1.6 1.6 0 0 1-1.4 2.4H7.7a1.6 1.6 0 0 1-1.4-2.4Z';

export function FlaskConical(props: IconProps) {
  return (
    <Icon3D {...props}>
      {(p) => (
        <>
          <rect x="11.7" y="4.4" width="9.2" height="3.2" rx="1.6" fill={p('porcelainDeep')} />
          <path
            transform={extrude(0.6, 1.4)}
            d={GLASS}
            fill={p('porcelainDeep')}
            stroke={p('porcelainDeep')}
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <path d={GLASS} fill={p('porcelain')} stroke={p('porcelain')} strokeWidth="1.8" strokeLinejoin="round" />
          <path d={LIQUID} fill={p('teal')} stroke={p('teal')} strokeWidth="1.2" strokeLinejoin="round" />
          <circle cx="13.4" cy="22.2" r="1.4" fill={p('mint')} />
          <circle cx="18.2" cy="20.4" r="1" fill={p('mint')} />
          <circle cx="16.8" cy="25.2" r=".9" fill="#fff" opacity=".7" />
          <path d="M12.2 14.8 9.9 19.2" stroke="#fff" strokeOpacity=".8" strokeWidth="1.6" strokeLinecap="round" />
          <rect x="11.4" y="3.6" width="9.2" height="3.2" rx="1.6" fill={p('porcelain')} />
        </>
      )}
    </Icon3D>
  );
}

export function Gavel(props: IconProps) {
  return (
    <Icon3D {...props}>
      {(p) => (
        <>
          <g transform="translate(16 16) rotate(-40) scale(0.85) translate(-16 -16)">
            <g transform={extrude(0.5, 1.5)}>
              <rect x="14.6" y="12.9" width="3.8" height="12" rx="1.9" fill={p('goldDeep')} />
              <rect x="7.3" y="5.5" width="18.4" height="8.4" rx="3" fill={p('goldDeep')} />
              <rect x="6.5" y="5.3" width="4.6" height="8.8" rx="2.3" fill={p('tealDeep')} />
              <rect x="21.7" y="5.3" width="4.6" height="8.8" rx="2.3" fill={p('tealDeep')} />
            </g>
            <rect x="14.1" y="12.4" width="3.8" height="12" rx="1.9" fill={p('gold')} />
            <rect x="6.8" y="5" width="18.4" height="8.4" rx="3" fill={p('gold')} />
            <rect x="6" y="4.8" width="4.6" height="8.8" rx="2.3" fill={p('teal')} />
            <rect x="21.2" y="4.8" width="4.6" height="8.8" rx="2.3" fill={p('teal')} />
            <path d="M12.4 7.7h5.2" stroke="#fff" strokeOpacity=".5" strokeWidth="1.4" strokeLinecap="round" />
            <path d="M14.9 14.8v5.4" stroke="#fff" strokeOpacity=".45" strokeWidth="1.2" strokeLinecap="round" />
          </g>
          <rect transform={extrude(0.5, 1.4)} x="14.6" y="25" width="12.4" height="3.4" rx="1.7" fill={p('tealDeep')} />
          <rect x="14.2" y="24.4" width="12.5" height="3.4" rx="1.7" fill={p('teal')} />
          <path d="M16.4 26.1h5.4" stroke="#fff" strokeOpacity=".45" strokeWidth="1.3" strokeLinecap="round" />
        </>
      )}
    </Icon3D>
  );
}
