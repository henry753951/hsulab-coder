import TextField from "@mui/material/TextField";
import { type FormikTouched, useFormik } from "formik";
import type { FC } from "react";
import * as Yup from "yup";
import type { UpdateUserProfileRequest } from "#/api/typesGenerated";
import { ErrorAlert } from "#/components/Alert/ErrorAlert";
import { Button } from "#/components/Button/Button";
import { Form, FormFields } from "#/components/Form/Form";
import { Spinner } from "#/components/Spinner/Spinner";
import { useTranslation } from "#/i18n/I18nProvider";
import {
	getFormHelpers,
	nameValidator,
	onChangeTrimmed,
} from "#/utils/formUtils";

const validationSchema = Yup.object({
	username: nameValidator("Username"),
	name: Yup.string(),
});

interface AccountFormProps {
	editable: boolean;
	email: string;
	isLoading: boolean;
	initialValues: UpdateUserProfileRequest;
	onSubmit: (values: UpdateUserProfileRequest) => void;
	updateProfileError?: unknown;
	// initialTouched is only used for testing the error state of the form.
	initialTouched?: FormikTouched<UpdateUserProfileRequest>;
}

export const AccountForm: FC<AccountFormProps> = ({
	editable,
	email,
	isLoading,
	onSubmit,
	initialValues,
	updateProfileError,
	initialTouched,
}) => {
	const { t } = useTranslation();
	const form = useFormik({
		initialValues,
		validationSchema,
		onSubmit,
		initialTouched,
	});
	const getFieldHelpers = getFormHelpers(form, updateProfileError);

	return (
		<Form onSubmit={form.handleSubmit}>
			<FormFields>
				{Boolean(updateProfileError) && (
					<ErrorAlert error={updateProfileError} />
				)}

				<TextField disabled fullWidth label={t("common.email")} value={email} />
				<TextField
					{...getFieldHelpers("username")}
					onChange={onChangeTrimmed(form)}
					aria-disabled={!editable}
					autoComplete="username"
					disabled={!editable}
					fullWidth
					label={t("common.username")}
				/>
				<TextField
					{...getFieldHelpers("name")}
					autoComplete="name"
					fullWidth
					onBlur={(e) => {
						e.target.value = e.target.value.trim();
						form.handleChange(e);
					}}
					label={t("common.name")}
					helperText={t(
						'The human-readable name is optional and can be accessed in a template via the "data.coder_workspace_owner.me.full_name" property.',
					)}
				/>

				<div>
					<Button disabled={isLoading} type="submit">
						<Spinner loading={isLoading} />
						{t("settings.account.update")}
					</Button>
				</div>
			</FormFields>
		</Form>
	);
};
