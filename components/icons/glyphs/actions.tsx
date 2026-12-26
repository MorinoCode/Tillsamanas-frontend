import { Icon3D } from '../Icon3D';
import type { IconProps } from '../Icon3D';
import { Badge, extrude } from './parts';

export function Plus(props: IconProps) {
  const plus = 'M16 6.8v18.4M6.8 16h18.4';
  return (
    <Icon3D {...props}>
      {(p) => (
        <>
          <path
            transform={extrude(0.5, 1.5)}
            d={plus}
            fill="none"
            stroke={p('tealDeep')}
            strokeWidth="6.4"
            strokeLinecap="round"
          />
          <path d={plus} fill="none" stroke={p('teal')} strokeWidth="6.4" strokeLinecap="round" />
          <path d="M7.6 13.6h4.2M13.2 7.6v4.6" stroke="#fff" strokeOpacity=".5" strokeWidth="1.6" strokeLinecap="round" />
        </>
      )}
    </Icon3D>
  );
}

export function X(props: IconProps) {
  const cross = 'M8 8 24 24M24 8 8 24';
  return (
    <Icon3D {...props}>
      {(p) => (
        <>
          <path
            transform={extrude(0.5, 1.4)}
            d={cross}
            fill="none"
            stroke={p('inkDeep')}
            strokeWidth="5.6"
            strokeLinecap="round"
          />
          <path d={cross} fill="none" stroke={p('ink')} strokeWidth="5.6" strokeLinecap="round" />
          <path d="M8.8 8.8 12.8 12.8" stroke="#fff" strokeOpacity=".45" strokeWidth="1.5" strokeLinecap="round" />
        </>
      )}
    </Icon3D>
  );
}

export function Check(props: IconProps) {
  const tick = 'M5.8 17.2 12.6 24 26.2 8.2';
  return (
    <Icon3D {...props}>
      {(p) => (
        <>
          <path
            transform={extrude(0.5, 1.5)}
            d={tick}
            fill="none"
            stroke={p('forestDeep')}
            strokeWidth="5.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d={tick}
            fill="none"
            stroke={p('forest')}
            strokeWidth="5.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path d="M8 16.6 12.6 21.2" stroke="#fff" strokeOpacity=".5" strokeWidth="1.5" strokeLinecap="round" />
        </>
      )}
    </Icon3D>
  );
}

export function Ban(props: IconProps) {
  return (
    <Icon3D {...props}>
      {(p) => (
        <>
          <Badge p={p} color="red" />
          <rect x="8" y="14.4" width="16.4" height="4" rx="2" fill={p('redDeep')} opacity=".55" />
          <rect x="7.8" y="13.6" width="16.4" height="4" rx="2" fill="#fff" />
        </>
      )}
    </Icon3D>
  );
}

const REFRESH_TOP = 'M6.28 16a10.53 10.53 0 0 1 10.53-10.53 11.41 11.41 0 0 1 7.89 3.2L25.72 11.68';
const REFRESH_HEAD_TOP = 'M25.72 6.28v5.4h-5.4';
const REFRESH_BOTTOM = 'M25.72 16a10.53 10.53 0 0 1-10.53 10.53 11.41 11.41 0 0 1-7.89-3.2L6.28 20.32';
const REFRESH_HEAD_BOTTOM = 'M11.68 20.32h-5.4v5.4';

export function RefreshCw(props: IconProps) {
  return (
    <Icon3D {...props}>
      {(p) => (
        <>
          <g
            transform={extrude(0.4, 1.3)}
            fill="none"
            stroke={p('tealDeep')}
            strokeWidth="3.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d={REFRESH_TOP} />
            <path d={REFRESH_HEAD_TOP} />
            <path d={REFRESH_BOTTOM} />
            <path d={REFRESH_HEAD_BOTTOM} />
          </g>
          <g
            fill="none"
            stroke={p('teal')}
            strokeWidth="3.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d={REFRESH_TOP} />
            <path d={REFRESH_HEAD_TOP} />
            <path d={REFRESH_BOTTOM} />
            <path d={REFRESH_HEAD_BOTTOM} />
          </g>
          <path d="M8.6 13.8a9.4 9.4 0 0 1 5.2-5.6" stroke="#fff" strokeOpacity=".45" strokeWidth="1.2" strokeLinecap="round" />
        </>
      )}
    </Icon3D>
  );
}

export function RotateCcw(props: IconProps) {
  const arc = 'M6.28 16a10.53 10.53 0 1 0 10.53-10.53 11.41 11.41 0 0 0-7.89 3.2L6.28 11.68';
  const head = 'M6.28 6.28v5.4h5.4';
  return (
    <Icon3D {...props}>
      {(p) => (
        <>
          <g
            transform={extrude(0.4, 1.2)}
            fill="none"
            stroke={p('tealDeep')}
            strokeWidth="3.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d={arc} />
            <path d={head} />
          </g>
          <g fill="none" stroke={p('teal')} strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round">
            <path d={arc} />
            <path d={head} />
          </g>
          <circle cx="16.2" cy="16.6" r="2.9" fill={p('goldDeep')} />
          <circle cx="16.2" cy="16" r="2.7" fill={p('gold')} />
          <path d="M7.6 8.2v3" stroke="#fff" strokeOpacity=".5" strokeWidth="1.2" strokeLinecap="round" />
        </>
      )}
    </Icon3D>
  );
}

export function Loader2(props: IconProps) {
  const arc = 'M16 6.4A9.6 9.6 0 1 1 8.6 22.1';
  return (
    <Icon3D {...props}>
      {(p) => (
        <>
          <circle cx="16" cy="16" r="9.6" fill="none" stroke={p('porcelainDeep')} strokeWidth="4" />
          <path
            transform={extrude(0.3, 1.1)}
            d={arc}
            fill="none"
            stroke={p('tealDeep')}
            strokeWidth="4.2"
            strokeLinecap="round"
          />
          <path d={arc} fill="none" stroke={p('teal')} strokeWidth="4.2" strokeLinecap="round" />
          <circle cx="16.2" cy="7.3" r="3.1" fill={p('goldDeep')} />
          <circle cx="16" cy="6.4" r="2.9" fill={p('gold')} />
          <circle cx="15.1" cy="5.5" r=".9" fill="#fff" opacity=".65" />
        </>
      )}
    </Icon3D>
  );
}
