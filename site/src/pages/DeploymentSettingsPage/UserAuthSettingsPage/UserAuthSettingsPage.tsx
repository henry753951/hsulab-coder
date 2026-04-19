import type { FC } from "react";
import { useTranslation } from "#/i18n/I18nProvider";
import { useDeploymentConfig } from "#/modules/management/DeploymentConfigProvider";
import { pageTitle } from "#/utils/page";
import { UserAuthSettingsPageView } from "./UserAuthSettingsPageView";

const UserAuthSettingsPage: FC = () => {
	const { deploymentConfig } = useDeploymentConfig();
	const { t } = useTranslation();

	return (
		<>
			<title>{pageTitle(t("deployment.userAuth.pageTitle"))}</title>

			<UserAuthSettingsPageView options={deploymentConfig.options} />
		</>
	);
};

export default UserAuthSettingsPage;
