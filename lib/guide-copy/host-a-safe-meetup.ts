import type { Language } from '../i18n';
import type { GuideCopy } from './types';

export const guideCopy: Record<Language, GuideCopy> = {
  en: {
    metaTitle: 'How to host a safe meetup in Sweden',
    metaDescription:
      'How to host a safe meetup: choose a public place, write a clear event page, pick the right join policy and use the safety tools on Tillsamanas.',
    eyebrow: 'Guide · Hosting',
    heading: 'How to host a safe meetup in Sweden: a step-by-step guide',
    excerpt:
      'Hosting on Tillsamanas is free. A clear event page, the right join policy and a few safety habits are all you need to bring people together.',
    intro: [
      'Hosting a meetup is one of the best ways to build the community you want. It is also simpler than it looks: you do not need a venue or a budget to start a fika, a walk or a game night.',
      'On Tillsamanas, hosting is free, and any member with a confirmed email can create an event. This guide walks through the details that make a meetup clear, welcoming and safe.',
    ],
    sections: [
      {
        id: 'before-you-publish',
        title: 'Before you publish: account and details',
        paragraphs: [
          'Create an account and confirm your email address to unlock hosting. If you cannot confirm your email, request a manual host review from your profile; the safety team approves or rejects it and sends the result to your account and email.',
          'A good event page gives guests everything they need to decide:',
        ],
        bullets: [
          'Title and category: say clearly what you are hosting — fika, culture, party, nightlife, sports or games.',
          'Date and time: enter them in Swedish time (Stockholm) and check them twice.',
          'Place: choose the city from the list and write a public venue or neighbourhood. Private addresses are shown only to the host and approved guests.',
          'Description: explain the plan, the language (Persian, Swedish or English) and what a guest should bring or pay.',
          'Optional extras: price in SEK, capacity and a cover image.',
        ],
      },
      {
        id: 'join-policy',
        title: 'Choose the join policy and protect privacy',
        paragraphs: [
          'Tillsamanas offers three ways to join: open events accept guests directly, approval events wait for you to accept each request, and invite-only events are not listed publicly. For a first gathering or a meeting at home, approval is a good choice.',
          'Private details such as an exact address stay visible only to you and approved guests. For approval-based events you see the list of approved guests and can accept or reject join requests. If anything changes, edit the event and update the time, place or description right away.',
        ],
      },
      {
        id: 'safety-expectations',
        title: 'Set clear safety expectations',
        paragraphs: [
          'A safe meetup starts with a clear plan. For public events, choose a busy, public place for the first meeting and say so on the event page. Guests should also tell a friend where they are going and arrange their own transport.',
          'Ask everyone to follow the community guidelines: respect and consent, no harassment or unwanted messages, and no sharing of private information. As a host you are responsible for describing the event accurately, announcing a changed time or place immediately and telling guests if the event is cancelled.',
        ],
      },
      {
        id: 'on-the-day',
        title: 'On the day and after',
        paragraphs: [
          'Arrive early, check the approved guest list and welcome people by name. A small icebreaker helps: ask everyone to say how they found the event and which language they prefer.',
          'If something goes wrong, use the tools in the app. You can report a profile, message or event; reports go to the safety team, your identity is not shown to the person you report and you get a notification when the report is handled. You can also block a member, which stops messages in both directions and hides them from your nearby list, events and invitations. For an urgent safety issue, email safety@tillsamanas.se.',
        ],
      },
    ],
    related: [
      { href: '/auth/register', label: 'Create an account' },
      { href: '/events', label: 'See upcoming events' },
      { href: '/events?category=FIKA', label: 'Fika events in Sweden' },
      { href: '/guidelines', label: 'Read the community guidelines' },
      { href: '/about', label: 'How events are reviewed' },
      { href: '/contact', label: 'Contact the safety team' },
    ],
  },
  sv: {
    metaTitle: 'Så ordnar du en trygg träff i Sverige',
    metaDescription:
      'Så ordnar du en trygg träff: välj en offentlig plats, skriv en tydlig evenemangssida, välj rätt anmälningssätt och använd trygghetsverktygen på Tillsamanas.',
    eyebrow: 'Guide · Värdskap',
    heading: 'Så ordnar du en trygg träff i Sverige: en steg-för-steg-guide',
    excerpt:
      'Det är gratis att arrangera på Tillsamanas. En tydlig evenemangssida, rätt anmälningssätt och några trygga vanor är allt du behöver för att samla människor.',
    intro: [
      'Att arrangera en träff är ett av de bästa sätten att bygga den gemenskap du vill ha. Det är också enklare än det låter: du behöver ingen lokal och ingen budget för att starta en fika, en promenad eller en spelkväll.',
      'På Tillsamanas är det gratis att arrangera, och alla medlemmar med bekräftad e-post kan skapa ett evenemang. Den här guiden går igenom detaljerna som gör en träff tydlig, välkomnande och trygg.',
    ],
    sections: [
      {
        id: 'before-you-publish',
        title: 'Innan du publicerar: konto och detaljer',
        paragraphs: [
          'Skapa ett konto och bekräfta din e-postadress för att låsa upp värdskap. Om du inte kan bekräfta din e-post kan du begära manuell värdgranskning från din profil; säkerhetsteamet godkänner eller avslår och skickar resultatet till ditt konto och din e-post.',
          'En bra evenemangssida ger gästerna allt de behöver för att bestämma sig:',
        ],
        bullets: [
          'Titel och kategori: säg tydligt vad du arrangerar — fika, kultur, fest, nattliv, sport eller spel.',
          'Datum och tid: ange dem i svensk tid (Stockholm) och kontrollera dem två gånger.',
          'Plats: välj stad från listan och skriv en offentlig lokal eller stadsdel. Privata adresser visas bara för värden och godkända gäster.',
          'Beskrivning: förklara planen, språket (persiska, svenska eller engelska) och vad en gäst ska ta med eller betala.',
          'Valfritt: pris i SEK, max antal gäster och en omslagsbild.',
        ],
      },
      {
        id: 'join-policy',
        title: 'Välj anmälningssätt och skydda integriteten',
        paragraphs: [
          'Tillsamanas har tre sätt att delta: öppna evenemang tar emot gäster direkt, evenemang med godkännande väntar på att du godkänner varje förfrågan och endast inbjudna evenemang listas inte publikt. För en första träff eller ett möte hemma är godkännande ett bra val.',
          'Privata uppgifter som en exakt adress visas bara för dig och godkända gäster. För evenemang med godkännande ser du listan över godkända gäster och kan godkänna eller avslå förfrågningar. Om något ändras, redigera evenemanget och uppdatera tid, plats eller beskrivning direkt.',
        ],
      },
      {
        id: 'safety-expectations',
        title: 'Sätt tydliga trygghetsförväntningar',
        paragraphs: [
          'En trygg träff börjar med en tydlig plan. För offentliga evenemang, välj en befolkad, offentlig plats för första mötet och skriv det på evenemangssidan. Gästerna bör också berätta för en vän vart de ska och ordna sin egen transport.',
          'Be alla att följa gemenskapsreglerna: respekt och samtycke, inga trakasserier eller oönskade meddelanden och inget delande av privata uppgifter. Som värd ansvarar du för att beskriva evenemanget korrekt, meddela ändrad tid eller plats direkt och säga till gästerna om evenemanget ställs in.',
        ],
      },
      {
        id: 'on-the-day',
        title: 'På dagen och efteråt',
        paragraphs: [
          'Kom i tid, kontrollera listan över godkända gäster och hälsa folk vid namn. En liten isbrytare hjälper: be alla berätta hur de hittade evenemanget och vilket språk de föredrar.',
          'Om något går fel, använd verktygen i appen. Du kan anmäla en profil, ett meddelande eller ett evenemang; anmälningar går till säkerhetsteamet, din identitet visas inte för personen du anmäler och du får en avisering när anmälan har hanterats. Du kan också blockera en medlem, vilket stoppar meddelanden i båda riktningarna och döljer personen från din närlista, dina evenemang och inbjudningar. Vid en akut säkerhetsfråga, mejla safety@tillsamanas.se.',
        ],
      },
    ],
    related: [
      { href: '/auth/register', label: 'Skapa konto' },
      { href: '/events', label: 'Se kommande evenemang' },
      { href: '/events?category=FIKA', label: 'Fika-evenemang i Sverige' },
      { href: '/guidelines', label: 'Läs gemenskapsreglerna' },
      { href: '/about', label: 'Så granskas evenemang' },
      { href: '/contact', label: 'Kontakta säkerhetsteamet' },
    ],
  },
  fa: {
    metaTitle: 'چطور یک دورهمی امن بسازیم؟',
    metaDescription:
      'راهنمای میزبانی یک دورهمی امن: انتخاب مکان عمومی، نوشتن صفحهٔ روشن ایونت، انتخاب نحوهٔ پیوستن درست و آشنایی با ابزارهای ایمنی تیل‌ساماناس.',
    eyebrow: 'راهنما · میزبانی',
    heading: 'چطور یک دورهمی امن بسازیم؟ راهنمای گام‌به‌گام میزبانی',
    excerpt:
      'میزبانی در تیل‌ساماناس رایگان است. یک صفحهٔ روشن برای ایونت، انتخاب درست نحوهٔ پیوستن و چند عادت سادهٔ ایمنی، همهٔ چیزی است که برای جمع کردن آدم‌ها لازم داری.',
    intro: [
      'میزبانی یکی از بهترین راه‌ها برای ساختن جامعه‌ای است که دنبالش هستی. ساده‌تر از آن هم هست که فکر می‌کنی: برای شروع یک فیکا، پیاده‌روی یا شب بازی به مکان خاص یا بودجه نیاز نداری.',
      'در تیل‌ساماناس میزبانی رایگان است و هر عضو با ایمیل تأییدشده می‌تواند ایونت بسازد. این راهنما جزئیاتی را مرور می‌کند که یک دورهمی را روشن، گرم و امن می‌کند.',
    ],
    sections: [
      {
        id: 'before-you-publish',
        title: 'پیش از انتشار: حساب و جزئیات',
        paragraphs: [
          'حساب بساز و ایمیلت را تأیید کن تا میزبانی برایت باز شود. اگر نمی‌توانی ایمیلت را تأیید کنی، از پروفایل درخواست بازبینی دستی میزبانی بده؛ تیم ایمنی درخواست را تأیید یا رد می‌کند و نتیجه را در حساب و با ایمیل برایت می‌فرستد.',
          'یک صفحهٔ خوب برای ایونت همه‌چیز را در اختیار مهمان می‌گذارد تا تصمیم بگیرد:',
        ],
        bullets: [
          'عنوان و دسته‌بندی: روشن بگو چه چیزی برگزار می‌کنی — فیکا، فرهنگ و هنر، پارتی، شب‌نشینی، ورزش یا بازی.',
          'تاریخ و ساعت: به وقت سوئد (استکهلم) وارد کن و دو بار چک کن.',
          'مکان: شهر را از فهرست انتخاب کن و یک مکان عمومی یا محله بنویس. آدرس‌های خصوصی فقط به میزبان و مهمان‌های تأییدشده نشان داده می‌شود.',
          'توضیحات: برنامه، زبان (فارسی، سوئدی یا انگلیسی) و اینکه مهمان چه چیزی همراه بیاورد یا چه مبلغی بپردازد را توضیح بده.',
          'موارد اختیاری: قیمت به کرون سوئد، ظرفیت و یک تصویر کاور.',
        ],
      },
      {
        id: 'join-policy',
        title: 'نحوهٔ پیوستن را انتخاب کن و از حریم خصوصی محافظت کن',
        paragraphs: [
          'تیل‌ساماناس سه راه برای پیوستن دارد: ایونت‌های باز مهمان را مستقیم می‌پذیرند، ایونت‌های تأییدی منتظر می‌مانند تا هر درخواست را تأیید کنی و ایونت‌های فقط‌دعوتی در فهرست عمومی نمی‌آیند. برای اولین دورهمی یا دیدار در خانه، حالت تأییدی انتخاب خوبی است.',
          'جزئیات خصوصی مثل نشانی دقیق فقط به تو و مهمان‌های تأییدشده نشان داده می‌شود. در ایونت‌های تأییدی فهرست مهمان‌های تأییدشده را می‌بینی و می‌توانی درخواست‌های پیوستن را قبول یا رد کنی. اگر چیزی عوض شد، همان لحظه ایونت را ویرایش کن و زمان، مکان یا توضیحات را به‌روز کن.',
        ],
      },
      {
        id: 'safety-expectations',
        title: 'انتظارهای ایمنی را روشن کن',
        paragraphs: [
          'یک دورهمی امن با برنامهٔ روشن شروع می‌شود. برای ایونت‌های عمومی، اولین دیدار را در یک مکان عمومی و شلوغ بگذار و همین را در صفحهٔ ایونت بنویس. مهمان‌ها هم بهتر است به یک دوست بگویند کجا می‌روند و رفت‌وآمد خودشان را ترتیب بدهند.',
          'از همه بخواه قواعد جامعه را رعایت کنند: احترام و رضایت، بدون آزار یا پیام ناخواسته و بدون منتشر کردن اطلاعات خصوصی. به‌عنوان میزبان مسئولیتی: ایونت را درست توصیف کنی، تغییر زمان یا مکان را فوراً اطلاع بدهی و اگر ایونت لغو شد مهمان‌ها را خبر کنی.',
        ],
      },
      {
        id: 'on-the-day',
        title: 'روز برگزاری و بعد از آن',
        paragraphs: [
          'زودتر برس، فهرست مهمان‌های تأییدشده را چک کن و آدم‌ها را به اسم خوش‌آمد بگو. یک یخ‌شکن کوچک کمک می‌کند: از همه بخواه بگویند چطور ایونت را پیدا کرده‌اند و با چه زبانی راحت‌ترند.',
          'اگر چیزی درست پیش نرفت، از ابزارهای اپ استفاده کن. می‌توانی پروفایل، پیام یا ایونت را گزارش کنی؛ گزارش‌ها به تیم ایمنی می‌رسد، هویت تو به فرد گزارش‌شده نشان داده نمی‌شود و وقتی گزارش رسیدگی شد به تو اطلاع داده می‌شود. می‌توانی عضو را بلاک هم بکنی؛ بلاک پیام‌ها را در هر دو جهت متوقف می‌کند و فرد را از «نزدیک»، ایونت‌ها و دعوت‌هایت حذف می‌کند. برای موضوع فوری ایمنی به safety@tillsamanas.se ایمیل بزن.',
        ],
      },
    ],
    related: [
      { href: '/auth/register', label: 'ساخت حساب' },
      { href: '/events', label: 'دیدن ایونت‌های پیش رو' },
      { href: '/events?category=FIKA', label: 'ایونت‌های فیکا در سوئد' },
      { href: '/guidelines', label: 'خواندن قواعد جامعه' },
      { href: '/about', label: 'بازبینی ایونت‌ها' },
      { href: '/contact', label: 'تماس با تیم ایمنی' },
    ],
  },
};
