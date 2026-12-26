import {
  type PluginSidebarItemProps,
  useRpc,
  useSettings,
  useTranslation,
} from "@getpaseo/plugin/client";
import { SidebarRow } from "@getpaseo/plugin/client/ui";
import { useQuery } from "@tanstack/react-query";
import { Text } from "react-native";
import { getQuotasRpc } from "../shared/contracts";
import { summarizeSubscriptions } from "../shared/format";
import {
  MAGPIE_SETTINGS_DEFAULTS,
  magpieQuotasSettings,
} from "../shared/settings";
import { QUERY_KEYS, QUOTAS_SCREEN_ID } from "./constants";
import { messages } from "./i18n";

export function MagpieSidebarItem({
  theme,
  currentScreen,
  openScreen,
}: PluginSidebarItemProps) {
  const { t } = useTranslation(messages);
  const settingsState = useSettings(magpieQuotasSettings);
  const getQuotas = useRpc(getQuotasRpc);

  const pollIntervalSeconds =
    settingsState.status === "ready"
      ? settingsState.values.pollIntervalSeconds
      : MAGPIE_SETTINGS_DEFAULTS.pollIntervalSeconds;

  const quotasQuery = useQuery({
    queryKey: QUERY_KEYS.quotas,
    queryFn: () => getQuotas({}),
    refetchInterval: Math.max(10, pollIntervalSeconds) * 1000,
    refetchIntervalInBackground: true,
    staleTime: 5_000,
  });

  const result = quotasQuery.data;
  const subscriptions = (result?.snapshot?.accounts ?? []).filter(
    (acc) => acc.kind === "subscription",
  );
  const summary = summarizeSubscriptions(subscriptions);
  const hasFetchError = Boolean(quotasQuery.isError || (result && !result.ok));
  const hasAlert = hasFetchError || summary.error > 0;
  const allDepleted =
    summary.total > 0 && summary.available === 0 && summary.error === 0;

  let badgeText: string | null = null;
  if (summary.total > 0) {
    badgeText = `${summary.available}/${summary.total}`;
  } else if (hasFetchError) {
    badgeText = "!";
  }

  const badgeColor = hasAlert
    ? theme.colors.statusDanger
    : allDepleted
      ? theme.colors.statusWarning
      : theme.colors.foregroundMuted;

  return (
    <SidebarRow
      icon="Gauge"
      label={t("screenTitle")}
      active={currentScreen?.screenId === QUOTAS_SCREEN_ID}
      onPress={() => openScreen({ screenId: QUOTAS_SCREEN_ID })}
      trailing={
        badgeText ? (
          <Text
            style={{
              color: badgeColor,
              fontSize: theme.fontSize?.sm ?? 11,
              fontWeight: hasAlert || allDepleted ? "700" : "500",
              fontVariant: ["tabular-nums"],
            }}
          >
            {badgeText}
          </Text>
        ) : null
      }
    />
  );
}
