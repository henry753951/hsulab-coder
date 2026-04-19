import type { FC } from "react";
import { toast } from "sonner";
import { getErrorDetail, getErrorMessage } from "#/api/errors";
import type { APIKeyWithOwner } from "#/api/typesGenerated";
import { ConfirmDialog } from "#/components/Dialogs/ConfirmDialog/ConfirmDialog";
import { useTranslation } from "#/i18n/I18nProvider";
import { useDeleteToken } from "./hooks";

interface ConfirmDeleteDialogProps {
	queryKey: (string | boolean)[];
	token: APIKeyWithOwner | undefined;
	setToken: (arg: APIKeyWithOwner | undefined) => void;
}

export const ConfirmDeleteDialog: FC<ConfirmDeleteDialogProps> = ({
	queryKey,
	token,
	setToken,
}) => {
	const { t } = useTranslation();
	const tokenName = token?.token_name;

	const { mutate: deleteToken, isPending: isDeleting } =
		useDeleteToken(queryKey);

	const onDeleteSuccess = () => {
		toast.success(t("settings.tokens.delete.success"));
		setToken(undefined);
	};

	const onDeleteError = (error: Error) => {
		const message = getErrorMessage(error, t("settings.tokens.delete.error"));
		toast.error(message, {
			description: getErrorDetail(error),
		});
		setToken(undefined);
	};

	return (
		<ConfirmDialog
			type="delete"
			title={t("settings.tokens.delete.title")}
			description={t("settings.tokens.delete.description", {
				tokenName: tokenName ?? "",
			})}
			open={Boolean(token) || isDeleting}
			confirmLoading={isDeleting}
			onConfirm={() => {
				if (!token) {
					return;
				}
				deleteToken(token.id, {
					onError: onDeleteError,
					onSuccess: onDeleteSuccess,
				});
			}}
			onClose={() => {
				setToken(undefined);
			}}
		/>
	);
};
