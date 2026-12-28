import type { SwedishCity } from './cities';
import type { GuideInlineLink } from './guideLinks';
import type { GuideSlug } from './guides';
import type { EventCategory } from './i18n';

/**
 * Long-form landing copy for the two prefixed languages (`/en`, `/sv`).
 *
 * The Persian landing (`HomeClient`) carries its own about / how / categories /
 * cities / safety / hosting / FAQ sections and keeps its copy in
 * `lib/persianLandingContent.ts`. The prefixed landings share `LandingClient`,
 * so their copy lives here, one complete object per language: the footer links
 * to `/#how` and `/#faq` in every language (About is its own page), and those
 * anchors have to exist.
 *
 * Keep every claim factual to the product: category titles come from
 * `EVENT_CATEGORIES` through `categoryLabel`, the city chips are typed against
 * `SWEDISH_CITIES`, guide links use real `GUIDE_SLUGS`, and the safety and
 * hosting steps describe what the app actually does. No invented numbers,
 * prices or awards. Persian-only copy stays in `HomeClient`.
 */

/** The “What is Tillsamanas?” text; each link phrase is matched once across the topics. */
export interface LandingHowCopy {
  titleLead: string;
  titleAccent: string;
  lead: string;
  topics: { title: string; body: string }[];
  links: GuideInlineLink[];
}

export interface LandingCategoryCard {
  /** Category id; the visible title is `categoryLabel(category, lang)`. */
  category: EventCategory;
  body: string;
}

export interface LandingSafetyCard {
  title: string;
  body: string;
}

export interface LandingGuideLink {
  slug: GuideSlug;
  label: string;
}

export interface LandingStep {
  number: string;
  title: string;
  body: string;
}

export interface LandingFaqItem {
  q: string;
  a: string;
}

export interface LandingSafetyCopy {
  titleLead: string;
  titleAccent: string;
  intro: string;
  cards: readonly LandingSafetyCard[];
  noteTitle: string;
  noteLead: string;
  guidelines: string;
  noteMid: string;
  privacy: string;
  noteEnd: string;
  guideLead: string;
  guideLabel: string;
  guideEnd: string;
  guideSlug: GuideSlug;
}

export interface LandingHostingCopy {
  titleLead: string;
  titleAccent: string;
  intro: string;
  cta: string;
  link: string;
  steps: readonly LandingStep[];
}

export interface LandingFaqCopy {
  title: string;
  items: readonly LandingFaqItem[];
}

export interface LandingSections {
  about: {
    /** Text before the highlighted brand-coloured span. */
    titleLead: string;
    titleAccent: string;
    paragraphs: string[];
    imageAlt: string;
  };
  how: LandingHowCopy;
  categories: {
    titleLead: string;
    titleAccent: string;
    intro: string;
    link: string;
    linkTail?: string;
    items: LandingCategoryCard[];
  };
  cities: {
    titleLead: string;
    titleAccent: string;
    paragraphs: string[];
    chipsTitle: string;
    /** City names from the controlled list; hub cities link to their page. */
    chips: SwedishCity[];
    link: string;
    linkTail?: string;
    guidesTitle: string;
    guides: LandingGuideLink[];
    allGuidesLabel: string;
  };
  safety: LandingSafetyCopy;
  hosting: LandingHostingCopy;
  faq: LandingFaqCopy;
}

export const LANDING_SECTIONS: Record<'en' | 'sv', LandingSections> = {
  en: {
    about: {
      titleLead: 'People are ',
      titleAccent: 'closer than you think',
      paragraphs: [
        'Finding people who get you should not be this hard. People who know what a warm Iranian gathering sounds like on a dark Stockholm evening — who share the same memories and group chats, and to whom you never have to explain yourself.',
        'That is all Tillsamanas is. See who is nearby, invite them to a real event or suggest a plan, and the conversation opens once they accept.',
      ],
      imageAlt: 'DJ at a Tillsamanas gathering in Sweden',
    },
    how: {
      titleLead: 'What is ',
      titleAccent: 'Tillsamanas?',
      lead: 'Tillsamanas is a community and events platform for Iranians in Sweden. The name comes from the Swedish word “tillsammans”, which means “together”, and that is the whole idea: less scrolling, more meeting in person.',
      topics: [
        {
          title: 'Who is Tillsamanas for?',
          body: 'For anyone who wants to meet Iranians in Sweden, whether you have just moved here, came to study or have lived here for years. You will find Iranian events in Stockholm, Gothenburg, Malmö, Uppsala and other Swedish cities: a relaxed fika, a poetry night, a concert, a walk, a games night or a Nowruz or Yalda celebration.',
        },
        {
          title: 'How does it work?',
          body: 'Create a free account, look through upcoming events by city or category and join the ones you like. You can also see members nearby and invite someone to an event or suggest a plan. The chat opens only once they accept, so nobody gets messages they did not ask for.',
        },
        {
          title: 'Can I host my own gathering?',
          body: 'Yes, and hosting is free. Any member with a verified email can create an event and decide whether it is open to everyone, needs approval or is invite-only. The exact address is shown only to the host and approved guests.',
        },
        {
          title: 'Which languages does it support?',
          body: 'Tillsamanas works fully in Persian, Swedish and English, and prices are shown in Swedish krona (SEK). Swedish partners and friends who do not speak Persian can find their way around too.',
        },
      ],
      links: [
        { phrase: 'meet Iranians in Sweden', href: '/guides/meet-iranians-sweden' },
        { phrase: 'Stockholm', href: '/cities/stockholm' },
        { phrase: 'Gothenburg', href: '/cities/goteborg' },
        { phrase: 'Malmö', href: '/cities/malmo' },
        { phrase: 'Uppsala', href: '/cities/uppsala' },
        { phrase: 'upcoming events', href: '/events' },
        { phrase: 'hosting is free', href: '/guides/host-a-safe-meetup' },
      ],
    },
    categories: {
      titleLead: 'Every taste has ',
      titleAccent: 'a gathering',
      intro:
        'Tillsamanas events are sorted into seven clear categories so you can find what you are looking for faster. On the events page you can view the list by category or city.',
      link: 'View all',
      linkTail: 'events',
      items: [
        {
          category: 'EXCLUSIVE',
          body: 'Gatherings hosted by the Tillsamanas team — an easy way to try your first event and meet the community.',
        },
        {
          category: 'PARTY',
          body: 'Parties, music and dancing — nights to come together and celebrate.',
        },
        {
          category: 'CULTURE',
          body: 'Poetry nights, traditional music, theatre and art workshops — a place for Iranian literature and art.',
        },
        {
          category: 'NIGHTLIFE',
          body: 'After-work plans, café nights and evening meetups around the city.',
        },
        {
          category: 'FIKA',
          body: 'Coffee, pastries and friendly conversation — the simplest reason for a new meeting.',
        },
        {
          category: 'SPORTS',
          body: 'Walks, running, football and trips into nature around the city.',
        },
        {
          category: 'GAMES',
          body: 'Mafia nights, board games and group games — for people who like a little competition and a lot of laughter.',
        },
      ],
    },
    cities: {
      titleLead: 'From Stockholm to ',
      titleAccent: 'Lund and Umeå',
      paragraphs: [
        'Tillsamanas is not only for the capital. Iranian gatherings in Sweden happen in Stockholm, Göteborg, Malmö, Uppsala, Västerås, Örebro, Linköping, Helsingborg, Lund, Umeå and other cities.',
        'When you create an event, you pick the event city from the Swedish city list so it shows in that city’s list. On the events page you can also filter by city.',
        'If you live in a city with no gatherings yet, be the first to create a fika or a walk there.',
      ],
      chipsTitle: 'Cities covered',
      chips: [
        'Stockholm',
        'Göteborg',
        'Malmö',
        'Uppsala',
        'Västerås',
        'Örebro',
        'Linköping',
        'Helsingborg',
        'Lund',
        'Umeå',
        'Jönköping',
        'Norrköping',
      ],
      link: 'View all',
      linkTail: 'events',
      guidesTitle: 'Guides',
      guides: [
        { slug: 'fika-planning', label: 'Fika planning' },
        { slug: 'iranian-events-stockholm', label: 'Iranian events in Stockholm this weekend' },
        { slug: 'iranian-events-goteborg', label: 'Iranian events in Gothenburg' },
        { slug: 'iranian-events-malmo', label: 'Iranian events in Malmö' },
        { slug: 'iranian-events-uppsala', label: 'Iranian events in Uppsala' },
        { slug: 'nowruz-events-sweden', label: 'Nowruz events in Sweden: 2027 dates' },
        { slug: 'yalda-events-sweden', label: 'Yalda events in Sweden: dates and meetups' },
        { slug: 'ramadan-eid-events-sweden', label: 'Ramadan and Eid events in Sweden: 2027 dates' },
        { slug: 'iranian-concerts-culture-nights-sweden', label: 'Iranian concerts and culture nights in Sweden' },
        { slug: 'student-life-sweden', label: 'Student life in Sweden' },
        { slug: 'host-a-safe-meetup', label: 'How to host a safe meetup' },
        { slug: 'iranian-events-sweden', label: 'Iranian events in Sweden' },
        { slug: 'meet-iranians-sweden', label: 'Meet Iranians in Sweden' },
      ],
      allGuidesLabel: 'All guides',
    },
    safety: {
      titleLead: 'Real meetups, with ',
      titleAccent: 'clear boundaries',
      intro:
        'Tillsamanas is built for meeting in person, so safety and privacy are part of the base, not an extra layer.',
      cards: [
        {
          title: 'Gated chat',
          body: 'A conversation opens only after the other person accepts your invite or plan. Until they agree, no messages are sent.',
        },
        {
          title: 'Report and block',
          body: 'You can report any profile, message or event; the safety team reviews reports. Blocking a member stops messages in both directions and removes them from Nearby, your events and your invites.',
        },
        {
          title: 'Private mode',
          body: 'When you turn on private mode in your profile, your profile and location stay hidden from the Nearby radar.',
        },
        {
          title: 'Verified email',
          body: 'The “verified” badge appears after you click the link in your email and is required to host an event. If you cannot access your email, request a manual review from your profile.',
        },
      ],
      noteTitle: 'Your first meetup',
      noteLead:
        'For your first meetup, choose a busy public place, tell a friend where you are and arrange your own transport. Read the full ',
      guidelines: 'community guidelines',
      noteMid: ' and ',
      privacy: 'privacy policy',
      noteEnd: '.',
      guideLead: 'Planning to host? Read the ',
      guideLabel: 'guide to hosting a safe meetup',
      guideEnd: '.',
      guideSlug: 'host-a-safe-meetup',
    },
    hosting: {
      titleLead: 'Create your own event ',
      titleAccent: 'in a few minutes',
      intro:
        'Hosting is free. Any member with a verified email can create a gathering, a fika, a walk or a celebration and invite interested people.',
      cta: 'Create an account and start hosting',
      link: 'View active events',
      steps: [
        {
          number: '1',
          title: 'Account and email',
          body: 'Sign in and verify your email. If you cannot access your email, request a manual review from your profile.',
        },
        {
          number: '2',
          title: 'Event details',
          body: 'Enter the title, category, city, date and time (Stockholm time), neighbourhood or public place and a description. You can also add a price in Swedish krona (SEK), an optional capacity and an image link.',
        },
        {
          number: '3',
          title: 'How to join',
          body: 'Choose whether the event is open, needs your approval, or is invite-only. The exact address and private details are shown only to the host and approved guests.',
        },
        {
          number: '4',
          title: 'Manage guests',
          body: 'You approve or decline requests to join events that need host approval, see the list of approved guests, and edit the event whenever you need.',
        },
      ],
    },
    faq: {
      title: 'Frequently asked questions',
      items: [
        {
          q: 'How do I connect with new people?',
          a: 'Browse members near you in the Nearby section, then invite them to an event or suggest a friendly plan such as a fika. Chat opens once they accept.',
        },
        {
          q: 'Is hosting an event on Tillsamanas free?',
          a: 'Yes. Any member can create a gathering, a fika, a walk or a celebration in under a minute and invite people who are interested.',
        },
        {
          q: 'How is my privacy protected?',
          a: 'You can turn on private mode in your profile at any time to hide your profile and location from the nearby radar.',
        },
      ],
    },
  },
  sv: {
    about: {
      titleLead: 'Människor är ',
      titleAccent: 'närmare än du tror',
      paragraphs: [
        'Det ska inte behöva vara så svårt att hitta människor som förstår dig. Människor som vet hur en varm iransk träff låter en mörk kväll i Stockholm — som delar samma minnen och samma gruppchattar, och som du aldrig behöver förklara något för.',
        'Det är hela Tillsamanas. Du ser vem som är i närheten, bjuder in till ett riktigt evenemang eller föreslår en plan, och samtalet öppnas när personen tackar ja.',
      ],
      imageAlt: 'DJ på en Tillsamanas-träff i Sverige',
    },
    how: {
      titleLead: 'Vad är ',
      titleAccent: 'Tillsamanas?',
      lead: 'Tillsamanas är en gemenskaps- och evenemangsplattform för iranier i Sverige. Namnet kommer från ordet ”tillsammans”, och det är hela idén: mindre skrollande och fler träffar på riktigt.',
      topics: [
        {
          title: 'Vem är Tillsamanas till för?',
          body: 'För dig som vill träffa iranier i Sverige, oavsett om du är nyinflyttad, studerar här eller har bott här i många år. Här hittar du iranska evenemang i Stockholm, Göteborg, Malmö, Uppsala och andra svenska städer: en lugn fika, en poesikväll, en konsert, en promenad, en spelkväll eller ett firande av nowruz eller yalda.',
        },
        {
          title: 'Hur fungerar det?',
          body: 'Skapa ett gratis konto, bläddra bland kommande evenemang efter stad eller kategori och häng med på dem du gillar. Du kan också se medlemmar i närheten och bjuda in någon till ett evenemang eller föreslå en plan. Chatten öppnas först när personen tackar ja, så ingen får meddelanden de inte har bett om.',
        },
        {
          title: 'Kan jag ordna en egen träff?',
          body: 'Ja, och det är gratis att arrangera. Alla medlemmar med bekräftad e-post kan skapa ett evenemang och välja om det ska vara öppet för alla, kräva godkännande eller bara vara för inbjudna. Den exakta adressen visas bara för värden och godkända gäster.',
        },
        {
          title: 'Vilka språk finns?',
          body: 'Hela Tillsamanas finns på persiska, svenska och engelska, och priserna visas i svenska kronor (SEK). Då hittar även svenska vänner och partner som inte talar persiska rätt.',
        },
      ],
      links: [
        { phrase: 'träffa iranier i Sverige', href: '/guides/meet-iranians-sweden' },
        { phrase: 'Stockholm', href: '/cities/stockholm' },
        { phrase: 'Göteborg', href: '/cities/goteborg' },
        { phrase: 'Malmö', href: '/cities/malmo' },
        { phrase: 'Uppsala', href: '/cities/uppsala' },
        { phrase: 'kommande evenemang', href: '/events' },
        { phrase: 'gratis att arrangera', href: '/guides/host-a-safe-meetup' },
      ],
    },
    categories: {
      titleLead: 'Varje smak har ',
      titleAccent: 'en träff',
      intro:
        'Tillsamanas evenemang är indelade i sju tydliga kategorier så att du snabbare hittar det du letar efter. På evenemangssidan kan du se listan efter kategori eller stad.',
      link: 'Visa alla',
      linkTail: 'evenemang',
      items: [
        {
          category: 'EXCLUSIVE',
          body: 'Träffar som Tillsamanas-teamet arrangerar — ett enkelt sätt att prova sitt första evenemang och lära känna gemenskapen.',
        },
        {
          category: 'PARTY',
          body: 'Fester, musik och dans — kvällar för att samlas och fira.',
        },
        {
          category: 'CULTURE',
          body: 'Poesikvällar, traditionell musik, teater och konstworkshops — en plats för iransk litteratur och konst.',
        },
        {
          category: 'NIGHTLIFE',
          body: 'Aktiviteter efter jobbet, kafékvällar och kvällsträffar i staden.',
        },
        {
          category: 'FIKA',
          body: 'Kaffe, bakverk och enkelt samtal — det enklaste skälet till ett nytt möte.',
        },
        {
          category: 'SPORTS',
          body: 'Promenader, löpning, fotboll och utflykter i naturen runt staden.',
        },
        {
          category: 'GAMES',
          body: 'Maffiakvällar, brädspel och gruppspel — för dig som gillar lite tävling och mycket skratt.',
        },
      ],
    },
    cities: {
      titleLead: 'Från Stockholm till ',
      titleAccent: 'Lund och Umeå',
      paragraphs: [
        'Tillsamanas är inte bara för huvudstaden. Iranska träffar i Sverige ordnas i Stockholm, Göteborg, Malmö, Uppsala, Västerås, Örebro, Linköping, Helsingborg, Lund, Umeå och andra städer.',
        'När du skapar ett evenemang väljer du evenemangets stad i listan över svenska städer så att det syns i stadens lista. På evenemangssidan kan du också filtrera efter stad.',
        'Om du bor i en stad som ännu inte har några träffar kan du bli den första som skapar en fika eller en promenad där.',
      ],
      chipsTitle: 'Städer i listan',
      chips: [
        'Stockholm',
        'Göteborg',
        'Malmö',
        'Uppsala',
        'Västerås',
        'Örebro',
        'Linköping',
        'Helsingborg',
        'Lund',
        'Umeå',
        'Jönköping',
        'Norrköping',
      ],
      link: 'Visa alla',
      linkTail: 'evenemang',
      guidesTitle: 'Guider',
      guides: [
        { slug: 'fika-planning', label: 'Fikaplanering' },
        { slug: 'iranian-events-stockholm', label: 'Iranska evenemang i Stockholm i helgen' },
        { slug: 'iranian-events-goteborg', label: 'Iranska evenemang i Göteborg' },
        { slug: 'iranian-events-malmo', label: 'Iranska evenemang i Malmö' },
        { slug: 'iranian-events-uppsala', label: 'Iranska evenemang i Uppsala' },
        { slug: 'nowruz-events-sweden', label: 'Nowruz-evenemang i Sverige 2027' },
        { slug: 'yalda-events-sweden', label: 'Yalda-evenemang i Sverige' },
        { slug: 'ramadan-eid-events-sweden', label: 'Ramadan- och Eid-evenemang i Sverige 2027' },
        { slug: 'iranian-concerts-culture-nights-sweden', label: 'Persiska konserter och kulturkvällar i Sverige' },
        { slug: 'student-life-sweden', label: 'Studentliv i Sverige' },
        { slug: 'host-a-safe-meetup', label: 'Så ordnar du en trygg träff' },
        { slug: 'iranian-events-sweden', label: 'Iranska evenemang i Sverige' },
        { slug: 'meet-iranians-sweden', label: 'Träffa iranier i Sverige' },
      ],
      allGuidesLabel: 'Alla guider',
    },
    safety: {
      titleLead: 'Riktiga träffar, med ',
      titleAccent: 'tydliga gränser',
      intro:
        'Tillsamanas är byggt för att träffas på riktigt, så trygghet och integritet finns i grunden och är inte ett tillägg.',
      cards: [
        {
          title: 'Chatt med samtycke',
          body: 'Ett samtal öppnas först när den andra personen tackar ja till din inbjudan eller plan. Tills dess skickas inga meddelanden.',
        },
        {
          title: 'Anmäl och blockera',
          body: 'Du kan anmäla vilken profil, vilket meddelande eller vilket evenemang som helst; säkerhetsteamet granskar anmälningarna. Blockerar du en medlem stoppas meddelanden i båda riktningarna och medlemmen tas bort från Nära dig, dina evenemang och dina inbjudningar.',
        },
        {
          title: 'Privat läge',
          body: 'När du slår på privat läge i din profil hålls din profil och din plats dold från radarn under Nära dig.',
        },
        {
          title: 'Bekräftad e-post',
          body: 'Märket »verifierad« visas efter att du klickat på länken i mejlet och krävs för att arrangera ett evenemang. Om du inte kommer åt din e-post kan du begära manuell granskning i din profil.',
        },
      ],
      noteTitle: 'Din första träff',
      noteLead:
        'För din första träff, välj en offentlig och befolkad plats, berätta för en vän var du är och ordna din egen transport. Läs hela ',
      guidelines: 'gemenskapsreglerna',
      noteMid: ' och ',
      privacy: 'integritetspolicyn',
      noteEnd: '.',
      guideLead: 'Ska du arrangera en träff? Läs ',
      guideLabel: 'guiden för en trygg träff',
      guideEnd: '.',
      guideSlug: 'host-a-safe-meetup',
    },
    hosting: {
      titleLead: 'Skapa ditt eget evenemang ',
      titleAccent: 'på några minuter',
      intro:
        'Det är gratis att arrangera. Alla medlemmar med bekräftad e-post kan skapa en träff, en fika, en promenad eller en fest och bjuda in intresserade personer.',
      cta: 'Skapa konto och börja arrangera',
      link: 'Visa aktiva evenemang',
      steps: [
        {
          number: '1',
          title: 'Konto och e-post',
          body: 'Logga in och bekräfta din e-post. Om du inte kommer åt din e-post kan du begära manuell granskning i din profil.',
        },
        {
          number: '2',
          title: 'Evenemangets detaljer',
          body: 'Fyll i titel, kategori, stad, datum och tid (svensk tid), stadsdel eller offentlig plats och en beskrivning. Du kan också lägga till ett pris i svenska kronor (SEK), en valfri kapacitet och en bildlänk.',
        },
        {
          number: '3',
          title: 'Så kan man delta',
          body: 'Välj mellan öppet evenemang, evenemang som kräver ditt godkännande eller endast inbjudna. Den exakta adressen och privata detaljer visas bara för värden och godkända gäster.',
        },
        {
          number: '4',
          title: 'Hantera gäster',
          body: 'Du godkänner eller avslår förfrågningar till evenemang som kräver värdens godkännande, ser listan över godkända gäster och redigerar evenemanget när du behöver.',
        },
      ],
    },
    faq: {
      title: 'Vanliga frågor',
      items: [
        {
          q: 'Hur kommer jag i kontakt med nya människor?',
          a: 'Bläddra bland medlemmar i närheten under Nära dig och bjud in till ett evenemang eller föreslå en plan, till exempel en fika. Chatten öppnas när personen tackar ja.',
        },
        {
          q: 'Är det gratis att arrangera ett evenemang på Tillsamanas?',
          a: 'Ja. Alla medlemmar kan skapa en träff, en fika, en promenad eller en fest på under en minut och bjuda in intresserade personer.',
        },
        {
          q: 'Hur skyddas min integritet?',
          a: 'Du kan när som helst slå på privat läge i din profil för att dölja din profil och din plats från radarn för personer i närheten.',
        },
      ],
    },
  },
};
