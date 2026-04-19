import type { FC } from "react";
import { useTranslation } from "#/i18n/I18nProvider";
import { useDashboard } from "#/modules/dashboard/useDashboard";
import { useDeploymentConfig } from "#/modules/management/DeploymentConfigProvider";
import { pageTitle } from "#/utils/page";
import { SecuritySettingsPageView } from "./SecuritySettingsPageView";

const SecuritySettingsPage: FC = () => {
	const { deploymentConfig } = useDeploymentConfig();
	const { t } = useTranslation();
	const { entitlements } = useDashboard();

	return (
		<>
			<title>{pageTitle(t("deployment.security.pageTitle"))}</title>

			<SecuritySettingsPageView
				options={deploymentConfig.options}
				featureBrowserOnlyEnabled={entitlements.features.browser_only.enabled}
			/>
		</>
	);
};

export default SecuritySettingsPage;
