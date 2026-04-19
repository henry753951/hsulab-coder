import type { FC } from "react";
import { useOutletContext } from "react-router";
import type { HealthcheckReport } from "#/api/typesGenerated";
import { Alert } from "#/components/Alert/Alert";
import { useTranslation } from "#/i18n/I18nProvider";
import { Provisioner } from "#/modules/provisioners/Provisioner";
import { pageTitle } from "#/utils/page";
import {
	Header,
	HeaderTitle,
	HealthMessageDocsLink,
	HealthyDot,
	Main,
} from "./Content";
import { DismissWarningButton } from "./DismissWarningButton";

const ProvisionerDaemonsPage: FC = () => {
	const { t } = useTranslation();
	const healthStatus = useOutletContext<HealthcheckReport>();
	const { provisioner_daemons: daemons } = healthStatus;

	return (
		<>
			<title>
				{pageTitle(t("health.section.provisionerDaemons"), t("health.title"))}
			</title>

			<Header>
				<HeaderTitle>
					<HealthyDot severity={daemons.severity} />
					{t("health.section.provisionerDaemons")}
				</HeaderTitle>
				<DismissWarningButton healthcheck="ProvisionerDaemons" />
			</Header>

			<Main>
				{daemons.error && (
					<Alert severity="error" prominent>
						{daemons.error}
					</Alert>
				)}
				{daemons.warnings.map((warning) => {
					return (
						<Alert
							actions={<HealthMessageDocsLink {...warning} />}
							key={warning.code}
							severity="warning"
						>
							{warning.message}
						</Alert>
					);
				})}

				{daemons.items.map(({ provisioner_daemon, warnings }) => (
					<Provisioner
						key={provisioner_daemon.id}
						provisioner={provisioner_daemon}
						warnings={warnings}
					/>
				))}
			</Main>
		</>
	);
};

export default ProvisionerDaemonsPage;
