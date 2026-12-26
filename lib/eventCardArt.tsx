import type { EventCardContent } from './eventCard';

const PAPER = '#F2F1E7';
const INK = '#152420';
const BRAND_DEEP = '#0A5148';
const MUTED = '#5F6D65';
const SAFFRON = '#C98A2B';
const SAFFRON_LIGHT = '#E4BB69';

/**
 * The brand mark from the favicon, drawn with simple boxes so the image
 * generator can render it without loading an SVG: two interlocking rings
 * (Iran green, Sweden blue) and a saffron meeting spark on a pine tile.
 */
function BrandMark({ size }: { size: number }) {
  const ring = Math.round(size * 0.39);
  const stroke = Math.max(3, Math.round(size * 0.085));
  const offset = Math.round(size * 0.155);
  const ringTop = (size - ring) / 2;

  return (
    <div
      style={{
        width: `${size}px`,
        height: `${size}px`,
        borderRadius: `${Math.round(size * 0.25)}px`,
        backgroundColor: INK,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        position: 'relative',
      }}
    >
      <div
        style={{
          position: 'absolute',
          left: `${size / 2 - offset - ring / 2}px`,
          top: `${ringTop}px`,
          width: `${ring}px`,
          height: `${ring}px`,
          borderRadius: '999px',
          border: `${stroke}px solid #24A848`,
        }}
      />
      <div
        style={{
          position: 'absolute',
          left: `${size / 2 + offset - ring / 2}px`,
          top: `${ringTop}px`,
          width: `${ring}px`,
          height: `${ring}px`,
          borderRadius: '999px',
          border: `${stroke}px solid #1D87D4`,
        }}
      />
      <div
        style={{
          width: `${size * 0.1}px`,
          height: `${size * 0.1}px`,
          backgroundColor: '#FECC02',
          transform: 'rotate(45deg)',
        }}
      />
    </div>
  );
}

/**
 * The complete 1200×630 card as a plain element. `next/og` turns it into a PNG;
 * tests render the same element to check the title, date, city and brand. RTL
 * pages mirror the row so the brand panel stays on the trailing side.
 */
export function eventCardElement(content: EventCardContent) {
  const rtl = content.rtl;

  return (
    <div
      style={{
        width: '1200px',
        height: '630px',
        display: 'flex',
        flexDirection: rtl ? 'row-reverse' : 'row',
        backgroundColor: PAPER,
        fontFamily: 'Vazirmatn',
        color: INK,
      }}
    >
      <div
        style={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: '60px 68px',
          minWidth: 0,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
          <BrandMark size={46} />
          <div style={{ display: 'flex', alignItems: 'baseline', gap: '12px' }}>
            <div
              style={{
                fontSize: '30px',
                fontWeight: 700,
                letterSpacing: rtl ? '0' : '-0.02em',
              }}
            >
              {content.brandLabel}
            </div>
            {content.brandSecondary ? (
              <div style={{ fontSize: '22px', fontWeight: 400, color: MUTED }}>
                {content.brandSecondary}
              </div>
            ) : null}
          </div>
          <div
            style={{
              width: '10px',
              height: '10px',
              backgroundColor: SAFFRON,
              transform: 'rotate(45deg)',
              marginLeft: rtl ? '0' : '2px',
              marginRight: rtl ? '2px' : '0',
            }}
          />
        </div>

        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: rtl ? 'flex-end' : 'flex-start',
            textAlign: rtl ? 'right' : 'left',
            paddingBottom: '10px',
          }}
        >
          <div
            style={{
              width: '72px',
              height: '5px',
              backgroundColor: SAFFRON,
              marginBottom: '24px',
            }}
          />
          <div
            style={{
              fontSize: `${content.titleSize}px`,
              fontWeight: 700,
              lineHeight: 1.22,
              maxWidth: '100%',
              overflow: 'hidden',
              wordBreak: content.titleBreak,
              letterSpacing: rtl ? '0' : '-0.02em',
            }}
          >
            {content.title}
          </div>
          {content.meta ? (
            <div
              style={{
                display: 'flex',
                marginTop: '30px',
                fontSize: '27px',
                fontWeight: 400,
                color: BRAND_DEEP,
              }}
            >
              {content.meta}
            </div>
          ) : null}
        </div>
      </div>

      <div
        style={{
          width: '330px',
          height: '630px',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '26px',
          backgroundColor: BRAND_DEEP,
          color: PAPER,
          position: 'relative',
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            position: 'absolute',
            top: '-120px',
            right: '-120px',
            width: '360px',
            height: '360px',
            borderRadius: '999px',
            border: '2px solid rgba(228,187,105,0.28)',
          }}
        />
        <div
          style={{
            position: 'absolute',
            bottom: '-90px',
            left: '-110px',
            width: '300px',
            height: '300px',
            border: '2px solid rgba(228,187,105,0.22)',
            transform: 'rotate(45deg)',
          }}
        />
        <div
          style={{
            position: 'absolute',
            bottom: '72px',
            right: '44px',
            width: '76px',
            height: '76px',
            border: '2px solid rgba(228,187,105,0.30)',
            transform: 'rotate(45deg)',
          }}
        />
        <div
          style={{
            position: 'absolute',
            top: '86px',
            left: '42px',
            width: '22px',
            height: '22px',
            backgroundColor: SAFFRON,
            transform: 'rotate(45deg)',
          }}
        />
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: '16px',
          }}
        >
          <BrandMark size={104} />
          <div style={{ fontSize: '32px', fontWeight: 700 }}>{content.brand}</div>
          <div style={{ width: '36px', height: '3px', backgroundColor: SAFFRON_LIGHT }} />
          <div
            style={{
              fontSize: '20px',
              fontWeight: 400,
              color: 'rgba(242,241,231,0.78)',
            }}
          >
            {content.domain}
          </div>
        </div>
      </div>
    </div>
  );
}
