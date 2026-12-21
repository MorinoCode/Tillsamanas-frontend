import fa from './fa';
import sv from './sv';
import en from './en';

export type Language = 'fa' | 'sv' | 'en';
export type MessageKey = keyof typeof fa;

export const messages = { fa, sv, en } as const;

export function getMessages(lang: Language) {
  return messages[lang];
}

export function hasKey(key: string, lang: Language): boolean {
  return key in messages[lang];
}

export function getAllKeys(): MessageKey[] {
  return Object.keys(fa) as MessageKey[];
}