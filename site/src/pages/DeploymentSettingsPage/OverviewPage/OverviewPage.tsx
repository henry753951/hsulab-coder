import type { FC } from "react";
import { useQuery } from "react-query";
import { deploymentDAUs } from "#/api/queries/deployment";
import {
	availableExperiments,
	experiments,
	isKnownExperiment,
} from "#/api/queries/experiments";
import { useEmbeddedMetadata } from "#/hooks/useEmbeddedMetadata";
import { useTranslation } from "#/i18n/I18nProvider";
import { useDeploymentConfig } from "#/modules/management/DeploymentConfigProvider";
import { pageTitle } from "#/utils/page";
import { OverviewPageView } from "./OverviewPageView";

const OverviewPage: FC = () => {
	const { deploymentConfig } = useDeploymentConfig();
	const { t } = useTranslation();
	const safeExperimentsQuery = useQuery(availableExperiments());

	const { metadata } = useEmbeddedMetadata();
	const enabledExperimentsQuery = useQuery(experiments(metadata.experiments));

	const safeExperiments = safeExperimentsQuery.data?.safe ?? [];
	const invalidExperiments =
		enabledExperimentsQuery.data?.filter((exp) => {
			return !isKnownExperiment(exp);
		}) ?? [];

	const { data: dailyActiveUsers } = useQuery(deploymentDAUs());

	return (
		<>
			<title>
				{pageTitle(t("deployment.overview.title"), t("deployment.title"))}
			</title>

			<OverviewPageView
				deploymentOptions={deploymentConfig.options}
				dailyActiveUsers={dailyActiveUsers}
				invalidExperiments={invalidExperiments}
				safeExperiments={safeExperiments}
			/>
		</>
	);
};

export default OverviewPage;
