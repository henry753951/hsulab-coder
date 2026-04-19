import { type FC, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "react-query";
import { toast } from "sonner";
import { getErrorDetail, getErrorMessage } from "#/api/errors";
import { getApps, revokeApp } from "#/api/queries/oauth2";
import { DeleteDialog } from "#/components/Dialogs/DeleteDialog/DeleteDialog";
import { useAuthenticated } from "#/hooks/useAuthenticated";
import { useTranslation } from "#/i18n/I18nProvider";
import { Section } from "../Section";
import OAuth2ProviderPageView from "./OAuth2ProviderPageView";

const OAuth2ProviderPage: FC = () => {
	const { user: me } = useAuthenticated();
	const { t } = useTranslation();
	const queryClient = useQueryClient();
	const userOAuth2AppsQuery = useQuery(getApps(me.id));
	const revokeAppMutation = useMutation(revokeApp(queryClient, me.id));
	const [appIdToRevoke, setAppIdToRevoke] = useState<string>();
	const appToRevoke = userOAuth2AppsQuery.data?.find(
		(app) => app.id === appIdToRevoke,
	);

	return (
		<Section title={t("common.oauth2Applications")} layout="fluid">
			<OAuth2ProviderPageView
				isLoading={userOAuth2AppsQuery.isLoading}
				error={userOAuth2AppsQuery.error}
				apps={userOAuth2AppsQuery.data}
				revoke={(app) => {
					setAppIdToRevoke(app.id);
				}}
			/>
			{appToRevoke !== undefined && (
				<DeleteDialog
					title={t("settings.oauth2.revoke.title")}
					verb="Revoking"
					info={t(
						'This will invalidate any tokens created by the OAuth2 application "{appName}".',
						{ appName: appToRevoke.name },
					)}
					label={t("settings.oauth2.revoke.label")}
					isOpen
					confirmLoading={revokeAppMutation.isPending}
					name={appToRevoke.name}
					entity="application"
					onCancel={() => setAppIdToRevoke(undefined)}
					onConfirm={async () => {
						try {
							await revokeAppMutation.mutateAsync(appToRevoke.id);
							toast.success(
								t('OAuth2 application "{appName}" revoked successfully.', {
									appName: appToRevoke.name,
								}),
							);
							setAppIdToRevoke(undefined);
						} catch (error) {
							toast.error(
								getErrorMessage(error, t("settings.oauth2.revoke.error")),
								{
									description: getErrorDetail(error),
								},
							);
						}
					}}
				/>
			)}
		</Section>
	);
};

export default OAuth2ProviderPage;
