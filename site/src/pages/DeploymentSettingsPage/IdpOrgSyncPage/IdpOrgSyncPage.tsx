import { type FC, useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "react-query";
import { toast } from "sonner";
import { getErrorDetail, getErrorMessage } from "#/api/errors";
import { deploymentIdpSyncFieldValues } from "#/api/queries/deployment";
import {
	organizationIdpSyncSettings,
	patchOrganizationSyncSettings,
} from "#/api/queries/idpsync";
import { ChooseOne, Cond } from "#/components/Conditionals/ChooseOne";
import { Link } from "#/components/Link/Link";
import { Loader } from "#/components/Loader/Loader";
import { PaywallPremium } from "#/components/Paywall/PaywallPremium";
import { useTranslation } from "#/i18n/I18nProvider";
import { useDashboard } from "#/modules/dashboard/useDashboard";
import { useFeatureVisibility } from "#/modules/dashboard/useFeatureVisibility";
import { docs } from "#/utils/docs";
import { pageTitle } from "#/utils/page";
import { ExportPolicyButton } from "./ExportPolicyButton";
import { IdpOrgSyncPageView } from "./IdpOrgSyncPageView";

const IdpOrgSyncPage: FC = () => {
	const queryClient = useQueryClient();
	const { t } = useTranslation();
	// IdP sync does not have its own entitlement and is based on templace_rbac
	const { template_rbac: isIdpSyncEnabled } = useFeatureVisibility();
	const { organizations } = useDashboard();
	const settingsQuery = useQuery(organizationIdpSyncSettings(isIdpSyncEnabled));

	const [field, setField] = useState("");
	useEffect(() => {
		if (!settingsQuery.data) {
			return;
		}

		setField(settingsQuery.data.field);
	}, [settingsQuery.data]);

	const fieldValuesQuery = useQuery({
		...deploymentIdpSyncFieldValues(field),
		enabled: Boolean(field),
	});

	const patchOrganizationSyncSettingsMutation = useMutation(
		patchOrganizationSyncSettings(queryClient),
	);

	useEffect(() => {
		if (patchOrganizationSyncSettingsMutation.error) {
			toast.error(
				getErrorMessage(
					patchOrganizationSyncSettingsMutation.error,
					t("deployment.idpOrgSync.update.error"),
				),
			);
		}
	}, [patchOrganizationSyncSettingsMutation.error, t]);

	if (settingsQuery.isLoading) {
		return <Loader />;
	}

	return (
		<>
			<title>{pageTitle(t("deployment.idpOrgSync.title"))}</title>

			<div className="flex flex-col gap-12">
				<header className="flex flex-row items-baseline justify-between">
					<div className="flex flex-col gap-2">
						<h1 className="text-3xl m-0">{t("deployment.idpOrgSync.title")}</h1>
						<p className="flex flex-row gap-1 text-sm text-content-secondary font-medium m-0">
							{t("deployment.idpOrgSync.description")}
							<Link href={docs("/admin/users/idp-sync#organization-sync")}>
								{t("common.viewDocs")}
							</Link>
						</p>
					</div>
					<ExportPolicyButton syncSettings={settingsQuery.data} />
				</header>
				<ChooseOne>
					<Cond condition={!isIdpSyncEnabled}>
						<PaywallPremium
							message={t("deployment.idpOrgSync.paywall.title")}
							description={t("deployment.idpOrgSync.paywall.description")}
							documentationLink={docs("/admin/users/idp-sync")}
						/>
					</Cond>
					<Cond>
						<IdpOrgSyncPageView
							organizationSyncSettings={settingsQuery.data}
							claimFieldValues={fieldValuesQuery.data}
							organizations={organizations}
							onSyncFieldChange={setField}
							onSubmit={async (data) => {
								try {
									await patchOrganizationSyncSettingsMutation.mutateAsync(data);
									toast.success(t("deployment.idpOrgSync.update.success"));
								} catch (error) {
									toast.error(
										getErrorMessage(
											error,
											t("deployment.idpOrgSync.update.failed"),
										),
										{
											description: getErrorDetail(error),
										},
									);
								}
							}}
							error={settingsQuery.error || fieldValuesQuery.error}
						/>
					</Cond>
				</ChooseOne>
			</div>
		</>
	);
};

export default IdpOrgSyncPage;
