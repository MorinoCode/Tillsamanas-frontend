import { Icon3D } from '../Icon3D';
import type { IconProps } from '../Icon3D';
import { Badge, extrude } from './parts';

export function AlertCircle(props: IconProps) {
  return (
    <Icon3D {...props}>
      {(p) => (
        <>
          <Badge p={p} color="berry" />
          <g transform={extrude(0.2, 0.8)} opacity=".4">
            <rect x="14.4" y="9.6" width="3.2" height="8.2" rx="1.6" fill={p('berryDeep')} />
            <circle cx="16" cy="21.4" r="1.9" fill={p('berryDeep')} />
          </g>
          <rect x="14.4" y="9.6" width="3.2" height="8.2" rx="1.6" fill="#fff" />
          <circle cx="16" cy="21.4" r="1.9" fill="#fff" />
        </>
      )}
    </Icon3D>
  );
}

export function AlertTriangle(props: IconProps) {
  return (
    <Icon3D {...props}>
      {(p) => (
        <>
          <path
            transform={extrude(0.4, 1.7)}
            d="M16 5.6 27.2 25.6H4.8Z"
            fill={p('goldDeep')}
            stroke={p('goldDeep')}
            strokeWidth="4.6"
            strokeLinejoin="round"
          />
          <path
            d="M16 5.6 27.2 25.6H4.8Z"
            fill={p('gold')}
            stroke={p('gold')}
            strokeWidth="4.6"
            strokeLinejoin="round"
          />
          <path d="M9.6 20.6 14.2 12.5" stroke="#fff" strokeOpacity=".5" strokeWidth="1.8" strokeLinecap="round" />
          <g transform={extrude(0.2, 0.8)} opacity=".4">
            <rect x="14.5" y="12.2" width="3" height="7.2" rx="1.5" fill={p('goldDeep')} />
            <circle cx="16" cy="22.6" r="1.7" fill={p('goldDeep')} />
          </g>
          <rect x="14.5" y="12.2" width="3" height="7.2" rx="1.5" fill="#fff" />
          <circle cx="16" cy="22.6" r="1.7" fill="#fff" />
        </>
      )}
    </Icon3D>
  );
}

export function CheckCircle(props: IconProps) {
  return (
    <Icon3D {...props}>
      {(p) => (
        <>
          <Badge p={p} color="forest" />
          <path
            transform={extrude(0.2, 0.8)}
            d="M10.2 15.9 14.3 20 21.9 11.6"
            fill="none"
            stroke={p('forestDeep')}
            strokeOpacity=".55"
            strokeWidth="3.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M10.2 15.9 14.3 20 21.9 11.6"
            fill="none"
            stroke="#fff"
            strokeWidth="3.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      )}
    </Icon3D>
  );
}

export function HelpCircle(props: IconProps) {
  return (
    <Icon3D {...props}>
      {(p) => (
        <>
          <Badge p={p} color="gold" gloss={0.6} />
          <g transform={extrude(0.1, 0.8)} opacity=".4">
            <path
              d="M11.9 12.4c.1-2.4 1.9-4.2 4.5-4.2 2.5 0 4.3 1.6 4.3 3.8 0 1.9-1.1 2.9-2.7 3.9-1.2.8-1.6 1.4-1.6 2.6"
              fill="none"
              stroke={p('goldDeep')}
              strokeWidth="3.1"
              strokeLinecap="round"
            />
            <circle cx="16.2" cy="22.6" r="1.65" fill={p('goldDeep')} />
          </g>
          <path
            d="M11.9 12.4c.1-2.4 1.9-4.2 4.5-4.2 2.5 0 4.3 1.6 4.3 3.8 0 1.9-1.1 2.9-2.7 3.9-1.2.8-1.6 1.4-1.6 2.6"
            fill="none"
            stroke="#fff"
            strokeWidth="3.1"
            strokeLinecap="round"
          />
          <circle cx="16.2" cy="22.6" r="1.65" fill="#fff" />
        </>
      )}
    </Icon3D>
  );
}

export function Info(props: IconProps) {
  return (
    <Icon3D {...props}>
      {(p) => (
        <>
          <Badge p={p} color="lapis" gloss={0.6} />
          <g transform={extrude(0.2, 0.8)} opacity=".4">
            <rect x="14.4" y="13.8" width="3.2" height="9.2" rx="1.6" fill={p('lapisDeep')} />
            <circle cx="16" cy="10.5" r="1.9" fill={p('lapisDeep')} />
          </g>
          <rect x="14.4" y="13.8" width="3.2" height="9.2" rx="1.6" fill="#fff" />
          <circle cx="16" cy="10.5" r="1.9" fill="#fff" />
        </>
      )}
    </Icon3D>
  );
}

const WIFI_OUTER = 'M5.7 15.1A14.6 14.6 0 0 1 26.3 15.1';
const WIFI_INNER = 'M9.5 18.9A9.2 9.2 0 0 1 22.5 18.9';

export function Wifi(props: IconProps) {
  return (
    <Icon3D {...props}>
      {(p) => (
        <>
          <g transform={extrude(0.4, 1.3)} fill="none" strokeLinecap="round">
            <path d={WIFI_OUTER} stroke={p('tealDeep')} strokeWidth="3.4" />
            <path d={WIFI_INNER} stroke={p('tealDeep')} strokeWidth="3.4" />
          </g>
          <circle cx="16.4" cy="26.7" r="2.9" fill={p('goldDeep')} />
          <path d={WIFI_OUTER} fill="none" stroke={p('teal')} strokeWidth="3.4" strokeLinecap="round" />
          <path d={WIFI_INNER} fill="none" stroke={p('teal')} strokeWidth="3.4" strokeLinecap="round" />
          <circle cx="16" cy="25.4" r="2.8" fill={p('gold')} />
          <ellipse cx="9.9" cy="13.4" rx="2.4" ry="1.2" transform="rotate(-48 9.9 13.4)" fill={p('gloss')} opacity=".8" />
        </>
      )}
    </Icon3D>
  );
}

export function WifiOff(props: IconProps) {
  return (
    <Icon3D {...props}>
      {(p) => (
        <>
          <g transform={extrude(0.4, 1.3)} fill="none" strokeLinecap="round">
            <path d={WIFI_OUTER} stroke={p('inkDeep')} strokeWidth="3.4" />
            <path d={WIFI_INNER} stroke={p('inkDeep')} strokeWidth="3.4" />
          </g>
          <circle cx="16.4" cy="26.7" r="2.9" fill={p('inkDeep')} />
          <path d={WIFI_OUTER} fill="none" stroke={p('ink')} strokeWidth="3.4" strokeLinecap="round" />
          <path d={WIFI_INNER} fill="none" stroke={p('ink')} strokeWidth="3.4" strokeLinecap="round" />
          <circle cx="16" cy="25.4" r="2.8" fill={p('ink')} />
          <path d="M6 6 26 26" stroke={p('porcelain')} strokeWidth="6.8" strokeLinecap="round" />
          <path transform={extrude(0.4, 1)} d="M6 6 26 26" stroke={p('redDeep')} strokeWidth="3.8" strokeLinecap="round" />
          <path d="M6 6 26 26" stroke={p('red')} strokeWidth="3.8" strokeLinecap="round" />
          <path d="M7.8 8.6 10.8 11.6" stroke="#fff" strokeOpacity=".5" strokeWidth="1.3" strokeLinecap="round" />
        </>
      )}
    </Icon3D>
  );
}

const PULSE = 'M4.6 17h4.6l2.6-7 5 14 3.1-8.4 1.7 1.4h5.8';

export function Activity(props: IconProps) {
  return (
    <Icon3D {...props}>
      {(p) => (
        <>
          <path
            transform={extrude(0.4, 1.5)}
            d={PULSE}
            fill="none"
            stroke={p('tealDeep')}
            strokeWidth="3.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d={PULSE}
            fill="none"
            stroke={p('teal')}
            strokeWidth="3.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path d="M5.8 15.3h2.4" stroke="#fff" strokeOpacity=".5" strokeWidth="1.3" strokeLinecap="round" />
        </>
      )}
    </Icon3D>
  );
}
