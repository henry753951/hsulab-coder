import { useTheme } from "@emotion/react";
import type { FC } from "react";
import { useMutation } from "react-query";
import { toast } from "sonner";
import { API } from "#/api/api";
import { getErrorDetail } from "#/api/errors";
import { Button } from "#/components/Button/Button";
import { Spinner } from "#/components/Spinner/Spinner";
import { useTranslation } from "#/i18n/I18nProvider";

type TroubleshootingProps = {
	canEdit?: boolean;
};

export const Troubleshooting: FC<TroubleshootingProps> = ({
	canEdit = true,
}) => {
	const { t } = useTranslation();
	const { mutate: sendTestNotificationApi, isPending } = useMutation({
		mutationFn: API.postTestNotification,
		onSuccess: () => toast.success(t("deployment.notifications.test.success")),
		onError: (error) =>
			toast.error(t("deployment.notifications.test.error"), {
				description: getErrorDetail(error),
			}),
	});

	const theme = useTheme();
	return (
		<>
			<div
				css={{
					fontSize: 14,
					color: theme.palette.text.secondary,
					lineHeight: "160%",
					marginBottom: 16,
				}}
			>
				{t("deployment.notifications.troubleshooting.description")}
			</div>
			<div>
				<span>
					<Button
						variant="outline"
						size="sm"
						disabled={isPending || !canEdit}
						onClick={() => {
							sendTestNotificationApi();
						}}
					>
						<Spinner loading={isPending} />
						{t("deployment.notifications.troubleshooting.send")}
					</Button>
				</span>
			</div>
		</>
	);
};
