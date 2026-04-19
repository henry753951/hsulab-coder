import { useTheme } from "@emotion/react";
import { MapPinIcon } from "lucide-react";
import type { FC } from "react";
import { Link, useOutletContext } from "react-router";
import type {
	HealthcheckReport,
	HealthSeverity,
	NetcheckReport,
} from "#/api/typesGenerated";
import { Alert } from "#/components/Alert/Alert";
import { Button } from "#/components/Button/Button";
import {
	Table,
	TableBody,
	TableCell,
	TableRow,
} from "#/components/Table/Table";
import { useTranslation } from "#/i18n/I18nProvider";
import { pageTitle } from "#/utils/page";
import {
	Header,
	HeaderTitle,
	HealthMessageDocsLink,
	HealthyDot,
	Logs,
	Main,
	SectionLabel,
	StatusIcon,
} from "./Content";
import { DismissWarningButton } from "./DismissWarningButton";
import { healthyColor } from "./healthyColor";

type BooleanKeys<T> = {
	[K in keyof T]: T[K] extends boolean | null ? K : never;
}[keyof T];

interface FlagInfo {
	labelKey: Parameters<ReturnType<typeof useTranslation>["t"]>[0];
	descriptionKey: Parameters<ReturnType<typeof useTranslation>["t"]>[0];
	invert?: boolean;
}

const flagDescriptions: Record<BooleanKeys<NetcheckReport>, FlagInfo> = {
	UDP: {
		labelKey: "health.derp.udp",
		descriptionKey: "health.derp.udp.description",
	},
	IPv6: {
		labelKey: "health.derp.ipv6",
		descriptionKey: "health.derp.ipv6.description",
	},
	IPv4: {
		labelKey: "health.derp.ipv4",
		descriptionKey: "health.derp.ipv4.description",
	},
	IPv6CanSend: {
		labelKey: "health.derp.ipv6Send",
		descriptionKey: "health.derp.ipv6Send.description",
	},
	IPv4CanSend: {
		labelKey: "health.derp.ipv4Send",
		descriptionKey: "health.derp.ipv4Send.description",
	},
	OSHasIPv6: {
		labelKey: "health.derp.osIpv6Support",
		descriptionKey: "health.derp.osIpv6Support.description",
	},
	ICMPv4: {
		labelKey: "health.derp.icmpPing",
		descriptionKey: "health.derp.icmpPing.description",
	},
	MappingVariesByDestIP: {
		labelKey: "health.derp.noSymmetricNat",
		descriptionKey: "health.derp.noSymmetricNat.description",
		invert: true,
	},
	HairPinning: {
		labelKey: "health.derp.natHairpinning",
		descriptionKey: "health.derp.natHairpinning.description",
	},
	UPnP: {
		labelKey: "health.derp.upnp",
		descriptionKey: "health.derp.upnp.description",
	},
	PMP: {
		labelKey: "health.derp.natPmp",
		descriptionKey: "health.derp.natPmp.description",
	},
	PCP: {
		labelKey: "health.derp.pcp",
		descriptionKey: "health.derp.pcp.description",
	},
	CaptivePortal: {
		labelKey: "health.derp.noCaptivePortal",
		descriptionKey: "health.derp.noCaptivePortal.description",
		invert: true,
	},
};

interface FlagGroup {
	titleKey: Parameters<ReturnType<typeof useTranslation>["t"]>[0];
	flags: BooleanKeys<NetcheckReport>[];
}

const flagGroups: FlagGroup[] = [
	{
		titleKey: "health.derp.connectivity",
		flags: ["UDP", "IPv4", "IPv6", "ICMPv4", "CaptivePortal"],
	},
	{
		titleKey: "health.derp.ipv6Support",
		flags: ["OSHasIPv6", "IPv4CanSend", "IPv6CanSend"],
	},
	{
		titleKey: "health.derp.natTraversal",
		flags: ["MappingVariesByDestIP", "HairPinning"],
	},
	{
		titleKey: "health.derp.portMapping",
		flags: ["UPnP", "PMP", "PCP"],
	},
];

const DERPPage: FC = () => {
	const { t } = useTranslation();
	const { derp } = useOutletContext<HealthcheckReport>();
	const { netcheck, regions, netcheck_logs: logs } = derp;
	const safeNetcheck = netcheck || ({} as NetcheckReport);
	const theme = useTheme();

	return (
		<>
			<title>{pageTitle(t("health.section.derp"), t("health.title"))}</title>

			<Header>
				<HeaderTitle>
					<HealthyDot severity={derp.severity as HealthSeverity} />
					{t("health.section.derp")}
				</HeaderTitle>
				<DismissWarningButton healthcheck="DERP" />
			</Header>

			<Main>
				{derp.warnings.map((warning) => {
					return (
						<Alert
							actions={<HealthMessageDocsLink {...warning} />}
							key={warning.code}
							severity="warning"
							prominent
						>
							{warning.message}
						</Alert>
					);
				})}

				<section>
					<SectionLabel>{t("health.derp.networkChecks")}</SectionLabel>
					{flagGroups.map((group) => (
						<div key={group.titleKey} className="mb-6">
							<h5 className="text-xs uppercase tracking-wide text-content-secondary m-0 mb-2">
								{t(group.titleKey)}
							</h5>
							<Table>
								<TableBody>
									{group.flags.map((flag) => (
										<TableRow key={flag}>
											<TableCell className="w-8">
												<StatusIcon
													value={
														safeNetcheck[flag] === null
															? null
															: flagDescriptions[flag].invert
																? !safeNetcheck[flag]
																: safeNetcheck[flag]
													}
												/>
											</TableCell>
											<TableCell className="font-medium whitespace-nowrap w-36">
												{t(flagDescriptions[flag].labelKey)}
											</TableCell>
											<TableCell className="text-content-secondary">
												{t(flagDescriptions[flag].descriptionKey)}
											</TableCell>
										</TableRow>
									))}
								</TableBody>
							</Table>
						</div>
					))}
				</section>

				<section>
					<SectionLabel>{t("health.derp.regions")}</SectionLabel>
					<div className="flex flex-wrap gap-3">
						{Object.values(regions ?? {})
							.filter((region) => {
								// Values can technically be null
								return region !== null;
							})
							.sort((a, b) => {
								if (a.region && b.region) {
									return a.region.RegionName.localeCompare(b.region.RegionName);
								}
								return 0;
							})
							.map(({ severity, region }) => {
								if (!region) {
									return null;
								}
								return (
									<Button variant="outline" key={region.RegionID} asChild>
										<Link to={`/health/derp/regions/${region.RegionID}`}>
											<MapPinIcon
												style={{
													color: healthyColor(
														theme,
														severity as HealthSeverity,
													),
												}}
											/>
											{region.RegionName}
										</Link>
									</Button>
								);
							})}
					</div>
				</section>
				<section>
					<SectionLabel>{t("health.derp.logs")}</SectionLabel>
					<Logs
						lines={logs}
						className="rounded-lg border border-solid border-border text-content-secondary"
					/>
				</section>
			</Main>
		</>
	);
};

export default DERPPage;
