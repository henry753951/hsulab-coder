import type { FC } from "react";
import { useTranslation } from "#/i18n/I18nProvider";
import { useDashboard } from "#/modules/dashboard/useDashboard";
import { pageTitle } from "#/utils/page";
import { PremiumPageView } from "./PremiumPageView";

const PremiumPage: FC = () => {
	const { entitlements } = useDashboard();
	const { t } = useTranslation();

	return (
		<>
			<title>{pageTitle(t("deployment.premium.pageTitle"))}</title>

			<PremiumPageView isEnterprise={entitlements.has_license} />
		</>
	);
};

export default PremiumPage;
