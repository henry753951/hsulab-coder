import { css } from "@emotion/react";
import type { FC } from "react";
import type {
	DeploymentValues,
	ExternalAuthConfig,
} from "#/api/typesGenerated";
import { Alert } from "#/components/Alert/Alert";
import { PremiumBadge } from "#/components/Badges/Badges";
import {
	SettingsHeader,
	SettingsHeaderDescription,
	SettingsHeaderDocsLink,
	SettingsHeaderTitle,
} from "#/components/SettingsHeader/SettingsHeader";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "#/components/Table/Table";
import { useTranslation } from "#/i18n/I18nProvider";
import { docs } from "#/utils/docs";

type ExternalAuthSettingsPageViewProps = {
	config: DeploymentValues;
};

export const ExternalAuthSettingsPageView: FC<
	ExternalAuthSettingsPageViewProps
> = ({ config }) => {
	const { t } = useTranslation();

	return (
		<>
			<SettingsHeader
				actions={<SettingsHeaderDocsLink href={docs("/admin/external-auth")} />}
			>
				<SettingsHeaderTitle>External Authentication</SettingsHeaderTitle>
				<SettingsHeaderDescription>
					{t("deployment.externalAuth.description")}
				</SettingsHeaderDescription>
			</SettingsHeader>

			<video
				autoPlay
				muted
				loop
				playsInline
				src="/external-auth.mp4"
				style={{
					maxWidth: "100%",
					borderRadius: 4,
				}}
			/>

			<div className="mt-6 mb-6">
				<Alert severity="info" actions={<PremiumBadge key="enterprise" />}>
					{t("deployment.externalAuth.premiumFeature")}
				</Alert>
			</div>

			<Table
				css={css`
					& td {
						padding-top: 24px;
						padding-bottom: 24px;
					}

					& td:last-child,
					& th:last-child {
						padding-left: 32px;
					}
				`}
			>
				<TableHeader>
					<TableRow>
						<TableHead className="w-1/3">{t("common.id")}</TableHead>
						<TableHead className="w-1/3">
							{t("deployment.oauth2.clientId")}
						</TableHead>
						<TableHead className="w-1/3">
							{t("deployment.externalAuth.match")}
						</TableHead>
					</TableRow>
				</TableHeader>
				<TableBody>
					{((config.external_auth === null ||
						config.external_auth?.length === 0) && (
						<TableRow>
							<TableCell colSpan={999}>
								<div className="text-center">
									{t("deployment.externalAuth.empty")}
								</div>
							</TableCell>
						</TableRow>
					)) ||
						config.external_auth?.map((git: ExternalAuthConfig) => {
							const name = git.id || git.type;
							return (
								<TableRow key={name}>
									<TableCell>{name}</TableCell>
									<TableCell>{git.client_id}</TableCell>
									<TableCell>{git.regex || t("health.notSet")}</TableCell>
								</TableRow>
							);
						})}
				</TableBody>
			</Table>
		</>
	);
};
