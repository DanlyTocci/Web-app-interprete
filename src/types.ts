
export type Language = 'de' | 'fr' | 'en' | 'es' | 'zh' | 'it' | 'ru';

export const LANGUAGES: Record<Language, { name: string, flag: string }> = {
  de: { name: 'Tedesco', flag: '🇩🇪' },
  fr: { name: 'Francese', flag: '🇫🇷' },
  en: { name: 'Inglese', flag: '🇬🇧' },
  es: { name: 'Spagnolo', flag: '🇪🇸' },
  zh: { name: 'Cinese', flag: '🇨🇳' },
  it: { name: 'Italiano', flag: '🇮🇹' },
  ru: { name: 'Russo', flag: '🇷🇺' }
};

export interface GlossaryTerm {
  id: string;
  term: string;
  translation: string;
  context: string;
  definition: string;
  source: string;
}

export interface DialogueTurn {
  speaker: string;
  text: string;
}

export interface Speaker {
  name: string;
  role?: string;
}
