import Link from 'next/link';
import { InfoBreadcrumb, PILL_CLASS } from '@/components/info/InfoChrome';
import { ShieldCheck } from '@/components/icons';
import type { Language } from '@/lib/i18n';
import { localizedHref } from '@/lib/routes';
import { SAFETY_EMAIL } from '@/lib/siteConfig';

interface TermsCopy {
  labels: { breadcrumb: string; home: string; current: string };
  eyebrow: string;
  title: string;
  updated: string;
  intro: string;
  sections: Array<{ heading: string; body: string[] }>;
  relatedTitle: string;
  privacyCta: string;
  guidelinesCta: string;
  childSafetyCta: string;
  deletionCta: string;
  back: string;
}

export const TERMS_COPY: Record<Language, TermsCopy> = {
  fa: {
    labels: { breadcrumb: 'مسیر صفحه', home: 'خانه', current: 'شرایط استفاده' },
    eyebrow: 'شرایط استفاده (EULA)',
    title: 'شرایط استفاده از تیل‌ساماناس',
    updated: 'آخرین به‌روزرسانی: دسامبر ۲۰۲۶',
    intro:
      'با ساخت حساب کاربری یا استفاده از وب‌سایت و اپلیکیشن‌های iOS و Android تیل‌ساماناس، این شرایط استفاده، قواعد جامعه و سیاست حریم خصوصی ما را می‌پذیرید.',
    sections: [
      {
        heading: '۱. شرط سنی و صلاحیت عضویت',
        body: [
          'استفاده از تیل‌ساماناس فقط برای افراد ۱۶ سال و بالاتر مجاز است. ساخت حساب برای افراد زیر ۱۶ سال یا جعل سن ممنوع است و حساب‌های متخلف فوراً مسدود و حذف می‌شوند.',
          'شما مسئول حفظ امنیت نشست، ایمیل و حساب متصل‌شدهٔ خود (ایمیل/رمز عبور، Apple یا Google) هستید.',
        ],
      },
      {
        heading: '۲. محتوای کاربری و سیاست تحمل صفر در برابر سوءاستفاده',
        body: [
          'تیل‌ساماناس هیچ‌گونه تحملی (Zero Tolerance) در برابر محتوای نامناسب، آزار و اذیت، سخنان نفرت‌پراکن، تهدید، کلاهبرداری، جعل هویت، محتوای جنسی غیرمجاز یا سوءاستفاده از کاربران ندارد.',
          'کاربران می‌توانند هر پروفایل، رویداد یا پیام (از جمله پیام‌های چت گروهی ایونت) را درون برنامه گزارش کنند و کاربران متخلف را مسدود (Block) نمایند. تیم ایمنی گزارش‌ها را ظرف حداکثر ۲۴ ساعت بررسی می‌کند، محتوای متخلف را حذف کرده و دسترسی کاربران متخلف را محدود یا به‌طور دائم قطع می‌کند.',
        ],
      },
      {
        heading: '۳. رویدادهای حضوری و پرداخت‌های اختیاری Swish',
        body: [
          'تیل‌ساماناس بستری برای هماهنگی دورهمی‌های واقعی و حضوری در سوئد است. اشتراک یا ویژگی پولی دیجیتال در برنامه فروخته نمی‌شود.',
          'در صورت درج مبلغ و شمارهٔ Swish توسط میزبان، این مبلغ صرفاً برای مشارکت در هزینه‌های واقعی رویداد حضوری (مانند اجاره سالن یا پذیرایی) میان میزبان و مهمان تأییدشده است و مستقیماً خارج از پلتفرم انجام می‌شود. تیل‌ساماناس هیچ کارمزدی دریافت نمی‌کند و درگیر تراکنش مالی نیست.',
        ],
      },
      {
        heading: '۴. ایمنی در دیدارهای حضوری و حدود مسئولیت',
        body: [
          'میزبانان و شرکت‌کنندگان شخصاً مسئول رفتار خود در رویدادهای حضوری هستند. اولین دیدار را همیشه در مکان‌های عمومی برگزار کنید و نکات ایمنی قواعد جامعه را رعایت نمایید.',
          'خدمات تیل‌ساماناس «همان‌گونه که هست» ارائه می‌شود و تا سقف مجاز قانون، تیل‌ساماناس مسئولیتی در قبال خسارات ناشی از تعاملات آفلاین کاربران ندارد.',
        ],
      },
      {
        heading: '۵. خاتمه و حذف حساب',
        body: [
          'در هر زمان می‌توانید حساب خود را به‌صورت رایگان از داخل اپ (حتی برای حساب‌های متصل به Apple یا Google) یا از طریق صفحهٔ حذف حساب در وب حذف کنید. تیل‌ساماناس نیز حق تعلیق یا بستن حساب‌های ناقض این شرایط را محفوظ می‌دارد.',
        ],
      },
      {
        heading: '۶. تماس و پشتیبانی',
        body: [
          `برای پرسش دربارهٔ این شرایط، پشتیبانی یا گزارش موارد فوری ایمنی با نشانی ${SAFETY_EMAIL} تماس بگیرید.`,
        ],
      },
    ],
    relatedTitle: 'اسناد مرتبط',
    privacyCta: 'حریم خصوصی و داده‌ها',
    guidelinesCta: 'قواعد جامعه',
    childSafetyCta: 'استانداردهای ایمنی کودکان',
    deletionCta: 'حذف حساب کاربری',
    back: 'بازگشت به صفحهٔ اصلی',
  },
  sv: {
    labels: { breadcrumb: 'Brödsmulor', home: 'Hem', current: 'Användarvillkor' },
    eyebrow: 'Användarvillkor (EULA)',
    title: 'Användarvillkor för Tillsamanas',
    updated: 'Senast uppdaterad: december 2026',
    intro:
      'Genom att skapa ett konto eller använda Tillsamanas webbplats samt iOS- och Android-appar godkänner du dessa användarvillkor, våra gemenskapsregler och vår integritetspolicy.',
    sections: [
      {
        heading: '1. Åldersgräns och behörighet',
        body: [
          'Tillsamanas är endast tillåtet för personer som är 16 år eller äldre. Konton för personer under 16 år eller med felaktig ålder är förbjudna och stängs av och raderas omedelbart.',
          'Du ansvarar för säkerheten kring ditt konto och din valda inloggningsmetod (e-post/lösenord, Apple eller Google).',
        ],
      },
      {
        heading: '2. Användargenererat innehåll och nolltolerans mot missbruk',
        body: [
          'Tillsamanas har nolltolerans mot stötande innehåll, trakasserier, hatpropaganda, hot, bedrägeri, identitetsstöld, olagligt sexuellt innehåll och kränkande beteende.',
          'Medlemmar kan anmäla valfri profil, evenemang eller meddelande (inklusive i evenemangets gruppchatt) direkt i appen samt blockera användare. Vårt säkerhetsteam granskar anmälningar inom 24 timmar, tar bort regelvidrigt innehåll och stänger av eller tar bort konton som bryter mot villkoren.',
        ],
      },
      {
        heading: '3. Fysiska träffar och valfri Swish-information',
        body: [
          'Tillsamanas samordnar fysiska möten och evenemang i Sverige. Inga digitala varor eller prenumerationer säljs i appen.',
          'När en värd anger ett Swish-nummer gäller beloppet uteslutande verkliga kostnader för ett fysiskt evenemang (t.ex. lokal eller fika) mellan värd och godkänd gäst. Tillsamanas tar ingen avgift och hanterar inte betalningen.',
        ],
      },
      {
        heading: '4. Säkerhet vid möten och ansvarsbegränsning',
        body: [
          'Värdar och deltagare ansvarar själva för sitt agerande vid fysiska träffar. Träffas alltid på offentliga platser första gången och följ våra säkerhetsråd.',
          'Tjänsten tillhandahålls i befintligt skick. I den utsträckning lagen tillåter ansvarar Tillsamanas inte för skador som uppstår i samband med medlemmars möten utanför appen.',
        ],
      },
      {
        heading: '5. Avslut och radering av konto',
        body: [
          'Du kan när som helst radera ditt konto kostnadsfritt i appen (även konton skapade med Apple eller Google) eller via vår webbsida för kontoradering. Tillsamanas förbehåller sig rätten att stänga av konton som bryter mot dessa villkor.',
        ],
      },
      {
        heading: '6. Kontakt och support',
        body: [
          `För frågor om dessa villkor, support eller akuta säkerhetsärenden, kontakta oss på ${SAFETY_EMAIL}.`,
        ],
      },
    ],
    relatedTitle: 'Relaterade dokument',
    privacyCta: 'Integritet och data',
    guidelinesCta: 'Gemenskapsregler',
    childSafetyCta: 'Barnsäkerhetsstandarder',
    deletionCta: 'Radera konto',
    back: 'Tillbaka till startsidan',
  },
  en: {
    labels: { breadcrumb: 'Breadcrumb', home: 'Home', current: 'Terms of Service' },
    eyebrow: 'Terms of Service (EULA)',
    title: 'Tillsamanas Terms of Service',
    updated: 'Last updated: December 2026',
    intro:
      'By creating an account or using the Tillsamanas website, iOS app, or Android app, you agree to these Terms of Service, our Community Guidelines, and our Privacy Policy.',
    sections: [
      {
        heading: '1. Age requirement and account eligibility',
        body: [
          'You must be at least 16 years old to use Tillsamanas. Accounts created by or for anyone under 16, or with falsified age information, are prohibited and will be suspended and removed immediately.',
          'You are responsible for safeguarding your sign-in method (email/password, Sign in with Apple, or Google Sign-In) and activity under your account.',
        ],
      },
      {
        heading: '2. User-generated content and zero tolerance for abuse',
        body: [
          'Tillsamanas maintains zero tolerance for objectionable content, harassment, hate speech, threats, scams, impersonation, non-consensual sexual content, or abusive users.',
          'Members can flag and report any profile, event, or message (including event group chat messages) directly in the app and block abusive users. Our safety team reviews reports within 24 hours, removes violating content, and restricts or permanently ejects offending accounts.',
        ],
      },
      {
        heading: '3. In-person gatherings and optional Swish cost sharing',
        body: [
          'Tillsamanas facilitates real-world, in-person community gatherings in Sweden. The app does not sell digital goods, virtual currency, or paid digital subscriptions.',
          'Where a host lists a Swish number for a priced in-person event, payments cover physical event expenses (such as venue booking or refreshments) directly between the host and approved attendees outside the platform. Tillsamanas charges no fees and does not process payments.',
        ],
      },
      {
        heading: '4. Meetup safety and limitation of liability',
        body: [
          'Hosts and attendees are solely responsible for their conduct at in-person gatherings. Always meet in public places first and follow the safety guidance in our Community Guidelines.',
          'The service is provided “as is”. To the maximum extent permitted by applicable law, Tillsamanas is not liable for damages arising from offline interactions between members.',
        ],
      },
      {
        heading: '5. Termination and account deletion',
        body: [
          'You may delete your account free of charge at any time inside the app (including passwordless Apple and Google accounts) or through our web account-deletion page. Tillsamanas reserves the right to suspend or terminate accounts that violate these Terms.',
        ],
      },
      {
        heading: '6. Contact and support',
        body: [
          `For questions regarding these Terms, app support, or urgent safety concerns, contact our team at ${SAFETY_EMAIL}.`,
        ],
      },
    ],
    relatedTitle: 'Related documents',
    privacyCta: 'Privacy and data',
    guidelinesCta: 'Community guidelines',
    childSafetyCta: 'Child safety standards',
    deletionCta: 'Delete account',
    back: 'Back to the homepage',
  },
};

export function TermsOfService({ lang }: { lang: Language }) {
  const copy = TERMS_COPY[lang];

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
        <p className="mt-2 text-xs font-semibold text-ink/60">{copy.updated}</p>
        <p className="mt-4 max-w-3xl text-sm leading-8 text-ink/75">{copy.intro}</p>
      </header>

      <div className="mt-10 space-y-6">
        {copy.sections.map((section) => (
          <section
            key={section.heading}
            className="rounded-2xl border border-line bg-surface p-5 sm:p-6"
          >
            <h2 className="text-base font-extrabold text-ink">{section.heading}</h2>
            {section.body.map((paragraph) => (
              <p key={paragraph.slice(0, 40)} className="mt-2.5 text-sm leading-7 text-ink/75">
                {paragraph}
              </p>
            ))}
          </section>
        ))}
      </div>

      <nav aria-label={copy.relatedTitle} className="mt-12 border-t border-line pt-8">
        <h2 className="display text-xl text-ink">{copy.relatedTitle}</h2>
        <ul className="mt-4 flex flex-wrap gap-2.5">
          <li>
            <Link href={localizedHref(lang, '/privacy')} className={`inline-flex ${PILL_CLASS}`}>
              {copy.privacyCta}
            </Link>
          </li>
          <li>
            <Link href={localizedHref(lang, '/guidelines')} className={`inline-flex ${PILL_CLASS}`}>
              {copy.guidelinesCta}
            </Link>
          </li>
          <li>
            <Link href={localizedHref(lang, '/child-safety')} className={`inline-flex ${PILL_CLASS}`}>
              {copy.childSafetyCta}
            </Link>
          </li>
          <li>
            <Link href={localizedHref(lang, '/account-deletion')} className={`inline-flex ${PILL_CLASS}`}>
              {copy.deletionCta}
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
