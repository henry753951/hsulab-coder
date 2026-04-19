import { css, type Interpolation, type Theme } from "@emotion/react";
import { PlusIcon } from "lucide-react";
import { type FC, useState } from "react";
import { Link as RouterLink } from "react-router";
import type { APIKeyWithOwner } from "#/api/typesGenerated";
import { Button } from "#/components/Button/Button";
import { Stack } from "#/components/Stack/Stack";
import { useTranslation } from "#/i18n/I18nProvider";
import { Section } from "../Section";
import { ConfirmDeleteDialog } from "./ConfirmDeleteDialog";
import { useTokensData } from "./hooks";
import { TokensPageView } from "./TokensPageView";

const cliCreateCommand = "coder tokens create";

const TokensPage: FC = () => {
	const { t } = useTranslation();
	const [tokenToDelete, setTokenToDelete] = useState<
		APIKeyWithOwner | undefined
	>(undefined);

	const {
		data: tokens,
		error: getTokensError,
		isFetching,
		isFetched,
		queryKey,
	} = useTokensData({
		// we currently do not show all tokens in the UI, even if
		// the user has read all permissions
		include_all: false,
		include_expired: false,
	});

	return (
		<>
			<Section
				title={t("settings.tokens.title")}
				css={styles.section}
				description={
					<>
						{t("settings.tokens.descriptionPrefix")}{" "}
						<code>{cliCreateCommand}</code>{" "}
						{t("settings.tokens.descriptionCommand")}.
					</>
				}
				layout="fluid"
			>
				<TokenActions />
				<TokensPageView
					tokens={tokens}
					isLoading={isFetching}
					hasLoaded={isFetched}
					getTokensError={getTokensError}
					onDelete={(token) => {
						setTokenToDelete(token);
					}}
				/>
			</Section>
			<ConfirmDeleteDialog
				queryKey={queryKey}
				token={tokenToDelete}
				setToken={setTokenToDelete}
			/>
		</>
	);
};

const TokenActions: FC = () => {
	const { t } = useTranslation();

	return (
		<Stack direction="row" justifyContent="end" className="mb-2">
			<Button asChild variant="outline">
				<RouterLink to="new">
					<PlusIcon />
					{t("settings.tokens.add")}
				</RouterLink>
			</Button>
		</Stack>
	);
};

const styles = {
	section: (theme) => css`
		& code {
			background: ${theme.palette.divider};
			font-size: 12px;
			padding: 2px 4px;
			color: ${theme.palette.text.primary};
			border-radius: 2px;
		}
	`,
} satisfies Record<string, Interpolation<Theme>>;

export default TokensPage;
