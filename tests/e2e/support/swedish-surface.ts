import type { Locator } from '@playwright/test';

/**
 * A language guard for the Swedish safety surfaces.
 *
 * It does not compare against the current UI labels. It reads every rendered
 * text node and every visible placeholder/ARIA/title string, removes the
 * fixture's own values (names, event title, venue, free text), then checks the
 * remaining copy with two independent signals:
 *
 * 1. English vs Swedish grammar words (function words), which catch prose such
 *    as "Your report was sent" or "We couldn't load this event".
 * 2. Character-trigram profiles of English and Swedish sentences, which catch
 *    prose without obvious grammar words, for example "Harmless extra sentence".
 *
 * A dynamic value from the running fixture is removed before the test, so user
 * names, event titles, emails, timestamps, URLs and free text are tolerated.
 */

const ENGLISH_WORDS = new Set(
  `
  a an the and or but if then than so because while when where who whom whose
  which what why how is are was were be been being am do does did done have has
  had can could couldn't cannot can't will would should shall may might must i
  you your yours he she it we us our they them their this that these those there
  here not no yes please try again something anything nothing someone anyone
  everyone wrong went gone sent receive received load loading loaded save saved
  saving error errors failed failure success retry report reported block blocked
  unblock event events message messages profile member members safety team close
  cancel send submit reason details optional show show hide back next done from
  to for with without about of in on at by as into over under after before up
  down out off all any some more most other another such only just also very too
  much many few both each every either neither nor yet still already soon later
  now today tomorrow yesterday week month year time date name email password
  account settings search filter city price free capacity ends starts share copy
  edit publish join leave joined host language languages calendar download
  harmless extra sentence received available right while sending warning rsvp
  sometimes success retry saved failed error loading attending
  `.trim().split(/\s+/)
);

const SWEDISH_WORDS = new Set(
  `
  och att det som är för med till inte du din ditt dina vi oss vår vårt våra den
  detta dessa här där kan ska skall vill måste bör på av från om men eller när hur
  vad varför vem vilka eftersom medan sedan efter före under över utan inom genom
  mot vid hos sig sin sitt sina jag mig min mitt mina han hon hen dem deras just
  bara också mycket många få alla någon något några ingen inget inga varje annan
  annat andra sådan sådant sådana nu snart senare idag igår imorgon vecka månad år
  tid datum namn e-post lösenord konto inställningar sök stäng avbryt skicka anmäl
  anmälan anmälningar blockera blockeringen häv meddelande meddelanden evenemang
  evenemanget evenemangen profil profilen medlem medlemmen säkerhet säkerhetsteamet
  deltagare platser gratis värd värden intressen språk bjud föreslå fika chatt samtal
  samtalen skriv kontrollera anslutningen igen försök kunde öppnas blev skickades
  mottagen granskar personen får veta vem anmälde går teamet ser längre meddelandena
  stängs båda hållen ett en mer information valfritt lägg kalendern godkända gäster
  begäran avslagen anslutit ställt ägt rum kommer begär endast inbjudan din dolt
  dina skickats laddade ladda fel hände hände något gick hjälp stöd rapportera
  rapporterade säkerhetsrisk olämpat innehåll falsk trakasserier hot reklam annat
  spam välkommen hej dessa regler riktlinjer samhälle medlemskap personer nära
  dig inbjudningar privata din profil logga skapa konto inloggning krävs autentisering
  inloggning pågår väntar avslår redigera ställ vaccinera
  `.trim().split(/\s+/)
);

const ENGLISH_SAMPLE = `
  your report was sent to the safety team. we could not load this event.
  something went wrong while sending the message. the host cancelled this event.
  this member has hidden their profile or messages. please try again later.
  the safety team will review your report. this event is not available right now.
  you have blocked this member. unblock to continue. no conversations yet.
`;
const SWEDISH_SAMPLE = `
  din anmälan har skickats till säkerhetsteamet. vi kunde inte ladda det här
  evenemanget. något gick fel när meddelandet skickades. värden har ställt in
  evenemanget. den här medlemmen har blockerat dig. försök igen senare.
  säkerhetsteamet granskar din anmälan. det här evenemanget finns inte just nu.
  du har blockerat den här medlemmen. häv blockeringen för att fortsätta.
  inga samtal än. skicka en inbjudan eller acceptera en för att chatta.
`;

function trigramProfile(text: string): Set<string> {
  const clean = text.toLowerCase().replace(/[^a-zåäöéü ]+/g, ' ');
  const compact = clean.replace(/\s+/g, ' ').trim();
  const profile = new Set<string>();
  for (let index = 0; index + 2 < compact.length; index += 1) {
    profile.add(compact.slice(index, index + 3));
  }
  return profile;
}

const ENGLISH_TRIGRAMS = trigramProfile(ENGLISH_SAMPLE);
const SWEDISH_TRIGRAMS = trigramProfile(SWEDISH_SAMPLE);

function countTrigrams(text: string): { english: number; swedish: number } {
  const clean = text.toLowerCase().replace(/[^a-zåäöéü ]+/g, ' ').replace(/\s+/g, ' ');
  let english = 0;
  let swedish = 0;
  for (let index = 0; index + 2 < clean.length; index += 1) {
    const gram = clean.slice(index, index + 3);
    if (ENGLISH_TRIGRAMS.has(gram)) english += 1;
    if (SWEDISH_TRIGRAMS.has(gram)) swedish += 1;
  }
  return { english, swedish };
}

/** English prose in one rendered string, or null when the string can pass. */
export function englishProseReason(raw: string, dynamicValues: readonly string[]): string | null {
  let text = raw;
  for (const value of dynamicValues) {
    if (!value || value.length < 2) continue;
    text = text.split(value).join(' ');
  }
  // Emails and URLs are data, not interface copy.
  text = text.replace(/\S+@\S+/g, ' ').replace(/https?:\/\/\S+/g, ' ');

  const words = text.toLowerCase().match(/[a-zà-öø-ÿ]+(?:['’][a-z]+)?/g) ?? [];
  if (words.length === 0) return null;

  let english = 0;
  let swedish = 0;
  for (const word of words) {
    if (ENGLISH_WORDS.has(word)) english += 1;
    if (SWEDISH_WORDS.has(word)) swedish += 1;
  }

  if (
    words.length === 1 &&
    ENGLISH_WORDS.has(words[0]) &&
    !SWEDISH_WORDS.has(words[0])
  ) {
    return `English label (${words[0]})`;
  }
  if (english >= 1 && swedish === 0 && words.length >= 2) {
    return `English grammar words (${words.join(' ')})`;
  }
  if (english >= 2 && english > swedish) {
    return `English grammar words (${words.join(' ')})`;
  }
  // A four-word run with no Swedish grammar word is not Swedish interface copy.
  if (words.length >= 4 && swedish === 0) {
    return `no Swedish grammar words (${words.join(' ')})`;
  }

  const letters = text.replace(/[^a-zåäöéü]/gi, '');
  if (letters.length >= 12) {
    const score = countTrigrams(text);
    if (score.english >= 12 && score.english > score.swedish * 1.25) {
      return `English letter pattern (${words.join(' ')})`;
    }
  }
  return null;
}

async function collectSurfaceStrings(scope: Locator): Promise<string[]> {
  return scope.evaluate((root) => {
    const strings: string[] = [];
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let node = walker.nextNode();
    while (node) {
      const element = node.parentElement;
      if (element) {
        const tag = element.tagName.toLowerCase();
        const style = window.getComputedStyle(element);
        const hidden =
          tag === 'script' ||
          tag === 'style' ||
          tag === 'noscript' ||
          style.display === 'none' || style.visibility === 'hidden';
        if (!hidden) {
          const value = node.textContent?.trim();
          if (value) strings.push(value);
        }
      }
      node = walker.nextNode();
    }
    root.querySelectorAll('[placeholder], [aria-label], [title]').forEach((element) => {
      for (const name of ['placeholder', 'aria-label', 'title']) {
        const value = element.getAttribute(name)?.trim();
        if (value) strings.push(value);
      }
    });
    return strings;
  });
}

/**
 * Throw with the exact rendered string when a panel contains English prose.
 * `dynamicValues` are fixture-owned values (names, event title, venue, free text).
 */
export async function assertSwedishSurface(
  scope: Locator,
  dynamicValues: readonly string[],
  label: string
): Promise<void> {
  const strings = await collectSurfaceStrings(scope);
  for (const value of strings) {
    const reason = englishProseReason(value, dynamicValues);
    if (reason) {
      throw new Error(`${label} contains English: "${value}" — ${reason}`);
    }
  }
}
