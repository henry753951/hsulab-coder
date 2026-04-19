import dayjs from "dayjs";
import "dayjs/locale/zh-tw";
import {
	createContext,
	type FC,
	type PropsWithChildren,
	useContext,
	useEffect,
	useMemo,
} from "react";
import { useQuery } from "react-query";
import { preferenceSettings } from "#/api/queries/users";
import type { UserPreferenceLocale } from "#/api/typesGenerated";
import { useAuthContext } from "#/contexts/auth/AuthProvider";
import {
	DEFAULT_LOCALE,
	detectBrowserLocale,
	interpolate,
	isLocale,
	type TranslationKey,
	type TranslationValues,
	translations,
} from "./index";

interface I18nContextValue {
	locale: UserPreferenceLocale;
	t: (key: TranslationKey, values?: TranslationValues) => string;
}

const I18nContext = createContext<I18nContextValue | undefined>(undefined);

const fallbackI18nContext: I18nContextValue = {
	locale: DEFAULT_LOCALE,
	t: (key, values) => interpolate(translations[DEFAULT_LOCALE][key], values),
};

export const I18nProvider: FC<PropsWithChildren> = ({ children }) => {
	const auth = useAuthContext();
	const preferencesQuery = useQuery({
		...preferenceSettings(),
		enabled: auth.isSignedIn,
	});

	const browserLocale = useMemo(() => detectBrowserLocale(), []);
	const storedLocale = preferencesQuery.data?.locale;
	const locale =
		auth.isSignedIn && storedLocale && isLocale(storedLocale)
			? storedLocale
			: browserLocale;

	useEffect(() => {
		document.documentElement.lang = locale;
		dayjs.locale(locale === "zh-TW" ? "zh-tw" : "en");
	}, [locale]);

	const value = useMemo<I18nContextValue>(() => {
		const translateKey = (key: TranslationKey, values?: TranslationValues) => {
			const template =
				translations[locale]?.[key] ?? translations[DEFAULT_LOCALE][key];
			return interpolate(template, values);
		};

		return {
			locale,
			t: translateKey,
		};
	}, [locale]);

	return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
};

export function useTranslation(): I18nContextValue {
	const context = useContext(I18nContext);

	return context ?? fallbackI18nContext;
}
