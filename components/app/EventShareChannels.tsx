import { MessageCircle, MonitorSmartphone, Send } from '@/components/icons';
import type { EventShareLabels, EventShareTargets } from '@/lib/eventShare';

const CHANNEL_LINK =
  'inline-flex min-h-11 items-center gap-1.5 rounded-full border border-line bg-surface px-3.5 py-2 text-[11px] font-semibold text-ink/80 transition hover:border-brand hover:text-brand';

/**
 * One-click Telegram, WhatsApp and phone (SMS) share links for one event.
 * Each link opens the app with the public caption and event URL prefilled, so
 * a guest, attendee or host can share without copying anything first.
 */
export function EventShareChannels({
  targets,
  channels,
}: {
  targets: EventShareTargets;
  channels: EventShareLabels['channels'];
}) {

  return (
    <div className="flex flex-wrap items-center gap-2">
      <a
        href={targets.telegram}
        target="_blank"
        rel="noopener noreferrer"
        className={CHANNEL_LINK}
      >
        <Send className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
        <span>{channels.telegram}</span>
      </a>
      <a
        href={targets.whatsapp}
        target="_blank"
        rel="noopener noreferrer"
        className={CHANNEL_LINK}
      >
        <MessageCircle className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
        <span>{channels.whatsapp}</span>
      </a>
      <a href={targets.phone} className={CHANNEL_LINK}>
        <MonitorSmartphone className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
        <span>{channels.phone}</span>
      </a>
    </div>
  );
}
