import type { UserPreferenceLocale } from "#/api/typesGenerated";
import { en } from "./locales/en";
import { zhTW } from "./locales/zh-TW";
import type {
	TranslationKey,
	TranslationMap,
	TranslationValues,
} from "./types";

export const DEFAULT_LOCALE: UserPreferenceLocale = "en";

export const LOCALE_LABELS: Record<UserPreferenceLocale, string> = {
	en: "English",
	"zh-TW": "繁體中文",
};

export const SUPPORTED_LOCALES = Object.keys(
	LOCALE_LABELS,
) as UserPreferenceLocale[];

export const translations: Record<UserPreferenceLocale, TranslationMap> = {
	en,
	"zh-TW": zhTW,
};

export function interpolate(
	template: string,
	values?: TranslationValues,
): string {
	if (!values) {
		return template;
	}

	return template.replace(/\{(\w+)\}/g, (match, key: string) => {
		const value = values[key];
		return value === undefined ? match : String(value);
	});
}

export function isLocale(value: string): value is UserPreferenceLocale {
	return SUPPORTED_LOCALES.includes(value as UserPreferenceLocale);
}

export function detectBrowserLocale(): UserPreferenceLocale {
	if (typeof navigator === "undefined") {
		return DEFAULT_LOCALE;
	}

	for (const locale of navigator.languages) {
		if (isLocale(locale)) {
			return locale;
		}
		if (locale.toLowerCase().startsWith("zh")) {
			return "zh-TW";
		}
	}

	return DEFAULT_LOCALE;
}

export type { TranslationKey, TranslationValues };
