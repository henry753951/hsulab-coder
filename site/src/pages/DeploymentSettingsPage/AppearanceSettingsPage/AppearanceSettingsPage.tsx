import type { FC } from "react";
import { useMutation, useQueryClient } from "react-query";
import { toast } from "sonner";
import { getErrorDetail, getErrorMessage } from "#/api/errors";
import {
	appearanceConfigKey,
	updateAppearance,
} from "#/api/queries/appearance";
import type { UpdateAppearanceConfig } from "#/api/typesGenerated";
import { useAuthenticated } from "#/hooks/useAuthenticated";
import { useTranslation } from "#/i18n/I18nProvider";
import { useDashboard } from "#/modules/dashboard/useDashboard";
import { useFeatureVisibility } from "#/modules/dashboard/useFeatureVisibility";
import { RequirePermission } from "#/modules/permissions/RequirePermission";
import { pageTitle } from "#/utils/page";
import { AppearanceSettingsPageView } from "./AppearanceSettingsPageView";

// ServiceBanner is unlike the other Deployment Settings pages because it
// implements a form, whereas the others are read-only. We make this
// exception because the Service Banner is visual, and configuring it from
// the command line would be a significantly worse user experience.
const AppearanceSettingsPage: FC = () => {
	const { appearance, entitlements } = useDashboard();
	const { t } = useTranslation();
	const { multiple_organizations: hasPremiumLicense } = useFeatureVisibility();
	const queryClient = useQueryClient();
	const updateAppearanceMutation = useMutation(updateAppearance(queryClient));
	const { permissions } = useAuthenticated();
	const canEditAppearance = permissions.editDeploymentConfig;

	const onSaveAppearance = async (
		newConfig: Partial<UpdateAppearanceConfig>,
	) => {
		const newAppearance = { ...appearance, ...newConfig };

		const mutation = updateAppearanceMutation.mutateAsync(newAppearance, {
			onSuccess: async () => {
				await queryClient.invalidateQueries({ queryKey: appearanceConfigKey });
			},
		});

		toast.promise(mutation, {
			loading: t("deployment.appearance.update.loading"),
			success: t("deployment.appearance.update.success"),
			error: (error) => ({
				message: getErrorMessage(
					error,
					t("deployment.appearance.update.error"),
				),
				description: getErrorDetail(error),
			}),
		});
	};

	return (
		<>
			<title>{pageTitle(t("deployment.appearance.pageTitle"))}</title>

			<RequirePermission isFeatureVisible={canEditAppearance}>
				<AppearanceSettingsPageView
					appearance={appearance}
					onSaveAppearance={onSaveAppearance}
					isEntitled={
						entitlements.features.appearance.entitlement !== "not_entitled"
					}
					isPremium={hasPremiumLicense}
				/>
			</RequirePermission>
		</>
	);
};

export default AppearanceSettingsPage;
