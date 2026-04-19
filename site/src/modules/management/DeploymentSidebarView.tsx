import { ArrowUpRight } from "lucide-react";
import type { FC } from "react";
import type { BuildInfoResponse, Experiment } from "#/api/typesGenerated";
import {
	Sidebar as BaseSidebar,
	SettingsSidebarNavItem as SidebarNavItem,
} from "#/components/Sidebar/Sidebar";
import { Stack } from "#/components/Stack/Stack";
import { useTranslation } from "#/i18n/I18nProvider";
import type { Permissions } from "#/modules/permissions";
import { isDevBuild } from "#/utils/buildInfo";

interface DeploymentSidebarViewProps {
	/** Site-wide permissions. */
	permissions: Permissions;
	showOrganizations: boolean;
	hasPremiumLicense: boolean;
	experiments: Experiment[];
	buildInfo: BuildInfoResponse;
}

/**
 * Displays navigation for deployment settings.  If active, highlight the main
 * menu heading.
 */
export const DeploymentSidebarView: FC<DeploymentSidebarViewProps> = ({
	permissions,
	showOrganizations,
	hasPremiumLicense,
	experiments,
	buildInfo,
}) => {
	const { t } = useTranslation();

	return (
		<BaseSidebar>
			<div className="flex flex-col gap-1">
				{permissions.viewDeploymentConfig && (
					<SidebarNavItem href="/deployment/overview">
						{t("sidebar.deployment.overview")}
					</SidebarNavItem>
				)}
				{permissions.viewAllLicenses && (
					<SidebarNavItem href="/deployment/licenses">
						{t("sidebar.deployment.licenses")}
					</SidebarNavItem>
				)}
				{permissions.editDeploymentConfig && (
					<SidebarNavItem href="/deployment/appearance">
						{t("sidebar.deployment.appearance")}
					</SidebarNavItem>
				)}
				{permissions.viewDeploymentConfig && (
					<SidebarNavItem href="/deployment/userauth">
						{t("sidebar.deployment.userAuthentication")}
					</SidebarNavItem>
				)}
				{permissions.viewDeploymentConfig && (
					<SidebarNavItem href="/deployment/external-auth">
						{t("sidebar.deployment.externalAuthentication")}
					</SidebarNavItem>
				)}
				{permissions.viewDeploymentConfig &&
					(experiments.includes("oauth2") || isDevBuild(buildInfo)) && (
						<SidebarNavItem href="/deployment/oauth2-provider/apps">
							{t("sidebar.deployment.oauth2Applications")}
						</SidebarNavItem>
					)}
				{permissions.viewDeploymentConfig && (
					<SidebarNavItem href="/deployment/network">
						{t("sidebar.deployment.network")}
					</SidebarNavItem>
				)}
				{permissions.readWorkspaceProxies && (
					<SidebarNavItem href="/deployment/workspace-proxies">
						{t("sidebar.deployment.workspaceProxies")}
					</SidebarNavItem>
				)}
				{permissions.viewDeploymentConfig && (
					<SidebarNavItem href="/deployment/security">
						{t("sidebar.deployment.security")}
					</SidebarNavItem>
				)}
				{permissions.viewDeploymentConfig && (
					<SidebarNavItem href="/deployment/observability">
						{t("sidebar.deployment.observability")}
					</SidebarNavItem>
				)}
				{permissions.viewDeploymentConfig && (
					<SidebarNavItem href="/deployment/ai-governance">
						{t("sidebar.deployment.aiGovernance")}
					</SidebarNavItem>
				)}
				{permissions.viewAllUsers && (
					<SidebarNavItem href="/deployment/users">
						{t("sidebar.deployment.users")}
					</SidebarNavItem>
				)}
				{permissions.viewAnyGroup && (
					<SidebarNavItem href="/deployment/groups">
						<Stack direction="row" alignItems="center" spacing={0.5}>
							{t("sidebar.deployment.groups")}{" "}
							{showOrganizations && <ArrowUpRight size={16} />}
						</Stack>
					</SidebarNavItem>
				)}
				{permissions.viewOrganizationIDPSyncSettings && (
					<SidebarNavItem href="/deployment/idp-org-sync">
						{t("sidebar.deployment.idpOrganizationSync")}
					</SidebarNavItem>
				)}
				{permissions.viewNotificationTemplate && (
					<SidebarNavItem href="/deployment/notifications">
						<div className="flex flex-row items-center gap-2">
							<span>{t("sidebar.deployment.notifications")}</span>
						</div>
					</SidebarNavItem>
				)}
				{!hasPremiumLicense && (
					<SidebarNavItem href="/deployment/premium">
						{t("sidebar.deployment.premium")}
					</SidebarNavItem>
				)}
			</div>
		</BaseSidebar>
	);
};
