import TextField from "@mui/material/TextField";
import type { FC, ReactNode } from "react";
import { isApiValidationError, mapApiErrorToFieldErrors } from "#/api/errors";
import type * as TypesGen from "#/api/typesGenerated";
import { Button } from "#/components/Button/Button";
import { Spinner } from "#/components/Spinner/Spinner";
import { useTranslation } from "#/i18n/I18nProvider";

type OAuth2AppFormProps = {
	app?: TypesGen.OAuth2ProviderApp;
	onSubmit: (data: {
		name: string;
		callback_url: string;
		icon: string;
	}) => void;
	error?: unknown;
	isUpdating: boolean;
	actions?: ReactNode;
	defaultValues?: {
		name: string;
		callback_url: string;
		icon: string;
	};
	disabled: boolean;
};

export const OAuth2AppForm: FC<OAuth2AppFormProps> = ({
	app,
	onSubmit,
	error,
	isUpdating,
	actions,
	defaultValues,
	disabled,
}) => {
	const { t } = useTranslation();
	const apiValidationErrors = isApiValidationError(error)
		? mapApiErrorToFieldErrors(error.response.data)
		: undefined;

	return (
		<form
			className="mt-2.5"
			onSubmit={(event) => {
				event.preventDefault();
				const formData = new FormData(event.target as HTMLFormElement);
				onSubmit({
					name: formData.get("name") as string,
					callback_url: formData.get("callback_url") as string,
					icon: formData.get("icon") as string,
				});
			}}
		>
			<div className="flex flex-col gap-5">
				<TextField
					name="name"
					label={t("deployment.oauth2.form.applicationName")}
					defaultValue={app?.name ?? defaultValues?.name}
					error={Boolean(apiValidationErrors?.name)}
					helperText={
						apiValidationErrors?.name ||
						t("deployment.oauth2.form.applicationNameHelper")
					}
					disabled={disabled}
					autoFocus
					fullWidth
				/>
				<TextField
					name="callback_url"
					label={t("deployment.oauth2.form.callbackUrl")}
					defaultValue={app?.callback_url ?? defaultValues?.callback_url}
					error={Boolean(apiValidationErrors?.callback_url)}
					helperText={
						apiValidationErrors?.callback_url ||
						t("deployment.oauth2.form.callbackUrlHelper")
					}
					disabled={disabled}
					fullWidth
				/>
				<TextField
					name="icon"
					label={t("deployment.oauth2.form.applicationIcon")}
					defaultValue={app?.icon ?? defaultValues?.icon}
					error={Boolean(apiValidationErrors?.icon)}
					helperText={
						apiValidationErrors?.icon ||
						t("deployment.oauth2.form.applicationIconHelper")
					}
					disabled={disabled}
					fullWidth
				/>

				<div className="flex flex-row gap-4">
					<Button disabled={isUpdating || disabled} type="submit">
						<Spinner loading={isUpdating} />
						{app
							? t("deployment.oauth2.form.update")
							: t("deployment.oauth2.form.create")}
					</Button>
					{actions}
				</div>
			</div>
		</form>
	);
};
