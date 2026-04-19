import type { FC } from "react";
import { useMutation } from "react-query";
import { useNavigate } from "react-router";
import { toast } from "sonner";
import { API } from "#/api/api";
import { getErrorDetail } from "#/api/errors";
import { useTranslation } from "#/i18n/I18nProvider";
import { pageTitle } from "#/utils/page";
import { AddNewLicensePageView } from "./AddNewLicensePageView";

const AddNewLicensePage: FC = () => {
	const navigate = useNavigate();
	const { t } = useTranslation();

	const {
		mutate: saveLicenseKeyApi,
		isPending: isCreating,
		error: savingLicenseError,
	} = useMutation({
		mutationFn: API.createLicense,
		onSuccess: () => {
			toast.success(t("deployment.licenses.add.success"));
			navigate("/deployment/licenses?success=true");
		},
		onError: (error) =>
			toast.error(t("deployment.licenses.add.error"), {
				description: getErrorDetail(error),
			}),
	});

	function saveLicenseKey(licenseKey: string) {
		saveLicenseKeyApi(
			{ license: licenseKey },
			{
				onSuccess: () => {
					toast.success(t("deployment.licenses.add.success"));
					navigate("/deployment/licenses?success=true");
				},
				onError: (error) =>
					toast.error(t("deployment.licenses.add.error"), {
						description: getErrorDetail(error),
					}),
			},
		);
	}

	return (
		<>
			<title>{pageTitle(t("deployment.licenses.pageTitle"))}</title>

			<AddNewLicensePageView
				isSavingLicense={isCreating}
				savingLicenseError={savingLicenseError}
				onSaveLicenseKey={saveLicenseKey}
			/>
		</>
	);
};

export default AddNewLicensePage;
