import type { Language } from '../i18n';
import type { GuideCopy } from './types';

export const guideCopy: Record<Language, GuideCopy> = {
  en: {
    metaTitle: 'Iranian events in Sweden: find your next meetup',
    metaDescription:
      'Find Iranian events in Sweden: concerts, fika, Nowruz and student meetups in Stockholm, Gothenburg, Malmö and Uppsala, plus how to host your own.',
    eyebrow: 'Guide · Events in Sweden',
    heading: 'Iranian events in Sweden: how to find a meetup near you',
    excerpt:
      'From Persian concerts and fika afternoons to Nowruz and student nights, Iranian events take place across Sweden. Here is how to find them by city, read a listing and host your own.',
    intro: [
      'Iranian life in Sweden is spread across the country: Stockholm and Gothenburg have large communities, Malmö and Uppsala have active student and culture scenes, and smaller cities host meetups whenever someone decides to plan one. The easiest way to meet people is often a public event with a clear time, place and purpose.',
      'This guide shows how to find Iranian events in Sweden on Tillsamanas, which cities and seasons have their own guides, and what to check before you go. It also explains how to host an event if your city has nothing on the calendar this week.',
    ],
    sections: [
      {
        id: 'events-across-sweden',
        title: 'What kinds of Iranian events happen in Sweden',
        paragraphs: [
          'Public events on Tillsamanas cover seven categories: Tillsamanas Exclusive, Party & Music, Culture & Art, Nightlife, Fika & Coffee, Sports & Outdoors, and Games & Mafia. Hosts publish everything from small fika afternoons and board-game nights to Persian concerts, poetry circles, football meetups and seasonal celebrations.',
          'Some events are run by the Tillsamanas team, while others are created by members. A host needs a confirmed email address, or an approved manual host review, before publishing. That keeps the calendar trustworthy and gives guests a real host name to check before they join.',
        ],
      },
      {
        id: 'find-events-by-city',
        title: 'Find events by city and read the listing',
        paragraphs: [
          'Open the events page and filter by city or category, or type a word such as concert, fika, Nowruz or football in the search field. Event cards show the date, city, category and price at a glance, so you can compare what is on without opening every listing.',
          'The city hubs for Stockholm, Gothenburg, Malmö and Uppsala collect upcoming public events in each place, and their city guides explain local transport, cafés and places to meet. If you travel from another town, open the event page first: it shows the public venue, the time in Swedish time, the price or free label, how to join and the host name.',
        ],
        bullets: [
          'Check the city filter and travel time before you RSVP to an event in another town.',
          'Read whether the event is open to everyone or needs host approval.',
          'Look at the host name and the public venue before your first visit.',
        ],
      },
      {
        id: 'seasonal-calendar',
        title: 'Follow the seasonal calendar',
        paragraphs: [
          'Some of the strongest weeks for Iranian events in Sweden follow the Persian calendar. Nowruz in March brings spring celebrations and picnics, Yalda in December brings poetry and long evenings, and Ramadan and Eid bring iftars and family gatherings. Our seasonal guides explain the dates and how hosts usually celebrate them.',
          'Concerts and culture nights run all year, and student cities add open mics, film evenings and language exchanges. If you want to meet Iranians in Sweden beyond one event, the guide on meeting people and the city hubs help you find a regular group rather than a single night out.',
        ],
      },
      {
        id: 'host-your-own',
        title: 'Host your own event or help a host',
        paragraphs: [
          'If the events page is quiet in your city, hosting is the fastest way to change that. Hosting is free; create an event, choose a public place and write the time in Swedish time, the language of the evening and what guests should bring. Pick the approval option if you want to approve each person who asks to join.',
          'For a first meetup, a busy café, library or park is easier than a private home. Tell guests to follow the community guidelines, update the event if the time or place changes, and cancel it if it cannot happen. Use the report and block tools if something feels wrong, and read our safe meetup guide before you host.',
        ],
      },
    ],
    related: [
      { href: '/events', label: 'All events in Sweden' },
      { href: '/events?city=Stockholm', label: 'Events in Stockholm' },
      { href: '/events?category=FIKA', label: 'Fika events in Sweden' },
      { href: '/cities/stockholm', label: 'Stockholm city hub' },
      { href: '/cities/goteborg', label: 'Gothenburg city hub' },
      { href: '/cities/malmo', label: 'Malmö city hub' },
      { href: '/cities/uppsala', label: 'Uppsala city hub' },
      { href: '/guides/nowruz-events-sweden', label: 'Nowruz events in Sweden' },
      { href: '/guides/yalda-events-sweden', label: 'Yalda events in Sweden' },
      { href: '/guides/ramadan-eid-events-sweden', label: 'Ramadan and Eid events in Sweden' },
      { href: '/guides/fika-planning', label: 'Fika planning guide' },
      { href: '/guides/meet-iranians-sweden', label: 'How to meet Iranians in Sweden' },
      { href: '/guides/host-a-safe-meetup', label: 'How to host a safe meetup' },
    ],
  },
  sv: {
    metaTitle: 'Iranska evenemang i Sverige: hitta nästa träff',
    metaDescription:
      'Hitta iranska evenemang i Sverige: konserter, fika, Nowruz och studentträffar i Stockholm, Göteborg, Malmö och Uppsala – och så ordnar du ett eget evenemang.',
    eyebrow: 'Guide · Evenemang i Sverige',
    heading: 'Iranska evenemang i Sverige: så hittar du en träff nära dig',
    excerpt:
      'Från persiska konserter och fika till Nowruz och studentkvällar: iranska evenemang ordnas i hela Sverige. Här är hur du hittar dem per stad, läser annonsen och ordnar ett eget evenemang.',
    intro: [
      'Iranskt liv finns över hela Sverige: Stockholm och Göteborg har stora gemenskaper, Malmö och Uppsala har aktiva student- och kulturscener, och mindre städer får träffar så snart någon bestämmer sig för att ordna en. Det enklaste sättet att träffa människor är ofta ett offentligt evenemang med tydlig tid, plats och syfte.',
      'Den här guiden visar hur du hittar iranska evenemang i Sverige på Tillsamanas, vilka städer och säsonger som har egna guider och vad du bör kontrollera innan du går. Den förklarar också hur du ordnar ett evenemang om din stad har en tom kalender den här veckan.',
    ],
    sections: [
      {
        id: 'events-across-sweden',
        title: 'Vilka iranska evenemang finns i Sverige',
        paragraphs: [
          'Offentliga evenemang på Tillsamanas täcker sju kategorier: Tillsamanas exclusive, Fest & Musik, Kultur & Konst, Nattliv, Fika & Kaffe, Sport & Natur och Spel & Maffia. Värdar publicerar allt från små fikaeftermiddagar och spelkvällar till persiska konserter, poesicirklar, fotbollsträffar och säsongsfiranden.',
          'En del evenemang drivs av Tillsamanas-teamet, medan andra skapas av medlemmar. En värd behöver en bekräftad e-postadress, eller en godkänd manuell värdgranskning, innan publicering. Det gör kalendern trovärdig och ger gästerna ett riktigt värdnamn att titta på innan de anmäler sig.',
        ],
      },
      {
        id: 'find-events-by-city',
        title: 'Hitta evenemang per stad och läs annonsen',
        paragraphs: [
          'Öppna evenemangssidan och filtrera på stad eller kategori, eller skriv ett ord som konsert, fika, Nowruz eller fotboll i sökfältet. Korten visar datum, stad, kategori och pris direkt, så att du kan jämföra vad som händer utan att öppna varje annons.',
          'Stadssidorna för Stockholm, Göteborg, Malmö och Uppsala samlar kommande offentliga evenemang på varje plats, och stadsguiderna förklarar lokaltrafik, kaféer och platser att träffas på. Om du reser från en annan stad, öppna annonsen först: den visar den offentliga platsen, tiden i svensk tid, priset eller gratis-etiketten, hur du deltar och värdens namn.',
        ],
        bullets: [
          'Kontrollera stadsfiltret och restiden innan du anmäler dig till ett evenemang i en annan stad.',
          'Läs om evenemanget är öppet för alla eller kräver värdens godkännande.',
          'Titta på värdens namn och den offentliga platsen innan ditt första besök.',
        ],
      },
      {
        id: 'seasonal-calendar',
        title: 'Följ säsongskalendern',
        paragraphs: [
          'Några av de starkaste veckorna för iranska evenemang i Sverige följer den persiska kalendern. Nowruz i mars ger vårfirande och picknickar, Yalda i december ger poesi och långa kvällar, och Ramadan och Eid ger iftar och familjesamlingar. Våra säsongsguider förklarar datumen och hur värdar brukar fira dem.',
          'Konserter och kulturaftnar pågår året runt, och studentstäder har även open mic, filmkvällar och språkutbyten. Om du vill träffa iranier i Sverige bortom ett enda evenemang hjälper guiden om att träffa människor och stadssidorna dig att hitta en återkommande grupp i stället för en enda kväll.',
        ],
      },
      {
        id: 'host-your-own',
        title: 'Ordna ett eget evenemang eller hjälp en värd',
        paragraphs: [
          'Om evenemangssidan är lugn i din stad är det snabbaste sättet att ändra det att ordna något själv. Det är gratis att arrangera; skapa ett evenemang, välj en offentlig plats och skriv tiden i svensk tid, kvällens språk och vad gästerna ska ta med. Välj godkännande om du vill godkänna varje person som vill vara med.',
          'För en första träff är ett livligt kafé, ett bibliotek eller en park enklare än ett privat hem. Be gästerna följa gemenskapsreglerna, uppdatera evenemanget om tid eller plats ändras och ställ in det om det inte kan bli av. Använd rapportering och blockering om något känns fel, och läs vår guide till en trygg träff innan du arrangerar.',
        ],
      },
    ],
    related: [
      { href: '/events', label: 'Alla evenemang i Sverige' },
      { href: '/events?city=Stockholm', label: 'Evenemang i Stockholm' },
      { href: '/events?category=FIKA', label: 'Fika-evenemang i Sverige' },
      { href: '/cities/stockholm', label: 'Stadssida för Stockholm' },
      { href: '/cities/goteborg', label: 'Stadssida för Göteborg' },
      { href: '/cities/malmo', label: 'Stadssida för Malmö' },
      { href: '/cities/uppsala', label: 'Stadssida för Uppsala' },
      { href: '/guides/nowruz-events-sweden', label: 'Nowruz-evenemang i Sverige' },
      { href: '/guides/yalda-events-sweden', label: 'Yalda-evenemang i Sverige' },
      { href: '/guides/ramadan-eid-events-sweden', label: 'Ramadan- och Eid-evenemang i Sverige' },
      { href: '/guides/fika-planning', label: 'Fikaplanering' },
      { href: '/guides/meet-iranians-sweden', label: 'Så träffar du iranier i Sverige' },
      { href: '/guides/host-a-safe-meetup', label: 'Så ordnar du en trygg träff' },
    ],
  },
  fa: {
    metaTitle: 'ایونت‌های ایرانیان در سوئد: دورهمی بعدی را پیدا کن',
    metaDescription:
      'ایونت‌های ایرانیان در سوئد را پیدا کن: کنسرت، فیکا، نوروز و دورهمی‌های دانشجویی در استکهلم، یوتبوری، مالمو و اوپسالا، همراه با راه میزبانی یک دورهمی.',
    eyebrow: 'راهنما · ایونت‌های سوئد',
    heading: 'ایونت‌های ایرانیان در سوئد: چطور یک دورهمی نزدیک خودت پیدا کنی',
    excerpt:
      'از کنسرت‌های فارسی و دورهمی‌های فیکا تا نوروز و شب‌های دانشجویی، ایونت‌های ایرانیان در سراسر سوئد برگزار می‌شوند. اینجا می‌بینی چطور آن را بر اساس شهر پیدا کنی، آگهی را بخوانی و خودت میزبان شوی.',
    intro: [
      'ایرانیان در سراسر سوئد زندگی می‌کنند: استکهلم و یوتبوری جامعه‌های بزرگی دارند، مالمو و اوپسالا صحنه‌های دانشجویی و فرهنگی فعالی دارند و در شهرهای کوچک‌تر هر وقت کسی تصمیم بگیرد، دورهمی برگزار می‌شود. ساده‌ترین راه دیدن آدم‌ها اغلب یک ایونت عمومی با زمان، مکان و هدف روشن است.',
      'این راهنما نشان می‌دهد چطور ایونت‌های ایرانیان در سوئد را در تیل‌ساماناس پیدا کنی، کدام شهرها و فصل‌ها راهنمای خودشان را دارند و پیش از رفتن چه چیزهایی را چک کنی. همچنین توضیح می‌دهد اگر این هفته تقویم شهرت خالی است، چطور خودت میزبان یک ایونت شوی.',
    ],
    sections: [
      {
        id: 'events-across-sweden',
        title: 'چه ایونت‌هایی برای ایرانیان در سوئد برگزار می‌شود',
        paragraphs: [
          'ایونت‌های عمومی تیل‌ساماناس هفت دسته دارند: ویژهٔ تیل‌ساماناس، پارتی و موسیقی، فرهنگ و هنر، شب‌نشینی، فیکا و کافه، ورزش و طبیعت و بازی و مافیا. میزبان‌ها از دورهمی‌های کوچک فیکا و شب‌های بازی تا کنسرت‌های فارسی، حلقه‌های شعر، دورهمی‌های فوتبال و جشن‌های فصلی منتشر می‌کنند.',
          'بعضی ایونت‌ها را خود تیم تیل‌ساماناس برگزار می‌کند و بعضی دیگر را اعضا می‌سازند. میزبان پیش از انتشار به ایمیل تأییدشده یا بازبینی دستی تأییدشدهٔ میزبانی نیاز دارد. این کار تقویم را قابل‌اعتماد نگه می‌دارد و به مهمان‌ها نام واقعی میزبان را برای بررسی پیش از پیوستن می‌دهد.',
        ],
      },
      {
        id: 'find-events-by-city',
        title: 'پیدا کردن ایونت بر اساس شهر و خواندن آگهی',
        paragraphs: [
          'صفحهٔ ایونت‌ها را باز کن و بر اساس شهر یا دسته‌بندی فیلتر بگذار، یا کلمه‌ای مثل کنسرت، فیکا، نوروز یا فوتبال را در جست‌وجو بنویس. کارت‌های ایونت تاریخ، شهر، دسته‌بندی و قیمت را یک‌نگاه نشان می‌دهند تا بدون باز کردن همهٔ آگهی‌ها برنامه‌ها را مقایسه کنی.',
          'صفحه‌های شهر استکهلم، یوتبوری، مالمو و اوپسالا ایونت‌های عمومی پیش‌روی هر شهر را جمع می‌کنند و راهنمای شهرها رفت‌وآمد محلی، کافه‌ها و جاهای دورهمی را توضیح می‌دهند. اگر از شهر دیگری می‌آیی، اول صفحهٔ ایونت را باز کن: مکان عمومی، ساعت به وقت سوئد، قیمت یا رایگان بودن، نحوهٔ پیوستن و نام میزبان در آن نوشته شده است.',
        ],
        bullets: [
          'پیش از ثبت‌نام در ایونت شهری دیگر، فیلتر شهر و زمان سفر را چک کن.',
          'بخوان که ایونت برای همه باز است یا تأیید میزبان می‌خواهد.',
          'پیش از اولین دیدار، نام میزبان و مکان عمومی را ببین.',
        ],
      },
      {
        id: 'seasonal-calendar',
        title: 'تقویم فصل‌ها را دنبال کن',
        paragraphs: [
          'پررونق‌ترین هفته‌ها برای ایونت‌های ایرانیان در سوئد اغلب از تقویم پارسی می‌آیند. نوروز در مارس جشن‌های بهاری و پیک‌نیک می‌آورد، یلدا در دسامبر شعر و شب‌های بلند، و رمضان و عید فطر افطار و دورهمی‌های خانوادگی. راهنماهای فصلی ما تاریخ‌ها و رسم میزبانی آن‌ها را توضیح می‌دهند.',
          'کنسرت‌ها و شب‌های فرهنگی تمام سال ادامه دارند و شهرهای دانشجویی شب‌های شعر، نمایش فیلم و تبادل زبان به آن اضافه می‌کنند. اگر می‌خواهی فراتر از یک ایونت، ایرانیان در سوئد را ببینی، راهنمای دیدن ایرانیان و صفحه‌های شهرها کمک می‌کنند به جای یک شب، یک گروه همیشگی پیدا کنی.',
        ],
      },
      {
        id: 'host-your-own',
        title: 'خودت میزبان شو یا به یک میزبان کمک کن',
        paragraphs: [
          'اگر صفحهٔ ایونت‌ها در شهرت خلوت است، سریع‌ترین راه تغییرش این است که خودت کاری ترتیب بدهی. میزبانی رایگان است؛ یک ایونت بساز، مکان عمومی انتخاب کن و ساعت به وقت سوئد، زبان برنامه و چیزهایی که مهمان‌ها باید بیاورند را بنویس. اگر می‌خواهی هر کسی که درخواست پیوستن می‌دهد را خودت تأیید کنی، حالت تأییدی را انتخاب کن.',
          'برای اولین دورهمی، یک کافهٔ شلوغ، کتابخانه یا پارک راحت‌تر از خانهٔ خصوصی است. از مهمان‌ها بخواه قواعد جامعه را رعایت کنند، اگر ساعت یا مکان عوض شد ایونت را به‌روز کن و اگر برگزار نمی‌شود لغوش کن. اگر حس ناخوشایندی داشتی از ابزارهای گزارش و بلاک استفاده کن و پیش از میزبانی راهنمای یک دورهمی امن را بخوان.',
        ],
      },
    ],
    related: [
      { href: '/events', label: 'همهٔ ایونت‌های سوئد' },
      { href: '/events?city=Stockholm', label: 'ایونت‌های استکهلم' },
      { href: '/events?category=FIKA', label: 'ایونت‌های فیکا در سوئد' },
      { href: '/cities/stockholm', label: 'صفحهٔ شهر استکهلم' },
      { href: '/cities/goteborg', label: 'صفحهٔ شهر یوتبوری' },
      { href: '/cities/malmo', label: 'صفحهٔ شهر مالمو' },
      { href: '/cities/uppsala', label: 'صفحهٔ شهر اوپسالا' },
      { href: '/guides/nowruz-events-sweden', label: 'ایونت‌های نوروز در سوئد' },
      { href: '/guides/yalda-events-sweden', label: 'ایونت‌های شب یلدا در سوئد' },
      { href: '/guides/ramadan-eid-events-sweden', label: 'ایونت‌های رمضان و عید فطر در سوئد' },
      { href: '/guides/fika-planning', label: 'برنامه‌ریزی فیکا' },
      { href: '/guides/meet-iranians-sweden', label: 'دیدن ایرانیان در سوئد' },
      { href: '/guides/host-a-safe-meetup', label: 'چطور یک دورهمی امن بسازیم؟' },
    ],
  },
};
