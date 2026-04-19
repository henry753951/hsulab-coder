import type { en } from "./locales/en";

export type TranslationKey = keyof typeof en;
export type TranslationMap = Record<TranslationKey, string>;
export type TranslationValues = Record<string, number | string>;
