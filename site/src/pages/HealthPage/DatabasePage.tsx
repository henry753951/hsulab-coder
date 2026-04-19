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

const DatabasePage = () => {
	const { t } = useTranslation();
	const healthStatus = useOutletContext<HealthcheckReport>();
	const database = healthStatus.database;

	return (
		<>
			<title>
				{pageTitle(t("health.section.database"), t("health.title"))}
			</title>

			<Header>
				<HeaderTitle>
					<HealthyDot severity={database.severity} />
					{t("health.section.database")}
				</HeaderTitle>
				<DismissWarningButton healthcheck="Database" />
			</Header>

			<Main>
				{database.warnings.map((warning) => {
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
					<GridDataLabel>{t("health.field.reachable")}</GridDataLabel>
					<GridDataValue>
						{database.reachable ? t("health.yes") : t("health.no")}
					</GridDataValue>

					<GridDataLabel>{t("health.field.latency")}</GridDataLabel>
					<GridDataValue>{database.latency_ms}ms</GridDataValue>

					<GridDataLabel>{t("health.field.threshold")}</GridDataLabel>
					<GridDataValue>{database.threshold_ms}ms</GridDataValue>
				</GridData>
			</Main>
		</>
	);
};

export default DatabasePage;
