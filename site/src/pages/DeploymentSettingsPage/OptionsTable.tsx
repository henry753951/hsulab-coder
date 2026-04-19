import type { FC } from "react";
import type { SerpentOption } from "#/api/typesGenerated";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "#/components/Table/Table";
import { useTranslation } from "#/i18n/I18nProvider";
import type { TranslationKey } from "#/i18n/types";
import {
	OptionConfig,
	OptionConfigFlag,
	OptionDescription,
	OptionName,
	OptionValue,
} from "./Option";
import { optionValue } from "./optionValue";

interface OptionsTableProps {
	options: readonly SerpentOption[];
	additionalValues?: readonly string[];
}

const OptionsTable: FC<OptionsTableProps> = ({ options, additionalValues }) => {
	const { t } = useTranslation();

	if (options.length === 0) {
		return <p>{t("health.noOptions")}</p>;
	}

	return (
		<Table className="options-table">
			<TableHeader>
				<TableRow>
					<TableHead className="w-1/2">{t("health.option")}</TableHead>
					<TableHead className="w-1/2">{t("health.value")}</TableHead>
				</TableRow>
			</TableHeader>
			<TableBody>
				{Object.values(options).map((option) => {
					return (
						<TableRow key={option.flag} className={`option-${option.flag}`}>
							<TableCell>
								<OptionName>
									{deploymentOptionText(option.name, optionNameKeys, t)}
								</OptionName>
								<OptionDescription>
									{deploymentOptionText(
										option.description,
										optionDescriptionKeys,
										t,
									)}
								</OptionDescription>
								<div className="pt-2 flex flex-wrap gap-2">
									{option.flag && (
										<OptionConfig isSource={option.value_source === "flag"}>
											<OptionConfigFlag>CLI</OptionConfigFlag>
											--{option.flag}
										</OptionConfig>
									)}
									{option.flag_shorthand && (
										<OptionConfig isSource={option.value_source === "flag"}>
											<OptionConfigFlag>CLI</OptionConfigFlag>-
											{option.flag_shorthand}
										</OptionConfig>
									)}
									{option.env && (
										<OptionConfig isSource={option.value_source === "env"}>
											<OptionConfigFlag>ENV</OptionConfigFlag>
											{option.env}
										</OptionConfig>
									)}
									{option.yaml && (
										<OptionConfig isSource={option.value_source === "yaml"}>
											<OptionConfigFlag>YAML</OptionConfigFlag>
											{option.yaml}
										</OptionConfig>
									)}
								</div>
							</TableCell>

							<TableCell>
								<OptionValue>
									{optionValue(option, additionalValues)}
								</OptionValue>
							</TableCell>
						</TableRow>
					);
				})}
			</TableBody>
		</Table>
	);
};

export default OptionsTable;

const optionNameKeys: Record<string, TranslationKey> = {
	"Access URL": "deployment.options.accessUrl.name",
	"Wildcard Access URL": "deployment.options.wildcardAccessUrl.name",
	Experiments: "deployment.options.experiments.name",
};

const optionDescriptionKeys: Record<string, TranslationKey> = {
	"The URL that users will use to access the Coder deployment.":
		"deployment.options.accessUrl.description",
	'Specifies the wildcard hostname to use for workspace applications in the form "*.example.com".':
		"deployment.options.wildcardAccessUrl.description",
	"Enable one or more experiments. These are not ready for production. Separate multiple experiments with commas, or enter '*' to opt-in to all available experiments.":
		"deployment.options.experiments.description",
};

function deploymentOptionText(
	text: string | undefined,
	keys: Record<string, TranslationKey>,
	t: ReturnType<typeof useTranslation>["t"],
): string {
	if (!text) {
		return "";
	}

	const key = keys[text];
	return key ? t(key) : text;
}
