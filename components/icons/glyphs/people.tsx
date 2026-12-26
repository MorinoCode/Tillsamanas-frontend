import { Icon3D } from '../Icon3D';
import type { IconProps } from '../Icon3D';
import { extrude } from './parts';

export function User(props: IconProps) {
  return (
    <Icon3D {...props}>
      {(p) => (
        <>
          <path
            transform={extrude(0.4, 1.3)}
            d="M4.8 25.8c0-6 5-9.8 11.2-9.8s11.2 3.8 11.2 9.8a2 2 0 0 1-2 2H6.8a2 2 0 0 1-2-2Z"
            fill={p('tealDeep')}
            stroke={p('tealDeep')}
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <path
            d="M4.8 25.8c0-6 5-9.8 11.2-9.8s11.2 3.8 11.2 9.8a2 2 0 0 1-2 2H6.8a2 2 0 0 1-2-2Z"
            fill={p('teal')}
            stroke={p('teal')}
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <path d="M8.4 24.2c1.4-2.2 4.2-3.6 7.8-3.6" fill="none" stroke="#fff" strokeOpacity=".35" strokeWidth="1.5" strokeLinecap="round" />
          <circle cx="16.4" cy="12.2" r="6.1" fill={p('peachDeep')} />
          <circle cx="16" cy="11.4" r="5.9" fill={p('peach')} />
          <ellipse cx="13.6" cy="9.2" rx="2.2" ry="1.3" transform="rotate(-30 13.6 9.2)" fill={p('gloss')} opacity=".75" />
        </>
      )}
    </Icon3D>
  );
}

export function UserPlus(props: IconProps) {
  return (
    <Icon3D {...props}>
      {(p) => (
        <>
          <path
            transform={extrude(0.4, 1.3)}
            d="M3 25.6c0-5.2 4.2-8.6 9.2-8.6s9.2 3.4 9.2 8.6a1.8 1.8 0 0 1-1.8 1.8H4.8A1.8 1.8 0 0 1 3 25.6Z"
            fill={p('tealDeep')}
            stroke={p('tealDeep')}
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <path
            d="M3 25.6c0-5.2 4.2-8.6 9.2-8.6s9.2 3.4 9.2 8.6a1.8 1.8 0 0 1-1.8 1.8H4.8A1.8 1.8 0 0 1 3 25.6Z"
            fill={p('teal')}
            stroke={p('teal')}
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <path d="M6 24c1.2-2 3.6-3.2 6.4-3.2" fill="none" stroke="#fff" strokeOpacity=".35" strokeWidth="1.4" strokeLinecap="round" />
          <circle cx="12.6" cy="12.6" r="5.6" fill={p('peachDeep')} />
          <circle cx="12.2" cy="11.8" r="5.4" fill={p('peach')} />
          <circle cx="24.4" cy="9.8" r="5.2" fill={p('goldDeep')} />
          <circle cx="24" cy="8.6" r="5.2" fill={p('gold')} />
          <path d="M24 5.8v5.6M21.2 8.6h5.6" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" />
          <ellipse cx="9.8" cy="9.6" rx="2" ry="1.2" transform="rotate(-30 9.8 9.6)" fill="#fff" opacity=".55" />
          <ellipse cx="22" cy="6.6" rx="1.4" ry=".8" transform="rotate(-30 22 6.6)" fill="#fff" opacity=".55" />
        </>
      )}
    </Icon3D>
  );
}

export function Users(props: IconProps) {
  return (
    <Icon3D {...props}>
      {(p) => (
        <>
          <path
            transform={extrude(0.4, 1.2)}
            d="M16.8 25.2c0-4 2.8-6.8 6.2-6.8s6.2 2.8 6.2 6.8a1.6 1.6 0 0 1-1.6 1.6H18.4a1.6 1.6 0 0 1-1.6-1.6Z"
            fill={p('goldDeep')}
            stroke={p('goldDeep')}
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
          <path
            d="M16.8 25.2c0-4 2.8-6.8 6.2-6.8s6.2 2.8 6.2 6.8a1.6 1.6 0 0 1-1.6 1.6H18.4a1.6 1.6 0 0 1-1.6-1.6Z"
            fill={p('gold')}
            stroke={p('gold')}
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
          <circle cx="23.3" cy="14.4" r="4.7" fill={p('peachDeep')} />
          <circle cx="23" cy="13.8" r="4.6" fill={p('peach')} />
          <path
            transform={extrude(0.4, 1.3)}
            d="M2.4 25.8c0-5 4.2-8.2 9.4-8.2s9.4 3.2 9.4 8.2a1.8 1.8 0 0 1-1.8 1.8H4.2a1.8 1.8 0 0 1-1.8-1.8Z"
            fill={p('tealDeep')}
            stroke={p('tealDeep')}
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <path
            d="M2.4 25.8c0-5 4.2-8.2 9.4-8.2s9.4 3.2 9.4 8.2a1.8 1.8 0 0 1-1.8 1.8H4.2a1.8 1.8 0 0 1-1.8-1.8Z"
            fill={p('teal')}
            stroke={p('teal')}
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <path d="M5.6 24.2c1.2-2 3.8-3.4 7-3.4" fill="none" stroke="#fff" strokeOpacity=".35" strokeWidth="1.4" strokeLinecap="round" />
          <circle cx="12.1" cy="13.2" r="5.6" fill={p('peachDeep')} />
          <circle cx="11.8" cy="12.6" r="5.5" fill={p('peach')} />
          <ellipse cx="9.4" cy="10.4" rx="2" ry="1.2" transform="rotate(-30 9.4 10.4)" fill={p('gloss')} opacity=".75" />
        </>
      )}
    </Icon3D>
  );
}

const WALK_TORSO = 'M18.8 12 16.6 18.4';
const WALK_ARM_FRONT = 'M19.2 13 24.4 15.6';
const WALK_ARM_BACK = 'M18.2 13.2 13.2 15.8';
const WALK_LEG_FRONT = 'M16.6 18.4 20.6 21.2 19.8 26.2 23 26.8';
const WALK_LEG_BACK = 'M16.6 18.4 12.6 21.4 9 23.6 6.2 24.8';

export function Walk(props: IconProps) {
  return (
    <Icon3D {...props}>
      {(p) => (
        <>
          <g transform={extrude(0.4, 1.3)} fill="none" stroke={p('tealDeep')} strokeLinecap="round" strokeLinejoin="round">
            <path d={WALK_LEG_BACK} strokeWidth="4" />
            <path d={WALK_LEG_FRONT} strokeWidth="4" />
            <path d={WALK_ARM_BACK} strokeWidth="3.6" />
            <path d={WALK_TORSO} strokeWidth="4.6" />
            <path d={WALK_ARM_FRONT} strokeWidth="3.6" />
          </g>
          <circle cx="20.4" cy="7" r="3.5" fill={p('peachDeep')} />
          <g fill="none" stroke={p('teal')} strokeLinecap="round" strokeLinejoin="round">
            <path d={WALK_LEG_BACK} strokeWidth="4" />
            <path d={WALK_LEG_FRONT} strokeWidth="4" />
            <path d={WALK_ARM_BACK} strokeWidth="3.6" />
            <path d={WALK_TORSO} strokeWidth="4.6" />
            <path d={WALK_ARM_FRONT} strokeWidth="3.6" />
          </g>
          <circle cx="20" cy="6.2" r="3.4" fill={p('peach')} />
          <ellipse cx="18.9" cy="5" rx="1.2" ry=".7" transform="rotate(-30 18.9 5)" fill="#fff" opacity=".55" />
        </>
      )}
    </Icon3D>
  );
}
