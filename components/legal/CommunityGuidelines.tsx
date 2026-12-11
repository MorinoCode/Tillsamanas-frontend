import Link from 'next/link';
import type { Language } from '@/lib/i18n';
import { localizedHref } from '@/lib/routes';
import { COMMUNITY_GUIDELINES_VERSION } from '@/lib/guidelines';

const COPY = {
  fa: {
    title: 'قواعد جامعه',
    intro:
      'تیل‌ساماناس آدم‌ها را برای دیدار حضوری به هم وصل می‌کند. این قواعد حداقل انتظار ما از هر عضو است؛ نقض آن‌ها می‌تواند به حذف دسترسی منجر شود.',
    version: 'نسخه',
    sections: [
      {
        title: '۱. احترام و رضایت',
        body: 'آزار، تهدید، تبعیض، تحقیر و پیام ناخواسته جایز نیست. «نه» یک پاسخ کامل است. اگر کسی بلاک کرد، از راه دیگری تماس نگیرید. دعوت‌ها فقط برای آشنایی محترمانه‌اند، نه ابزار تبلیغ یا فشار.',
      },
      {
        title: '۲. ایمنی در دیدار',
        body: 'اولین دیدار را در یک مکان عمومی و شلوغ بگذارید، به یک دوست بگویید کجا هستید و خودتان رفت‌وآمد کنید. اگر احساس خطر کردید، دیدار را ترک کنید؛ ایمنی شما مهم‌تر از مؤدب بودن است.',
      },
      {
        title: '۳. محتوای راست و واقعی',
        body: 'از نام و عکس خودتان استفاده کنید. پروفایل جعلی، جعل هویت، تصویر شخص دیگر بدون رضایت، و ادعای نادرست دربارهٔ ایونت یا میزبان ممنوع است. ایونت باید زمان و مکان واقعی داشته باشد.',
      },
      {
        title: '۴. حریم خصوصی دیگران',
        body: 'شماره، آدرس، عکس، پیام یا اطلاعات خصوصی کسی را بدون اجازه منتشر نکنید. محتوای گفت‌وگوها محرمانه است. اسکرین‌شات از چت برای تحقیر یا فشار ممنوع است.',
      },
      {
        title: '۵. مسئولیت میزبان',
        body: 'میزبان باید ایونت را درست توصیف کند، تغییر زمان یا مکان را فوراً اطلاع دهد و در صورت لغو، مهمان‌ها را خبر کند. میزبانی با ایمیل تأییدشده یا تأیید دستی تیم ممکن است.',
      },
      {
        title: '۶. گزارش و پیامد',
        body: 'هر پروفایل، پیام یا ایونت را می‌توانید گزارش کنید. گزارش‌ها را تیم ایمنی بررسی می‌کند؛ دسترسی ممکن است محدود یا حذف شود. گزارش تکراری و بی‌اساس خودش نقض قواعد است.',
      },
    ],
    report: 'گزارش تخلف',
    privacy: 'حریم خصوصی و داده‌ها',
    contact: 'برای موضوع فوری ایمنی با تیم ما تماس بگیرید.',
  },
  sv: {
    title: 'Gemenskapsregler',
    intro:
      'Tillsamanas för samman människor för fysiska möten. Dessa regler är miniminivån för varje medlem; brott mot dem kan leda till att åtkomsten stängs av.',
    version: 'Version',
    sections: [
      {
        title: '1. Respekt och samtycke',
        body: 'Trakasserier, hot, diskriminering, förnedring och oönskade meddelanden är inte tillåtna. Ett nej är ett fullständigt svar. Om någon blockerar dig ska du inte kontakta personen på annat sätt. Inbjudningar är för ett respektfullt möte, inte reklam eller påtryckning.',
      },
      {
        title: '2. Säkerhet vid mötet',
        body: 'Träffas första gången på en offentlig, befolkad plats. Berätta för en vän var du är och ordna din egen transport. Om du känner dig otrygg, lämna mötet; din säkerhet går före artighet.',
      },
      {
        title: '3. Sant och verkligt',
        body: 'Använd ditt eget namn och din egen bild. Falska profiler, identitetsstöld, någon annans bild utan samtycke och felaktiga påståenden om ett evenemang eller en värd är förbjudna. Ett evenemang ska ha verklig tid och plats.',
      },
      {
        title: '4. Andras integritet',
        body: 'Publicera inte någons nummer, adress, bild, meddelanden eller privata uppgifter utan tillstånd. Samtal är konfidentiella. Skärmbilder från chatten för att förnedra eller pressa någon är förbjudna.',
      },
      {
        title: '5. Värdens ansvar',
        body: 'Värden ska beskriva evenemanget korrekt, meddela ändrad tid eller plats omedelbart och informera gästerna om evenemanget ställs in. Värdskap kan kräva bekräftad e-post eller manuellt godkännande.',
      },
      {
        title: '6. Anmälan och konsekvenser',
        body: 'Du kan anmäla varje profil, meddelande eller evenemang. Anmälningar granskas av säkerhetsteamet; åtkomst kan begränsas eller tas bort. Upprepade eller grundlösa anmälningar bryter också mot reglerna.',
      },
    ],
    report: 'Anmäl ett brott mot reglerna',
    privacy: 'Integritet och data',
    contact: 'Vid en akut säkerhetsfråga, kontakta vårt team.',
  },
  en: {
    title: 'Community guidelines',
    intro:
      'Tillsamanas connects people for in-person meetups. These rules are the minimum every member can expect; breaking them can lead to losing access.',
    version: 'Version',
    sections: [
      {
        title: '1. Respect and consent',
        body: 'Harassment, threats, discrimination, humiliation and unwanted messages are not allowed. “No” is a complete answer. If someone blocks you, do not contact them another way. Invitations are for a respectful meetup, not advertising or pressure.',
      },
      {
        title: '2. Safety at the meetup',
        body: 'Meet first in a public, busy place. Tell a friend where you are and arrange your own transport. If you feel unsafe, leave; your safety matters more than being polite.',
      },
      {
        title: '3. True and real',
        body: 'Use your own name and photo. Fake profiles, impersonation, someone else’s photo without consent, and false claims about an event or host are prohibited. An event must have a real time and place.',
      },
      {
        title: '4. Other people’s privacy',
        body: 'Do not publish anyone’s number, address, photo, messages or private information without permission. Conversations are confidential. Screenshots used to humiliate or pressure someone are prohibited.',
      },
      {
        title: '5. Host responsibility',
        body: 'A host must describe the event accurately, announce a changed time or place immediately, and tell guests if it is cancelled. Hosting may require a confirmed email or manual approval.',
      },
      {
        title: '6. Reports and consequences',
        body: 'You can report any profile, message or event. Reports are reviewed by the safety team; access may be limited or removed. Repeated or baseless reports are themselves a breach.',
      },
    ],
    report: 'Report a violation',
    privacy: 'Privacy and data',
    contact: 'For an urgent safety issue, contact our team.',
  },
} as const;

export function CommunityGuidelines({ lang }: { lang: Language }) {
  const copy = COPY[lang];

  return (
    <article className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <p className="eyebrow">{copy.version} {COMMUNITY_GUIDELINES_VERSION}</p>
      <h1 className="display mt-2 text-3xl text-ink">{copy.title}</h1>
      <p className="mt-4 text-sm leading-7 text-ink/75">{copy.intro}</p>

      <div className="mt-8 space-y-6">
        {copy.sections.map((section) => (
          <section key={section.title} className="rounded-2xl border border-line bg-surface p-5">
            <h2 className="text-base font-bold text-ink">{section.title}</h2>
            <p className="mt-2 text-sm leading-7 text-ink/75">{section.body}</p>
          </section>
        ))}
      </div>

      <div className="mt-8 flex flex-wrap items-center gap-4 border-t border-line pt-5 text-xs">
        <Link href={localizedHref(lang, '/privacy')} className="font-bold text-brand hover:underline">
          {copy.privacy}
        </Link>
        <a href="mailto:safety@tillsamanas.se" className="text-ink/70 hover:text-ink">
          {copy.contact}
        </a>
      </div>
    </article>
  );
}
