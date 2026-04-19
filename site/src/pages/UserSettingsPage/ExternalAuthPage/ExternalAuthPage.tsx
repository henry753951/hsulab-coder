import { type FC, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "react-query";
import { toast } from "sonner";
import { getErrorDetail, getErrorMessage } from "#/api/errors";
import {
	externalAuths,
	unlinkExternalAuths,
	validateExternalAuth,
} from "#/api/queries/externalAuth";
import type { ExternalAuthLinkProvider } from "#/api/typesGenerated";
import { DeleteDialog } from "#/components/Dialogs/DeleteDialog/DeleteDialog";
import { useTranslation } from "#/i18n/I18nProvider";
import { Section } from "../Section";
import { ExternalAuthPageView } from "./ExternalAuthPageView";

const ExternalAuthPage: FC = () => {
	const { t } = useTranslation();
	const queryClient = useQueryClient();
	// This is used to tell the child components something was unlinked and things
	// need to be refetched
	const [unlinked, setUnlinked] = useState(0);

	const externalAuthsQuery = useQuery(externalAuths());
	const [appToUnlink, setAppToUnlink] = useState<ExternalAuthLinkProvider>();
	const unlinkAppMutation = useMutation(unlinkExternalAuths(queryClient));
	const validateAppMutation = useMutation(validateExternalAuth(queryClient));

	return (
		<Section title={t("common.externalAuthentication")} layout="fluid">
			<ExternalAuthPageView
				isLoading={externalAuthsQuery.isLoading}
				getAuthsError={externalAuthsQuery.error}
				auths={externalAuthsQuery.data}
				unlinked={unlinked}
				onUnlinkExternalAuth={(provider) => {
					setAppToUnlink(provider);
				}}
				onValidateExternalAuth={async (providerID: string) => {
					try {
						const data = await validateAppMutation.mutateAsync(providerID);
						if (data.authenticated) {
							toast.success(t("settings.externalAuth.validate.success"));
						} else {
							toast.error(t("settings.externalAuth.validate.invalid"), {
								description: t("settings.externalAuth.validate.reauthenticate"),
							});
						}
					} catch (error) {
						toast.error(
							getErrorMessage(error, t("settings.externalAuth.validate.error")),
							{
								description: getErrorDetail(error),
							},
						);
					}
				}}
			/>
			<DeleteDialog
				key={appToUnlink?.id}
				title={t("settings.externalAuth.unlink.title")}
				verb="Unlinking"
				info={
					appToUnlink?.supports_revocation
						? t("settings.externalAuth.unlink.revokeInfo")
						: t("settings.externalAuth.unlink.noRevokeInfo")
				}
				label={t("settings.externalAuth.unlink.label")}
				isOpen={appToUnlink !== undefined}
				confirmLoading={unlinkAppMutation.isPending}
				name={appToUnlink?.id ?? ""}
				entity="application"
				onCancel={() => setAppToUnlink(undefined)}
				onConfirm={async () => {
					if (!appToUnlink) {
						return;
					}
					try {
						const unlinkResp = await unlinkAppMutation.mutateAsync(
							appToUnlink.id,
						);
						// setAppToUnlink closes the modal
						setAppToUnlink(undefined);
						// refetch repopulates the external auth data
						await externalAuthsQuery.refetch();
						// this tells our child components to refetch their data
						// as at least 1 provider was unlinked.
						setUnlinked(unlinked + 1);
						toast.success(
							unlinkResp.token_revoked
								? t("settings.externalAuth.unlink.revokedSuccess")
								: t("settings.externalAuth.unlink.success"),
						);
					} catch (e) {
						toast.error(
							getErrorMessage(e, t("settings.externalAuth.unlink.error")),
							{
								description: getErrorDetail(e),
							},
						);
					}
				}}
			/>
		</Section>
	);
};

export default ExternalAuthPage;
