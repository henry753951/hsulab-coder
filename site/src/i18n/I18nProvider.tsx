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
	isLocale,
	type TranslationKey,
	translations,
} from "./translations";

interface I18nContextValue {
	locale: UserPreferenceLocale;
	t: (key: TranslationKey) => string;
}

const I18nContext = createContext<I18nContextValue | undefined>(undefined);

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
	}, [locale]);

	const value = useMemo<I18nContextValue>(() => {
		return {
			locale,
			t: (key) =>
				translations[locale]?.[key] ?? translations[DEFAULT_LOCALE][key],
		};
	}, [locale]);

	return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
};

export function useTranslation(): I18nContextValue {
	const context = useContext(I18nContext);

	if (!context) {
		throw new Error("useTranslation must be used inside of <I18nProvider />");
	}

	return context;
}
