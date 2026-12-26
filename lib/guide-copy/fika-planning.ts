import type { Language } from '../i18n';
import type { GuideCopy } from './types';

export const guideCopy: Record<Language, GuideCopy> = {
  en: {
    metaTitle: 'Fika planning: how to plan a fika in Sweden',
    metaDescription:
      'How to plan a fika in Sweden: pick a café, set a time, invite one or two people and use Tillsamanas to meet Iranians near you.',
    eyebrow: 'Guide · Fika',
    heading: 'Fika planning: how to plan a relaxing fika in Sweden',
    excerpt:
      'Fika is Sweden’s coffee-and-cinnamon-bun break. Here is how to plan a simple one, invite the right people and meet Iranians in your city without stress.',
    intro: [
      'In Sweden, fika is more than a coffee break. It is a short pause with coffee or tea and something sweet, often a kanelbulle (cinnamon bun), and it is one of the easiest ways to turn a stranger into a friend.',
      'For Iranians in Sweden, a fika is a low-pressure first meetup: you can speak Persian, Swedish or English, stay for an hour and leave without awkwardness. This guide shows how to plan one and where to find people to share it with.',
    ],
    sections: [
      {
        id: 'what-is-fika',
        title: 'What fika is',
        paragraphs: [
          'Fika is a verb as well as a noun: you “fika” when you sit down with coffee, tea and a small bite. It does not need a restaurant, a reservation or a long evening. A café table, a park bench or a kitchen table at home all work.',
          'The Swedish cinnamon bun, kanelbulle, is the classic companion, but any pastry, fruit or sandwich is fine. The point is the pause and the conversation, not the menu.',
        ],
      },
      {
        id: 'plan-the-fika',
        title: 'Plan a simple fika in four steps',
        paragraphs: [
          'You do not need a big plan. Choose a public café or a park in your city, pick a time that is easy to reach, and invite one or two people. A small group makes it easier for everyone to talk.',
          'You can also create a Fika event on Tillsamanas. Hosting is free, and any member with a confirmed email can publish a gathering in the Fika category. Write the place, the time in Stockholm time and a short description so guests know what to expect.',
        ],
        bullets: [
          'Pick a public place and check how to get there by bus, tram or metro.',
          'Set a clear start and end time, for example one hour on a Saturday afternoon.',
          'Say what language you are comfortable in: Persian, Swedish, English or a mix.',
          'Confirm the plan in the app, and check the address one more time before you leave.',
        ],
      },
      {
        id: 'where-to-meet',
        title: 'Where to meet',
        paragraphs: [
          'For a first fika, choose a busy café or a public place in the centre. In Stockholm, cafés around Södermalm and Odenplan are good starting points; in Göteborg, Malmö and Uppsala there are plenty of central cafés and parks too. Our city guides list local ideas for getting around and where to sit down.',
          'A public place is not only safer, it also gives you something to talk about. Order a coffee, share a cinnamon bun and let the conversation go where it goes.',
        ],
      },
      {
        id: 'stay-safe',
        title: 'Keep it safe and comfortable',
        paragraphs: [
          'Tell a friend where you are going and plan your own transport home. If someone makes you feel uncomfortable, you can leave at any point. On Tillsamanas, chat opens only after an invite is accepted, so nobody can send you messages before you agree.',
          'If something goes wrong, report the profile, message or event in the app. The safety team reviews reports and does not show your identity to the person you report. You can also block a member, which stops messages in both directions.',
        ],
      },
    ],
    related: [
      { href: '/events', label: 'See upcoming events' },
      { href: '/guides/host-a-safe-meetup', label: 'How to host a safe meetup' },
      { href: '/guidelines', label: 'Read the community guidelines' },
    ],
  },
  sv: {
    metaTitle: 'Fikaplanering: så planerar du en fika',
    metaDescription:
      'Så planerar du en fika i Sverige: välj ett kafé, sätt en tid, bjud in en eller två personer och träffa iranier nära dig på Tillsamanas.',
    eyebrow: 'Guide · Fika',
    heading: 'Fikaplanering: så planerar du en lugn fika i Sverige',
    excerpt:
      'Fika är Sveriges paus med kaffe och kanelbulle. Här är en enkel plan för att bjuda in rätt personer och träffa iranier i din stad utan stress.',
    intro: [
      'I Sverige är fika mer än en kaffepaus. Det är en kort stund med kaffe eller te och något sött, ofta en kanelbulle, och ett av de enklaste sätten att förvandla en främling till en vän.',
      'För iranier i Sverige är en fika en träff med låg tröskel: du kan prata persiska, svenska eller engelska, stanna en timme och gå utan att det blir pinsamt. Den här guiden visar hur du planerar en och var du hittar personer att dela den med.',
    ],
    sections: [
      {
        id: 'what-is-fika',
        title: 'Vad fika är',
        paragraphs: [
          'Fika är både ett verb och ett substantiv: du fikar när du sätter dig ner med kaffe, te och något litet att äta. Det behövs ingen restaurang, ingen bokning och ingen lång kväll. Ett kafébord, en parkbänk eller ett köksbord hemma fungerar lika bra.',
          'Kanelbullen är den klassiska följeslagaren, men vilket bakverk, vilken frukt eller vilken smörgås som helst går bra. Poängen är pausen och samtalet, inte menyn.',
        ],
      },
      {
        id: 'plan-the-fika',
        title: 'Planera en enkel fika i fyra steg',
        paragraphs: [
          'Du behöver ingen stor plan. Välj ett offentligt kafé eller en park i din stad, välj en tid som är lätt att nå och bjud in en eller två personer. En liten grupp gör det lättare för alla att prata.',
          'Du kan också skapa ett Fika-evenemang på Tillsamanas. Det är gratis att arrangera, och alla medlemmar med bekräftad e-post kan publicera en träff i kategorin Fika. Skriv plats, tid i svensk tid och en kort beskrivning så att gästerna vet vad de kan förvänta sig.',
        ],
        bullets: [
          'Välj en offentlig plats och kolla hur du tar dig dit med buss, spårvagn eller tunnelbana.',
          'Sätt en tydlig start- och sluttid, till exempel en timme en lördagseftermiddag.',
          'Berätta vilket språk du är bekväm med: persiska, svenska, engelska eller en blandning.',
          'Bekräfta planen i appen och kontrollera adressen en gång till innan du går.',
        ],
      },
      {
        id: 'where-to-meet',
        title: 'Var ni kan ses',
        paragraphs: [
          'För en första fika, välj ett livligt kafé eller en offentlig plats i centrum. I Stockholm är kaféerna på Södermalm och kring Odenplan bra startpunkter; i Göteborg, Malmö och Uppsala finns det gott om centrala kaféer och parker. Våra stadsguider ger lokala tips om att ta sig fram och var man kan sitta ner.',
          'En offentlig plats är inte bara tryggare, den ger också något att prata om. Beställ en kaffe, dela en kanelbulle och låt samtalet ta vägen dit det vill.',
        ],
      },
      {
        id: 'stay-safe',
        title: 'Håll det tryggt och bekvämt',
        paragraphs: [
          'Berätta för en vän vart du ska och ordna din egen resa hem. Om någon får dig att känna dig obekväm kan du gå när som helst. På Tillsamanas öppnas chatten först när en inbjudan har accepterats, så ingen kan skicka meddelanden till dig innan du säger ja.',
          'Om något går fel kan du anmäla profilen, meddelandet eller evenemanget i appen. Säkerhetsteamet granskar anmälningar och visar inte din identitet för personen du anmäler. Du kan också blockera en medlem, vilket stoppar meddelanden i båda riktningarna.',
        ],
      },
    ],
    related: [
      { href: '/events', label: 'Se kommande evenemang' },
      { href: '/guides/host-a-safe-meetup', label: 'Så ordnar du en trygg träff' },
      { href: '/guidelines', label: 'Läs gemenskapsreglerna' },
    ],
  },
  fa: {
    metaTitle: 'برنامه‌ریزی فیکا در سوئد',
    metaDescription:
      'راهنمای برنامه‌ریزی فیکا در سوئد: انتخاب کافه، تعیین زمان، دعوت از یک یا دو نفر و آشنایی با ایرانیان نزدیک در تیل‌ساماناس.',
    eyebrow: 'راهنما · فیکا',
    heading: 'برنامه‌ریزی فیکا در سوئد؛ یک دورهمی ساده و آرام',
    excerpt:
      'فیکا یعنی یک وقفهٔ کوتاه با قهوه و شیرینی، معمولاً با دارچین‌بول. اینجا می‌خوانی چطور یک فیکای ساده برنامه‌ریزی کنی و بدون استرس با ایرانیان شهرت آشنا شوی.',
    intro: [
      'در سوئد فیکا فقط یک وقفهٔ قهوه نیست. فیکا یعنی چند دقیقه یا یک ساعت کنار هم نشستن، قهوه یا چای و یک چیز شیرین خوردن و گپ زدن؛ معمولاً با دارچین‌بول. همین کار ساده یکی از راحت‌ترین راه‌ها برای تبدیل یک غریبه به یک دوست است.',
      'برای ایرانیان مقیم سوئد، فیکا یک اولین دیدار کم‌فشار است: می‌توانی فارسی، سوئدی یا انگلیسی حرف بزنی، یک ساعت بمانی و راحت خداحافظی کنی. این راهنما نشان می‌دهد چطور یک فیکا ترتیب بدهی و آدم‌هایش را پیدا کنی.',
    ],
    sections: [
      {
        id: 'what-is-fika',
        title: 'فیکا چیست؟',
        paragraphs: [
          'فیکا هم فعل است هم اسم: وقتی با قهوه، چای و یک خوراکی کوچک می‌نشینی، داری «فیکا» می‌کنی. برای فیکا به رستوران، رزرو یا یک شب طولانی نیاز نداری. یک میز کافه، نیمکت پارک یا میز آشپزخانهٔ خانه هم کافی است.',
          'دارچین‌بول (Kanelbulle) همراه کلاسیک فیکاست، اما هر شیرینی، میوه یا ساندویچ ساده‌ای هم خوب است. مهم خودِ وقفه و گفت‌وگوست، نه فهرست غذا.',
        ],
      },
      {
        id: 'plan-the-fika',
        title: 'برنامه‌ریزی یک فیکای ساده در چهار قدم',
        paragraphs: [
          'به برنامهٔ پیچیده نیازی نداری. یک کافهٔ عمومی یا پارک در شهرت انتخاب کن، زمانی را انتخاب کن که رفتن به آن راحت باشد و یک یا دو نفر را دعوت کن. گروه کوچک‌تر حرف زدن را برای همه راحت‌تر می‌کند.',
          'می‌توانی یک ایونت فیکا در تیل‌ساماناس هم بسازی. میزبانی رایگان است و هر عضو با ایمیل تأییدشده می‌تواند در دستهٔ «فیکا و کافه» دورهمی ثبت کند. مکان، ساعت به وقت استکهلم و یک توضیح کوتاه بنویس تا مهمان‌ها بدانند چه انتظاری داشته باشند.',
        ],
        bullets: [
          'یک مکان عمومی انتخاب کن و راه رسیدن با اتوبوس، تراموا یا مترو را بررسی کن.',
          'زمان شروع و پایان را روشن بگو؛ مثلاً یک ساعت بعدازظهر شنبه.',
          'بگو با چه زبانی راحت‌تری: فارسی، سوئدی، انگلیسی یا ترکیبی از همه.',
          'برنامه را در اپ تأیید کن و پیش از رفتن نشانی را یک بار دیگر چک کن.',
        ],
      },
      {
        id: 'where-to-meet',
        title: 'کجا همدیگر را ببینیم؟',
        paragraphs: [
          'برای اولین فیکا، یک کافهٔ شلوغ یا مکان عمومی در مرکز شهر را انتخاب کن. در استکهلم کافه‌های سودرمالم و حوالی Odenplan شروع‌های خوبی‌اند؛ در یوتبوری، مالمو و اوپسالا هم کافه‌ها و پارک‌های مرکزی کم نیستند. راهنمای شهرهای ما ایده‌های محلی برای جابه‌جایی و نشستن دارد.',
          'مکان عمومی فقط امن‌تر نیست؛ سوژهٔ گفت‌وگو هم می‌دهد. یک قهوه سفارش بده، یک دارچین‌بول شریک شو و بگذار گفت‌وگو خودش راه بیفتد.',
        ],
      },
      {
        id: 'stay-safe',
        title: 'ایمن و راحت بمان',
        paragraphs: [
          'به یک دوست بگو کجا می‌روی و رفت‌وآمد برگشتت را خودت ترتیب بده. اگر کسی حس ناخوشایندی به تو داد، هر لحظه می‌توانی بروی. در تیل‌ساماناس چت فقط بعد از پذیرش دعوت باز می‌شود، پس کسی نمی‌تواند پیش از موافقت تو پیام بفرستد.',
          'اگر چیزی درست پیش نرفت، پروفایل، پیام یا ایونت را در اپ گزارش کن. تیم ایمنی گزارش‌ها را بررسی می‌کند و هویت تو را به فرد گزارش‌شده نشان نمی‌دهد. می‌توانی عضو را بلاک هم بکنی؛ با بلاک، پیام‌ها در هر دو جهت متوقف می‌شوند.',
        ],
      },
    ],
    related: [
      { href: '/events', label: 'دیدن ایونت‌های پیش رو' },
      { href: '/guides/host-a-safe-meetup', label: 'چطور یک دورهمی امن بسازیم؟' },
      { href: '/guidelines', label: 'خواندن قواعد جامعه' },
    ],
  },
};
