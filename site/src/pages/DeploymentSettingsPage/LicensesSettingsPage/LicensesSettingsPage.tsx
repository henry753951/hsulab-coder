import { type FC, useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "react-query";
import { useSearchParams } from "react-router";
import { toast } from "sonner";
import { API } from "#/api/api";
import { getErrorDetail, getErrorMessage } from "#/api/errors";
import { entitlements, refreshEntitlements } from "#/api/queries/entitlements";
import { insightsUserStatusCounts } from "#/api/queries/insights";
import { useEmbeddedMetadata } from "#/hooks/useEmbeddedMetadata";
import { useTranslation } from "#/i18n/I18nProvider";
import { pageTitle } from "#/utils/page";
import LicensesSettingsPageView from "./LicensesSettingsPageView";

const LicensesSettingsPage: FC = () => {
	const queryClient = useQueryClient();
	const { t } = useTranslation();
	const [searchParams, setSearchParams] = useSearchParams();
	const success = searchParams.get("success");
	const [confettiOn, setConfettiOn] = useState(false);

	const { metadata } = useEmbeddedMetadata();
	const entitlementsQuery = useQuery(entitlements(metadata.entitlements));

	const { data: userStatusCount } = useQuery(insightsUserStatusCounts());

	const refreshEntitlementsMutation = useMutation(
		refreshEntitlements(queryClient),
	);

	useEffect(() => {
		if (entitlementsQuery.error) {
			toast.error(
				getErrorMessage(
					entitlementsQuery.error,
					t("deployment.licenses.entitlements.fetchError"),
				),
				{
					description: getErrorDetail(entitlementsQuery.error),
				},
			);
		}
	}, [entitlementsQuery.error, t]);

	const { mutate: removeLicenseApi, isPending: isRemovingLicense } =
		useMutation({
			mutationFn: API.removeLicense,
			onSuccess: () => {
				toast.success(t("deployment.licenses.remove.success"));
				void queryClient.invalidateQueries({ queryKey: ["licenses"] });
			},
			onError: (error) => {
				toast.error(t("deployment.licenses.remove.error"), {
					description: getErrorDetail(error),
				});
			},
		});

	const { data: licenses, isLoading } = useQuery({
		queryKey: ["licenses"],
		queryFn: () => API.getLicenses(),
	});

	useEffect(() => {
		if (!success) {
			return;
		}

		setConfettiOn(true);
		const timeout = setTimeout(() => {
			setConfettiOn(false);
			setSearchParams();
		}, 2000);

		return () => {
			clearTimeout(timeout);
		};
	}, [setSearchParams, success]);

	return (
		<>
			<title>{pageTitle(t("deployment.licenses.pageTitle"))}</title>

			<LicensesSettingsPageView
				showConfetti={confettiOn}
				isLoading={isLoading}
				isRefreshing={refreshEntitlementsMutation.isPending}
				hasUserLimitEntitlementData={
					entitlementsQuery.data?.features.user_limit !== undefined
				}
				userLimitActual={entitlementsQuery.data?.features.user_limit?.actual}
				userLimitLimit={entitlementsQuery.data?.features.user_limit?.limit}
				licenses={licenses}
				isRemovingLicense={isRemovingLicense}
				removeLicense={(licenseId: number) => removeLicenseApi(licenseId)}
				activeUsers={userStatusCount?.active}
				managedAgentFeature={
					entitlementsQuery.data?.features.managed_agent_limit
				}
				aiGovernanceUserFeature={
					entitlementsQuery.data?.features.ai_governance_user_limit
				}
				refreshEntitlements={async () => {
					try {
						await refreshEntitlementsMutation.mutateAsync();
						toast.success(t("deployment.licenses.remove.success"));
					} catch (error) {
						toast.error(
							getErrorMessage(error, t("deployment.licenses.remove.error")),
							{
								description: getErrorDetail(error),
							},
						);
					}
				}}
			/>
		</>
	);
};

export default LicensesSettingsPage;
