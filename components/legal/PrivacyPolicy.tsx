import Link from 'next/link';
import type { Language } from '@/lib/i18n';
import { localizedHref } from '@/lib/routes';
import { ShieldCheck } from '@/components/icons';

interface PrivacyPolicyProps {
  lang: Language;
}

const CONTENT: Record<
  Language,
  {
    eyebrow: string;
    title: string;
    intro: string;
    sections: Array<{ heading: string; body: string[] }>;
    accountDeletionCta: string;
    back: string;
  }
> = {
  fa: {
    eyebrow: 'حریم خصوصی',
    title: 'چه داده‌ای داریم و چه کسی آن را می‌بیند',
    intro:
      'تیل‌ساماناس یک پلتفرم دورهمی حضوری است. برای اینکه بتوانی آدم‌های نزدیکت را ببینی و به ایونت دعوت کنی، به چند دادهٔ مشخص نیاز داریم. این صفحه می‌گوید آن داده‌ها چیست، چرا لازم است و چطور می‌توانی آن‌ها را محدود یا حذف کنی.',
    sections: [
      {
        heading: 'داده‌هایی که ذخیره می‌کنیم',
        body: [
          'حساب: نام، سن، شهر، بیوگرافی، علایق، زبان‌ها، تصویر پروفایل (متادیتای EXIF هنگام آپلود خودکار حذف می‌شود) و ایمیل. در صورت استفاده اختیاری از ورود با Apple یا Google، فقط شناسهٔ یکتای OAuth و ایمیل تأییدشده ذخیره می‌شود. رمز عبور هرگز به‌صورت خام ذخیره نمی‌شود؛ فقط هش bcrypt آن نگه داشته می‌شود.',
          'فعالیت: ایونت‌هایی که به آن‌ها پیوسته‌ای، دعوت‌نامه‌های ارسالی و دریافتی، چت گروهی ایونت‌ها، پیام‌های گفت‌وگوهایی که پس از پذیرش دعوت باز شده‌اند و در صورت رضایت شما، توکن پوش نوتیفیکیشن دستگاه.',
          'عدم ردیابی تبلیغاتی: تیل‌ساماناس هیچ SDK تبلیغاتی یا ردیاب بین‌برنامه‌ای (Cross-App Tracking) ندارد و داده‌های شما را نمی‌فروشد.',
        ],
      },
      {
        heading: 'موقعیت مکانی',
        body: [
          'فاصله‌ها فقط از مختصات شهری که خودت از فهرست شهرها انتخاب کرده‌ای محاسبه می‌شوند. اگر شهری انتخاب نکرده باشی، هیچ فاصله‌ای نمایش داده نمی‌شود و هیچ شهری به‌صورت پیش‌فرض جای تو گذاشته نمی‌شود. نسخهٔ وب درخواست دسترسی به GPS مرورگر نمی‌دهد.',
          'با فعال کردن «حالت خصوصی» در پروفایل، از رادار افراد نزدیک و از فهرست اعضای صفحهٔ اصلی حذف می‌شوی. پروفایل تو همچنان برای کسانی که با آن‌ها گفت‌وگو داری قابل مشاهده است.',
        ],
      },
      {
        heading: 'چه کسی چه چیزی را می‌بیند',
        body: [
          'پروفایل عمومی (نام، سن، شهر، بیو، علایق) فقط برای اعضای واردشده قابل مشاهده است. بازدیدکنندهٔ مهمان فقط ایونت‌های عمومی را می‌بیند و پروفایل اعضا برایش نمایش داده نمی‌شود.',
          'پیام‌ها فقط برای دو طرف گفت‌وگو قابل خواندن‌اند. ارسال پیام تا زمانی که دعوت‌نامه پذیرفته نشود، در سرور مسدود است.',
          'دسترسی به داده در سطح سرور بررسی می‌شود: هر درخواست با توکن امضاشده شناسایی می‌شود و شناسهٔ کاربر از توکن می‌آید، نه از ورودی مرورگر.',
        ],
      },
      {
        heading: 'نگه‌داری و حذف',
        body: [
          'داده‌ها تا زمانی نگه داشته می‌شوند که حساب فعال است. برای دریافت نسخه‌ای از داده‌هایت یا حذف حساب، از بخش «اطلاعات حساب کاربری» در پروفایل استفاده کن؛ خروجی JSON فوراً آماده می‌شود و حذف حساب با تأیید رمز انجام می‌شود. اگر به اپ دسترسی نداری، درخواست حذف حساب را از همان ایمیل ثبت‌شده به safety@tillsamanas.se بفرست؛ مراحل کامل در صفحهٔ حذف حساب آمده است. حذف، پروفایل شخصی را ناشناس می‌کند: ایمیل، رمز، نام، آواتار و بیو پاک می‌شوند، ایونت‌های آیندهٔ تو لغو و به مهمان‌ها اطلاع داده می‌شود، و پیام‌هایت از گفت‌وگوهای مشترک حذف می‌شوند. ایونت‌های گذشته با میزبان «عضو حذف‌شده» و گفت‌وگوهای طرف مقابل باقی می‌مانند تا حذف حساب یک نفر، دادهٔ دیگران را نابود نکند. گزارش‌هایی که اعضای دیگر دربارهٔ شما ثبت کرده‌اند به‌عنوان شاهد برای تیم ایمنی باقی می‌مانند و متن گزارش‌هایی که خودتان ثبت کرده‌اید پاک می‌شود.',
          'می‌توانی در هر زمان علایق، بیو و تصویر پروفایل را از صفحهٔ پروفایل تغییر دهی یا حالت خصوصی را روشن کنی.',
        ],
      },
      {
        heading: 'امنیت',
        body: [
          'ارتباط با سرور باید روی HTTPS باشد و همهٔ درخواست‌های حساس پشت محدودیت نرخ و احراز هویت قرار دارند. با این حال هیچ سرویسی نمی‌تواند امنیت مطلق را تضمین کند؛ اگر نشانهٔ نفوذ دیدی، فوراً اطلاع بده.',
          'نشست وب با یک توکن دسترسی کوتاه‌مدت (۱۵ دقیقه) و یک توکن تازه‌سازی چرخشی ۳۰ روزه در حافظهٔ مرورگر نگه داشته می‌شود؛ خروج، نشست را در سرور باطل می‌کند و تغییر رمز همهٔ نشست‌ها را باطل می‌کند. توکن باید فقط روی HTTPS سرو شود و صفحه نباید اسکریپت شخص ثالث اجرا کند.'
        ],
      },
    ],
    accountDeletionCta: 'صفحهٔ حذف حساب و روش درخواست وب',
    back: 'بازگشت به صفحهٔ اصلی',
  },
  sv: {
    eyebrow: 'Integritet',
    title: 'Vilka uppgifter vi har och vem som ser dem',
    intro:
      'Tillsamanas är en plattform för riktiga träffar. För att du ska kunna se personer nära dig och bjuda in till evenemang behöver vi några få uppgifter. Här står det vilka de är, varför vi behöver dem och hur du begränsar eller tar bort dem.',
    sections: [
      {
        heading: 'Uppgifter vi sparar',
        body: [
          'Konto: namn, ålder, stad, biografi, intressen, språk, profilbild (EXIF-metadata tas bort automatiskt vid uppladdning) och e-post. Om du väljer Logga in med Apple eller Google sparar vi bara det unika OAuth-id:t och den verifierade e-postadressen. Lösenordet sparas aldrig i klartext, bara som en bcrypt-hash.',
          'Aktivitet: evenemang du anmält dig till, inbjudningar du skickat och fått, evenemangets gruppchatt, meddelanden i öppna samtal samt enhetens push-token om du själv aktiverar push-aviseringar.',
          'Ingen spårning: Tillsamanas använder inga annons-SDK:er eller spårning mellan appar och säljer aldrig dina personuppgifter.',
        ],
      },
      {
        heading: 'Plats',
        body: [
          'Avstånd räknas bara från koordinaterna för den stad du själv valt i listan. Har du inte valt en stad visas inget avstånd, och ingen stad antas i ditt ställe. Webbversionen begär aldrig GPS-access från webbläsaren.',
          'Med privat läge påslaget försvinner du från radarn och från medlemslistan på startsidan. Din profil är fortfarande synlig för personer du har en öppen chatt med.',
        ],
      },
      {
        heading: 'Vem ser vad',
        body: [
          'Den publika profilen (namn, ålder, stad, bio, intressen) är bara synlig för inloggade medlemmar. Besökare ser bara publika evenemang; medlemsprofiler visas inte för dem.',
          'Meddelanden kan bara läsas av de två deltagarna. Servern blockerar meddelanden tills inbjudan är accepterad.',
          'Åtkomst kontrolleras på servern: varje anrop identifieras av en signerad token, och användar-id:t kommer från token — aldrig från webbläsarens indata.',
        ],
      },
      {
        heading: 'Lagring och radering',
        body: [
          'Uppgifterna sparas så länge kontot är aktivt. För att få en kopia av dina uppgifter eller radera kontot, använd avsnittet »Kontoinformation« på profilsidan; JSON-exporten är klar direkt och radering bekräftas med lösenordet. Om du inte kan öppna appen kan du begära radering av kontot från din registrerade e-postadress till safety@tillsamanas.se; alla steg finns på sidan om radering av konto. Raderingen anonymiserar profilen: e-post, lösenord, namn, avatar och bio tas bort, dina kommande evenemang ställs in och gästerna meddelas, och dina meddelanden tas bort från delade samtal. Tidigare evenemang finns kvar med värden »tidigare medlem« och den andra personens samtal finns kvar, så att en persons radering inte förstör andra människors uppgifter. Anmälningar som andra medlemmar har gjort om ditt konto finns kvar som bevis för säkerhetsteamet, och texten i anmälningar som du själv har gjort raderas.',
          'Du kan när som helst ändra intressen, bio och profilbild, eller slå på privat läge, från profilsidan.',
        ],
      },
      {
        heading: 'Säkerhet',
        body: [
          'Trafiken ska gå över HTTPS och känsliga anrop skyddas av autentisering och hastighetsgränser. Ingen tjänst kan lova absolut säkerhet; hör av dig direkt om du ser tecken på intrång.',
          'Webbsessionen hålls i webbläsarens minne som en kortlivad åtkomsttoken (15 minuter) plus en roterande förnyelsetoken i 30 dagar; utloggning återkallar sessionen på servern och ett lösenordsbyte återkallar alla sessioner. Token får bara serveras över HTTPS och sidan ska inte köra skript från tredje part.'
        ],
      },
    ],
    accountDeletionCta: 'Sidan om radering av konto och begäran via webben',
    back: 'Tillbaka till startsidan',
  },
  en: {
    eyebrow: 'Privacy',
    title: 'What we hold and who can see it',
    intro:
      'Tillsamanas is a platform for meeting in person. To show you people nearby and let you invite them to an event we need a small, specific set of data. This page explains what it is, why it is needed, and how you limit or remove it.',
    sections: [
      {
        heading: 'What we store',
        body: [
          'Account: name, age, city, bio, interests, languages, profile photo (EXIF metadata is automatically stripped on upload), and email. If you optionally sign in with Apple or Google, we store only the provider user identifier and verified email. Passwords are never stored in plain text — only a bcrypt hash.',
          'Activity: events you joined, invitations you sent and received, event group chat messages, direct messages unlocked by an accepted invitation, and your push notification token if you opt in.',
          'No cross-app tracking: Tillsamanas includes no third-party advertising SDKs, performs no cross-app tracking, and never sells your personal data.',
        ],
      },
      {
        heading: 'Location',
        body: [
          'Distances are calculated only from the coordinates of the city you chose from the list. If you have not chosen a city, no distance is shown and no city is assumed for you. The web app never asks the browser for GPS access.',
          'With private mode on, you are removed from the nearby radar and the homepage member list. Your profile stays visible to people you already have an open conversation with.',
        ],
      },
      {
        heading: 'Who sees what',
        body: [
          'The public profile (name, age, city, bio, interests) is visible to signed-in members only. Guests see public events; member profiles are not shown to them.',
          'Messages are readable by the two participants only. The server rejects messages until the invitation is accepted.',
          'Access is enforced on the server: every request is identified by a signed token, and the user id comes from that token, never from browser input.',
        ],
      },
      {
        heading: 'Retention and deletion',
        body: [
          'Data is kept while the account is active. To get a copy of your data or delete your account, use the “Account Information” section on the profile page; the JSON export is ready immediately and deletion is confirmed with your password. If you cannot access the app, request account deletion from your registered email address at safety@tillsamanas.se; the full steps are on the account deletion page. Deletion anonymises your profile: email, password, name, avatar and bio are erased, upcoming events you host are cancelled and guests are notified, and your messages are removed from shared conversations. Past events remain with a “former member” host and the other person’s conversation remains, so one person leaving does not destroy other people’s data. Reports other members filed about your account remain as evidence for the safety team, and the details of reports you filed yourself are erased.',
          'You can change your interests, bio and profile photo, or switch on private mode, from the profile page at any time.',
        ],
      },
      {
        heading: 'Security',
        body: [
          'Traffic must run over HTTPS and sensitive endpoints sit behind authentication and rate limits. No service can promise absolute security; report anything suspicious immediately.',
          'The web session is kept in browser storage as a short-lived access token (15 minutes) plus a rotating 30-day refresh token; signing out revokes the session on the server, and changing the password revokes every session. Tokens must only be served over HTTPS, and the page must not run third-party scripts.'
        ],
      },
    ],
    accountDeletionCta: 'Account deletion page and web request steps',
    back: 'Back to the homepage',
  },
};

export function PrivacyPolicy({ lang }: PrivacyPolicyProps) {
  const copy = CONTENT[lang];

  return (
    <article className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
      <span className="eyebrow">
        <ShieldCheck className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
        <span>{copy.eyebrow}</span>
      </span>
      <h1 className="display mt-3 text-3xl text-ink sm:text-4xl">{copy.title}</h1>
      <p className="mt-4 text-sm leading-7 text-ink/70">{copy.intro}</p>

      <div className="mt-10 flex flex-col gap-8">
        {copy.sections.map((section) => (
          <section key={section.heading}>
            <h2 className="text-base font-extrabold text-ink">{section.heading}</h2>
            {section.body.map((paragraph) => (
              <p key={paragraph.slice(0, 40)} className="mt-2 text-sm leading-7 text-ink/70">
                {paragraph}
              </p>
            ))}
          </section>
        ))}
      </div>

      <div className="mt-10 flex flex-wrap items-center gap-x-6 gap-y-3">
        <Link
          href={localizedHref(lang, '/account-deletion')}
          className="inline-flex border-b-2 border-brand pb-1 text-xs font-bold text-brand"
        >
          {copy.accountDeletionCta}
        </Link>
        <Link href={localizedHref(lang, '/terms')} className="text-xs font-bold text-ink/70 transition hover:text-brand">
          {lang === 'fa' ? 'شرایط استفاده' : lang === 'sv' ? 'Användarvillkor' : 'Terms of Service'}
        </Link>
        <Link href={localizedHref(lang, '/child-safety')} className="text-xs font-bold text-ink/70 transition hover:text-brand">
          {lang === 'fa' ? 'ایمنی کودکان' : lang === 'sv' ? 'Barnsäkerhet' : 'Child safety'}
        </Link>
        <Link href={localizedHref(lang, '/')} className="text-xs font-bold text-ink/65 transition hover:text-brand">
          {copy.back}
        </Link>
      </div>
    </article>
  );
}
