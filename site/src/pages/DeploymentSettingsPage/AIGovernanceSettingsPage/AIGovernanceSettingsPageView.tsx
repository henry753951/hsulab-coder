import type { FC } from "react";
import type { SerpentOption } from "#/api/typesGenerated";
import { Alert, AlertDescription, AlertTitle } from "#/components/Alert/Alert";
import { Link } from "#/components/Link/Link";
import { PaywallAIGovernance } from "#/components/Paywall/PaywallAIGovernance";
import {
	SettingsHeader,
	SettingsHeaderDescription,
	SettingsHeaderDocsLink,
	SettingsHeaderTitle,
} from "#/components/SettingsHeader/SettingsHeader";
import { Stack } from "#/components/Stack/Stack";
import { useTranslation } from "#/i18n/I18nProvider";
import { deploymentGroupHasParent } from "#/utils/deployOptions";
import { docs } from "#/utils/docs";
import OptionsTable from "../OptionsTable";

type AIGovernanceSettingsPageViewProps = {
	options: SerpentOption[];
	featureAIBridgeEntitled: boolean;
	featureAIBridgeEnabled: boolean;
};

export const AIGovernanceSettingsPageView: FC<
	AIGovernanceSettingsPageViewProps
> = ({ options, featureAIBridgeEntitled, featureAIBridgeEnabled }) => {
	const { t } = useTranslation();

	return (
		<Stack direction="column" spacing={6}>
			<SettingsHeader>
				<SettingsHeaderTitle>AI Governance</SettingsHeaderTitle>
			</SettingsHeader>

			<div>
				<SettingsHeader
					actions={
						<SettingsHeaderDocsLink href={docs("/ai-coder/ai-bridge")} />
					}
				>
					<SettingsHeaderTitle hierarchy="secondary" level="h2">
						AI Bridge
					</SettingsHeaderTitle>
					<SettingsHeaderDescription>
						{t("deployment.aiGovernance.aiBridge.description")}
					</SettingsHeaderDescription>
				</SettingsHeader>

				{featureAIBridgeEntitled ? (
					<>
						{!featureAIBridgeEnabled && (
							<Alert className="mb-12" severity="warning" prominent>
								<AlertTitle>
									{t("deployment.aiGovernance.aiBridge.notSetUpTitle")}
								</AlertTitle>
								<AlertDescription>
									{t("deployment.aiGovernance.aiBridge.notSetUpPrefix")}{" "}
									<Link href={docs("/ai-coder/ai-bridge")} target="_blank">
										{t("deployment.aiGovernance.aiBridge.title")}
									</Link>{" "}
									{t("deployment.aiGovernance.aiBridge.notSetUpSuffix")}
								</AlertDescription>
							</Alert>
						)}
						<OptionsTable
							options={options
								.filter((o) => deploymentGroupHasParent(o.group, "AI Bridge"))
								.filter((o) => !o.annotations?.secret === true)}
						/>
					</>
				) : (
					<PaywallAIGovernance />
				)}
			</div>
		</Stack>
	);
};
