export const READING_MORPH_CARD_CSS =
  '.rmc-card{position:relative;flex:none;max-width:100%;overflow:hidden;border-radius:22px;contain:layout paint;container-type:inline-size;isolation:isolate;background:#fff;font-family:inherit;-webkit-tap-highlight-color:transparent;outline:none;box-shadow:0 28px 60px -24px rgba(0,0,0,.45),0 0 0 1px rgba(0,0,0,.06)}' +
  '.rmc-card *,.rmc-card *::before,.rmc-card *::after{box-sizing:border-box}' +
  '.rmc-card img{max-width:none}' +
  '.rmc-card h3{margin:0;padding:0;font-family:inherit;font-size:inherit;font-weight:400;letter-spacing:-.02em;line-height:1.18;min-width:0}' +
  '.rmc-open{display:block;width:100%;margin:0;padding:0;border:0;background:none;color:inherit;font:inherit;letter-spacing:inherit;text-align:inherit;text-decoration:none;cursor:pointer}' +
  '.rmc-open:focus-visible{outline:2px solid #e2763f;outline-offset:2px;border-radius:6px}' +
  '.rmc-card:focus-visible{box-shadow:0 28px 60px -24px rgba(0,0,0,.45),0 0 0 2px #e2763f}' +
  '.rmc-pseudo::before{content:attr(data-text)}' +
  '.rmc-ghost{position:absolute;inset:0;visibility:hidden;pointer-events:none;display:flex;flex-direction:column}' +
  '.rmc-ghost-a{padding:22px 24px 22px}' +
  '.rmc-ghost-a .rmc-head{display:flex;align-items:center;gap:14px}' +
  '.rmc-ghost-a .rmc-headtxt{flex:1;min-width:0}' +
  '.rmc-ghost-a .rmc-gstats{margin-top:auto;display:grid;grid-template-columns:repeat(4,minmax(0,1fr))}' +
  '.rmc-ghost-a .rmc-gstat{padding-inline:14px 10px;min-width:0}' +
  '.rmc-ghost-a .rmc-gstat:first-child{padding-inline-start:0}' +
  '.rmc-ghost-b{padding:7px}' +
  '.rmc-ghost-b .rmc-gframe{flex:1 1 auto;min-height:96px}' +
  '.rmc-ghost-b .rmc-body{flex:none;padding:16px 12px 10px 12px}' +
  '.rmc-ghost-b .rmc-foot{display:flex;flex-wrap:wrap;align-items:center;gap:10px 16px;margin-top:16px}' +
  '.rmc-ghost-b .rmc-gstats{display:flex;gap:17px;min-width:0}' +
  '.rmc-ghost-b .rmc-gbtn{margin-inline-start:auto}' +
  '.rmc-t{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-weight:400;letter-spacing:-.02em;line-height:1.18}' +
  '.rmc-a{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:13px;line-height:1.3;margin-top:3px}' +
  '.rmc-ghost-b .rmc-a{margin-top:4px}' +
  '.rmc-syn{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:3;overflow:hidden;font-size:13px;line-height:1.5;margin:14px 0 0;color:#76767b;font-weight:400}' +
  '.rmc-gs{display:inline-block;vertical-align:top;min-width:0;max-width:100%}' +
  '.rmc-sv{display:block;font-size:16.5px;line-height:1.2;letter-spacing:-.01em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%}' +
  '.rmc-sl{display:block;font-size:12px;line-height:1.3;margin-top:3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%}' +
  '.rmc-gbtn{flex:none;display:inline-flex;align-items:center;justify-content:center;border-radius:999px;font-size:13px;line-height:1;white-space:nowrap}' +
  '.rmc-ghost-a .rmc-gbtn{height:38px;padding:0 20px}' +
  '.rmc-ghost-b .rmc-gbtn{height:42px;padding:0 20px}' +
  '.rmc-live{position:absolute;left:0;top:0;will-change:transform}' +
  '.rmc-inkl,.rmc-inkd{display:block}' +
  '.rmc-inkd{position:absolute;left:0;top:0;width:100%;pointer-events:none}' +
  '.rmc-inkl .rmc-t,.rmc-inkl .rmc-sv{color:#f6f4f0}.rmc-inkd .rmc-t,.rmc-inkd .rmc-sv{color:#141416}' +
  '.rmc-inkl .rmc-a{color:rgba(246,244,240,.68)}.rmc-inkd .rmc-a{color:#2a2a2d}' +
  '.rmc-inkl .rmc-sl{color:rgba(246,244,240,.62)}.rmc-inkd .rmc-sl{color:#6a6a6f}' +
  '.rmc-div{background:rgba(255,255,255,.28)}' +
  // With JavaScript off, or before hydration, the first ghost face is the rest
  // face: colour it like the dark face and show it over a full-size frame. The
  // layout effect sets data-live before paint, so hydrated cards never show it.
  '.rmc-ghost-a .rmc-t,.rmc-ghost-a .rmc-sv{color:#f6f4f0}.rmc-ghost-a .rmc-a{color:rgba(246,244,240,.68)}.rmc-ghost-a .rmc-sl{color:rgba(246,244,240,.62)}' +
  '.rmc-ghost-a .rmc-gbtn{color:#fbfaf8;background:rgba(255,255,255,.14);box-shadow:inset 0 0 0 1px rgba(255,255,255,.34),inset 0 1px 0 rgba(255,255,255,.3);-webkit-backdrop-filter:blur(12px) saturate(1.2);backdrop-filter:blur(12px) saturate(1.2)}' +
  '.rmc-ghost-a .rmc-gdiv{background:rgba(255,255,255,.28)}' +
  '.rmc-card:not([data-live]) .rmc-ghost-a{visibility:visible;z-index:2}' +
  '.rmc-card:not([data-live]) .rmc-live,.rmc-card:not([data-live]) .rmc-btnshadow,.rmc-card:not([data-live]) .rmc-btn{visibility:hidden}' +
  '.rmc-card:not([data-live]) .rmc-ctl,.rmc-card:not([data-live]) .rmc-slide:not(:first-child){display:none}' +
  // Inactive cards render this real-content rest face instead of the ghost and
  // live layers: same look as the rest face, readable without JS and to
  // assistive technology, with working title link and join button.
  '.rmc-static{visibility:visible;pointer-events:none;z-index:2}' +
  '.rmc-static .rmc-open,.rmc-static .rmc-gbtn{pointer-events:auto}' +
  '.rmc-static .rmc-gbtn{border:0;cursor:pointer;font-family:inherit}' +
  '.rmc-static .rmc-gbtn:disabled{cursor:default;opacity:.75}' +
  '.rmc-sr{position:absolute;width:1px;height:1px;margin:-1px;padding:0;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap;border:0}' +
  '.rmc-frame{position:absolute;left:0;top:0;width:100%;height:100%;overflow:hidden;background:#1a1c1f;z-index:0;border-radius:22px}' +
  '.rmc-slide{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:50% 55%;display:block;user-select:none;-webkit-user-drag:none}' +
  '.rmc-scrim{position:absolute;inset:0;pointer-events:none;background:linear-gradient(180deg,rgba(10,12,14,.55) 0%,rgba(10,12,14,0) 30%,rgba(10,12,14,0) 58%,rgba(8,10,12,.72) 100%)}' +
  '.rmc-ctl{position:absolute;inset:0;pointer-events:none}' +
  '.rmc-arrow{position:absolute;top:50%;width:30px;height:30px;margin-top:-15px;border-radius:999px;border:1px solid rgba(255,255,255,.34);background:rgba(20,20,24,.28);-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px);color:#fff;display:grid;place-items:center;cursor:pointer;padding:0;transition:background-color .2s}' +
  '.rmc-arrow-prev{inset-inline-start:10px}' +
  '.rmc-arrow-next{inset-inline-end:10px}' +
  '.rmc-card[dir="rtl"] .rmc-arrow svg{transform:scaleX(-1)}' +
  '.rmc-arrow:hover{background:rgba(20,20,24,.5)}' +
  '.rmc-arrow svg{width:14px;height:14px;display:block}' +
  '.rmc-dots{position:absolute;left:50%;bottom:10px;transform:translateX(-50%);display:flex;gap:2px}' +
  '.rmc-dot{width:16px;height:16px;padding:0;border:0;background:none;cursor:pointer;display:grid;place-items:center}' +
  ".rmc-dot::before{content:'';width:6px;height:6px;border-radius:999px;background:rgba(255,255,255,.45);transition:background-color .3s}" +
  '.rmc-dot[aria-current=true]::before{background:#fff}' +
  '.rmc-btn{position:absolute;left:0;top:0;border:0;padding:0;border-radius:999px;cursor:pointer;font:inherit;font-size:13px;line-height:1;white-space:nowrap;display:grid;place-items:center;overflow:hidden;background:none;z-index:3}' +
  '.rmc-btn:disabled{cursor:default}' +
  '.rmc-btn>.rmc-glass{position:absolute;inset:0;border-radius:inherit;background:rgba(255,255,255,.14);box-shadow:inset 0 0 0 1px rgba(255,255,255,.34),inset 0 1px 0 rgba(255,255,255,.3);-webkit-backdrop-filter:blur(12px) saturate(1.2);backdrop-filter:blur(12px) saturate(1.2)}' +
  '.rmc-btn>.rmc-solid{position:absolute;inset:0;border-radius:inherit;background:linear-gradient(180deg,#f6f6f5 0%,#dedede 100%);box-shadow:inset 0 1px 0 #fff,inset 0 0 0 1px rgba(0,0,0,.06)}' +
  '.rmc-btn>.rmc-bl{position:absolute;inset:0;display:grid;place-items:center;padding:0 12px}.rmc-btn>.rmc-bl-l{color:#fbfaf8}.rmc-btn>.rmc-bl-d{color:#151517}' +
  '.rmc-btn:focus-visible,.rmc-arrow:focus-visible,.rmc-dot:focus-visible{outline:2px solid #e2763f;outline-offset:2px}' +
  '.rmc-btnshadow{position:absolute;left:0;top:0;border-radius:999px;pointer-events:none;box-shadow:0 10px 22px -8px rgba(0,0,0,.35);z-index:2}' +
  // Narrow cards: tighter stat padding keeps four columns on a phone, and the
  // light face puts the button on its own row.
  '@container (max-width:380px){.rmc-ghost-a{padding:22px 16px 20px}.rmc-ghost-a .rmc-gstat{padding-inline:8px 4px}.rmc-ghost-a .rmc-gstat:first-child{padding-inline-start:0}.rmc-ghost-b .rmc-gbtn{flex:1 1 100%;margin-inline-start:0}}';
