import type { FC } from "react";
import { useTranslation } from "#/i18n/I18nProvider";
import { useDashboard } from "#/modules/dashboard/useDashboard";
import { useDeploymentConfig } from "#/modules/management/DeploymentConfigProvider";
import { pageTitle } from "#/utils/page";
import { AIGovernanceSettingsPageView } from "./AIGovernanceSettingsPageView";

const AIGovernanceSettingsPage: FC = () => {
	const { deploymentConfig } = useDeploymentConfig();
	const { t } = useTranslation();
	const { entitlements } = useDashboard();
	const isAiBridgeEntitled =
		entitlements.features.aibridge.entitlement === "entitled" ||
		entitlements.features.aibridge.entitlement === "grace_period";
	const isAIBridgeEnabled = entitlements.features.aibridge.enabled;

	return (
		<>
			<title>{pageTitle(t("deployment.aiGovernance.pageTitle"))}</title>

			<AIGovernanceSettingsPageView
				options={deploymentConfig.options}
				featureAIBridgeEntitled={isAiBridgeEntitled}
				featureAIBridgeEnabled={isAIBridgeEnabled}
			/>
		</>
	);
};

export default AIGovernanceSettingsPage;
