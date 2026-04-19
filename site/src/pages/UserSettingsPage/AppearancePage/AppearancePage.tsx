import type { FC } from "react";
import { useMutation, useQuery, useQueryClient } from "react-query";
import {
	appearanceSettings,
	preferenceSettings,
	updateAppearanceSettings,
	updatePreferenceSettings,
} from "#/api/queries/users";
import type { UserPreferenceLocale } from "#/api/typesGenerated";
import { ErrorAlert } from "#/components/Alert/ErrorAlert";
import { Loader } from "#/components/Loader/Loader";
import { useEmbeddedMetadata } from "#/hooks/useEmbeddedMetadata";
import { DEFAULT_LOCALE } from "#/i18n/translations";
import { AppearanceForm } from "./AppearanceForm";

const AppearancePage: FC = () => {
	const queryClient = useQueryClient();
	const updateAppearanceSettingsMutation = useMutation(
		updateAppearanceSettings(queryClient),
	);
	const updatePreferenceSettingsMutation = useMutation(
		updatePreferenceSettings(queryClient),
	);

	const { metadata } = useEmbeddedMetadata();
	const appearanceSettingsQuery = useQuery(
		appearanceSettings(metadata.userAppearance),
	);
	const preferencesQuery = useQuery(preferenceSettings());

	if (appearanceSettingsQuery.isLoading || preferencesQuery.isLoading) {
		return <Loader />;
	}

	if (!appearanceSettingsQuery.data) {
		return <ErrorAlert error={appearanceSettingsQuery.error} />;
	}

	if (!preferencesQuery.data) {
		return <ErrorAlert error={preferencesQuery.error} />;
	}

	const onLocaleChange = async (locale: UserPreferenceLocale) => {
		await updatePreferenceSettingsMutation.mutateAsync({
			task_notification_alert_dismissed:
				preferencesQuery.data.task_notification_alert_dismissed,
			locale,
		});
	};

	return (
		<AppearanceForm
			isUpdating={updateAppearanceSettingsMutation.isPending}
			error={updateAppearanceSettingsMutation.error}
			isUpdatingLocale={updatePreferenceSettingsMutation.isPending}
			localeError={updatePreferenceSettingsMutation.error}
			locale={preferencesQuery.data.locale ?? DEFAULT_LOCALE}
			initialValues={{
				theme_preference: appearanceSettingsQuery.data.theme_preference,
				terminal_font: appearanceSettingsQuery.data.terminal_font,
			}}
			onSubmit={updateAppearanceSettingsMutation.mutateAsync}
			onLocaleChange={onLocaleChange}
		/>
	);
};

export default AppearancePage;
