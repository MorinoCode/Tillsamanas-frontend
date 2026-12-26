import { Icon3D } from '../Icon3D';
import type { IconProps } from '../Icon3D';
import { extrude } from './parts';

const PENCIL_BODY = 'M12.4 10.2h7.2v12.4h-7.2Z';
const PENCIL_TIP = 'M12.4 22.2h7.2L16 28.8Z';

export function Pencil(props: IconProps) {
  return (
    <Icon3D {...props}>
      {(p) => (
        <g transform="rotate(45 16 16)">
          <g
            transform={extrude(0.9, 1.2)}
            fill={p('tealDeep')}
            stroke={p('tealDeep')}
            strokeWidth="1.4"
            strokeLinejoin="round"
          >
            <rect x="12.5" y="3.8" width="7" height="18.8" rx="2.2" />
            <path d="M12.5 22.4h7L16 29Z" />
          </g>
          <rect x="12.4" y="3.4" width="7.2" height="5.2" rx="2.2" fill={p('berry')} />
          <rect x="14.2" y="4.6" width="1.3" height="2" rx=".65" fill="#fff" opacity=".45" />
          <path d={PENCIL_BODY} fill={p('teal')} />
          <path d="M18 10.8h1.6v11.4H18Z" fill={p('tealDeep')} opacity=".4" />
          <rect x="14.1" y="11.2" width="1.3" height="9.6" rx=".65" fill="#fff" opacity=".48" />
          <rect x="12.4" y="8" width="7.2" height="2.6" rx=".8" fill={p('porcelain')} />
          <path d={PENCIL_TIP} fill={p('porcelain')} stroke={p('porcelain')} strokeWidth="1.2" strokeLinejoin="round" />
          <path d="M14.7 26.6h2.6L16 28.8Z" fill={p('ink')} />
        </g>
      )}
    </Icon3D>
  );
}

const BIN = 'M8 12h16l-1.2 13.4a2.6 2.6 0 0 1-2.6 2.4H11.8a2.6 2.6 0 0 1-2.6-2.4Z';

export function Trash2(props: IconProps) {
  return (
    <Icon3D {...props}>
      {(p) => (
        <>
          <rect x="12.4" y="3.8" width="7.2" height="4.8" rx="2" fill="none" stroke={p('goldDeep')} strokeWidth="2.6" />
          <rect transform={extrude(0.5, 1.4)} x="8" y="12" width="16" height="15.8" rx="2.6" fill={p('berryDeep')} />
          <path d={BIN} fill={p('berry')} stroke={p('berry')} strokeWidth="1.2" strokeLinejoin="round" />
          <path d="M13.4 15.8v8.6M18.6 15.8v8.6" stroke={p('berryDeep')} strokeOpacity=".55" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M10.8 15.4 11.5 23.8" stroke="#fff" strokeOpacity=".45" strokeWidth="1.3" strokeLinecap="round" />
          <rect x="5.4" y="9" width="21.2" height="4.2" rx="2.1" fill={p('goldDeep')} />
          <rect x="5.2" y="7.6" width="21.6" height="4.2" rx="2.1" fill={p('gold')} />
          <path d="M8.4 8.8h6.2" stroke="#fff" strokeOpacity=".5" strokeWidth="1.2" strokeLinecap="round" />
        </>
      )}
    </Icon3D>
  );
}

const GEAR_ANGLES = [0, 45, 90, 135, 180, 225, 270, 315];

export function Settings(props: IconProps) {
  return (
    <Icon3D {...props}>
      {(p) => (
        <>
          <g transform={extrude(0.5, 1.4)} fill={p('tealDeep')}>
            {GEAR_ANGLES.map((a) => (
              <rect key={a} x="14.1" y="3.6" width="3.8" height="6.8" rx="1.9" transform={`rotate(${a} 16 16)`} />
            ))}
            <circle cx="16" cy="16" r="8.7" />
          </g>
          <g fill={p('teal')}>
            {GEAR_ANGLES.map((a) => (
              <rect key={a} x="14.1" y="3.6" width="3.8" height="6.8" rx="1.9" transform={`rotate(${a} 16 16)`} />
            ))}
            <circle cx="16" cy="16" r="8.7" />
          </g>
          <circle cx="16" cy="16.2" r="4.8" fill={p('goldDeep')} />
          <circle cx="16" cy="15.6" r="4.1" fill={p('gold')} />
          <circle cx="16" cy="15.9" r="1.9" fill={p('tealDeep')} />
          <ellipse cx="10.6" cy="10.2" rx="3.2" ry="1.6" transform="rotate(-40 10.6 10.2)" fill={p('gloss')} opacity=".55" />
        </>
      )}
    </Icon3D>
  );
}

const STAR_BIG = 'M13 6.6c1.2 5.6 3 7.4 8.6 8.6-5.6 1.2-7.4 3-8.6 8.6-1.2-5.6-3-7.4-8.6-8.6 5.6-1.2 7.4-3 8.6-8.6Z';
const STAR_TEAL = 'M24.4 4.6c.6 2.5 1.3 3.2 3.7 3.7-2.4.5-3.1 1.2-3.7 3.7-.6-2.5-1.3-3.2-3.7-3.7 2.4-.5 3.1-1.2 3.7-3.7Z';
const STAR_BERRY = 'M24.8 19c.45 1.9 1 2.4 2.8 2.8-1.8.4-2.35.9-2.8 2.8-.45-1.9-1-2.4-2.8-2.8 1.8-.4 2.35-.9 2.8-2.8Z';

export function Sparkles(props: IconProps) {
  return (
    <Icon3D {...props}>
      {(p) => (
        <>
          <path transform={extrude(0.5, 1.3)} d={STAR_BIG} fill={p('goldDeep')} stroke={p('goldDeep')} strokeWidth="1.4" strokeLinejoin="round" />
          <path transform={extrude(0.3, 0.9)} d={STAR_TEAL} fill={p('tealDeep')} stroke={p('tealDeep')} strokeWidth="1.2" strokeLinejoin="round" />
          <path transform={extrude(0.3, 0.8)} d={STAR_BERRY} fill={p('berryDeep')} stroke={p('berryDeep')} strokeWidth="1.1" strokeLinejoin="round" />
          <path d={STAR_BIG} fill={p('gold')} stroke={p('gold')} strokeWidth="1.4" strokeLinejoin="round" />
          <path d={STAR_TEAL} fill={p('teal')} stroke={p('teal')} strokeWidth="1.2" strokeLinejoin="round" />
          <path d={STAR_BERRY} fill={p('berry')} stroke={p('berry')} strokeWidth="1.1" strokeLinejoin="round" />
          <ellipse cx="10.4" cy="12.4" rx="1.8" ry="1" transform="rotate(-40 10.4 12.4)" fill={p('gloss')} opacity=".6" />
        </>
      )}
    </Icon3D>
  );
}

const TICKET =
  'M7.6 9.2H24.4A3.6 3.6 0 0 1 28 12.8V13.8A2.6 2.6 0 0 0 28 19V20.2A3.6 3.6 0 0 1 24.4 23.6H7.6A3.6 3.6 0 0 1 4 20V19A2.6 2.6 0 0 0 4 13.8V12.8A3.6 3.6 0 0 1 7.6 9.2Z';

export function Ticket(props: IconProps) {
  return (
    <Icon3D {...props}>
      {(p) => (
        <g transform="rotate(-12 16 16)">
          <path transform={extrude(0.4, 1.4)} d={TICKET} fill={p('goldDeep')} stroke={p('goldDeep')} strokeWidth="1.4" strokeLinejoin="round" />
          <path d={TICKET} fill={p('gold')} stroke={p('gold')} strokeWidth="1.4" strokeLinejoin="round" />
          <ellipse cx="9.4" cy="11.4" rx="3" ry="1" transform="rotate(-6 9.4 11.4)" fill="#fff" opacity=".4" />
          <circle cx="10.9" cy="16.9" r="3.9" fill={p('tealDeep')} />
          <circle cx="10.8" cy="16.4" r="3.6" fill={p('teal')} />
          <path d="M10.8 14.4c.3 1.3.7 1.7 2 2-1.3.3-1.7.7-2 2-.3-1.3-.7-1.7-2-2 1.3-.3 1.7-.7 2-2Z" fill="#fff" />
          <circle cx="19.8" cy="12.6" r=".95" fill={p('goldDeep')} />
          <circle cx="19.8" cy="16.4" r="1" fill={p('goldDeep')} />
          <circle cx="19.8" cy="20.2" r=".95" fill={p('goldDeep')} />
        </g>
      )}
    </Icon3D>
  );
}

const CLOTH =
  'M10 7c3.6-2.2 6.8 1.6 11 0 2-.8 3.6-.4 4.6.3v8.9c-1 .5-2.6.8-4.6 0-4.2-1.6-7.4 2.2-11 0Z';

export function Flag(props: IconProps) {
  return (
    <Icon3D {...props}>
      {(p) => (
        <>
          <path transform={extrude(0.5, 1.3)} d={CLOTH} fill={p('redDeep')} stroke={p('redDeep')} strokeWidth="1.6" strokeLinejoin="round" />
          <path d={CLOTH} fill={p('red')} stroke={p('red')} strokeWidth="1.6" strokeLinejoin="round" />
          <path d="M12.6 8.6c2-.8 4.2.2 6.2 1" stroke="#fff" strokeOpacity=".5" strokeWidth="1.5" strokeLinecap="round" />
          <rect transform={extrude(0.5, 1.2)} x="6.2" y="4.6" width="3.2" height="23.4" rx="1.6" fill={p('inkDeep')} />
          <rect x="6.2" y="4.4" width="3.2" height="23.6" rx="1.6" fill={p('ink')} />
          <circle cx="8.2" cy="5.2" r="2.5" fill={p('goldDeep')} />
          <circle cx="7.8" cy="4.4" r="2.4" fill={p('gold')} />
          <circle cx="7" cy="3.6" r=".8" fill="#fff" opacity=".6" />
        </>
      )}
    </Icon3D>
  );
}

const EYE = 'M3.8 16c3.5-5.4 8-8.2 12.2-8.2s8.7 2.8 12.2 8.2c-3.5 5.4-8 8.2-12.2 8.2S7.3 21.4 3.8 16Z';

export function Eye(props: IconProps) {
  return (
    <Icon3D {...props}>
      {(p) => (
        <>
          <path
            transform={extrude(0.5, 1.6)}
            d={EYE}
            fill={p('tealDeep')}
            stroke={p('tealDeep')}
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <path d={EYE} fill={p('porcelain')} stroke={p('teal')} strokeWidth="2.4" strokeLinejoin="round" />
          <ellipse
            cx="11.8"
            cy="11.4"
            rx="2.6"
            ry="1.3"
            transform="rotate(-28 11.8 11.4)"
            fill={p('gloss')}
            opacity=".7"
          />
          <circle cx="16.3" cy="17.6" r="5" fill={p('tealDeep')} />
          <circle cx="16" cy="16.4" r="4.9" fill={p('teal')} />
          <circle cx="16" cy="16.4" r="2.4" fill={p('ink')} />
          <circle cx="14.8" cy="14.9" r="1" fill="#fff" opacity=".85" />
        </>
      )}
    </Icon3D>
  );
}

export function ClipboardList(props: IconProps) {
  return (
    <Icon3D {...props}>
      {(p) => (
        <>
          <rect
            transform={extrude(0.5, 1.5)}
            x="6.4"
            y="6.4"
            width="19.2"
            height="21.4"
            rx="3.6"
            fill={p('goldDeep')}
          />
          <rect x="6" y="6.2" width="19.2" height="21.4" rx="3.6" fill={p('gold')} />
          <path d="M8.2 10.6v8.2" stroke="#fff" strokeOpacity=".45" strokeWidth="1.3" strokeLinecap="round" />
          <rect x="8.8" y="10.4" width="13.6" height="13.8" rx="2.2" fill={p('porcelain')} />
          <rect
            transform={extrude(0.4, 1.2)}
            x="11.8"
            y="3.6"
            width="8.4"
            height="5.2"
            rx="2.2"
            fill={p('tealDeep')}
          />
          <rect x="11.4" y="3.4" width="8.4" height="5.2" rx="2.2" fill={p('teal')} />
          <path d="M13.2 5.2h2.6" stroke="#fff" strokeOpacity=".55" strokeWidth="1.1" strokeLinecap="round" />
          <circle cx="11.9" cy="14.2" r=".95" fill={p('teal')} />
          <circle cx="11.9" cy="17.6" r=".95" fill={p('teal')} />
          <circle cx="11.9" cy="21" r=".95" fill={p('teal')} />
          <path
            d="M14 14.2h6.2M14 17.6h5.2M14 21h5.8"
            fill="none"
            stroke={p('ink')}
            strokeWidth="1.6"
            strokeLinecap="round"
          />
        </>
      )}
    </Icon3D>
  );
}
