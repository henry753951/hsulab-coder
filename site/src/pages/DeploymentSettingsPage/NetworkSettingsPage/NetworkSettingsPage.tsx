import type { FC } from "react";
import { useTranslation } from "#/i18n/I18nProvider";
import { useDeploymentConfig } from "#/modules/management/DeploymentConfigProvider";
import { pageTitle } from "#/utils/page";
import { NetworkSettingsPageView } from "./NetworkSettingsPageView";

const NetworkSettingsPage: FC = () => {
	const { deploymentConfig } = useDeploymentConfig();
	const { t } = useTranslation();

	return (
		<>
			<title>{pageTitle(t("deployment.network.pageTitle"))}</title>

			<NetworkSettingsPageView options={deploymentConfig.options} />
		</>
	);
};

export default NetworkSettingsPage;
