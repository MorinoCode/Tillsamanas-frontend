import type { Language } from './i18n';
import { ROUTE_PATH, localizedHref } from './routes';
import { SITE_URL } from './siteConfig';
import {
  ORGANIZATION_ID,
  SCHEMA_LANGUAGE,
  canonicalAbsoluteUrl,
  organizationNode,
} from './structuredData';

/**
 * Trust pages: `/about` and `/contact` (plus `/sv/...` and `/en/...`).
 *
 * Both pages describe only facts that exist in the product: who runs the
 * platform (Tillsamanas AB, shown in the footer copyright), how reports,
 * host reviews, appeals and event hiding work, and the published safety
 * inbox. There is no FAQPage markup and no invented founder, team size,
 * founding date or social profile.
 */

export type InfoPageSlug = 'about' | 'contact';

export interface InfoCard {
  title: string;
  body: string;
}

export interface AboutPageCopy {
  eyebrow: string;
  heading: string;
  intro: string[];
  whoTitle: string;
  whoParagraphs: string[];
  whoFacts: InfoCard[];
  safetyTitle: string;
  safetyIntro: string;
  safetyCards: InfoCard[];
  safetyNote: string;
  guidelinesCta: string;
  privacyCta: string;
  reviewTitle: string;
  reviewIntro: string;
  reviewSteps: InfoCard[];
  reviewNote: string;
  contactTitle: string;
  contactBody: string;
  contactCta: string;
  eventsCta: string;
  citiesTitle: string;
}

export interface ContactPageCopy {
  eyebrow: string;
  heading: string;
  intro: string[];
  emailTitle: string;
  emailLabel: string;
  emailBody: string;
  emailNote: string;
  waysTitle: string;
  waysIntro: string;
  ways: InfoCard[];
  beforeTitle: string;
  beforeBody: string[];
  relatedTitle: string;
  aboutCta: string;
  guidelinesCta: string;
  privacyCta: string;
  accountDeletionCta: string;
  eventsCta: string;
}

/** Breadcrumb labels shared by the visible trail and the JSON-LD graph. */
export const INFO_PAGE_LABELS: Record<
  Language,
  { breadcrumb: string; home: string; about: string; contact: string }
> = {
  fa: {
    breadcrumb: 'مسیر صفحه',
    home: 'خانه',
    about: 'دربارهٔ تیل‌ساماناس',
    contact: 'ارتباط با ما',
  },
  sv: {
    breadcrumb: 'Brödsmulor',
    home: 'Hem',
    about: 'Om Tillsamanas',
    contact: 'Kontakt',
  },
  en: {
    breadcrumb: 'Breadcrumb',
    home: 'Home',
    about: 'About Tillsamanas',
    contact: 'Contact',
  },
};

export const ABOUT_PAGE_COPY: Record<Language, AboutPageCopy> = {
  fa: {
    eyebrow: 'دربارهٔ ما',
    heading: 'دربارهٔ تیل‌ساماناس',
    intro: [
      'تیل‌ساماناس پلتفرم جامعه و ایونت‌های ایرانیان مقیم سوئد است؛ به فارسی، سوئدی و انگلیسی. هدفش ساده است: اینکه آشنایی حضوری، ساختن یک دورهمی و ادامهٔ رابطه بعد از اولین «سلام» راحت‌تر شود.',
      'این صفحه توضیح می‌دهد تیل‌ساماناس را چه کسی می‌گرداند، تیم ایمنی چطور گزارش‌ها را بررسی می‌کند و هر ایونت چه قواعدی دارد؛ نسخهٔ کوتاه آنچه پشت صحنهٔ پلتفرم می‌گذرد.',
    ],
    whoTitle: 'تیل‌ساماناس را چه کسی می‌گرداند؟',
    whoParagraphs: [
      'تیل‌ساماناس را تیم تیل‌ساماناس در شرکت Tillsamanas AB در سوئد می‌گرداند. این تیم پلتفرم را می‌سازد و اداره می‌کند، گزارش‌ها و درخواست‌های میزبانی را بررسی می‌کند و ایونت‌های خودش را در دستهٔ «ویژهٔ تیل‌ساماناس» برگزار می‌کند.',
      'بیشتر دورهمی‌ها را خود اعضا می‌سازند: هر عضو با ایمیل تأییدشده می‌تواند فیکا، پیاده‌روی، شب بازی یا یک جشن بزرگ‌تر ثبت کند. میزبانی رایگان است.',
    ],
    whoFacts: [
      {
        title: 'یک پلتفرم، سه زبان',
        body: 'فارسی، سوئدی و انگلیسی؛ با چیدمان راست‌به‌چپ و چپ‌به‌راست و قیمت‌ها به کرون سوئد (SEK).',
      },
      {
        title: 'در سراسر سوئد',
        body: 'ایونت‌ها بر اساس شهر مرتب‌اند؛ از استکهلم، یوتبوری، مالمو و اوپسالا تا لوند، اومئو و شهرهای دیگر سوئد.',
      },
      {
        title: 'اعضا خودشان میزبان‌اند',
        body: 'اعضا ایونت می‌سازند و شرکت می‌کنند، آدم‌هایی را که می‌خواهند ببینند دعوت می‌کنند و چت فقط بعد از پذیرش دعوت باز می‌شود.',
      },
    ],
    safetyTitle: 'بازبینی و ایمنی',
    safetyIntro:
      'ایمنی در تیل‌ساماناس بخشی از خود سامانه است. هر عضو قواعد جامعه را می‌پذیرد و تیم ایمنی به گزارش‌ها، درخواست‌های میزبانی و اعتراض‌ها رسیدگی می‌کند.',
    safetyCards: [
      {
        title: 'گزارش‌ها بررسی می‌شوند',
        body: 'هر پروفایل، پیام یا ایونت را می‌توانی گزارش کنی؛ از آزار و تهدید و هرزنامه تا پروفایل جعلی، محتوای نامناسب و خطر ایمنی. هویت گزارش‌دهنده به عضو گزارش‌شده نشان داده نمی‌شود و وقتی گزارش رسیدگی شد یا رد شد، به تو اطلاع داده می‌شود.',
      },
      {
        title: 'گزارش‌های فوری ایمنی، اول',
        body: 'گزارشی که با دلیل «خطر ایمنی» ثبت شود به صف فوری جداگانه با پنجرهٔ پاسخ کوتاه‌تر می‌رود تا تیم ایمنی سریع‌تر از گزارش‌های معمولی به آن برسد.',
      },
      {
        title: 'چت مشروط، بلاک و حالت خصوصی',
        body: 'پیام‌ها فقط بعد از پذیرش دعوت یا پیشنهاد برنامه باز می‌شوند. بلاک کردن پیام‌ها را در هر دو جهت متوقف می‌کند و آن عضو را از فهرست «نزدیک»، ایونت‌ها و دعوت‌هایت حذف می‌کند. حالت خصوصی پروفایل و موقعیتت را از رادار «نزدیک» پنهان می‌کند.',
      },
      {
        title: 'تعلیق و اعتراض',
        body: 'اگر حسابی قواعد را نقض کند، تیم ایمنی می‌تواند آن را معلق کند. ایمیل تعلیق یک لینک برای ثبت اعتراض دارد و تصمیم تیم با ایمیل فرستاده می‌شود. تیم ایمنی با حساب‌های جداگانه و ورود دو مرحله‌ای کار می‌کند و هر تصمیم بازبینی ثبت می‌شود.',
      },
    ],
    safetyNote:
      'متن کامل قواعد در صفحهٔ «قواعد جامعه» آمده است: احترام و رضایت، ایمنی در اولین دیدار، حریم خصوصی و مسئولیت میزبان.',
    guidelinesCta: 'خواندن قواعد جامعه',
    privacyCta: 'حریم خصوصی و داده‌ها',
    reviewTitle: 'ایونت‌ها چطور بررسی می‌شوند؟',
    reviewIntro:
      'تیل‌ساماناس هر ایونت را پیش از انتشار تک‌به‌تک تأیید نمی‌کند؛ به جایش اجازهٔ میزبانی کنترل‌شده است و ایونت‌ها بعد از انتشار، در صورت گزارش بررسی می‌شوند. مراحلش این است:',
    reviewSteps: [
      {
        title: '۱. بررسی میزبان',
        body: 'هر عضو بعد از تأیید ایمیل می‌تواند ایونت بسازد. اگر به ایمیلت دسترسی نداری، از پروفایل درخواست بازبینی دستی بده؛ تیم ایمنی آن را تأیید یا رد می‌کند و نتیجه را به تو اطلاع می‌دهد.',
      },
      {
        title: '۲. جزئیات واقعی، الزامی',
        body: 'هر ایونت باید عنوان، دسته‌بندی، شهر از فهرست شهرهای سوئد، تاریخ و ساعت به وقت استکهلم، مکان عمومی و توضیحات داشته باشد. ایونتی که این جزئیات را نداشته باشد ثبت نمی‌شود.',
      },
      {
        title: '۳. انتخاب نحوهٔ پیوستن',
        body: 'ایونت می‌تواند باز باشد، تأیید میزبان را بخواهد یا فقط با دعوت باشد. آدرس دقیق و جزئیات خصوصی فقط به میزبان و مهمان‌های تأییدشده نشان داده می‌شود، نه در فهرست عمومی.',
      },
      {
        title: '۴. گزارش و پنهان‌سازی',
        body: 'هر کسی می‌تواند یک ایونت را گزارش کند. تیم ایمنی می‌تواند ایونت را هنگام بررسی یا بعد از گزارش پنهان کند؛ ایونت پنهان از فهرست عمومی، صفحه‌های شهر، صفحهٔ خود ایونت و نقشهٔ سایت حذف می‌شود و میزبان تا بازگرداندن آن نمی‌تواند ویرایشش کند.',
      },
    ],
    reviewNote:
      'میزبان باید ایونت را درست توصیف کند و هر تغییر یا لغو را فوراً به مهمان‌ها اطلاع دهد. ایونت لغوشده با یک پیام روشن روی سایت می‌ماند تا مهمان‌ها بدانند چه شده است.',
    contactTitle: 'سؤال، گزارش و تماس',
    contactBody:
      'برای موضوع فوری ایمنی به safety@tillsamanas.se ایمیل بزن. برای بقیهٔ موارد، گزارش‌ها و درخواست‌هایی که در اپ ثبت می‌کنی همراه با جزئیات لازم به همین تیم می‌رسند.',
    contactCta: 'ارتباط با تیم ایمنی',
    eventsCta: 'دیدن ایونت‌های پیش رو',
    citiesTitle: 'راهنمای شهرها',
  },
  sv: {
    eyebrow: 'Om oss',
    heading: 'Om Tillsamanas',
    intro: [
      'Tillsamanas är en gemenskaps- och evenemangsplattform för iranier som bor i Sverige — på persiska, svenska och engelska. Tanken är enkel: det ska vara lätt att träffas på riktigt, ordna en träff och hålla kontakten efter första hej.',
      'Här står det vem som driver Tillsamanas, hur säkerhetsteamet hanterar anmälningar och vilka regler som gäller för varje evenemang. Det är kortversionen av hur plattformen fungerar bakom kulisserna.',
    ],
    whoTitle: 'Vem driver Tillsamanas?',
    whoParagraphs: [
      'Tillsamanas drivs av teamet på Tillsamanas AB i Sverige. Teamet bygger och sköter plattformen, granskar anmälningar och värdansökningar och ordnar egna evenemang i kategorin ”Tillsamanas exclusive”.',
      'De flesta träffar skapas av medlemmarna själva: alla medlemmar med bekräftad e-post kan ordna en fika, en promenad, en spelkväll eller en större fest. Det är gratis att arrangera.',
    ],
    whoFacts: [
      {
        title: 'En plattform, tre språk',
        body: 'Persiska, svenska och engelska — med höger-till-vänster och vänster-till-höger och priser i svenska kronor (SEK).',
      },
      {
        title: 'I hela Sverige',
        body: 'Evenemangen sorteras per stad, från Stockholm, Göteborg, Malmö och Uppsala till Lund, Umeå och andra städer i Sverige.',
      },
      {
        title: 'Medlemmarna är värdar',
        body: 'Medlemmar skapar och går på evenemang, bjuder in människor de vill träffa och chattar först när en inbjudan har accepterats.',
      },
    ],
    safetyTitle: 'Moderation och säkerhet',
    safetyIntro:
      'Säkerheten är inbyggd i hur Tillsamanas fungerar. Varje medlem godkänner gemenskapsreglerna och säkerhetsteamet tar hand om anmälningar, värdansökningar och överklaganden.',
    safetyCards: [
      {
        title: 'Anmälningar granskas',
        body: 'Du kan anmäla varje profil, meddelande eller evenemang — från trakasserier och hot till spam, falska profiler, olämpligt innehåll och säkerhetsrisker. Den som anmäler visas inte för den anmälda medlemmen, och du får en avisering när anmälan är avgjord eller avvisad.',
      },
      {
        title: 'Akuta säkerhetsärenden först',
        body: 'En anmälan med orsaken säkerhetsrisk hamnar i en egen akutkö med kortare svarstid, så att säkerhetsteamet kan svara snabbare än på en vanlig anmälan.',
      },
      {
        title: 'Chatt med samtycke, blockering och privat läge',
        body: 'Meddelanden öppnas först när en inbjudan eller plan har accepterats. Blockering stoppar meddelanden åt båda hållen och tar bort medlemmen från din närhetslista, dina evenemang och dina inbjudningar. Privat läge döljer din profil och plats från radarn.',
      },
      {
        title: 'Avstängning och överklagan',
        body: 'Om ett konto bryter mot reglerna kan säkerhetsteamet stänga av det. Avstängningsmejlet innehåller en länk för att överklaga, och teamets beslut skickas med e-post. Säkerhetsteamet arbetar med separata konton och tvåstegsinloggning, och varje beslut loggas.',
      },
    ],
    safetyNote:
      'Hela regelverket finns i gemenskapsreglerna: respekt och samtycke, säkerhet vid första träffen, integritet och värdens ansvar.',
    guidelinesCta: 'Läs gemenskapsreglerna',
    privacyCta: 'Integritet och data',
    reviewTitle: 'Hur evenemang granskas',
    reviewIntro:
      'Tillsamanas förhandsgodkänner inte varje evenemang innan det publiceras. I stället är det kontrollerat vem som får vara värd, och evenemang modereras efter publicering när någon anmäler dem. Så här fungerar det:',
    reviewSteps: [
      {
        title: '1. Värdkontroll',
        body: 'En medlem kan skapa evenemang efter att ha bekräftat sin e-postadress. Har du inte tillgång till mejlet kan du begära manuell värdgranskning från profilen; säkerhetsteamet godkänner eller avslår och meddelar dig resultatet.',
      },
      {
        title: '2. Verkliga uppgifter krävs',
        body: 'Varje evenemang måste ha titel, kategori, stad från den svenska stadslistan, datum och tid i Stockholmstid, en offentlig plats och en beskrivning. Utan de uppgifterna kan evenemanget inte publiceras.',
      },
      {
        title: '3. Du väljer hur man anmäler sig',
        body: 'Ett evenemang kan vara öppet för alla, kräva värdens godkännande eller vara endast för inbjudna. Exakt adress och privata detaljer visas bara för värden och godkända gäster, aldrig i den publika listan.',
      },
      {
        title: '4. Anmälan och döljande',
        body: 'Vem som helst kan anmäla ett evenemang. Säkerhetsteamet kan dölja ett evenemang under granskning eller efter en anmälan; ett dolt evenemang försvinner från den publika listan, stadssidorna, evenemangssidan och sitemappen, och värden kan inte redigera det förrän det har återställts.',
      },
    ],
    reviewNote:
      'Värden ska beskriva evenemanget korrekt och meddela ändringar eller inställningar direkt. Ett inställt evenemang ligger kvar med ett tydligt meddelande så att gästerna ser vad som har hänt.',
    contactTitle: 'Frågor, anmälningar och kontakt',
    contactBody:
      'Vid akuta säkerhetsfrågor, mejla säkerhetsteamet på safety@tillsamanas.se. För allt annat når anmälningar och förfrågningar i appen samma team med de uppgifter de behöver.',
    contactCta: 'Kontakta säkerhetsteamet',
    eventsCta: 'Se kommande evenemang',
    citiesTitle: 'Stadsguider',
  },
  en: {
    eyebrow: 'About us',
    heading: 'About Tillsamanas',
    intro: [
      'Tillsamanas is a community and events platform for Iranians living in Sweden, in Persian, Swedish and English. Its purpose is simple: make it easier to meet people in person, host a gathering and stay in touch after the first hello.',
      'This page explains who runs Tillsamanas, how the safety team handles reports and which rules every event follows: the short version of what happens behind the scenes.',
    ],
    whoTitle: 'Who runs Tillsamanas?',
    whoParagraphs: [
      'Tillsamanas is run by the Tillsamanas team at Tillsamanas AB in Sweden. The team builds and operates the platform, reviews reports and host requests, and hosts its own events in the “Tillsamanas Exclusive” category.',
      'Most gatherings are created by members themselves: any member with a confirmed email address can host a fika, a walk, a games night or a larger celebration. Hosting is free.',
    ],
    whoFacts: [
      {
        title: 'One platform, three languages',
        body: 'Persian, Swedish and English, with right-to-left and left-to-right layouts and prices in Swedish krona (SEK).',
      },
      {
        title: 'Across Sweden',
        body: 'Events are grouped by city, from Stockholm, Göteborg, Malmö and Uppsala to Lund, Umeå and other cities in Sweden.',
      },
      {
        title: 'Members are hosts',
        body: 'Members create and join events, invite people they want to meet, and chat only after an invitation is accepted.',
      },
    ],
    safetyTitle: 'Moderation and safety',
    safetyIntro:
      'Safety is built into how Tillsamanas works. Every member accepts the community guidelines, and the safety team handles reports, host requests and appeals.',
    safetyCards: [
      {
        title: 'Reports are reviewed',
        body: 'You can report any profile, message or event: harassment or threats, spam or advertising, fake profiles, inappropriate content, safety risks and more. The reporter’s identity is not shown to the reported member, and you get a notice when the report is resolved or dismissed.',
      },
      {
        title: 'Urgent safety reports first',
        body: 'A report marked as a safety risk goes into a separate urgent queue with a shorter response window, so the safety team can respond sooner than to a standard report.',
      },
      {
        title: 'Gated chat, blocking and private mode',
        body: 'Messages unlock only after an invitation or plan is accepted. Blocking stops messages in both directions and removes the member from your nearby list, events and invitations. Private mode hides your profile and location from the nearby radar.',
      },
      {
        title: 'Suspensions and appeals',
        body: 'When an account breaks the rules, the safety team can suspend it. The suspension email includes a link to appeal, and the team’s decision is sent by email. The safety team works with separate accounts and two-step sign-in, and every moderation decision is logged.',
      },
    ],
    safetyNote:
      'The full rules are in the community guidelines: respect and consent, safety at the first meetup, privacy and what a host is responsible for.',
    guidelinesCta: 'Read the community guidelines',
    privacyCta: 'Privacy and data',
    reviewTitle: 'How events are reviewed',
    reviewIntro:
      'Tillsamanas does not approve every event by hand before it is published. Instead, hosting is gated, and events are moderated after publication when someone reports them. Here is how it works:',
    reviewSteps: [
      {
        title: '1. Host check',
        body: 'A member can create events after confirming their email address. If you cannot access your email, request a manual host review from your profile; the safety team approves or rejects it and sends you the result.',
      },
      {
        title: '2. Real details required',
        body: 'Every event needs a title, a category, a city from the Swedish city list, a date and time in Stockholm time, a public place and a description. An event without those details cannot be published.',
      },
      {
        title: '3. You choose who joins',
        body: 'An event can be open to everyone, require the host’s approval or be invite-only. The exact address and private details are shown only to the host and approved guests, never in the public list.',
      },
      {
        title: '4. Reports and hiding',
        body: 'Anyone can report an event. The safety team can hide an event while it reviews it or after a report; a hidden event disappears from the public list, city pages, event page and sitemap, and the host cannot edit it until it is restored.',
      },
    ],
    reviewNote:
      'Hosts must describe their event accurately and announce any change or cancellation right away. A cancelled event stays online with a clear notice so guests can see what happened.',
    contactTitle: 'Questions, reports and contact',
    contactBody:
      'For urgent safety issues, email the safety team at safety@tillsamanas.se. For everything else, reports and requests made in the app reach the same team with the details they need.',
    contactCta: 'Contact the safety team',
    eventsCta: 'See upcoming events',
    citiesTitle: 'City guides',
  },
};

export const CONTACT_PAGE_COPY: Record<Language, ContactPageCopy> = {
  fa: {
    eyebrow: 'ارتباط با ما',
    heading: 'تماس با تیل‌ساماناس',
    intro: [
      'تیل‌ساماناس را تیم تیل‌ساماناس در شرکت Tillsamanas AB در سوئد می‌گرداند. تیم ایمنی گزارش‌های مربوط به پروفایل‌ها، پیام‌ها و ایونت‌ها را می‌خواند و به درخواست‌های میزبانی، تعلیق و اعتراض رسیدگی می‌کند.',
      'برای اینکه پیامت به صف درست و همراه با جزئیات لازم برسد، از راهی که با موضوعت جور است استفاده کن.',
    ],
    emailTitle: 'موضوع فوری ایمنی، با ایمیل',
    emailLabel: 'ایمیل تیم ایمنی',
    emailBody:
      'برای یک موضوع فوری ایمنی به safety@tillsamanas.se ایمیل بزن. این نشانی رسمی تماس تیم ایمنی تیل‌ساماناس است.',
    emailNote:
      'برای گزارش یک پروفایل، پیام یا ایونت، از دکمهٔ گزارش در خود اپ استفاده کن؛ این‌طور گزارش همراه با محتوای مربوطه به دست تیم ایمنی می‌رسد.',
    waysTitle: 'راه‌های دیگر برای رسیدن به تیم درست',
    waysIntro:
      'بیشتر درخواست‌ها جای مشخصی در اپ دارند. این راه‌ها معمولاً سریع‌تر از ایمیل‌اند، چون درخواستت همراه با حسابت و جزئیاتش ثبت می‌شود.',
    ways: [
      {
        title: 'گزارش پروفایل، پیام یا ایونت',
        body: 'از دکمهٔ گزارش در پروفایل، چت یا صفحهٔ ایونت استفاده کن. گزارش‌ها را تیم ایمنی بررسی می‌کند، هویت تو به عضو گزارش‌شده نشان داده نمی‌شود و وقتی گزارش رسیدگی شد به تو اطلاع داده می‌شود.',
      },
      {
        title: 'درخواست بازبینی میزبان',
        body: 'اگر نمی‌توانی ایمیلت را تأیید کنی، از پروفایل درخواست بازبینی دستی میزبانی بده. تیم ایمنی درخواست را تأیید یا رد می‌کند و نتیجه را در حسابت و با ایمیل می‌فرستد.',
      },
      {
        title: 'اعتراض به تعلیق حساب',
        body: 'اگر حسابت معلق شده، ایمیل تعلیق یک لینک به فرم اعتراض دارد. می‌توانی روزی یک اعتراض و حداکثر سه اعتراض در هفته ثبت کنی و تصمیم با ایمیل فرستاده می‌شود.',
      },
      {
        title: 'خروجی گرفتن یا حذف داده‌ها',
        body: 'از پروفایل به بخش «اطلاعات حساب کاربری» برو تا نسخه‌ای از داده‌هایت را دانلود کنی یا حسابت را حذف کنی. حذف حساب رمز عبور می‌خواهد؛ اگر به اپ دسترسی نداری، روش درخواست وب در صفحهٔ حذف حساب آمده است.',
      },
    ],
    beforeTitle: 'پیش از تماس',
    beforeBody: [
      'اگر به تیم ایمنی ایمیل می‌زنی، از همان نشانی ایمیل حسابت در تیل‌ساماناس بنویس تا تیم بتواند حسابت را پیدا کند.',
      'رمز عبورت را در ایمیل ننویس؛ تیل‌ساماناس رمز عبور را با ایمیل درخواست نمی‌کند.',
    ],
    relatedTitle: 'صفحه‌های مرتبط',
    aboutCta: 'دربارهٔ تیل‌ساماناس',
    guidelinesCta: 'قواعد جامعه',
    privacyCta: 'حریم خصوصی و داده‌ها',
    accountDeletionCta: 'حذف حساب و روش درخواست وب',
    eventsCta: 'ایونت‌های پیش رو',
  },
  sv: {
    eyebrow: 'Kontakt',
    heading: 'Kontakta Tillsamanas',
    intro: [
      'Tillsamanas drivs av teamet på Tillsamanas AB i Sverige. Säkerhetsteamet läser anmälningar om profiler, meddelanden och evenemang och handlägger värdansökningar, avstängningar och överklaganden.',
      'Välj vägen nedan som passar din fråga, så hamnar den i rätt kö med de uppgifter som behövs.',
    ],
    emailTitle: 'Akuta säkerhetsfrågor via e-post',
    emailLabel: 'Säkerhetsteamets e-post',
    emailBody:
      'Vid en akut säkerhetsfråga, mejla safety@tillsamanas.se. Det är den publicerade kontaktadressen till Tillsamanas säkerhetsteam.',
    emailNote:
      'För en anmälan om en profil, ett meddelande eller ett evenemang, använd anmäl-knappen i appen. Då får säkerhetsteamet anmälan tillsammans med innehållet det gäller.',
    waysTitle: 'Andra vägar till rätt team',
    waysIntro:
      'De flesta ärenden har redan en plats i appen. De vägarna går oftast snabbare än e-post, eftersom ärendet kommer in med ditt konto och dina uppgifter.',
    ways: [
      {
        title: 'Anmäl en profil, ett meddelande eller ett evenemang',
        body: 'Använd Anmäl på profilen, i chatten eller på evenemanget. Anmälningar granskas av säkerhetsteamet, din identitet visas inte för den anmälda medlemmen och du får en avisering när anmälan har hanterats.',
      },
      {
        title: 'Begär värdgranskning',
        body: 'Om du inte kan bekräfta din e-postadress kan du begära manuell värdgranskning från profilen. Säkerhetsteamet godkänner eller avslår och skickar resultatet till ditt konto och din e-post.',
      },
      {
        title: 'Överklaga en avstängning',
        body: 'Om ditt konto har stängts av finns en länk till överklagandeformuläret i avstängningsmejlet. Du kan skicka ett överklagande per dag och högst tre per vecka, och beslutet skickas med e-post.',
      },
      {
        title: 'Exportera eller radera dina uppgifter',
        body: 'Öppna profilen och avsnittet »Kontoinformation« för att ladda ner en kopia av dina uppgifter eller radera kontot. Kontoradering kräver ditt lösenord; om du inte kommer åt appen finns webbförfrågan på sidan om radering av konto.',
      },
    ],
    beforeTitle: 'Innan du hör av dig',
    beforeBody: [
      'Om du mejlar säkerhetsteamet, skriv från e-postadressen som hör till ditt Tillsamanas-konto så att teamet kan hitta kontot.',
      'Skicka aldrig ditt lösenord i ett mejl. Tillsamanas ber aldrig om lösenordet via e-post.',
    ],
    relatedTitle: 'Relaterade sidor',
    aboutCta: 'Om Tillsamanas',
    guidelinesCta: 'Gemenskapsregler',
    privacyCta: 'Integritet och data',
    accountDeletionCta: 'Radera konto och begäran via webben',
    eventsCta: 'Kommande evenemang',
  },
  en: {
    eyebrow: 'Contact',
    heading: 'Contact Tillsamanas',
    intro: [
      'Tillsamanas is run by the Tillsamanas team at Tillsamanas AB in Sweden. The safety team reads reports about profiles, messages and events, and handles host requests, suspensions and appeals.',
      'Use the route below that matches your question, so it reaches the right queue with the details needed.',
    ],
    emailTitle: 'Urgent safety issues by email',
    emailLabel: 'Safety team email',
    emailBody:
      'For an urgent safety issue, email safety@tillsamanas.se. This is the published contact address of the Tillsamanas safety team.',
    emailNote:
      'For a report about a profile, a message or an event, use the report button in the app. That way the safety team gets the report with the related content attached.',
    waysTitle: 'Other ways to reach the right team',
    waysIntro:
      'Most requests already have a place in the app. These routes are often faster than email, because your request arrives with your account and details.',
    ways: [
      {
        title: 'Report a profile, message or event',
        body: 'Use Report on the profile, in the chat or on the event. Reports are reviewed by the safety team, your identity is not shown to the member you report, and you get a notification when the report is handled.',
      },
      {
        title: 'Request a host review',
        body: 'If you cannot confirm your email address, request a manual host review from your profile. The safety team approves or rejects the request and sends the result to your account and email.',
      },
      {
        title: 'Appeal a suspension',
        body: 'If your account was suspended, the email about the suspension has a link to the appeal form. You can send one appeal per day and up to three per week, and the decision arrives by email.',
      },
      {
        title: 'Export or delete your data',
        body: 'Open your profile and the “Account Information” section to download a copy of your data or delete your account. Account deletion needs your password; if you cannot access the app, the web request steps are on the account deletion page.',
      },
    ],
    beforeTitle: 'Before you write',
    beforeBody: [
      'When you email the safety team, write from the email address on your Tillsamanas account so the team can find your account.',
      'Never send your password by email. Tillsamanas never asks for your password by email.',
    ],
    relatedTitle: 'Related pages',
    aboutCta: 'About Tillsamanas',
    guidelinesCta: 'Community guidelines',
    privacyCta: 'Privacy and data',
    accountDeletionCta: 'Delete your account and web request',
    eventsCta: 'Upcoming events',
  },
};

const INFO_PAGE_META: Record<InfoPageSlug, { type: 'AboutPage' | 'ContactPage' }> = {
  about: { type: 'AboutPage' },
  contact: { type: 'ContactPage' },
};

/**
 * JSON-LD for the about or contact page: the shared Organization node, the
 * page itself (`AboutPage` / `ContactPage`) and the Home → page breadcrumb.
 * Nothing here is marked up as FAQ or LocalBusiness.
 */
export function infoPageGraph(page: InfoPageSlug, lang: Language): Record<string, unknown> {
  const labels = INFO_PAGE_LABELS[lang];
  const meta = INFO_PAGE_META[page];
  const url = canonicalAbsoluteUrl(localizedHref(lang, ROUTE_PATH[page]));
  const homeUrl = canonicalAbsoluteUrl(localizedHref(lang, '/'));
  const name = labels[page];

  return {
    '@context': 'https://schema.org',
    '@graph': [
      organizationNode(lang),
      {
        '@type': meta.type,
        '@id': `${url}#webpage`,
        url,
        name,
        inLanguage: SCHEMA_LANGUAGE[lang],
        about: { '@id': ORGANIZATION_ID },
        publisher: { '@id': ORGANIZATION_ID },
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: labels.home, item: homeUrl },
          { '@type': 'ListItem', position: 2, name, item: url },
        ],
      },
    ],
  };
}
