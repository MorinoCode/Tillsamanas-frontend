import type { Language } from '../i18n';
import type { GuideCopy } from './types';

export const guideCopy: Record<Language, GuideCopy> = {
  en: {
    metaTitle: 'Iranian events in Stockholm this weekend',
    metaDescription:
      'How to find Iranian events in Stockholm this weekend: browse the live city list by category, check the place and time, then join or host a fika, concert or walk.',
    eyebrow: 'Guide · Stockholm',
    heading: 'Iranian events in Stockholm this weekend: how to find them',
    excerpt:
      'Looking for an Iranian gathering in Stockholm? Use the live city page, read the listing like a local and know what to do if the calendar is empty.',
    intro: [
      'Stockholm has a busy Iranian community, and you do not need to know someone already to join it. From fika afternoons in Södermalm to poetry nights, concerts and walks by the water, there are gatherings for different tastes and ages.',
      'This guide shows how to find Iranian events in Stockholm this weekend, how to read each listing, and what to do when you want to host your own.',
    ],
    sections: [
      {
        id: 'live-stockholm-page',
        title: 'Start with the live Stockholm page',
        paragraphs: [
          'The Stockholm city page on Tillsamanas shows upcoming public events in Stockholm straight from the public feed. It lists only events that have not ended and are open to visitors, with the latest details already on the page when you load it.',
          'Check the page a few days before the weekend and again on Friday. Events are created by hosts and by the Tillsamanas team, so the list changes from week to week. For other cities or a specific category, open the events page and use the city and category filters.',
        ],
      },
      {
        id: 'read-the-listing',
        title: 'Read each listing like a local',
        paragraphs: [
          'Every public event has its own page with the title, date and time, venue or neighbourhood, city, host, price in Swedish krona and a short description. Read these details before you sign up:',
        ],
        bullets: [
          'Time: the date and start time are shown in Swedish time (Stockholm).',
          'Place: a public venue or neighbourhood is listed on the page; private addresses are shown only to the host and approved guests.',
          'Price: free events are marked as free; paid events show the price in SEK.',
          'Join policy: open events accept you directly; approval events need the host to accept; invite-only events are not on the public list.',
        ],
      },
      {
        id: 'choose-the-evening',
        title: 'Choose the kind of evening you want',
        paragraphs: [
          'Tillsamanas events cover several categories, so you can pick an evening that fits your mood. Open the event page and use the join button when something catches your eye; the page tells you whether the host needs to approve your request first.',
        ],
        bullets: [
          'Fika and café: coffee, pastries and easy conversation — the simplest first event.',
          'Culture and art: poetry nights, traditional music, theatre and workshops.',
          'Party and nightlife: celebrations, music and dancing, plus after-work café nights.',
          'Sports and nature: walks, running, football and trips around the city.',
          'Games: mafia nights, board games and group games.',
          'Tillsamanas exclusive: gatherings hosted by the Tillsamanas team — an easy place to start.',
        ],
      },
      {
        id: 'new-to-the-city',
        title: 'If you are new to the city',
        paragraphs: [
          'You do not need to speak Swedish to join. Tillsamanas works in Persian, Swedish and English, and many gatherings mix all three. Chat on the platform opens only after an invite is accepted, so you are not flooded with messages.',
          'For your first meetup, choose a public, busy place, tell a friend where you are going and arrange your own transport. If anything feels wrong, leave and report the profile, message or event in the app. Hosting is free, and any member with a confirmed email can create an event.',
        ],
      },
    ],
    related: [
      { href: '/cities/stockholm', label: 'Upcoming events in Stockholm' },
      { href: '/events', label: 'All events in Sweden' },
      { href: '/guides/fika-planning', label: 'Fika planning guide' },
      { href: '/guides/host-a-safe-meetup', label: 'How to host a safe meetup' },
      { href: '/guides/nowruz-events-sweden', label: 'Nowruz events in Sweden' },
      { href: '/guides/yalda-events-sweden', label: 'Yalda events in Sweden' },
    ],
  },
  sv: {
    metaTitle: 'Iranska evenemang i Stockholm i helgen',
    metaDescription:
      'Så hittar du iranska evenemang i Stockholm i helgen: bläddra i stadens live-lista efter kategori, kolla plats och tid och gå med eller arrangera en fika eller konsert.',
    eyebrow: 'Guide · Stockholm',
    heading: 'Iranska evenemang i Stockholm i helgen: så hittar du dem',
    excerpt:
      'Letar du efter en iransk träff i Stockholm? Använd stadens live-sida, läs annonsen som en lokalbo och vet vad du gör om kalendern är tom.',
    intro: [
      'Stockholm har en livlig iransk gemenskap, och du behöver inte redan känna någon för att bli en del av den. Från fika på Södermalm till poesikvällar, konserter och promenader längs vattnet finns träffar för olika smaker och åldrar.',
      'Den här guiden visar hur du hittar iranska evenemang i Stockholm i helgen, hur du läser varje annons och vad du gör om du vill arrangera en egen träff.',
    ],
    sections: [
      {
        id: 'live-stockholm-page',
        title: 'Börja med Stockholms live-sida',
        paragraphs: [
          'Stockholms stadsida på Tillsamanas visar kommande offentliga evenemang i Stockholm direkt från det publika flödet. Den listar bara evenemang som inte har slutat och som är öppna för besökare, med aktuella uppgifter redan när sidan laddas.',
          'Kolla sidan några dagar innan helgen och igen på fredagen. Evenemangen skapas av värdar och av Tillsamanas-teamet, så listan ändras från vecka till vecka. För andra städer eller en viss kategori, öppna evenemangssidan och använd filtren för stad och kategori.',
        ],
      },
      {
        id: 'read-the-listing',
        title: 'Läs varje annons som en lokalbo',
        paragraphs: [
          'Varje offentligt evenemang har en egen sida med titel, datum och tid, lokal eller stadsdel, stad, värd, pris i svenska kronor och en kort beskrivning. Läs detaljerna innan du anmäler dig:',
        ],
        bullets: [
          'Tid: datum och starttid visas i svensk tid (Stockholm).',
          'Plats: en offentlig lokal eller stadsdel står på sidan; privata adresser visas bara för värden och godkända gäster.',
          'Pris: gratis evenemang är markerade som gratis; betalda evenemang visar priset i SEK.',
          'Anmälan: öppna evenemang tar emot dig direkt; evenemang med godkännande kräver att värden säger ja; endast inbjudna evenemang finns inte i den publika listan.',
        ],
      },
      {
        id: 'choose-the-evening',
        title: 'Välj vilken sorts kväll du vill ha',
        paragraphs: [
          'Tillsamanas evenemang täcker flera kategorier så att du kan välja en kväll som passar humöret. Öppna evenemangssidan och använd anmälningsknappen när något fångar ditt intresse; sidan visar om värden behöver godkänna din förfrågan först.',
        ],
        bullets: [
          'Fika och kafé: kaffe, bakverk och enkelt samtal — det enklaste första evenemanget.',
          'Kultur och konst: poesikvällar, traditionell musik, teater och workshops.',
          'Fest och nattliv: firanden, musik och dans, plus kafékvällar efter jobbet.',
          'Sport och natur: promenader, löpning, fotboll och utflykter runt staden.',
          'Spel: maffiakvällar, brädspel och gruppspel.',
          'Tillsamanas exclusive: träffar som Tillsamanas-teamet arrangerar — en enkel start.',
        ],
      },
      {
        id: 'new-to-the-city',
        title: 'Om du är ny i staden',
        paragraphs: [
          'Du behöver inte kunna svenska för att vara med. Tillsamanas fungerar på persiska, svenska och engelska, och många träffar blandar alla tre. Chatten på plattformen öppnas först när en inbjudan har accepterats, så du drunknar inte i meddelanden.',
          'För din första träff, välj en offentlig, befolkad plats, berätta för en vän vart du ska och ordna din egen transport. Om något känns fel, gå därifrån och anmäl profilen, meddelandet eller evenemanget i appen. Det är gratis att arrangera, och alla medlemmar med bekräftad e-post kan skapa ett evenemang.',
        ],
      },
    ],
    related: [
      { href: '/cities/stockholm', label: 'Kommande evenemang i Stockholm' },
      { href: '/events', label: 'Alla evenemang i Sverige' },
      { href: '/guides/fika-planning', label: 'Fikaplanering' },
      { href: '/guides/host-a-safe-meetup', label: 'Så ordnar du en trygg träff' },
      { href: '/guides/nowruz-events-sweden', label: 'Nowruz-evenemang i Sverige' },
      { href: '/guides/yalda-events-sweden', label: 'Yalda-evenemang i Sverige' },
    ],
  },
  fa: {
    metaTitle: 'ایونت‌های ایرانیان استکهلم در آخر هفته',
    metaDescription:
      'چطور ایونت‌های ایرانیان استکهلم را برای آخر هفته پیدا کنیم: فهرست زندهٔ شهر را بر اساس دسته‌بندی ببین، زمان و مکان را بررسی کن و به فیکا، کنسرت یا پیاده‌روی بپیوند.',
    eyebrow: 'راهنما · استکهلم',
    heading: 'ایونت‌های ایرانیان استکهلم در آخر هفته؛ چطور پیدایشان کنیم؟',
    excerpt:
      'دنبال یک دورهمی ایرانی در استکهلم هستی؟ از صفحهٔ زندهٔ شهر استفاده کن، فهرست را مثل یک محلی بخوان و بدان اگر تقویم خالی بود چه کار کنی.',
    intro: [
      'استکهلم جامعهٔ ایرانی پرجنب‌وجوشی دارد و برای پیوستن به آن لازم نیست از قبل کسی را بشناسی. از فیکای بعدازظهر در سودرمالم تا شب شعر، کنسرت و پیاده‌روی کنار آب، دورهمی‌هایی برای سلیقه‌ها و سن‌های مختلف هست.',
      'این راهنما نشان می‌دهد چطور ایونت‌های ایرانیان استکهلم را برای آخر هفته پیدا کنی، هر آگهی را چطور بخوانی و اگر خواستی خودت میزبان باشی چه کنی.',
    ],
    sections: [
      {
        id: 'live-stockholm-page',
        title: 'از صفحهٔ زندهٔ استکهلم شروع کن',
        paragraphs: [
          'صفحهٔ شهر استکهلم در تیل‌ساماناس ایونت‌های عمومی پیش‌رو در استکهلم را مستقیم از فید عمومی نشان می‌دهد. فقط ایونت‌هایی می‌آیند که تمام نشده‌اند و برای مهمان‌ها باز هستند، و جزئیات تازه همان موقع که صفحه را باز می‌کنی روی آن است.',
          'صفحه را چند روز قبل از آخر هفته و دوباره جمعه‌ها چک کن. ایونت‌ها را میزبان‌ها و تیم تیل‌ساماناس می‌سازند، پس فهرست هر هفته تغییر می‌کند. برای شهرهای دیگر یا یک دستهٔ خاص، صفحهٔ ایونت‌ها را باز کن و از فیلتر شهر و دسته‌بندی استفاده کن.',
        ],
      },
      {
        id: 'read-the-listing',
        title: 'هر آگهی را مثل یک محلی بخوان',
        paragraphs: [
          'هر ایونت عمومی صفحهٔ خودش را دارد: عنوان، تاریخ و ساعت، محله یا مکان، شهر، میزبان، قیمت به کرون سوئد و یک توضیح کوتاه. پیش از ثبت‌نام این جزئیات را بخوان:',
        ],
        bullets: [
          'زمان: تاریخ و ساعت شروع به وقت سوئد (استکهلم) نمایش داده می‌شود.',
          'مکان: مکان عمومی یا محله روی صفحه نوشته شده؛ آدرس‌های خصوصی فقط به میزبان و مهمان‌های تأییدشده نشان داده می‌شود.',
          'قیمت: ایونت‌های رایگان با برچسب رایگان مشخص‌اند؛ ایونت‌های پولی قیمت را به کرون نشان می‌دهند.',
          'نحوهٔ پیوستن: ایونت‌های باز مستقیم می‌پذیرند؛ ایونت‌های تأییدی منتظر پذیرش میزبان می‌مانند؛ ایونت‌های فقط‌دعوتی در فهرست عمومی نیستند.',
        ],
      },
      {
        id: 'choose-the-evening',
        title: 'انتخاب کن چه نوع شبی می‌خواهی',
        paragraphs: [
          'ایونت‌های تیل‌ساماناس چند دسته‌بندی دارند تا بتوانی شب متناسب با حال‌وهوایت را انتخاب کنی. وقتی چیزی نظرت را جلب کرد، صفحهٔ ایونت را باز کن و دکمهٔ پیوستن را بزن؛ صفحه نشان می‌دهد که آیا میزبان باید درخواستت را تأیید کند یا نه.',
        ],
        bullets: [
          'فیکا و کافه: قهوه، شیرینی و گپ راحت — ساده‌ترین ایونت اول.',
          'فرهنگ و هنر: شب شعر، موسیقی سنتی، تئاتر و کارگاه هنری.',
          'پارتی و شب‌نشینی: جشن، موسیقی و رقص، به‌علاوهٔ کافه‌گردی بعد از کار.',
          'ورزش و طبیعت: پیاده‌روی، دویدن، فوتبال و گشت‌وگذار دور شهر.',
          'بازی و مافیا: شب مافیا، بردگیم و بازی‌های گروهی.',
          'ویژهٔ تیل‌ساماناس: دورهمی‌هایی که خود تیم تیل‌ساماناس برگزار می‌کند — شروعی ساده.',
        ],
      },
      {
        id: 'new-to-the-city',
        title: 'اگر تازه به شهر آمده‌ای',
        paragraphs: [
          'برای شرکت لازم نیست سوئدی بدانی. تیل‌ساماناس به فارسی، سوئدی و انگلیسی کار می‌کند و خیلی از دورهمی‌ها هر سه زبان را قاطی می‌کنند. چت پلتفرم فقط بعد از پذیرش دعوت باز می‌شود، پس پیام‌های ناخواسته سرازیر نمی‌شود.',
          'برای اولین دیدار، یک مکان عمومی و شلوغ انتخاب کن، به یک دوست بگو کجا می‌روی و رفت‌وآمدت را خودت ترتیب بده. اگر چیزی درست نبود، برو و پروفایل، پیام یا ایونت را در اپ گزارش کن. میزبانی رایگان است و هر عضو با ایمیل تأییدشده می‌تواند ایونت بسازد.',
        ],
      },
    ],
    related: [
      { href: '/cities/stockholm', label: 'ایونت‌های پیش رو در استکهلم' },
      { href: '/events', label: 'همهٔ ایونت‌های سوئد' },
      { href: '/guides/fika-planning', label: 'برنامه‌ریزی فیکا' },
      { href: '/guides/host-a-safe-meetup', label: 'چطور یک دورهمی امن بسازیم؟' },
      { href: '/guides/nowruz-events-sweden', label: 'ایونت‌های نوروز در سوئد' },
      { href: '/guides/yalda-events-sweden', label: 'ایونت‌های شب یلدا در سوئد' },
    ],
  },
};
