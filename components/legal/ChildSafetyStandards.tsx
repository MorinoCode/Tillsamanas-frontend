import Link from 'next/link';
import { InfoBreadcrumb, PILL_CLASS } from '@/components/info/InfoChrome';
import { Mail, ShieldCheck } from '@/components/icons';
import type { Language } from '@/lib/i18n';
import { localizedHref } from '@/lib/routes';
import { SAFETY_EMAIL } from '@/lib/siteConfig';

interface ChildSafetyCopy {
  labels: { breadcrumb: string; home: string; current: string };
  eyebrow: string;
  title: string;
  intro: string;
  standards: Array<{ heading: string; body: string }>;
  contactTitle: string;
  contactBody: string;
  mailButton: string;
  mailSubject: string;
  relatedTitle: string;
  guidelinesCta: string;
  termsCta: string;
  privacyCta: string;
  back: string;
}

/**
 * Public Child Safety Standards (CSAE / CSAM policy) page required by Google
 * Play for all social and community apps and aligned with Apple App Store
 * Guideline 1.2 safety commitments.
 */
export const CHILD_SAFETY_COPY: Record<Language, ChildSafetyCopy> = {
  fa: {
    labels: { breadcrumb: 'مسیر صفحه', home: 'خانه', current: 'ایمنی کودکان' },
    eyebrow: 'استانداردهای ایمنی کودکان (CSAE)',
    title: 'سیاست تحمل صفر در برابر سوءاستفاده از کودکان',
    intro:
      'تیل‌ساماناس هرگونه سوءاستفاده و بهره‌کشی جنسی از کودکان (CSAE) و محتوای سوءاستفاده جنسی از کودکان (CSAM) را به‌طور مطلق ممنوع می‌کند و برای حفاظت از افراد زیر سن قانونی اقدامات فوری انجام می‌دهد.',
    standards: [
      {
        heading: '۱. محدودیت سنی (۱۶ سال و بالاتر)',
        body: 'ثبت‌نام و استفاده از تیل‌ساماناس فقط برای افراد ۱۶ سال و بالاتر مجاز است. سن در هنگام عضویت و تکمیل آنبوردینگ بررسی می‌شود و هر حساب متعلق به افراد زیر ۱۶ سال فوراً تعلیق و حذف می‌گردد.',
      },
      {
        heading: '۲. ممنوعیت مطلق CSAE و CSAM',
        body: 'هرگونه تولید، انتشار، درخواست یا تسهیل محتوای CSAM، فریب و تطمیع آنلاین کودکان (Grooming)، اخاذی جنسی یا هر نوع بهره‌کشی از افراد زیر ۱۸ سال در پروفایل‌ها، رویدادها، دعوت‌نامه‌ها و چت‌های تیل‌ساماناس به‌شدت ممنوع است.',
      },
      {
        heading: '۳. گزارش درون‌برنامه‌ای و اقدام فوری (حداکثر ۲۴ ساعت)',
        body: 'کاربران می‌توانند هر پروفایل، رویداد یا پیام مشکوک را مستقیماً در برنامه گزارش کنند و کاربر متخلف را فوراً مسدود (Block) نمایند. گزارش‌های مرتبط با ایمنی کودکان بالاترین اولویت صف ایمنی را دارند و بلافاصله بررسی می‌شوند.',
      },
      {
        heading: '۴. حذف دائمی و گزارش به مراجع قانونی',
        body: 'در صورت مشاهدهٔ هرگونه مصداق CSAE یا CSAM، محتوای متخلف فوراً حذف می‌شود، حساب کاربری به‌طور دائم مسدود می‌گردد و موضوع طبق قوانین سوئد و مقررات بین‌المللی به پلیس سوئد (Polisen) و مرکز ملی کودکان گمشده و مورد سوءاستفاده (NCMEC) گزارش می‌شود.',
      },
    ],
    contactTitle: 'نقطه تماس اختصاصی ایمنی کودکان',
    contactBody:
      'برای گزارش فوری موارد مرتبط با ایمنی کودکان یا پرسش‌های قانونی و نظارتی، مستقیماً با تیم ایمنی تیل‌ساماناس تماس بگیرید:',
    mailButton: 'ارسال گزارش فوری به تیم ایمنی',
    mailSubject: 'Urgent Child Safety Report — Tillsamanas',
    relatedTitle: 'صفحه‌های مرتبط',
    guidelinesCta: 'قواعد جامعه',
    termsCta: 'شرایط استفاده',
    privacyCta: 'حریم خصوصی و داده‌ها',
    back: 'بازگشت به صفحهٔ اصلی',
  },
  sv: {
    labels: { breadcrumb: 'Brödsmulor', home: 'Hem', current: 'Barnsäkerhet' },
    eyebrow: 'Barnsäkerhetsstandarder (CSAE)',
    title: 'Nolltolerans mot sexuella övergrepp och exploatering av barn',
    intro:
      'Tillsamanas förbjuder absolut allt innehåll och beteende som rör sexuella övergrepp och exploatering av barn (CSAE) samt övergreppsmaterial (CSAM), och vidtar omedelbara åtgärder för att skydda minderåriga.',
    standards: [
      {
        heading: '1. Åldersgräns (16 år och äldre)',
        body: 'Registrering och användning av Tillsamanas är endast tillåten för personer som är 16 år eller äldre. Ålder krävs vid registrering och onboarding, och konton som tillhör personer under 16 år stängs av och raderas omedelbart.',
      },
      {
        heading: '2. Absolut förbud mot CSAE och CSAM',
        body: 'All skapande, delning, efterfrågan eller underlättande av CSAM, grooming, sexuell utpressning eller annan exploatering av personer under 18 år är strikt förbjudet i profiler, evenemang, inbjudningar och chattar.',
      },
      {
        heading: '3. Anmälan i appen och snabb åtgärd (inom 24 timmar)',
        body: 'Medlemmar kan anmäla valfri profil, evenemang eller meddelande direkt i appen och omedelbart blockera användaren. Ärenden som rör barnsäkerhet har högsta prioritet och hanteras skyndsamt av vårt säkerhetsteam.',
      },
      {
        heading: '4. Permanent borttagning och anmälan till myndigheter',
        body: 'Bekräftade fall av CSAE eller CSAM leder till omedelbar borttagning av innehåll, permanent avstängning av kontot samt anmälan till svensk polis (Polisen) och National Center for Missing & Exploited Children (NCMEC) i enlighet med gällande lag.',
      },
    ],
    contactTitle: 'Kontaktpunkt för barnsäkerhet',
    contactBody:
      'För akuta ärenden som rör barnsäkerhet, myndighetskontakter eller frågor om dessa standarder, kontakta vårt säkerhetsteam direkt:',
    mailButton: 'Mejla säkerhetsteamet',
    mailSubject: 'Urgent Child Safety Report — Tillsamanas',
    relatedTitle: 'Relaterade sidor',
    guidelinesCta: 'Gemenskapsregler',
    termsCta: 'Användarvillkor',
    privacyCta: 'Integritet och data',
    back: 'Tillbaka till startsidan',
  },
  en: {
    labels: { breadcrumb: 'Breadcrumb', home: 'Home', current: 'Child Safety' },
    eyebrow: 'Child Safety Standards (CSAE)',
    title: 'Zero tolerance for Child Sexual Abuse and Exploitation',
    intro:
      'Tillsamanas strictly prohibits Child Sexual Abuse and Exploitation (CSAE) and Child Sexual Abuse Material (CSAM) across every part of our platform and takes immediate action to protect minors.',
    standards: [
      {
        heading: '1. Minimum age enforcement (16+)',
        body: 'Tillsamanas is restricted to individuals aged 16 and older. Age verification is required during account creation and onboarding; any account found to belong to someone under 16 is immediately suspended and removed.',
      },
      {
        heading: '2. Absolute prohibition of CSAE and CSAM',
        body: 'Creating, uploading, sharing, soliciting, or facilitating CSAM, grooming, sextortion, or any exploitation of minors under 18 is strictly forbidden in profiles, events, invitations, and direct or group chats.',
      },
      {
        heading: '3. In-app reporting and rapid response (within 24 hours)',
        body: 'Users can report any suspicious profile, event, or message directly inside the app and immediately block other users. Child-safety reports receive urgent priority in our moderation queue and are acted upon promptly.',
      },
      {
        heading: '4. Permanent removal and reporting to authorities',
        body: 'When CSAE or CSAM is detected or reported, we immediately remove the offending content, permanently terminate the offending account, preserve required legal records, and report to the Swedish Police (Polisen) and the National Center for Missing & Exploited Children (NCMEC) as required by law.',
      },
    ],
    contactTitle: 'Designated Child Safety Point of Contact',
    contactBody:
      'For urgent child-safety reports, law-enforcement inquiries, or questions about our CSAE compliance practices, contact our designated safety team:',
    mailButton: 'Email the Child Safety Team',
    mailSubject: 'Urgent Child Safety Report — Tillsamanas',
    relatedTitle: 'Related pages',
    guidelinesCta: 'Community guidelines',
    termsCta: 'Terms of Service',
    privacyCta: 'Privacy and data',
    back: 'Back to the homepage',
  },
};

export function ChildSafetyStandards({ lang }: { lang: Language }) {
  const copy = CHILD_SAFETY_COPY[lang];
  const mailtoHref = `mailto:${SAFETY_EMAIL}?subject=${encodeURIComponent(copy.mailSubject)}`;

  return (
    <article className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
      <InfoBreadcrumb
        ariaLabel={copy.labels.breadcrumb}
        homeHref={localizedHref(lang, '/')}
        homeLabel={copy.labels.home}
        currentLabel={copy.labels.current}
      />

      <header>
        <span className="eyebrow">
          <ShieldCheck className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
          <span>{copy.eyebrow}</span>
        </span>
        <h1 className="display mt-3 text-3xl leading-tight text-ink sm:text-4xl">{copy.title}</h1>
        <p className="mt-4 max-w-3xl text-sm leading-8 text-ink/75">{copy.intro}</p>
      </header>

      <div className="mt-10 space-y-5">
        {copy.standards.map((item) => (
          <section
            key={item.heading}
            className="rounded-2xl border border-line bg-surface p-5 sm:p-6"
          >
            <h2 className="text-base font-extrabold text-ink">{item.heading}</h2>
            <p className="mt-2 text-sm leading-7 text-ink/75">{item.body}</p>
          </section>
        ))}
      </div>

      <section
        aria-labelledby="child-safety-contact-title"
        className="mt-10 rounded-3xl border border-brand/25 bg-surface p-6 sm:p-8"
      >
        <h2 id="child-safety-contact-title" className="display text-2xl text-ink">
          {copy.contactTitle}
        </h2>
        <p className="mt-3 max-w-3xl text-sm leading-7 text-ink/75">{copy.contactBody}</p>
        <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center">
          <a
            href={mailtoHref}
            className="btn-primary inline-flex min-h-11 items-center justify-center gap-2 px-4 py-2 text-xs"
          >
            <Mail className="h-4 w-4" aria-hidden="true" />
            <span>{copy.mailButton}</span>
          </a>
          <a
            href={`mailto:${SAFETY_EMAIL}`}
            dir="ltr"
            className="text-xs font-bold text-brand hover:underline"
          >
            {SAFETY_EMAIL}
          </a>
        </div>
      </section>

      <nav aria-label={copy.relatedTitle} className="mt-12 border-t border-line pt-8">
        <h2 className="display text-xl text-ink">{copy.relatedTitle}</h2>
        <ul className="mt-4 flex flex-wrap gap-2.5">
          <li>
            <Link href={localizedHref(lang, '/guidelines')} className={`inline-flex ${PILL_CLASS}`}>
              {copy.guidelinesCta}
            </Link>
          </li>
          <li>
            <Link href={localizedHref(lang, '/terms')} className={`inline-flex ${PILL_CLASS}`}>
              {copy.termsCta}
            </Link>
          </li>
          <li>
            <Link href={localizedHref(lang, '/privacy')} className={`inline-flex ${PILL_CLASS}`}>
              {copy.privacyCta}
            </Link>
          </li>
        </ul>
        <Link
          href={localizedHref(lang, '/')}
          className="mt-8 inline-flex border-b-2 border-brand pb-1 text-xs font-bold text-brand"
        >
          {copy.back}
        </Link>
      </nav>
    </article>
  );
}
