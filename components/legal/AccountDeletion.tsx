import Link from 'next/link';
import { InfoBreadcrumb, PILL_CLASS } from '@/components/info/InfoChrome';
import { Mail, Trash2 } from '@/components/icons';
import type { Language } from '@/lib/i18n';
import { localizedHref } from '@/lib/routes';
import { SAFETY_EMAIL } from '@/lib/siteConfig';

export interface AccountDeletionCopy {
  labels: { breadcrumb: string; home: string; current: string };
  eyebrow: string;
  title: string;
  intro: string[];
  webTitle: string;
  webLead: string;
  webSteps: string[];
  webNotice: string;
  mailButton: string;
  mailSubject: string;
  mailNote: string;
  inAppTitle: string;
  inAppLead: string;
  inAppSteps: string[];
  inAppNote: string;
  deletedTitle: string;
  deletedLead: string;
  deletedItems: string[];
  keptTitle: string;
  keptLead: string;
  keptItems: string[];
  beforeTitle: string;
  beforeItems: string[];
  relatedTitle: string;
  privacyCta: string;
  contactCta: string;
  back: string;
}

/**
 * Public account-deletion instructions in all three languages, for the store
 * listings (Google Play data deletion URL) and for anyone who cannot open the
 * app. The web request comes first so a reviewer or a member without the app
 * sees it immediately; the in-app steps use the real Profile screen labels.
 * Deleted and retained data follow the server's erasure transaction.
 */
export const ACCOUNT_DELETION_COPY: Record<Language, AccountDeletionCopy> = {
  fa: {
    labels: { breadcrumb: 'مسیر صفحه', home: 'خانه', current: 'حذف حساب' },
    eyebrow: 'حذف حساب',
    title: 'حذف حساب تیل‌ساماناس',
    intro: [
      'این صفحه توضیح می‌دهد چطور حساب تیل‌ساماناس را حذف کنید: از طریق وب بدون نیاز به اپ، یا از داخل اپ.',
      'حذف حساب رایگان است و در هر دو روش، پروفایل شخصی شما ناشناس می‌شود.',
    ],
    webTitle: 'روش ۱: درخواست حذف از طریق وب',
    webLead:
      'اگر به اپ دسترسی ندارید یا نمی‌توانید وارد شوید، از این روش استفاده کنید. به حساب یا نصب اپ نیازی نیست.',
    webSteps: [
      'از همان نشانی ایمیلی که با آن در تیل‌ساماناس ثبت‌نام کرده‌اید، به safety@tillsamanas.se ایمیل بزنید.',
      'در موضوع ایمیل «Account deletion request» یا «درخواست حذف حساب» را بنویسید.',
      'در متن ایمیل نشانی ایمیل حسابتان را بنویسید و اگر می‌توانید نام نمایشی و شهرتان را هم اضافه کنید تا حساب سریع‌تر پیدا شود.',
      'تیم ایمنی درخواست را از روی ایمیل ثبت‌شده بررسی می‌کند، حساب را حذف می‌کند و نتیجه را به همان ایمیل اطلاع می‌دهد.',
    ],
    webNotice:
      'اگر از نشانی دیگری ایمیل بزنید، برای جلوگیری از حذف حساب توسط شخص دیگر، ابتدا باید مالکیت حساب بررسی شود.',
    mailButton: 'ارسال ایمیل درخواست حذف',
    mailSubject: 'درخواست حذف حساب تیل‌ساماناس',
    mailNote:
      'رمز عبور یا کد ورود خود را هرگز در ایمیل ننویسید؛ تیل‌ساماناس هرگز آن‌ها را با ایمیل درخواست نمی‌کند.',
    inAppTitle: 'روش ۲: حذف از داخل اپ',
    inAppLead: 'سریع‌ترین راه همین است. حذف از داخل اپ همان لحظه انجام می‌شود.',
    inAppSteps: [
      'اپ تیل‌ساماناس را باز کنید و وارد حساب خود شوید.',
      'به صفحهٔ «پروفایل من» بروید و بخش «اطلاعات حساب کاربری» را پیدا کنید.',
      'زیر «حذف حساب»، دکمهٔ «حذف حساب من» را بزنید.',
      'برای تأیید، رمز عبور خود (یا در حساب‌های Apple و Google عبارت DELETE) را وارد کنید و «حذف برای همیشه» را بزنید.',
    ],
    inAppNote:
      'اگر رمز عبور خود را به خاطر ندارید یا نمی‌توانید وارد شوید، از روش ۱ استفاده کنید. پیش از حذف می‌توانید از همان بخش «اطلاعات حساب کاربری» نسخهٔ JSON داده‌هایتان را دانلود کنید.',
    deletedTitle: 'چه داده‌ای پاک می‌شود؟',
    deletedLead: 'پس از حذف حساب، این موارد پاک یا ناشناس می‌شوند:',
    deletedItems: [
      'اطلاعات حساب و پروفایل: ایمیل، شماره تلفن، رمز عبور (هش رمز)، شناسه‌های اتصال Apple و Google، نام، سن، آواتار، عکس‌ها، بیوگرافی، علایق، زبان‌ها، شهر انتخابی و تنظیمات حساب.',
      'دسترسی‌ها و داده‌های فنی: نشست‌ها، توکن‌ها، اشتراک‌های پوش نوتیفیکیشن، دستگاه‌های شناخته‌شده، اعلان‌ها، بلاک‌ها، نشان‌ها، دنبال‌کردن‌ها، دعوت‌های باز و درخواست‌های تغییر ایمیل.',
      'پیام‌هایی که در گفت‌وگوهای مشترک فرستاده‌اید، از آن گفت‌وگوها حذف می‌شوند.',
      'ایونت‌هایی که میزبانی می‌کنید و هنوز برگزار نشده‌اند، لغو می‌شوند و به مهمان‌ها اطلاع داده می‌شود.',
    ],
    keptTitle: 'چه چیزی باقی می‌ماند؟',
    keptLead:
      'برای اینکه حذف حساب یک نفر دادهٔ دیگران را از بین نبرد یا بررسی تخلف را ناممکن نکند، این موارد باقی می‌مانند:',
    keptItems: [
      'ایونت‌های گذشته‌ای که میزبانی کرده‌اید با میزبان «عضو حذف‌شده» و بدون نام، ایمیل یا تصویر شما باقی می‌مانند.',
      'گفت‌وگوهای مشترک برای طرف مقابل باقی می‌مانند، اما پیام‌های شما از آن‌ها حذف شده است.',
      'گزارش‌هایی که اعضای دیگر دربارهٔ حساب شما ثبت کرده‌اند، به‌عنوان شاهد برای تیم ایمنی باقی می‌مانند؛ متن گزارش‌هایی که خودتان ثبت کرده‌اید پاک می‌شود.',
      'این داده‌ها دیگر شما را با ایمیل، نام یا تصویر پروفایل شناسایی نمی‌کنند.',
    ],
    beforeTitle: 'پیش از درخواست حذف',
    beforeItems: [
      'حذف حساب برگشت‌پذیر نیست و همان حساب دوباره فعال نمی‌شود.',
      'اگر نسخه‌ای از داده‌هایتان می‌خواهید، پیش از حذف از بخش «اطلاعات حساب کاربری» در پروفایل آن را به‌صورت JSON دانلود کنید.',
      'حذف حساب رایگان است و تیل‌ساماناس برای آن هیچ هزینه‌ای نمی‌گیرد.',
    ],
    relatedTitle: 'صفحه‌های مرتبط',
    privacyCta: 'حریم خصوصی و داده‌ها',
    contactCta: 'ارتباط با تیم ایمنی',
    back: 'بازگشت به صفحهٔ اصلی',
  },
  sv: {
    labels: { breadcrumb: 'Brödsmulor', home: 'Hem', current: 'Radera konto' },
    eyebrow: 'Radera konto',
    title: 'Radera ditt konto på Tillsamanas',
    intro: [
      'Här står det hur du raderar ditt konto på Tillsamanas: via webben utan appen, eller i appen.',
      'Det är gratis och i båda fallen anonymiseras din personliga profil.',
    ],
    webTitle: 'Sätt 1: Begär radering via webben',
    webLead:
      'Använd det här sättet om du inte kommer åt appen eller inte kan logga in. Du behöver varken appen eller tillgång till kontot.',
    webSteps: [
      'Skicka ett mejl från samma e-postadress som du registrerade dig med på Tillsamanas till safety@tillsamanas.se.',
      'Skriv »Account deletion request« eller »Begäran om radering av konto« i ämnesraden.',
      'Skriv kontots e-postadress i mejlet och lägg gärna till ditt visningsnamn och din stad så att kontot hittas snabbare.',
      'Säkerhetsteamet kontrollerar förfrågan mot den registrerade e-postadressen, raderar kontot och svarar till samma adress.',
    ],
    webNotice:
      'Om du mejlar från en annan adress kontrollerar vi först att du äger kontot, så att ingen annan kan radera ditt konto.',
    mailButton: 'Skicka mejl med raderingsförfrågan',
    mailSubject: 'Begäran om radering av Tillsamanas-konto',
    mailNote:
      'Skriv aldrig ditt lösenord eller din inloggningskod i mejlet. Tillsamanas ber aldrig om det via e-post.',
    inAppTitle: 'Sätt 2: Radera i appen',
    inAppLead: 'Det här är snabbaste vägen. Raderingen i appen sker direkt.',
    inAppSteps: [
      'Öppna Tillsamanas-appen och logga in på ditt konto.',
      'Gå till »Min profil« och hitta avsnittet »Kontoinformation«.',
      'Under »Radera kontot«, tryck på »Radera mitt konto«.',
      'Bekräfta med ditt lösenord (eller skriv DELETE om du skapade kontot med Apple eller Google) och tryck på »Radera permanent«.',
    ],
    inAppNote:
      'Om du inte kommer ihåg lösenordet eller inte kan logga in, använd sätt 1. Innan du raderar kan du ladda ner en JSON-kopia av dina uppgifter från samma avsnitt, »Kontoinformation«.',
    deletedTitle: 'Vad raderas?',
    deletedLead: 'När kontot raderas tas eller anonymiseras följande bort:',
    deletedItems: [
      'Kontouppgifter och profil: e-post, telefonnummer, lösenord (lösenordshashen), kopplade Apple- och Google-id:n, namn, ålder, avatar, foton, biografi, intressen, språk, vald stad och kontoinställningar.',
      'Åtkomst och teknisk data: sessioner, tokens, push-prenumerationer, kända enheter, aviseringar, blockeringar, bokmärken, följningar, öppna inbjudningar och begäranden om e-postbyte.',
      'Meddelanden som du har skickat i delade samtal tas bort från samtalen.',
      'Kommande evenemang som du är värd för ställs in och gästerna meddelas.',
    ],
    keptTitle: 'Vad finns kvar?',
    keptLead:
      'För att en persons radering inte ska förstöra andra människors uppgifter eller göra det omöjligt att utreda regelbrott finns följande kvar:',
    keptItems: [
      'Tidigare evenemang som du har varit värd för finns kvar med värden »tidigare medlem«, utan ditt namn, din e-post eller din bild.',
      'Delade samtal finns kvar för den andra personen, men dina meddelanden har tagits bort från dem.',
      'Anmälningar som andra medlemmar har gjort om ditt konto finns kvar som bevis för säkerhetsteamet; texten i anmälningar som du själv har gjort raderas.',
      'Uppgifterna identifierar dig inte längre med e-post, namn eller profilbild.',
    ],
    beforeTitle: 'Innan du begär radering',
    beforeItems: [
      'Raderingen går inte att ångra och samma konto kan inte aktiveras igen.',
      'Vill du ha en kopia av dina uppgifter kan du ladda ner dem som JSON från avsnittet »Kontoinformation« på profilen innan du raderar.',
      'Radering av konto är gratis och Tillsamanas tar inte betalt för det.',
    ],
    relatedTitle: 'Relaterade sidor',
    privacyCta: 'Integritet och data',
    contactCta: 'Kontakta säkerhetsteamet',
    back: 'Tillbaka till startsidan',
  },
  en: {
    labels: { breadcrumb: 'Breadcrumb', home: 'Home', current: 'Delete account' },
    eyebrow: 'Delete account',
    title: 'Delete your Tillsamanas account',
    intro: [
      'This page explains how to delete your Tillsamanas account: on the web without the app, or in the app.',
      'Deletion is free, and in both ways your personal profile is anonymised.',
    ],
    webTitle: 'Option 1: Request deletion on the web',
    webLead:
      'Use this option if you cannot access the app or cannot sign in. You do not need the app or access to your account.',
    webSteps: [
      'Email safety@tillsamanas.se from the same email address you registered with on Tillsamanas.',
      'Use “Account deletion request” in the subject line.',
      'Write your account email address in the message and, if you can, add your display name and city so we can find the account faster.',
      'The safety team checks the request against the registered email, deletes the account and replies to the same address.',
    ],
    webNotice:
      'If you email from another address, we first check that you own the account, so nobody else can delete your account.',
    mailButton: 'Email the deletion request',
    mailSubject: 'Tillsamanas account deletion request',
    mailNote:
      'Never write your password or sign-in code in the email. Tillsamanas never asks for them by email.',
    inAppTitle: 'Option 2: Delete in the app',
    inAppLead: 'This is the fastest way. Deletion in the app happens immediately.',
    inAppSteps: [
      'Open the Tillsamanas app and sign in to your account.',
      'Go to “My Profile” and find the “Account Information” section.',
      'Under “Delete account”, tap “Delete my account”.',
      'Confirm with your password (or type DELETE if you signed up with Apple or Google) and tap “Delete permanently”.',
    ],
    inAppNote:
      'If you do not remember your password or cannot sign in, use option 1. Before you delete, you can download a JSON copy of your data from the same “Account Information” section.',
    deletedTitle: 'What is deleted?',
    deletedLead: 'When the account is deleted, these items are erased or anonymised:',
    deletedItems: [
      'Account and profile data: email, phone number, password (the password hash), linked Apple and Google identifiers, name, age, avatar, photos, bio, interests, languages, chosen city and account settings.',
      'Access and technical data: sessions, tokens, push notification subscriptions, known devices, notifications, blocks, bookmarks, follows, open invitations and email-change requests.',
      'Messages you sent in shared conversations are removed from those conversations.',
      'Upcoming events you host are cancelled and guests are notified.',
    ],
    keptTitle: 'What remains?',
    keptLead:
      'So that one person leaving does not destroy other people’s data or make abuse reviews impossible, these items remain:',
    keptItems: [
      'Past events you hosted remain with a “former member” host, without your name, email or photo.',
      'Shared conversations remain for the other person, but your messages have been removed from them.',
      'Reports other members filed about your account remain as evidence for the safety team; the details of reports you filed yourself are erased.',
      'This data no longer identifies you by email, name or profile photo.',
    ],
    beforeTitle: 'Before you request deletion',
    beforeItems: [
      'Deletion cannot be undone, and the same account cannot be restored.',
      'If you want a copy of your data, download it as JSON from the “Account Information” section on your profile before deleting.',
      'Account deletion is free, and Tillsamanas does not charge for it.',
    ],
    relatedTitle: 'Related pages',
    privacyCta: 'Privacy and data',
    contactCta: 'Contact the safety team',
    back: 'Back to the homepage',
  },
};

export function AccountDeletion({ lang }: { lang: Language }) {
  const copy = ACCOUNT_DELETION_COPY[lang];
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
          <Trash2 className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
          <span>{copy.eyebrow}</span>
        </span>
        <h1 className="display mt-3 text-3xl leading-tight text-ink sm:text-4xl">{copy.title}</h1>
        {copy.intro.map((paragraph) => (
          <p key={paragraph} className="mt-4 max-w-3xl text-sm leading-8 text-ink/70">
            {paragraph}
          </p>
        ))}
      </header>

      <section
        aria-labelledby="account-deletion-web-title"
        className="mt-10 rounded-3xl border border-brand/25 bg-surface p-6 sm:p-8"
      >
        <span className="eyebrow">
          <Mail className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
          <span>{copy.eyebrow}</span>
        </span>
        <h2 id="account-deletion-web-title" className="display mt-2 text-2xl text-ink">
          {copy.webTitle}
        </h2>
        <p className="mt-3 max-w-3xl text-sm leading-8 text-ink/70">{copy.webLead}</p>
        <ol className="mt-5 space-y-3">
          {copy.webSteps.map((step, index) => (
            <li key={step} className="flex items-start gap-3">
              <span
                aria-hidden="true"
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand/10 text-xs font-extrabold text-brand"
              >
                {index + 1}
              </span>
              <span className="pt-1 text-sm leading-7 text-ink/80">{step}</span>
            </li>
          ))}
        </ol>
        <p className="mt-4 max-w-3xl text-xs leading-6 text-ink/65">{copy.webNotice}</p>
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
        <p className="mt-4 max-w-3xl text-xs leading-6 text-ink/65">{copy.mailNote}</p>
      </section>

      <section aria-labelledby="account-deletion-in-app-title" className="mt-12">
        <h2 id="account-deletion-in-app-title" className="display text-2xl text-ink">
          {copy.inAppTitle}
        </h2>
        <p className="mt-3 max-w-3xl text-sm leading-8 text-ink/70">{copy.inAppLead}</p>
        <ol className="mt-5 space-y-3">
          {copy.inAppSteps.map((step, index) => (
            <li key={step} className="flex items-start gap-3 rounded-2xl border border-line bg-surface p-4">
              <span
                aria-hidden="true"
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand/10 text-xs font-extrabold text-brand"
              >
                {index + 1}
              </span>
              <span className="pt-1 text-sm leading-7 text-ink/80">{step}</span>
            </li>
          ))}
        </ol>
        <p className="mt-4 max-w-3xl text-xs leading-6 text-ink/65">{copy.inAppNote}</p>
      </section>

      <div className="mt-12 grid gap-6 md:grid-cols-2">
        <section
          aria-labelledby="account-deletion-deleted-title"
          className="rounded-2xl border border-line bg-surface p-5 sm:p-6"
        >
          <h2 id="account-deletion-deleted-title" className="display text-xl text-ink">
            {copy.deletedTitle}
          </h2>
          <p className="mt-3 text-sm leading-7 text-ink/70">{copy.deletedLead}</p>
          <ul className="mt-4 list-disc space-y-2 ps-5 text-sm leading-7 text-ink/75">
            {copy.deletedItems.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </section>

        <section
          aria-labelledby="account-deletion-kept-title"
          className="rounded-2xl border border-line bg-surface p-5 sm:p-6"
        >
          <h2 id="account-deletion-kept-title" className="display text-xl text-ink">
            {copy.keptTitle}
          </h2>
          <p className="mt-3 text-sm leading-7 text-ink/70">{copy.keptLead}</p>
          <ul className="mt-4 list-disc space-y-2 ps-5 text-sm leading-7 text-ink/75">
            {copy.keptItems.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </section>
      </div>

      <section
        aria-labelledby="account-deletion-before-title"
        className="mt-12 rounded-3xl border border-line bg-surface p-6 sm:p-8"
      >
        <h2 id="account-deletion-before-title" className="display text-2xl text-ink">
          {copy.beforeTitle}
        </h2>
        <ul className="mt-4 list-disc space-y-2 ps-5 text-sm leading-7 text-ink/75">
          {copy.beforeItems.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </section>

      <nav aria-label={copy.relatedTitle} className="mt-12 border-t border-line pt-8">
        <h2 className="display text-xl text-ink">{copy.relatedTitle}</h2>
        <ul className="mt-4 flex flex-wrap gap-2.5">
          <li>
            <Link href={localizedHref(lang, '/privacy')} className={`inline-flex ${PILL_CLASS}`}>
              {copy.privacyCta}
            </Link>
          </li>
          <li>
            <Link href={localizedHref(lang, '/contact')} className={`inline-flex ${PILL_CLASS}`}>
              {copy.contactCta}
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
