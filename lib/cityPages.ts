import type { Metadata } from 'next';
import { cityHubPath, type CityHub, type CityHubSlug } from './cities';
import { CITY_FEED_LINK_LABEL, eventFeedPath } from './eventFeed';
import { contentCardContent, contentCardImage, contentCardPath } from './contentCard';
import type { EventCardContent, EventCardImage } from './eventCard';
import { EVENT_CRUMB_LABELS, eventPageUrl, isListedEvent } from './eventPages';
import type { Language } from './i18n';
import { alternatesFor, localizedHref } from './routes';
import { shareCards } from './siteMetadata';
import { SITE_URL } from './siteConfig';
import {
  ORGANIZATION_ID,
  SCHEMA_LANGUAGE,
  canonicalAbsoluteUrl,
  eventObject,
  organizationNode,
} from './structuredData';
import type { EventItem } from './types';

/**
 * The four localized city hub pages: Stockholm, Göteborg, Malmö and Uppsala.
 *
 * Each page has its own URL in all three languages (`/cities/<slug>`,
 * `/sv/cities/<slug>`, `/en/cities/<slug>`), unique city copy (intro, getting
 * around, places to meet, local fika culture) and the city's real upcoming
 * public events from the live feed. There is no FAQPage or LocalBusiness
 * markup: the copy is editorial content and the city has no staffed office.
 */

export interface CityGuideSection {
  title: string;
  body: string;
}

export interface CityHubCopy {
  /** Short city name used in headings, breadcrumbs and city-to-city links. */
  cityLabel: string;
  /** Page title without the `| Tillsamanas` suffix. */
  metaTitle: string;
  metaDescription: string;
  eyebrow: string;
  heading: string;
  intro: string[];
  eventsTitle: string;
  eventsEmpty: string;
  eventsEmptyNote: string;
  guideTitle: string;
  guide: CityGuideSection[];
  otherCitiesTitle: string;
  allEventsCta: string;
  hostCta: string;
}

/** View labels shared by all four city hubs, keyed by page language. */
export const CITY_PAGE_LABELS: Record<
  Language,
  {
    breadcrumb: string;
    viewEvent: string;
    eventsAside: string;
    guideAside: string;
    filterCta: string;
  }
> = {
  fa: {
    breadcrumb: 'مسیر صفحه',
    viewEvent: 'دیدن ایونت',
    eventsAside: 'به‌روز از فید عمومی',
    guideAside: 'راهنمای شهر',
    filterCta: 'دیدن همهٔ ایونت‌های این شهر',
  },
  sv: {
    breadcrumb: 'Brödsmulor',
    viewEvent: 'Visa evenemang',
    eventsAside: 'Uppdaterat från flödet',
    guideAside: 'Stadsguide',
    filterCta: 'Se alla evenemang i staden',
  },
  en: {
    breadcrumb: 'Breadcrumb',
    viewEvent: 'View event',
    eventsAside: 'Live from the public feed',
    guideAside: 'City guide',
    filterCta: 'See all events in this city',
  },
};

export const CITY_HUB_COPY: Record<CityHubSlug, Record<Language, CityHubCopy>> = {
  stockholm: {
    fa: {
      cityLabel: 'استکهلم',
      metaTitle: 'دورهمی و ایونت ایرانیان استکهلم',
      metaDescription:
        'ایونت‌های پیش‌روی ایرانیان در استکهلم را ببین: فیکا، شب شعر، موسیقی و دورهمی در سودرمالم و مرکز شهر. میزبانی در تیل‌ساماناس رایگان است.',
      eyebrow: 'راهنمای شهر · استکهلم',
      heading: 'دورهمی‌ها و ایونت‌های ایرانیان در استکهلم',
      intro: [
        'استکهلم پر از دورهمی و ایونت ایرانیان است: از فیکای بعدازظهر در کافه‌های سودرمالم تا شب شعر، کنسرت و پیاده‌روی در جزیره‌های اطراف. اگر تازه به شهر آمده‌ای یا دنبال جمعی هستی که فارسی حرف بزند، از همین فهرست شروع کن.',
        'ایونت‌های این صفحه مستقیم از فهرست عمومی تیل‌ساماناس می‌آیند و فقط رویدادهای پیش‌روی استکهلم را نشان می‌دهند. برای دیدن همهٔ شهرها یا فیلتر بر اساس دسته‌بندی، به صفحهٔ ایونت‌ها برو.',
      ],
      eventsTitle: 'ایونت‌های پیش رو در استکهلم',
      eventsEmpty: 'هنوز ایونت پیش‌رویی برای استکهلم ثبت نشده است.',
      eventsEmptyNote:
        'اولین دورهمی استکهلم را تو بساز؛ فیکا، پیاده‌روی یا شب بازی. میزبانی رایگان است و هر عضو با ایمیل تأییدشده می‌تواند ایونت ثبت کند.',
      guideTitle: 'راهنمای شهر استکهلم',
      guide: [
        {
          title: 'چطور در شهر جابه‌جا شویم',
          body: 'مترو (Tunnelbana) و قطار حومه‌ای (Pendeltåg) بیشتر محله‌های مرکزی را پوشش می‌دهند و بلیت را می‌توانی در اپ SL بخری. سودرمالم، مرکز شهر و وازاستان پیاده‌روی‌پذیرند؛ برای جزیره‌های سبز مثل Djurgården هم اتوبوس و کشتی شهری هست.',
        },
        {
          title: 'کجا دور هم جمع شویم',
          body: 'کافه‌های سودرمالم و حوالی Odenplan برای فیکا و گپ عالی‌اند؛ گاملا استان، پارک Humlegården و مسیرهای کنار آب برای پیاده‌روی و عکاسی خوب‌اند. برای برنامه‌های شبانه، محله‌های Södermalm و Vasastan گزینه‌های بیشتری دارند.',
        },
        {
          title: 'فیکا و آداب دیدار',
          body: 'فیکا در سوئد یعنی یک وقفهٔ کوتاه با قهوه و شیرینی، معمولاً با دارچین‌بول (Kanelbulle). در دورهمی‌های تیل‌ساماناس هم همین حال‌وهوا را داری: گفت‌وگوی آرام، آشنایی رودررو و فرصت برای ساختن دوستی‌های تازه.',
        },
      ],
      otherCitiesTitle: 'شهرهای دیگر',
      allEventsCta: 'دیدن همهٔ ایونت‌های سوئد',
      hostCta: 'ساخت حساب و میزبانی ایونت',
    },
    sv: {
      cityLabel: 'Stockholm',
      metaTitle: 'Iranska evenemang och träffar i Stockholm',
      metaDescription:
        'Hitta kommande iranska evenemang i Stockholm: fika, poesikvällar, musik och träffar på Södermalm och i innerstan. Det är gratis att arrangera på Tillsamanas.',
      eyebrow: 'Stadsguide · Stockholm',
      heading: 'Iranska träffar och evenemang i Stockholm',
      intro: [
        'I Stockholm finns många iranska träffar och evenemang på Tillsamanas: allt från fika på kafé på Södermalm till poesikvällar, konserter och promenader längs vattnet. Har du nyligen flyttat hit eller letar efter ett sammanhang där persiska talas? Börja med listan här.',
        'Evenemangen på sidan hämtas direkt från Tillsamanas publika flöde och visar bara kommande träffar i Stockholm. Vill du se andra städer eller filtrera på kategori går du till evenemangssidan.',
      ],
      eventsTitle: 'Kommande evenemang i Stockholm',
      eventsEmpty: 'Det finns inga kommande evenemang i Stockholm just nu.',
      eventsEmptyNote:
        'Bli först att skapa en Stockholms-träff: fika, promenad eller spelkväll. Det är gratis att arrangera och alla medlemmar med bekräftad e-post kan skapa ett evenemang.',
      guideTitle: 'Praktisk guide till Stockholm',
      guide: [
        {
          title: 'Ta dig fram i staden',
          body: 'Tunnelbana och pendeltåg täcker innerstan och biljetten köper du i SL-appen. Södermalm, city och Vasastan är lätta att gå i; till grönområden som Djurgården finns buss och stadens båtar.',
        },
        {
          title: 'Var ni kan träffas',
          body: 'Kaféer på Södermalm och kring Odenplan passar för fika och samtal; Gamla stan, Humlegården och promenadstråken längs vattnet är bra för promenader. För kvällsprogram finns fler alternativ på Södermalm och i Vasastan.',
        },
        {
          title: 'Fika och umgänge',
          body: 'Fika är en svensk paus med kaffe och något sött, oftast en kanelbulle. Tillsamanas-träffar har samma tempo: lugnt samtal, nya möten ansikte mot ansikte och chansen att bygga vänskap.',
        },
      ],
      otherCitiesTitle: 'Andra städer',
      allEventsCta: 'Se alla evenemang i Sverige',
      hostCta: 'Skapa konto och arrangera',
    },
    en: {
      cityLabel: 'Stockholm',
      metaTitle: 'Iranian events and meetups in Stockholm',
      metaDescription:
        'Find upcoming Iranian events in Stockholm: fika, poetry nights, music and meetups in Södermalm and the city centre. Hosting on Tillsamanas is free.',
      eyebrow: 'City guide · Stockholm',
      heading: 'Iranian meetups and events in Stockholm',
      intro: [
        'Stockholm has plenty of Iranian meetups and events on Tillsamanas: from afternoon fika in Södermalm cafés to poetry nights, concerts and waterfront walks. New to the city or looking for a circle where Persian is spoken? Start with the list on this page.',
        'Events here come straight from the public Tillsamanas feed and show only upcoming gatherings in Stockholm. To browse other cities or filter by category, open the events page.',
      ],
      eventsTitle: 'Upcoming events in Stockholm',
      eventsEmpty: 'No upcoming events are listed in Stockholm right now.',
      eventsEmptyNote:
        'Be the first to host a Stockholm meetup: a fika, a walk or a games night. Hosting is free and every member with a confirmed email can create an event.',
      guideTitle: 'Practical guide to Stockholm',
      guide: [
        {
          title: 'Getting around',
          body: 'The tunnelbana (metro) and pendeltåg (commuter rail) cover the inner city, and you can buy tickets in the SL app. Södermalm, the centre and Vasastan are easy to walk; buses and city ferries reach green escapes such as Djurgården.',
        },
        {
          title: 'Where to meet',
          body: 'Cafés in Södermalm and around Odenplan suit fika and conversation; Gamla stan, Humlegården and the waterfront paths are good for walks. For evening plans, Södermalm and Vasastan have the widest choice.',
        },
        {
          title: 'Fika and local pace',
          body: 'Fika is the Swedish coffee break with something sweet, usually a kanelbulle (cinnamon bun). Tillsamanas meetups follow that pace: unhurried conversation, face-to-face introductions and room to build new friendships.',
        },
      ],
      otherCitiesTitle: 'Other cities',
      allEventsCta: 'See all events in Sweden',
      hostCta: 'Create an account and host',
    },
  },
  goteborg: {
    fa: {
      cityLabel: 'یوتبوری',
      metaTitle: 'دورهمی و ایونت ایرانیان یوتبوری',
      metaDescription:
        'ایونت‌های پیش‌روی ایرانیان در یوتبوری را ببین: فیکا، موسیقی، پیاده‌روی و دورهمی در هاگا و لینه. میزبانی در تیل‌ساماناس رایگان و ساده است.',
      eyebrow: 'راهنمای شهر · یوتبوری',
      heading: 'دورهمی‌ها و ایونت‌های ایرانیان در یوتبوری',
      intro: [
        'یوتبوری شهر دورهمی‌های کوچک‌تر اما گرم است؛ شهری بندری با محله‌های قدیمی و کافه‌های دنج که برای گپ فارسی و آشنایی تازه عالی‌اند. در تیل‌ساماناس ایونت‌های ایرانیان یوتبوری را یک‌جا می‌بینی: از فیکای صبح تا شب مافیا و پیاده‌روی در Slottsskogen.',
        'فهرست این صفحه فقط رویدادهای عمومی و پیش‌روی یوتبوری را از فید تیل‌ساماناس نشان می‌دهد. اگر برنامه‌ای برای یوتبوری ندیدی، اولین میزبان باش یا در صفحهٔ ایونت‌ها فیلتر شهر را روی یوتبوری بگذار.',
      ],
      eventsTitle: 'ایونت‌های پیش رو در یوتبوری',
      eventsEmpty: 'هنوز ایونت پیش‌رویی برای یوتبوری ثبت نشده است.',
      eventsEmptyNote:
        'یک فیکا یا پیاده‌روی برای یوتبوری بساز؛ میزبانی رایگان است و هر عضو با ایمیل تأییدشده می‌تواند ایونت ثبت کند.',
      guideTitle: 'راهنمای شهر یوتبوری',
      guide: [
        {
          title: 'تراموا و پیاده‌روی',
          body: 'تراموا (Spårvagn) رگ اصلی حمل‌ونقل یوتبوری است و بیشتر محله‌های مرکزی را به هم وصل می‌کند. برای رفتن به سمت بندر و جزیره‌ها هم کشتی محلی Älvsnabben کار می‌کند؛ هاگا و لینه پیاده‌روی‌پذیرند.',
        },
        {
          title: 'محله‌های خوب برای دیدار',
          body: 'خیابان‌های آجری هاگا و کافه‌های Linnéstaden برای فیکا و گشت عالی‌اند؛ Avenyn و Järntorget نقطهٔ شروع برنامه‌های شبانه‌اند و پارک بزرگ Slottsskogen برای پیاده‌روی و پیک‌نیک دوست‌داشتنی است.',
        },
        {
          title: 'فیکا با طعم بندری',
          body: 'یوتبوری‌ها به کانل‌بول و «فیکا»ی طولانی افتخار می‌کنند؛ این‌جا وقت گذاشتن برای قهوه یک رسم روزمره است. در دورهمی‌های شهر هم همین ریتم آرام را می‌بینی: گفت‌وگوی صمیمی و فرصت کافی برای آشنایی.',
        },
      ],
      otherCitiesTitle: 'شهرهای دیگر',
      allEventsCta: 'دیدن همهٔ ایونت‌های سوئد',
      hostCta: 'ساخت حساب و میزبانی ایونت',
    },
    sv: {
      cityLabel: 'Göteborg',
      metaTitle: 'Iranska evenemang och träffar i Göteborg',
      metaDescription:
        'Hitta kommande iranska evenemang i Göteborg: fika, musik, promenader och träffar i Haga och Linné. Det är gratis och enkelt att arrangera på Tillsamanas.',
      eyebrow: 'Stadsguide · Göteborg',
      heading: 'Iranska träffar och evenemang i Göteborg',
      intro: [
        'Göteborg är en hamnstad med gamla kvarter och mysiga kaféer – perfekt för samtal på persiska och nya bekantskaper. Här på Tillsamanas hittar du iranska träffar i Göteborg samlade: från förmiddagsfika till maffiakvällar och promenader i Slottsskogen.',
        'Listan visar bara kommande, publika träffar i Göteborg från Tillsamanas flöde. Hittar du inget evenemang för staden? Bli första värd eller filtrera på Göteborg på evenemangssidan.',
      ],
      eventsTitle: 'Kommande evenemang i Göteborg',
      eventsEmpty: 'Det finns inga kommande evenemang i Göteborg just nu.',
      eventsEmptyNote:
        'Skapa en fika eller promenad för Göteborg; det är gratis att arrangera och alla medlemmar med bekräftad e-post kan skapa ett evenemang.',
      guideTitle: 'Praktisk guide till Göteborg',
      guide: [
        {
          title: 'Spårvagn och promenader',
          body: 'Spårvagnen är stadens puls och knyter ihop de centrala kvarteren. Mot hamnen och öarna går den lokala båten Älvsnabben; Haga och Linné är lätta att utforska till fots.',
        },
        {
          title: 'Bra kvarter att mötas i',
          body: 'Hagas kullerstensgator och kaféerna i Linnéstaden passar för fika och strosande; Avenyn och Järntorget är startpunkter för kvällsprogram och stora Slottsskogen är fin för promenad och picknick.',
        },
        {
          title: 'Fika i hamnstadstakt',
          body: 'Göteborgare är stolta över kanelbullen och den långa fikastunden – att ta tid för kaffe hör vardagen till. Träffarna här har samma lugna rytm: varma samtal och gott om tid att lära känna varandra.',
        },
      ],
      otherCitiesTitle: 'Andra städer',
      allEventsCta: 'Se alla evenemang i Sverige',
      hostCta: 'Skapa konto och arrangera',
    },
    en: {
      cityLabel: 'Göteborg',
      metaTitle: 'Iranian events and meetups in Gothenburg',
      metaDescription:
        'Find upcoming Iranian events in Gothenburg: fika, music, walks and meetups in Haga and Linné. Hosting on Tillsamanas is free and simple.',
      eyebrow: 'City guide · Gothenburg',
      heading: 'Iranian meetups and events in Gothenburg',
      intro: [
        'Gothenburg is a harbour city of old cobbled quarters and cosy cafés — a natural setting for Persian conversation and new friendships. On Tillsamanas you can find Iranian gatherings in Gothenburg in one place: from morning fika to mafia nights and walks through Slottsskogen.',
        'This list shows only upcoming public gatherings in Gothenburg from the Tillsamanas feed. See nothing planned for the city? Be the first host, or set the city filter to Gothenburg on the events page.',
      ],
      eventsTitle: 'Upcoming events in Gothenburg',
      eventsEmpty: 'No upcoming events are listed in Gothenburg right now.',
      eventsEmptyNote:
        'Start a fika or a walk for Gothenburg; hosting is free and every member with a confirmed email can create an event.',
      guideTitle: 'Practical guide to Gothenburg',
      guide: [
        {
          title: 'Trams and walking',
          body: 'The spårvagn (tram) is the city’s backbone and links the central districts. To reach the harbour and islands, take the local Älvsnabben ferry; Haga and Linné are easy to explore on foot.',
        },
        {
          title: 'Good areas to meet',
          body: 'Haga’s cobbled streets and the cafés of Linnéstaden suit fika and a wander; Avenyn and Järntorget are starting points for evenings out, and the large Slottsskogen park is lovely for walks and picnics.',
        },
        {
          title: 'Fika at harbour pace',
          body: 'Gothenburgers are proud of the kanelbulle and the long fika break — taking time over coffee is part of everyday life. Meetups here keep that calm rhythm: warm conversation and plenty of time to get to know people.',
        },
      ],
      otherCitiesTitle: 'Other cities',
      allEventsCta: 'See all events in Sweden',
      hostCta: 'Create an account and host',
    },
  },
  malmo: {
    fa: {
      cityLabel: 'مالمو',
      metaTitle: 'دورهمی و ایونت ایرانیان مالمو',
      metaDescription:
        'ایونت‌های پیش‌روی ایرانیان در مالمو را ببین: فیکا، شب شعر، بازی و دورهمی در مولوانگن و مرکز شهر. میزبانی رایگان است و همه می‌توانند شرکت کنند.',
      eyebrow: 'راهنمای شهر · مالمو',
      heading: 'دورهمی‌ها و ایونت‌های ایرانیان در مالمو',
      intro: [
        'مالمو شهر دوچرخه و پارک‌های ساحلی است؛ شهری نزدیک به کپنهاگ که جامعهٔ ایرانی فعالی دارد و دورهمی‌هایش بیشتر خودمانی و کوچک‌اند. از کافه‌های مولوانگن تا غروب کنار Öresund، در تیل‌ساماناس ایونت‌های ایرانیان مالمو را ببین و مستقیم به جمع بپیوند.',
        'ایونت‌هایی که این‌جا می‌بینی فقط رویدادهای عمومی و پیش‌روی مالمو هستند و از فهرست زندهٔ تیل‌ساماناس می‌آیند. برای دیدن همهٔ شهرها یا جست‌وجو بر اساس دسته‌بندی، سری به صفحهٔ ایونت‌ها بزن.',
      ],
      eventsTitle: 'ایونت‌های پیش رو در مالمو',
      eventsEmpty: 'هنوز ایونت پیش‌رویی برای مالمو ثبت نشده است.',
      eventsEmptyNote:
        'اولین دورهمی مالمو را تو بساز؛ یک فیکا یا پیاده‌روی ساحلی. میزبانی رایگان است و هر عضو با ایمیل تأییدشده می‌تواند ایونت ثبت کند.',
      guideTitle: 'راهنمای شهر مالمو',
      guide: [
        {
          title: 'با دوچرخه یا قطار',
          body: 'مالمو شهر دوچرخه‌سوار سوئد است و مسیرهای جدا و امن دارد. قطارهای Pågatåg و Öresundståg از ایستگاه مرکزی به کپنهاگ و فرودگاه می‌روند و مرکز شهر کاملاً پیاده‌روی‌پذیر است.',
        },
        {
          title: 'کجا دور هم جمع شویم',
          body: 'مولوانگن پر از کافه و رستوران‌های کوچک است؛ Lilla Torg و Stortorget برای قرارهای مرکزی خوب‌اند. برای پیاده‌روی و غروب، ساحل Ribersborg و پارک Pildammsparken محبوب‌ترین جای شهرند.',
        },
        {
          title: 'فیکا در شهر دوچرخه‌ها',
          body: 'در مالمو فیکا بخشی از ریتم روزمره است؛ قهوه و شیرینی را می‌توانی در کافه‌های محله یا روی چمن پارک خورد. دورهمی‌های تیل‌ساماناس هم ساده و بی‌دردسرند: آدم‌های تازه، گفت‌وگوی راحت و یک برنامهٔ واقعی.',
        },
      ],
      otherCitiesTitle: 'شهرهای دیگر',
      allEventsCta: 'دیدن همهٔ ایونت‌های سوئد',
      hostCta: 'ساخت حساب و میزبانی ایونت',
    },
    sv: {
      cityLabel: 'Malmö',
      metaTitle: 'Iranska evenemang och träffar i Malmö',
      metaDescription:
        'Hitta kommande iranska evenemang i Malmö: fika, poesi, spel och träffar på Möllevången och i centrum. Det är gratis att arrangera och öppet för alla.',
      eyebrow: 'Stadsguide · Malmö',
      heading: 'Iranska träffar och evenemang i Malmö',
      intro: [
        'Malmö är cykelstaden vid Öresund, nära Köpenhamn och med ett aktivt iranskt nätverk där träffarna ofta är varma och lagom stora. Från kaféerna på Möllevången till solnedgången vid vattnet: här ser du iranska evenemang i Malmö och kan hoppa direkt in i gemenskapen.',
        'Evenemangen som visas är bara kommande, publika träffar i Malmö och kommer från Tillsamanas liveflöde. Vill du se andra städer eller söka på kategori går du till evenemangssidan.',
      ],
      eventsTitle: 'Kommande evenemang i Malmö',
      eventsEmpty: 'Det finns inga kommande evenemang i Malmö just nu.',
      eventsEmptyNote:
        'Bli den första att skapa en Malmö-träff: en fika eller en promenad längs vattnet. Det är gratis att arrangera och alla medlemmar med bekräftad e-post kan skapa ett evenemang.',
      guideTitle: 'Praktisk guide till Malmö',
      guide: [
        {
          title: 'Cykel eller tåg',
          body: 'Malmö är Sveriges cykelstad med separerade, trygga banor. Pågatåg och Öresundståg avgår från centralstationen mot Köpenhamn och flygplatsen, och centrum är helt lätt att gå i.',
        },
        {
          title: 'Var ni möts',
          body: 'Möllevången är fullt av små kaféer och restauranger; Lilla Torg och Stortorget passar för centrala träffar. För promenad och kvällsljus är Ribersborgsstranden och Pildammsparken stadens mest omtyckta platser.',
        },
        {
          title: 'Fika i cykelstadstakt',
          body: 'I Malmö är fika en del av vardagsrytmen – kaffe och något sött funkar lika bra på kvarterets kafé som på en filt i parken. Tillsamanas-träffar är lika enkla: nya människor, avslappnat samtal och en riktig aktivitet.',
        },
      ],
      otherCitiesTitle: 'Andra städer',
      allEventsCta: 'Se alla evenemang i Sverige',
      hostCta: 'Skapa konto och arrangera',
    },
    en: {
      cityLabel: 'Malmö',
      metaTitle: 'Iranian events and meetups in Malmö',
      metaDescription:
        'Find upcoming Iranian events in Malmö: fika, poetry, games and meetups around Möllevången and the centre. Hosting is free and everyone can join.',
      eyebrow: 'City guide · Malmö',
      heading: 'Iranian meetups and events in Malmö',
      intro: [
        'Malmö is the bicycle city by the Öresund, close to Copenhagen and home to an active Iranian network where gatherings tend to be warm and friendly. From the cafés of Möllevången to sunset by the water, find Iranian events in Malmö here and join in directly.',
        'The events shown are upcoming public gatherings in Malmö only, taken from the live Tillsamanas feed. To browse other cities or search by category, open the events page.',
      ],
      eventsTitle: 'Upcoming events in Malmö',
      eventsEmpty: 'No upcoming events are listed in Malmö right now.',
      eventsEmptyNote:
        'Be the first to host a Malmö meetup: a fika or a walk along the water. Hosting is free and every member with a confirmed email can create an event.',
      guideTitle: 'Practical guide to Malmö',
      guide: [
        {
          title: 'By bike or train',
          body: 'Malmö is Sweden’s cycling city, with separated and safe lanes. Pågatåg and Öresundståg trains leave the central station for Copenhagen and the airport, and the centre is completely walkable.',
        },
        {
          title: 'Where to meet',
          body: 'Möllevången is packed with small cafés and restaurants; Lilla Torg and Stortorget suit central meetups. For a walk or evening light, Ribersborg beach and Pildammsparken are the city’s best-loved spots.',
        },
        {
          title: 'Fika at bike-city pace',
          body: 'In Malmö fika is part of the everyday rhythm — coffee and something sweet work as well at a neighbourhood café as on a blanket in the park. Tillsamanas meetups are just as easy: new people, relaxed talk and a real plan.',
        },
      ],
      otherCitiesTitle: 'Other cities',
      allEventsCta: 'See all events in Sweden',
      hostCta: 'Create an account and host',
    },
  },
  uppsala: {
    fa: {
      cityLabel: 'اوپسالا',
      metaTitle: 'دورهمی و ایونت ایرانیان اوپسالا',
      metaDescription:
        'ایونت‌های پیش‌روی ایرانیان در اوپسالا را ببین: فیکا، شب شعر، بازی و دورهمی دانشجویی در مرکز شهر و کنار فیوریس. میزبانی رایگان است.',
      eyebrow: 'راهنمای شهر · اوپسالا',
      heading: 'دورهمی‌ها و ایونت‌های ایرانیان در اوپسالا',
      intro: [
        'اوپسالا شهر دانشگاهی و دوچرخه‌هاست؛ شهری آرام با جمعیت دانشجویی بزرگ که دورهمی‌های ایرانی‌اش حال‌وهوای صمیمی و دانشجویی دارند. از کافه‌های اطراف Stora Torget تا قدم‌زدن کنار رودخانهٔ Fyrisån، در تیل‌ساماناس ایونت‌های ایرانیان اوپسالا را ببین و به جمع اضافه شو.',
        'ایونت‌های این صفحه از فید عمومی تیل‌ساماناس می‌آیند و فقط رویدادهای پیش‌روی اوپسالا را نشان می‌دهند. اگر برنامهٔ تازه‌ای در شهر نیست، خودت اولین میزبان باش یا در صفحهٔ ایونت‌ها همهٔ شهرهای سوئد را ببین.',
      ],
      eventsTitle: 'ایونت‌های پیش رو در اوپسالا',
      eventsEmpty: 'هنوز ایونت پیش‌رویی برای اوپسالا ثبت نشده است.',
      eventsEmptyNote:
        'اولین دورهمی اوپسالا را بساز؛ یک فیکای دانشجویی یا پیاده‌روی کنار رودخانه. میزبانی رایگان است و هر عضو با ایمیل تأییدشده می‌تواند ایونت ثبت کند.',
      guideTitle: 'راهنمای شهر اوپسالا',
      guide: [
        {
          title: 'شهر پیاده‌رو و دوچرخه',
          body: 'بیشتر جاهای مهم اوپسالا در فاصلهٔ پیاده‌روی از Stora Torget هستند و دوچرخه رایج‌ترین وسیلهٔ دانشجوهاست. اتوبوس‌های شهری محله‌های دورتر را پوشش می‌دهند و قطار از ایستگاه مرکزی تو را در کمتر از یک ساعت به استکهلم یا فرودگاه آرلاندا می‌رساند.',
        },
        {
          title: 'کجا دور هم جمع شویم',
          body: 'کافه‌های اطراف Stora Torget و خیابان‌های کنار Fyrisån برای فیکا و گپ عالی‌اند؛ پارک Stadsträdgården و محوطهٔ تاریخی Gamla Uppsala برای پیاده‌روی و عکاسی خوب‌اند. اوپسالا شهر کوچکی است، پس هر برنامه به‌سرعت تبدیل به دورهمی محلی می‌شود.',
        },
        {
          title: 'فیکا و زندگی دانشجویی',
          body: 'در اوپسالا «فیکا» بخشی از زندگی دانشجویی است و دورهمی‌ها معمولاً ساده و خودمانی برگزار می‌شوند. در جمع‌های تیل‌ساماناس می‌توانی با دانشجوها و ساکنان قدیمی شهر آشنا شوی، فارسی و سوئدی حرف بزنی و دوست تازه پیدا کنی.',
        },
      ],
      otherCitiesTitle: 'شهرهای دیگر',
      allEventsCta: 'دیدن همهٔ ایونت‌های سوئد',
      hostCta: 'ساخت حساب و میزبانی ایونت',
    },
    sv: {
      cityLabel: 'Uppsala',
      metaTitle: 'Iranska evenemang och träffar i Uppsala',
      metaDescription:
        'Hitta kommande iranska evenemang i Uppsala: fika, poesikvällar, spel och studentträffar i centrum och längs Fyrisån. Det är gratis att arrangera.',
      eyebrow: 'Stadsguide · Uppsala',
      heading: 'Iranska träffar och evenemang i Uppsala',
      intro: [
        'Uppsala är student- och cykelstaden: en lugn stad med ett stort studentliv där iranska träffar är varma och lätta att komma in i. Från kaféerna kring Stora Torget till promenader längs Fyrisån – här ser du iranska evenemang i Uppsala och kan hoppa på direkt.',
        'Evenemangen på sidan hämtas från Tillsamanas publika flöde och visar bara kommande träffar i Uppsala. Står inget nytt på schemat? Bli första värd eller bläddra bland alla städer på evenemangssidan.',
      ],
      eventsTitle: 'Kommande evenemang i Uppsala',
      eventsEmpty: 'Det finns inga kommande evenemang i Uppsala just nu.',
      eventsEmptyNote:
        'Skapa Uppsalas första träff: en studentfika eller en promenad längs ån. Det är gratis att arrangera och alla medlemmar med bekräftad e-post kan skapa ett evenemang.',
      guideTitle: 'Praktisk guide till Uppsala',
      guide: [
        {
          title: 'Gång och cykel överallt',
          body: 'Det mesta i centrala Uppsala ligger inom gångavstånd från Stora Torget och cykeln är studenternas favorit. Stadsbussarna täcker ytterområdena och från centralstationen tar tåget dig till Stockholm eller Arlanda på under en timme.',
        },
        {
          title: 'Var ni träffas',
          body: 'Kaféerna kring Stora Torget och gatorna längs Fyrisån passar för fika och samtal; Stadsträdgården och området kring Gamla Uppsala är fina för promenader och fotografi. Uppsala är litet, så varje evenemang blir snabbt en lokal träff.',
        },
        {
          title: 'Fika och studentliv',
          body: 'I Uppsala är fika en del av studentlivet och träffarna är oftast enkla och avslappnade. I Tillsamanas-träffar kan du lära känna både studenter och stadsbor, prata persiska eller svenska och hitta nya vänner.',
        },
      ],
      otherCitiesTitle: 'Andra städer',
      allEventsCta: 'Se alla evenemang i Sverige',
      hostCta: 'Skapa konto och arrangera',
    },
    en: {
      cityLabel: 'Uppsala',
      metaTitle: 'Iranian events and meetups in Uppsala',
      metaDescription:
        'Find upcoming Iranian events in Uppsala: fika, poetry nights, games and student meetups in the centre and along the Fyris river. Hosting is free.',
      eyebrow: 'City guide · Uppsala',
      heading: 'Iranian meetups and events in Uppsala',
      intro: [
        'Uppsala is the student and bicycle city: a calm town with a large student community where Iranian meetups are warm and easy to join. From the cafés around Stora Torget to walks along the Fyrisån river, find Iranian events in Uppsala here and jump in.',
        'The events on this page come from the public Tillsamanas feed and show only upcoming gatherings in Uppsala. Nothing new on the calendar? Be the first host or browse every city on the events page.',
      ],
      eventsTitle: 'Upcoming events in Uppsala',
      eventsEmpty: 'No upcoming events are listed in Uppsala right now.',
      eventsEmptyNote:
        'Host Uppsala’s first meetup: a student fika or a walk along the river. Hosting is free and every member with a confirmed email can create an event.',
      guideTitle: 'Practical guide to Uppsala',
      guide: [
        {
          title: 'Walking and cycling',
          body: 'Most of central Uppsala is within walking distance of Stora Torget, and cycling is the student favourite. City buses cover the outer areas, and trains from the central station reach Stockholm or Arlanda in under an hour.',
        },
        {
          title: 'Where to meet',
          body: 'Cafés around Stora Torget and the streets along the Fyrisån suit fika and conversation; Stadsträdgården and the area around Gamla Uppsala are lovely for walks and photos. Uppsala is small, so every event quickly becomes a local gathering.',
        },
        {
          title: 'Fika and student life',
          body: 'In Uppsala fika is part of student life and gatherings are usually simple and relaxed. At Tillsamanas meetups you can get to know both students and long-time residents, speak Persian or Swedish and make new friends.',
        },
      ],
      otherCitiesTitle: 'Other cities',
      allEventsCta: 'See all events in Sweden',
      hostCta: 'Create an account and host',
    },
  },
};

/** Card model for one city hub: its localized heading and city-guide section line. */
export function cityHubCardContent(hub: CityHub, lang: Language): EventCardContent {
  const copy = CITY_HUB_COPY[hub.slug][lang];
  return contentCardContent(copy.heading, copy.eyebrow, lang);
}

/** Social image for one city hub, drawn by `/og/cities/<slug>/<lang>`. */
export function cityHubCardImage(hub: CityHub, lang: Language): EventCardImage {
  const copy = CITY_HUB_COPY[hub.slug][lang];
  return contentCardImage(
    contentCardPath('cities', lang, hub.slug),
    copy.heading,
    copy.eyebrow,
    lang
  );
}

export function cityHubMetadata(hub: CityHub, lang: Language): Metadata {
  const copy = CITY_HUB_COPY[hub.slug][lang];
  const alternates = alternatesFor(cityHubPath(hub.slug), lang);
  const canonical = String(alternates.canonical);
  const title = `${copy.metaTitle} | Tillsamanas`;

  return {
    title,
    description: copy.metaDescription,
    alternates: {
      ...alternates,
      types: {
        'application/atom+xml': [
          { url: eventFeedPath(lang, hub.slug), title: CITY_FEED_LINK_LABEL[lang] },
        ],
      },
    },
    ...shareCards(lang, canonical, title, copy.metaDescription, cityHubCardImage(hub, lang)),
  };
}

/**
 * Upcoming public events in one city, soonest first. Uses the same
 * `isListedEvent` rule as the events list, ItemList and sitemap, so a demo,
 * cancelled, invite-only or ended row can never appear on a city hub.
 */
export function cityUpcomingEvents(
  events: EventItem[],
  city: string,
  now: number = Date.now()
): EventItem[] {
  const target = city.trim().toLowerCase();
  return events
    .filter((event) => event.city.trim().toLowerCase() === target && isListedEvent(event, now))
    .sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt));
}

/**
 * CollectionPage for the city hub, an ItemList of the city's upcoming events
 * (when there are any) plus the Home → Events → City trail. The page node
 * carries the generated city card as `primaryImageOfPage`, matching metadata.
 */
export function cityPageGraph(
  hub: CityHub,
  events: EventItem[],
  lang: Language,
  now: number = Date.now()
): Record<string, unknown> {
  const copy = CITY_HUB_COPY[hub.slug][lang];
  const pageUrl = new URL(localizedHref(lang, cityHubPath(hub.slug)), SITE_URL).toString();
  const listId = `${pageUrl}#events`;
  const card = cityHubCardImage(hub, lang);
  const listed = cityUpcomingEvents(events, hub.city, now);
  const graph: Record<string, unknown>[] = [
    organizationNode(lang),
    {
      '@type': 'CollectionPage',
      '@id': `${pageUrl}#webpage`,
      url: pageUrl,
      name: copy.heading,
      description: copy.metaDescription,
      inLanguage: SCHEMA_LANGUAGE[lang],
      publisher: { '@id': ORGANIZATION_ID },
      primaryImageOfPage: {
        '@type': 'ImageObject',
        url: new URL(card.url, SITE_URL).toString(),
        width: card.width,
        height: card.height,
      },
    },
  ];

  if (listed.length > 0) {
    graph.push({
      '@type': 'ItemList',
      '@id': listId,
      name: copy.eventsTitle,
      url: pageUrl,
      numberOfItems: listed.length,
      itemListElement: listed.map((event, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        item: eventObject(event, eventPageUrl(lang, event.id), lang),
      })),
    });
  }

  graph.push({
    '@type': 'BreadcrumbList',
    itemListElement: [
      {
        '@type': 'ListItem',
        position: 1,
        name: EVENT_CRUMB_LABELS[lang].home,
        item: canonicalAbsoluteUrl(localizedHref(lang, '/')),
      },
      {
        '@type': 'ListItem',
        position: 2,
        name: EVENT_CRUMB_LABELS[lang].events,
        item: new URL(localizedHref(lang, '/events'), SITE_URL).toString(),
      },
      {
        '@type': 'ListItem',
        position: 3,
        name: copy.cityLabel,
        item: pageUrl,
      },
    ],
  });

  return { '@context': 'https://schema.org', '@graph': graph };
}
