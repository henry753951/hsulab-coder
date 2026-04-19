import { useTheme } from "@emotion/react";
import { CodeIcon } from "lucide-react";
import { useOutletContext } from "react-router";
import type { HealthcheckReport } from "#/api/typesGenerated";
import { Alert } from "#/components/Alert/Alert";
import {
	Tooltip,
	TooltipContent,
	TooltipTrigger,
} from "#/components/Tooltip/Tooltip";
import { useTranslation } from "#/i18n/I18nProvider";
import { MONOSPACE_FONT_FAMILY } from "#/theme/constants";
import { pageTitle } from "#/utils/page";
import {
	Header,
	HeaderTitle,
	HealthyDot,
	Main,
	Pill,
	SectionLabel,
} from "./Content";
import { DismissWarningButton } from "./DismissWarningButton";

const WebsocketPage = () => {
	const { t } = useTranslation();
	const healthStatus = useOutletContext<HealthcheckReport>();
	const { websocket } = healthStatus;
	const theme = useTheme();

	return (
		<>
			<title>
				{pageTitle(t("health.section.websocket"), t("health.title"))}
			</title>

			<Header>
				<HeaderTitle>
					<HealthyDot severity={websocket.severity} />
					{t("health.section.websocket")}
				</HeaderTitle>
				<DismissWarningButton healthcheck="Websocket" />
			</Header>

			<Main>
				{websocket.error && (
					<Alert severity="error" prominent>
						{websocket.error}
					</Alert>
				)}

				{websocket.warnings.map((warning) => {
					return (
						<Alert key={warning.code} severity="warning" prominent>
							{warning.message}
						</Alert>
					);
				})}

				<section>
					<Tooltip>
						<TooltipTrigger asChild>
							<Pill icon={<CodeIcon className="size-icon-sm" />}>
								{websocket.code}
							</Pill>
						</TooltipTrigger>
						<TooltipContent side="bottom">
							{t("health.field.code")}
						</TooltipContent>
					</Tooltip>
				</section>

				<section>
					<SectionLabel>{t("health.field.body")}</SectionLabel>
					<div
						css={{
							backgroundColor: theme.palette.background.paper,
							border: `1px solid ${theme.palette.divider}`,
							borderRadius: 8,
							fontSize: 14,
							padding: 24,
							fontFamily: MONOSPACE_FONT_FAMILY,
						}}
					>
						{websocket.body !== "" ? (
							websocket.body
						) : (
							<span css={{ color: theme.palette.text.secondary }}>
								{t("health.noBodyMessage")}
							</span>
						)}
					</div>
				</section>
			</Main>
		</>
	);
};

export default WebsocketPage;
