import { useTheme } from "@emotion/react";
import { GlobeIcon, HashIcon } from "lucide-react";
import type { FC } from "react";
import { useOutletContext } from "react-router";
import type { HealthcheckReport } from "#/api/typesGenerated";
import { Alert } from "#/components/Alert/Alert";
import {
	Tooltip,
	TooltipContent,
	TooltipTrigger,
} from "#/components/Tooltip/Tooltip";
import { useTranslation } from "#/i18n/I18nProvider";
import { createDayString } from "#/utils/createDayString";
import { pageTitle } from "#/utils/page";
import {
	BooleanPill,
	Header,
	HeaderTitle,
	HealthMessageDocsLink,
	HealthyDot,
	Main,
	Pill,
} from "./Content";
import { DismissWarningButton } from "./DismissWarningButton";

const WorkspaceProxyPage: FC = () => {
	const { t } = useTranslation();
	const healthStatus = useOutletContext<HealthcheckReport>();
	const { workspace_proxy } = healthStatus;
	const { regions } = workspace_proxy.workspace_proxies;
	const theme = useTheme();

	return (
		<>
			<title>
				{pageTitle(t("health.section.workspaceProxy"), t("health.title"))}
			</title>

			<Header>
				<HeaderTitle>
					<HealthyDot severity={workspace_proxy.severity} />
					{t("health.section.workspaceProxy")}
				</HeaderTitle>
				<DismissWarningButton healthcheck="WorkspaceProxy" />
			</Header>

			<Main>
				{workspace_proxy.error && (
					<Alert severity="error" prominent>
						{workspace_proxy.error}
					</Alert>
				)}
				{workspace_proxy.warnings.map((warning) => {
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

				{regions.map((region) => {
					const errors = region.status?.report?.errors ?? [];
					const warnings = region.status?.report?.warnings ?? [];

					return (
						<div
							key={region.id}
							css={{
								borderRadius: 8,
								border: `1px solid ${
									region.healthy
										? theme.palette.divider
										: theme.palette.warning.light
								}`,
								fontSize: 14,
							}}
						>
							<header className="p-6 flex items-center justify-between gap-6">
								<div className="flex items-center gap-6">
									<div className="w-9 h-9 flex items-center justify-center">
										<img
											src={region.icon_url}
											className="object-fill w-full h-full"
											alt=""
										/>
									</div>
									<div className="leading-[160%]">
										<h4 className="font-medium m-0">{region.display_name}</h4>
										<span css={{ color: theme.palette.text.secondary }}>
											{region.version}
										</span>
									</div>
								</div>

								<div className="flex flex-wrap gap-3">
									{region.wildcard_hostname && (
										<Tooltip>
											<TooltipTrigger asChild>
												<Pill icon={<GlobeIcon />}>
													{region.wildcard_hostname}
												</Pill>
											</TooltipTrigger>
											<TooltipContent side="bottom">
												{t("health.workspaceProxy.wildcardHostname")}
											</TooltipContent>
										</Tooltip>
									)}
									{region.version && (
										<Tooltip>
											<TooltipTrigger asChild>
												<Pill icon={<HashIcon className="size-icon-sm" />}>
													{region.version}
												</Pill>
											</TooltipTrigger>
											<TooltipContent side="bottom">
												{t("health.version")}
											</TooltipContent>
										</Tooltip>
									)}
									{region.derp_enabled && (
										<BooleanPill value={region.derp_enabled}>
											{t("health.workspaceProxy.derpEnabled")}
										</BooleanPill>
									)}
									{region.derp_only && (
										<BooleanPill value={region.derp_only}>
											{t("health.workspaceProxy.derpOnly")}
										</BooleanPill>
									)}
									{region.deleted && (
										<BooleanPill value={region.deleted}>
											{t("health.workspaceProxy.deleted")}
										</BooleanPill>
									)}
								</div>
							</header>

							<div
								css={{
									borderTop: `1px solid ${theme.palette.divider}`,
									display: "flex",
									alignItems: "center",
									justifyContent: "space-between",
									padding: "8px 24px",
									fontSize: 12,
									color: theme.palette.text.secondary,
								}}
							>
								{region.status?.status === "unregistered" ? (
									<span>{t("health.workspaceProxy.notConnected")}</span>
								) : warnings.length === 0 && errors.length === 0 ? (
									<span>OK</span>
								) : (
									<div className="flex flex-col">
										{[...errors, ...warnings].map((msg) => (
											<span key={msg} className="[&::first-letter]:uppercase">
												{msg}
											</span>
										))}
									</div>
								)}
								<span data-chromatic="ignore">
									{createDayString(region.updated_at)}
								</span>
							</div>
						</div>
					);
				})}
			</Main>
		</>
	);
};

export default WorkspaceProxyPage;
