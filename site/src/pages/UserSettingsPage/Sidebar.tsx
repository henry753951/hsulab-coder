import {
	BellIcon,
	BrushIcon,
	CalendarCogIcon,
	FingerprintIcon,
	KeyIcon,
	LockIcon,
	ShieldIcon,
	UserIcon,
} from "lucide-react";
import type { FC } from "react";
import type { User } from "#/api/typesGenerated";
import { Avatar } from "#/components/Avatar/Avatar";
import { GitIcon } from "#/components/Icons/GitIcon";
import {
	Sidebar as BaseSidebar,
	SidebarHeader,
	SidebarNavItem,
} from "#/components/Sidebar/Sidebar";
import { useTranslation } from "#/i18n/I18nProvider";
import { useDashboard } from "#/modules/dashboard/useDashboard";
import { isDevBuild } from "#/utils/buildInfo";

interface SidebarProps {
	user: User;
}

export const Sidebar: FC<SidebarProps> = ({ user }) => {
	const { entitlements, experiments, buildInfo } = useDashboard();
	const { t } = useTranslation();
	const showSchedulePage =
		entitlements.features.advanced_template_scheduling.enabled;

	return (
		<BaseSidebar>
			<SidebarHeader
				avatar={<Avatar fallback={user.username} src={user.avatar_url} />}
				title={user.username}
				subtitle={user.email}
			/>
			<SidebarNavItem href="account" icon={UserIcon}>
				{t("sidebar.settings.account")}
			</SidebarNavItem>
			<SidebarNavItem href="appearance" icon={BrushIcon}>
				{t("sidebar.settings.appearance")}
			</SidebarNavItem>
			<SidebarNavItem href="external-auth" icon={GitIcon}>
				{t("sidebar.settings.externalAuthentication")}
			</SidebarNavItem>
			{(experiments.includes("oauth2") || isDevBuild(buildInfo)) && (
				<SidebarNavItem href="oauth2-provider" icon={ShieldIcon}>
					{t("sidebar.settings.oauth2Applications")}
				</SidebarNavItem>
			)}
			{showSchedulePage && (
				<SidebarNavItem href="schedule" icon={CalendarCogIcon}>
					{t("sidebar.settings.schedule")}
				</SidebarNavItem>
			)}
			<SidebarNavItem href="security" icon={LockIcon}>
				{t("sidebar.settings.security")}
			</SidebarNavItem>
			<SidebarNavItem href="ssh-keys" icon={FingerprintIcon}>
				{t("sidebar.settings.sshKeys")}
			</SidebarNavItem>
			<SidebarNavItem href="tokens" icon={KeyIcon}>
				{t("sidebar.settings.tokens")}
			</SidebarNavItem>
			<SidebarNavItem href="notifications" icon={BellIcon}>
				{t("sidebar.settings.notifications")}
			</SidebarNavItem>
		</BaseSidebar>
	);
};
