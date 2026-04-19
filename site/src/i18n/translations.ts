import type { UserPreferenceLocale } from "#/api/typesGenerated";

export const DEFAULT_LOCALE: UserPreferenceLocale = "en";

export const LOCALE_LABELS: Record<UserPreferenceLocale, string> = {
	en: "English",
	"zh-TW": "繁體中文",
};

export const SUPPORTED_LOCALES = Object.keys(
	LOCALE_LABELS,
) as UserPreferenceLocale[];

const en = {
	"appearance.theme.title": "Theme",
	"appearance.theme.auto": "Auto",
	"appearance.theme.dark": "Dark",
	"appearance.theme.light": "Light",
	"appearance.terminalFont.title": "Terminal Font",
	"appearance.language.title": "Language",
} as const;

export type TranslationKey = keyof typeof en;

type TranslationMap = Record<TranslationKey, string>;

export const translations: Record<UserPreferenceLocale, TranslationMap> = {
	en,
	"zh-TW": {
		"appearance.theme.title": "佈景主題",
		"appearance.theme.auto": "自動",
		"appearance.theme.dark": "深色",
		"appearance.theme.light": "淺色",
		"appearance.terminalFont.title": "終端機字型",
		"appearance.language.title": "語言",
	},
};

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
