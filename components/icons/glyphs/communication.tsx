import { Icon3D } from '../Icon3D';
import type { IconProps } from '../Icon3D';
import { extrude } from './parts';

const BELL_BODY =
  'M16 5.8C11.4 5.8 8.6 9.2 8.6 14v5.4c0 2.2-1.6 3.6-2.8 4.6h20.4c-1.2-1-2.8-2.4-2.8-4.6V14c0-4.8-2.8-8.2-7.4-8.2Z';

export function Bell(props: IconProps) {
  return (
    <Icon3D {...props}>
      {(p) => (
        <>
          <circle cx="16.4" cy="7" r="2.6" fill={p('goldDeep')} />
          <circle cx="16" cy="5.8" r="2.4" fill={p('porcelain')} />
          <circle cx="16.4" cy="27" r="2.6" fill={p('goldDeep')} />
          <circle cx="16" cy="25.8" r="2.4" fill={p('gold')} />
          <path transform={extrude(0.6, 1.5)} d={BELL_BODY} fill={p('goldDeep')} stroke={p('goldDeep')} strokeWidth="2.2" strokeLinejoin="round" />
          <path d={BELL_BODY} fill={p('gold')} stroke={p('gold')} strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M8.8 22.2h14.4" stroke="#fff" strokeOpacity=".4" strokeWidth="1.4" strokeLinecap="round" />
          <ellipse cx="12.2" cy="11.8" rx="2.4" ry="3.4" transform="rotate(20 12.2 11.8)" fill={p('gloss')} opacity=".7" />
        </>
      )}
    </Icon3D>
  );
}

const FLAP = 'M5.8 11.2 16 19.2l10.2-8c-.5-1.2-1.7-2-3.2-2H9c-1.5 0-2.7.8-3.2 2Z';

export function Mail(props: IconProps) {
  return (
    <Icon3D {...props}>
      {(p) => (
        <>
          <rect transform={extrude(0.5, 1.5)} x="4.4" y="9" width="23.2" height="15.2" rx="4.2" fill={p('goldDeep')} />
          <rect x="4.2" y="8.6" width="23.6" height="15.2" rx="4.2" fill={p('gold')} />
          <rect x="4.2" y="8.6" width="23.6" height="7" rx="4.2" fill={p('gloss')} opacity=".25" />
          <path d="M6 12.4 16 20.4l10-8" fill="none" stroke={p('goldDeep')} strokeOpacity=".55" strokeWidth="2" strokeLinecap="round" />
          <path d={FLAP} fill={p('porcelain')} stroke={p('porcelain')} strokeWidth="1.4" strokeLinejoin="round" />
          <circle cx="16.3" cy="19.9" r="2.7" fill={p('berryDeep')} />
          <circle cx="16" cy="19.2" r="2.6" fill={p('berry')} />
          <circle cx="15.1" cy="18.3" r=".8" fill="#fff" opacity=".7" />
          <path d="M7.8 21.2h4.8" stroke="#fff" strokeOpacity=".4" strokeWidth="1.5" strokeLinecap="round" />
        </>
      )}
    </Icon3D>
  );
}

const BUBBLE =
  'M16 4.6C9.4 4.6 4.2 9.2 4.2 15.2c0 3.2 1.4 6 3.8 8l-1.6 5 5.7-2.2c1.3.4 2.6.6 3.9.6 6.6 0 11.8-4.7 11.8-10.7S22.6 4.6 16 4.6Z';

export function MessageCircle(props: IconProps) {
  return (
    <Icon3D {...props}>
      {(p) => (
        <>
          <path transform={extrude(0.5, 1.6)} d={BUBBLE} fill={p('tealDeep')} stroke={p('tealDeep')} strokeWidth="2.4" strokeLinejoin="round" />
          <path d={BUBBLE} fill={p('teal')} stroke={p('teal')} strokeWidth="2.4" strokeLinejoin="round" />
          <ellipse cx="10.6" cy="9.4" rx="3.6" ry="1.7" transform="rotate(-28 10.6 9.4)" fill={p('gloss')} opacity=".6" />
          <circle cx="10.9" cy="15.8" r="1.8" fill="#fff" />
          <circle cx="16" cy="15.8" r="1.8" fill="#fff" />
          <circle cx="21.1" cy="15.8" r="1.8" fill="#fff" />
        </>
      )}
    </Icon3D>
  );
}

export function MonitorSmartphone(props: IconProps) {
  return (
    <Icon3D {...props}>
      {(p) => (
        <>
          <rect transform={extrude(0.4, 1.2)} x="11.4" y="20.4" width="4.6" height="5.2" rx="1.2" fill={p('goldDeep')} />
          <rect x="11.2" y="20" width="4.6" height="5.4" rx="1.2" fill={p('gold')} />
          <rect transform={extrude(0.4, 1.1)} x="7.4" y="24.6" width="12.6" height="3" rx="1.5" fill={p('goldDeep')} />
          <rect x="7.2" y="24.2" width="12.6" height="3" rx="1.5" fill={p('gold')} />
          <rect transform={extrude(0.5, 1.5)} x="3.6" y="5.6" width="19.8" height="15" rx="3.8" fill={p('tealDeep')} />
          <rect x="3.4" y="5" width="19.8" height="15" rx="3.8" fill={p('teal')} />
          <rect x="6.2" y="7.6" width="14.2" height="9.8" rx="2" fill={p('porcelain')} />
          <ellipse cx="9.6" cy="10.2" rx="1.6" ry="2.4" transform="rotate(32 9.6 10.2)" fill="#fff" opacity=".65" />
          <path d="M9 9.4c1.6-.9 4.4-.9 6.4 0" stroke={p('teal')} strokeWidth="1.4" strokeLinecap="round" opacity=".75" />
          <rect transform={extrude(0.5, 1.3)} x="19.6" y="13.6" width="9.4" height="15.4" rx="3.2" fill={p('goldDeep')} />
          <rect x="19.2" y="12.2" width="9.4" height="15.4" rx="3.2" fill={p('gold')} />
          <rect x="21.2" y="14.8" width="5.4" height="8.8" rx="1.3" fill={p('porcelain')} />
          <ellipse cx="22.8" cy="17.4" rx=".9" ry="1.6" transform="rotate(28 22.8 17.4)" fill="#fff" opacity=".65" />
          <circle cx="23.9" cy="25.7" r=".9" fill={p('goldDeep')} />
        </>
      )}
    </Icon3D>
  );
}
