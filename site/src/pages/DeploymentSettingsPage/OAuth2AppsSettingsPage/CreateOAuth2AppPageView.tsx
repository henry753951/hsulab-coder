import { ChevronLeftIcon } from "lucide-react";
import type { FC } from "react";
import { Link as RouterLink } from "react-router";
import type * as TypesGen from "#/api/typesGenerated";
import { ErrorAlert } from "#/components/Alert/ErrorAlert";
import { Button } from "#/components/Button/Button";
import {
	SettingsHeader,
	SettingsHeaderDescription,
	SettingsHeaderTitle,
} from "#/components/SettingsHeader/SettingsHeader";
import { Stack } from "#/components/Stack/Stack";
import { useTranslation } from "#/i18n/I18nProvider";
import { OAuth2AppForm } from "./OAuth2AppForm";

type CreateOAuth2AppProps = {
	isUpdating: boolean;
	createApp: (req: TypesGen.PostOAuth2ProviderAppRequest) => void;
	error?: unknown;
	defaultValues?: {
		name: string;
		callback_url: string;
		icon: string;
	};
	canCreateApp: boolean;
};

export const CreateOAuth2AppPageView: FC<CreateOAuth2AppProps> = ({
	isUpdating,
	createApp,
	error,
	defaultValues,
	canCreateApp,
}) => {
	const { t } = useTranslation();

	return (
		<>
			<Stack
				alignItems="baseline"
				direction="row"
				justifyContent="space-between"
			>
				<SettingsHeader>
					<SettingsHeaderTitle>Add an OAuth2 application</SettingsHeaderTitle>
					<SettingsHeaderDescription>
						{t("deployment.oauth2.form.description")}
					</SettingsHeaderDescription>
				</SettingsHeader>

				<Button variant="outline" asChild>
					<RouterLink to="/deployment/oauth2-provider/apps">
						<ChevronLeftIcon />
						{t("deployment.oauth2.all")}
					</RouterLink>
				</Button>
			</Stack>

			<Stack>
				{error ? <ErrorAlert error={error} /> : undefined}
				<OAuth2AppForm
					onSubmit={createApp}
					isUpdating={isUpdating}
					error={error}
					defaultValues={defaultValues}
					disabled={!canCreateApp}
				/>
			</Stack>
		</>
	);
};
