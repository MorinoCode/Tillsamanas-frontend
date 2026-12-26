import { Icon3D } from '../Icon3D';
import type { IconProps, PaintColor } from '../Icon3D';
import { extrude } from './parts';

const ARROW_RIGHT = 'M4.8 12.6h11.4V7.9L27.6 16 16.2 24.1v-4.7H4.8Z';
const ARROW_LEFT = 'M27.2 12.6H15.8V7.9L4.4 16l11.4 8.1v-4.7h11.4Z';

export function ArrowRight(props: IconProps) {
  return (
    <Icon3D glyph="ArrowRight" {...props}>
      {(p) => (
        <>
          <g
            transform={extrude(0.5, 1.6)}
            fill={p('tealDeep')}
            stroke={p('tealDeep')}
            strokeWidth="2.8"
            strokeLinejoin="round"
          >
            <path d={ARROW_RIGHT} />
          </g>
          <path
            d={ARROW_RIGHT}
            fill={p('teal')}
            stroke={p('teal')}
            strokeWidth="2.8"
            strokeLinejoin="round"
          />
          <path d="M7.4 14.9h7.2" stroke="#fff" strokeOpacity=".5" strokeWidth="1.6" strokeLinecap="round" />
        </>
      )}
    </Icon3D>
  );
}

export function ArrowLeft(props: IconProps) {
  return (
    <Icon3D glyph="ArrowLeft" {...props}>
      {(p) => (
        <>
          <g
            transform={extrude(0.5, 1.6)}
            fill={p('tealDeep')}
            stroke={p('tealDeep')}
            strokeWidth="2.8"
            strokeLinejoin="round"
          >
            <path d={ARROW_LEFT} />
          </g>
          <path
            d={ARROW_LEFT}
            fill={p('teal')}
            stroke={p('teal')}
            strokeWidth="2.8"
            strokeLinejoin="round"
          />
          <path d="M24.6 14.9h-7.2" stroke="#fff" strokeOpacity=".5" strokeWidth="1.6" strokeLinecap="round" />
        </>
      )}
    </Icon3D>
  );
}

export function ArrowUpRight(props: IconProps) {
  return (
    <Icon3D glyph="ArrowUpRight" {...props}>
      {(p) => (
        <g transform="rotate(-45 16 16)">
          <path
            transform={extrude(0.5, 1.6)}
            d={ARROW_RIGHT}
            fill={p('tealDeep')}
            stroke={p('tealDeep')}
            strokeWidth="2.8"
            strokeLinejoin="round"
          />
          <path
            d={ARROW_RIGHT}
            fill={p('teal')}
            stroke={p('teal')}
            strokeWidth="2.8"
            strokeLinejoin="round"
          />
          <path d="M7.4 14.9h7.2" stroke="#fff" strokeOpacity=".5" strokeWidth="1.6" strokeLinecap="round" />
        </g>
      )}
    </Icon3D>
  );
}

export function Compass(props: IconProps) {
  return (
    <Icon3D {...props}>
      {(p) => (
        <>
          <circle cx="16" cy="17.7" r="11.6" fill={p('goldDeep')} />
          <circle cx="16" cy="15.8" r="11.6" fill={p('gold')} />
          <circle cx="16" cy="15.8" r="8.9" fill={p('porcelain')} />
          <circle cx="16" cy="15.8" r="8.9" fill={p('gloss')} opacity=".5" />
          <g transform="rotate(38 16 15.8)">
            <path d="M16 7.2 19.2 15.8h-6.4Z" fill={p('red')} stroke={p('red')} strokeWidth="1.4" strokeLinejoin="round" />
            <path d="M16 24.4 12.8 15.8h6.4Z" fill={p('teal')} stroke={p('teal')} strokeWidth="1.4" strokeLinejoin="round" />
          </g>
          <circle cx="16" cy="16.3" r="2.4" fill={p('goldDeep')} />
          <circle cx="16" cy="15.8" r="1.6" fill={p('gold')} />
          <ellipse
            cx="9.8"
            cy="10"
            rx="3.2"
            ry="1.6"
            transform="rotate(-38 9.8 10)"
            fill="#fff"
            opacity=".5"
          />
        </>
      )}
    </Icon3D>
  );
}

export function Globe2(props: IconProps) {
  return (
    <Icon3D {...props}>
      {(p) => (
        <>
          <circle cx="16" cy="17.7" r="11.4" fill={p('lapisDeep')} />
          <circle cx="16" cy="15.8" r="11.4" fill={p('lapis')} />
          <path
            d="M8.5 11.6c1.3-2.2 4.4-2.9 6.4-1.4 1.5 1.2 1 3.1-.6 4.1-1.7 1-2.1 2.4-1.3 4.2.8 1.9-.2 3.7-2.1 3.8-2.1.1-3.5-1.5-3.5-3.6 0-2.4.8-4.7 1.1-7.1Z"
            fill={p('forest')}
            stroke={p('forest')}
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <path
            d="M18 9.5c2-1.2 4.4-.5 5.5 1.2 1 1.6.3 3.2-1 4.1-1.1.8-1.3 1.7-.9 3 .5 1.6-.1 3.4-1.7 4.2-1.9.9-4 .1-4.7-1.7-.5-1.4.2-2.6.7-3.9.5-1.2.1-2.2-.3-3.3-.5-1.4.9-2.8 2.4-3.6Z"
            fill={p('forest')}
            stroke={p('forest')}
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <circle cx="22.4" cy="20.4" r="1.5" fill={p('forest')} />
          <ellipse
            cx="10.6"
            cy="9.2"
            rx="4.2"
            ry="2.2"
            transform="rotate(-35 10.6 9.2)"
            fill={p('gloss')}
            opacity=".6"
          />
        </>
      )}
    </Icon3D>
  );
}

export function Home(props: IconProps) {
  return (
    <Icon3D {...props}>
      {(p) => (
        <>
          <rect x="7" y="15.8" width="19.2" height="13" rx="3" fill={p('porcelainDeep')} />
          <rect x="6.4" y="14.4" width="19.2" height="13.4" rx="3" fill={p('porcelain')} />
          <path d="M12.6 27.8v-5.8a3.4 3.4 0 0 1 6.8 0v5.8Z" fill={p('teal')} />
          <circle cx="17.4" cy="23.2" r="1" fill={p('gold')} />
          <path d="M8.9 19.8v4.8" stroke="#fff" strokeOpacity=".45" strokeWidth="1.4" strokeLinecap="round" />
          <path
            transform={extrude(0.5, 1.5)}
            d="M16 5 26.6 15.8H5.4Z"
            fill={p('redDeep')}
            stroke={p('redDeep')}
            strokeWidth="3.6"
            strokeLinejoin="round"
          />
          <path
            d="M16 5 26.6 15.8H5.4Z"
            fill={p('red')}
            stroke={p('red')}
            strokeWidth="3.6"
            strokeLinejoin="round"
          />
          <path d="M10.8 12.8 14.6 7.9" stroke="#fff" strokeOpacity=".5" strokeWidth="1.8" strokeLinecap="round" />
        </>
      )}
    </Icon3D>
  );
}

export function MapPin(props: IconProps) {
  return (
    <Icon3D {...props}>
      {(p) => (
        <>
          <path
            transform={extrude(0.4, 1.6)}
            d="M16 4.2c-5.4 0-9.6 4.1-9.6 9.4 0 5.9 6.1 10.4 9.6 14.2 3.5-3.8 9.6-8.3 9.6-14.2 0-5.3-4.2-9.4-9.6-9.4Z"
            fill={p('redDeep')}
            stroke={p('redDeep')}
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path
            d="M16 4.2c-5.4 0-9.6 4.1-9.6 9.4 0 5.9 6.1 10.4 9.6 14.2 3.5-3.8 9.6-8.3 9.6-14.2 0-5.3-4.2-9.4-9.6-9.4Z"
            fill={p('red')}
            stroke={p('red')}
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <circle cx="16" cy="14.2" r="4.6" fill={p('redDeep')} opacity=".7" />
          <circle cx="16" cy="13.4" r="3.8" fill={p('porcelain')} />
          <circle cx="16" cy="13.4" r="3.8" fill={p('gloss')} opacity=".6" />
          <ellipse
            cx="10.9"
            cy="9"
            rx="2.4"
            ry="1.3"
            transform="rotate(-35 10.9 9)"
            fill="#fff"
            opacity=".55"
          />
        </>
      )}
    </Icon3D>
  );
}

const MENU_BARS: ReadonlyArray<{ y: number; front: PaintColor; deep: PaintColor }> = [
  { y: 6.2, front: 'teal', deep: 'tealDeep' },
  { y: 13.8, front: 'gold', deep: 'goldDeep' },
  { y: 21.4, front: 'red', deep: 'redDeep' },
];

export function Menu(props: IconProps) {
  return (
    <Icon3D {...props}>
      {(p) => (
        <>
          {MENU_BARS.map((bar) => (
            <g key={bar.y}>
              <rect x="5.2" y={bar.y + 1.4} width="21.6" height="4.6" rx="2.3" fill={p(bar.deep)} />
              <rect x="5.2" y={bar.y} width="21.6" height="4.6" rx="2.3" fill={p(bar.front)} />
              <rect x="7.8" y={bar.y + 1} width="10.4" height="1.3" rx="0.65" fill="#fff" opacity=".42" />
            </g>
          ))}
        </>
      )}
    </Icon3D>
  );
}

export function Search(props: IconProps) {
  return (
    <Icon3D {...props}>
      {(p) => (
        <>
          <path
            transform={extrude(0.4, 1.1)}
            d="M20.2 20.2 26.8 26.8"
            stroke={p('goldDeep')}
            strokeWidth="5"
            strokeLinecap="round"
          />
          <path d="M20.2 20.2 26.8 26.8" stroke={p('gold')} strokeWidth="5" strokeLinecap="round" />
          <circle cx="14.2" cy="15.6" r="9.2" fill={p('tealDeep')} />
          <circle cx="14.2" cy="13.8" r="9.2" fill={p('teal')} />
          <circle cx="14.2" cy="13.8" r="5.5" fill={p('lapis')} />
          <ellipse
            cx="11.6"
            cy="11.2"
            rx="2.5"
            ry="1.5"
            transform="rotate(-35 11.6 11.2)"
            fill="#fff"
            opacity=".65"
          />
          <path d="M7.4 11.8a7.8 7.8 0 0 1 5.4-4.6" stroke="#fff" strokeOpacity=".45" strokeWidth="1.6" strokeLinecap="round" />
        </>
      )}
    </Icon3D>
  );
}

export function LogIn(props: IconProps) {
  const frame = 'M17.4 5.8h4.2a4 4 0 0 1 4 4v12.4a4 4 0 0 1-4 4h-4.2';
  return (
    <Icon3D glyph="LogIn" {...props}>
      {(p) => (
        <>
          <path
            transform={extrude(0.5, 1.3)}
            d={frame}
            fill="none"
            stroke={p('tealDeep')}
            strokeWidth="3.3"
            strokeLinecap="round"
          />
          <path
            transform={extrude(0.5, 1.3)}
            d="M4.8 16h14.4M13 10.4l5.8 5.6-5.8 5.6"
            fill="none"
            stroke={p('goldDeep')}
            strokeWidth="3.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path d={frame} fill="none" stroke={p('teal')} strokeWidth="3.3" strokeLinecap="round" />
          <path
            d="M4.8 16h14.4M13 10.4l5.8 5.6-5.8 5.6"
            fill="none"
            stroke={p('gold')}
            strokeWidth="3.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path d="M6.6 14.6h5.8" stroke="#fff" strokeOpacity=".5" strokeWidth="1.3" strokeLinecap="round" />
        </>
      )}
    </Icon3D>
  );
}

export function LogOut(props: IconProps) {
  const frame = 'M14.6 5.8h-4.2a4 4 0 0 0-4 4v12.4a4 4 0 0 0 4 4h4.2';
  return (
    <Icon3D glyph="LogOut" {...props}>
      {(p) => (
        <>
          <path
            transform={extrude(0.5, 1.3)}
            d={frame}
            fill="none"
            stroke={p('tealDeep')}
            strokeWidth="3.3"
            strokeLinecap="round"
          />
          <path
            transform={extrude(0.5, 1.3)}
            d="M27.2 16H12.8M19 10.4 13.2 16l5.8 5.6"
            fill="none"
            stroke={p('redDeep')}
            strokeWidth="3.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path d={frame} fill="none" stroke={p('teal')} strokeWidth="3.3" strokeLinecap="round" />
          <path
            d="M27.2 16H12.8M19 10.4 13.2 16l5.8 5.6"
            fill="none"
            stroke={p('red')}
            strokeWidth="3.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path d="M21.4 14.6h3.8" stroke="#fff" strokeOpacity=".5" strokeWidth="1.3" strokeLinecap="round" />
        </>
      )}
    </Icon3D>
  );
}

export function Download(props: IconProps) {
  return (
    <Icon3D glyph="Download" {...props}>
      {(p) => (
        <>
          <circle cx="16" cy="17.2" r="11.6" fill={p('tealDeep')} />
          <circle cx="16" cy="15.4" r="11.6" fill={p('teal')} />
          <ellipse cx="16" cy="15.4" rx="11.6" ry="11.6" fill={p('gloss')} opacity=".22" />
          <path
            d="M11.2 14.8 16 19.6l4.8-4.8M16 8.8v10.4M9.8 23.6h12.4"
            fill="none"
            stroke="#fff"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <ellipse
            cx="10.4"
            cy="9.6"
            rx="3"
            ry="1.7"
            transform="rotate(-35 10.4 9.6)"
            fill="#fff"
            opacity=".5"
          />
        </>
      )}
    </Icon3D>
  );
}

export function Send(props: IconProps) {
  const plane = 'M28.2 4 19.7 28.3 14.8 17.4 3.9 12.5Z';
  return (
    <Icon3D glyph="Send" {...props}>
      {(p) => (
        <>
          <path
            transform={extrude(0.6, 1.5)}
            d={plane}
            fill={p('lapisDeep')}
            stroke={p('lapisDeep')}
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <path d={plane} fill={p('lapis')} stroke={p('lapis')} strokeWidth="2.4" strokeLinejoin="round" />
          <path d="M28.2 4 14.8 17.4 19.7 28.3Z" fill={p('mint')} opacity=".5" />
          <path d="M28.2 4 14.8 17.4" stroke={p('lapisDeep')} strokeWidth="1.5" strokeLinecap="round" opacity=".7" />
          <path d="M11.4 11.2 16 9.6" stroke="#fff" strokeOpacity=".55" strokeWidth="1.6" strokeLinecap="round" />
        </>
      )}
    </Icon3D>
  );
}

export function LayoutDashboard(props: IconProps) {
  return (
    <Icon3D {...props}>
      {(p) => (
        <>
          <g transform={extrude(0.4, 1.4)}>
            <rect x="6" y="6.2" width="8.8" height="20.4" rx="2.6" fill={p('tealDeep')} />
            <rect x="17.2" y="6.2" width="9.6" height="9" rx="2.6" fill={p('goldDeep')} />
            <rect x="17.2" y="17.6" width="9.6" height="9" rx="2.6" fill={p('berryDeep')} />
          </g>
          <rect x="5.6" y="5.8" width="8.8" height="20.4" rx="2.6" fill={p('teal')} />
          <rect x="16.8" y="5.8" width="9.6" height="9" rx="2.6" fill={p('gold')} />
          <rect x="16.8" y="17.2" width="9.6" height="9" rx="2.6" fill={p('berry')} />
          <path d="M7.8 9v6.4" stroke="#fff" strokeOpacity=".5" strokeWidth="1.4" strokeLinecap="round" />
          <path d="M18.8 8.2h4.2" stroke="#fff" strokeOpacity=".5" strokeWidth="1.4" strokeLinecap="round" />
          <path d="M18.8 19.6h4.2" stroke="#fff" strokeOpacity=".5" strokeWidth="1.4" strokeLinecap="round" />
        </>
      )}
    </Icon3D>
  );
}
