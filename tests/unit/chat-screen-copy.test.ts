import { describe, expect, it } from 'vitest';
import { DICTIONARY, type Language } from '@/lib/i18n';

const LANGS: Language[] = ['fa', 'sv', 'en'];
type ChatUi = typeof DICTIONARY.en.chatUi;
const FIELDS = Object.keys(DICTIONARY.en.chatUi) as Array<keyof ChatUi>;

describe('chat screen copy', () => {
  it('fills every chat screen field in every language', () => {
    for (const lang of LANGS) {
      for (const field of FIELDS) {
        expect(DICTIONARY[lang].chatUi[field].trim(), `${lang}/${field}`).toBeTruthy();
      }
    }
  });

  it('never leaves a Swedish member with English screen copy', () => {
    // The bug this dictionary entry replaces: `fa ? … : English` on the chat header.
    expect(DICTIONARY.sv.chatUi.subtitle).not.toBe(DICTIONARY.en.chatUi.subtitle);
    expect(DICTIONARY.sv.chatUi.gatedIntro).not.toBe(DICTIONARY.en.chatUi.gatedIntro);
    expect(DICTIONARY.sv.chatUi.gatedAlert).not.toBe(DICTIONARY.en.chatUi.gatedAlert);
    expect(DICTIONARY.sv.chatUi.typeMessage).not.toBe(DICTIONARY.en.chatUi.typeMessage);
    expect(DICTIONARY.sv.chatUi.sendMessage).not.toBe(DICTIONARY.en.chatUi.sendMessage);
    const swedish = FIELDS.map((field) => DICTIONARY.sv.chatUi[field])
      .join(' ')
      .toLowerCase();
    for (const phrase of ['messages', 'unlocked', 'gated']) {
      expect(swedish, `Swedish leaked “${phrase}”`).not.toContain(phrase);
    }
  });

  it('attaches the full stop to the title in English and Swedish', () => {
    const line = (lang: Language) =>
      `${DICTIONARY[lang].chatUi.gatedIntro} «FIKA»${DICTIONARY[lang].chatUi.gatedEnding}`;
    expect(line('en')).toBe('Gated direct chat unlocked by accepting «FIKA».');
    expect(line('sv')).toBe('Direktchatten är upplåst genom att acceptera «FIKA».');
    expect(line('en')).not.toContain('» .');
    expect(line('fa')).toContain('«FIKA» باز شده است.');
  });
});
