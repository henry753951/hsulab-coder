import { useOutletContext } from "react-router";
import type { HealthcheckReport } from "#/api/typesGenerated";
import { Alert } from "#/components/Alert/Alert";
import { useTranslation } from "#/i18n/I18nProvider";
import { pageTitle } from "#/utils/page";
import {
	GridData,
	GridDataLabel,
	GridDataValue,
	Header,
	HeaderTitle,
	HealthMessageDocsLink,
	HealthyDot,
	Main,
} from "./Content";
import { DismissWarningButton } from "./DismissWarningButton";

const AccessURLPage = () => {
	const { t } = useTranslation();
	const healthStatus = useOutletContext<HealthcheckReport>();
	const accessUrl = healthStatus.access_url;

	return (
		<>
			<title>
				{pageTitle(t("health.section.accessUrl"), t("health.title"))}
			</title>

			<Header>
				<HeaderTitle>
					<HealthyDot severity={accessUrl.severity} />
					{t("health.section.accessUrl")}
				</HeaderTitle>
				<DismissWarningButton healthcheck="AccessURL" />
			</Header>

			<Main>
				{accessUrl.error && <Alert severity="error">{accessUrl.error}</Alert>}

				{accessUrl.warnings.map((warning) => {
					return (
						<Alert
							actions={<HealthMessageDocsLink {...warning} />}
							key={warning.code}
							severity="warning"
							prominent
						>
							{warning.message}
						</Alert>
					);
				})}

				<GridData>
					<GridDataLabel>{t("health.field.severity")}</GridDataLabel>
					<GridDataValue>{accessUrl.severity}</GridDataValue>

					<GridDataLabel>{t("health.field.accessUrl")}</GridDataLabel>
					<GridDataValue>{accessUrl.access_url}</GridDataValue>

					<GridDataLabel>{t("health.field.reachable")}</GridDataLabel>
					<GridDataValue>
						{accessUrl.reachable ? t("health.yes") : t("health.no")}
					</GridDataValue>

					<GridDataLabel>{t("health.field.statusCode")}</GridDataLabel>
					<GridDataValue>{accessUrl.status_code}</GridDataValue>
				</GridData>
			</Main>
		</>
	);
};

export default AccessURLPage;
