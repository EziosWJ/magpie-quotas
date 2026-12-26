import {
  type PluginScreenProps,
  useRpc,
  useSettings,
} from "@getpaseo/plugin/client";
import { Icon, Loading, ScrollView } from "@getpaseo/plugin/client/ui";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import { getQuotasRpc } from "../shared/contracts";
import {
  classifySubscriptionStatus,
  formatCountdown,
  formatDateOnly,
  formatRelativeTime,
  formatWindowName,
  getAccountKey,
  getAccountLabel,
  getAsideWindows,
  getPrimaryWindows,
  getWindowRemainingPercent,
  maskIdentifier,
  sortSubscriptions,
  summarizeSubscriptions,
  type AccountStatus,
} from "../shared/format";
import {
  MAGPIE_SETTINGS_DEFAULTS,
  magpieQuotasSettings,
} from "../shared/settings";
import type { QuotaAccount } from "../shared/types";
import { AccountDetailModal } from "./account-detail-modal";
import {
  QUERY_KEYS,
  SETTINGS_SCREEN_ID,
  STATUS_FILTER_OPTIONS,
} from "./constants";

type StatusFilter = AccountStatus | "all";

interface ProviderGroup {
  provider: string;
  displayName: string;
  accounts: QuotaAccount[];
}

export function MagpieQuotasScreen({
  theme,
  layout,
  openScreen,
}: PluginScreenProps) {
  const settingsState = useSettings(magpieQuotasSettings);
  const getQuotas = useRpc(getQuotasRpc);

  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [masked, setMasked] = useState(false);
  const [selectedAccount, setSelectedAccount] = useState<QuotaAccount | null>(
    null,
  );

  const pollIntervalSeconds =
    settingsState.status === "ready"
      ? settingsState.values.pollIntervalSeconds
      : MAGPIE_SETTINGS_DEFAULTS.pollIntervalSeconds;
  const configuredBaseUrl =
    settingsState.status === "ready"
      ? settingsState.values.baseUrl
      : MAGPIE_SETTINGS_DEFAULTS.baseUrl;

  const quotasQuery = useQuery({
    queryKey: QUERY_KEYS.quotas,
    queryFn: () => getQuotas({}),
    refetchInterval: Math.max(10, pollIntervalSeconds) * 1000,
    staleTime: 5_000,
    placeholderData: (prev) => prev,
  });

  const rpcResult = quotasQuery.data;
  const snapshot = rpcResult?.snapshot ?? null;
  const accounts = snapshot?.accounts ?? [];

  const subscriptions = useMemo(
    () => accounts.filter((acc) => acc.kind === "subscription"),
    [accounts],
  );
  const balances = useMemo(
    () => accounts.filter((acc) => acc.kind === "balance"),
    [accounts],
  );

  const summary = useMemo(
    () => summarizeSubscriptions(subscriptions),
    [subscriptions],
  );

  const filteredSubscriptions = useMemo(() => {
    if (statusFilter === "all") return subscriptions;
    return subscriptions.filter(
      (acc) => classifySubscriptionStatus(acc) === statusFilter,
    );
  }, [subscriptions, statusFilter]);

  const groups = useMemo<ProviderGroup[]>(() => {
    const map = new Map<string, QuotaAccount[]>();
    for (const acc of filteredSubscriptions) {
      const existing = map.get(acc.provider);
      if (existing) existing.push(acc);
      else map.set(acc.provider, [acc]);
    }
    return Array.from(map.entries()).map(([provider, list]) => ({
      provider,
      displayName: list[0]?.name || provider,
      accounts: sortSubscriptions(list),
    }));
  }, [filteredSubscriptions]);

  const isInitialLoading = quotasQuery.isLoading && !snapshot;
  const fetchError = quotasQuery.isError
    ? quotasQuery.error instanceof Error
      ? quotasQuery.error.message
      : String(quotasQuery.error)
    : rpcResult && !rpcResult.ok
      ? rpcResult.error
      : null;

  const padding = layout.compact ? 14 : 24;
  const cardBasis = layout.compact ? "100%" : "48.8%";

  if (isInitialLoading) {
    return <Loading />;
  }

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.surface0 }}>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{
          padding,
          gap: 18,
          maxWidth: 1120,
          width: "100%",
          alignSelf: "center",
        }}
      >
        {/* Header */}
        <View
          style={{
            flexDirection: "row",
            alignItems: "flex-start",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: 12,
          }}
        >
          <View style={{ gap: 4, flexShrink: 1 }}>
            <Text
              style={{
                color: theme.colors.foreground,
                fontSize: theme.fontSize?.["2xl"] ?? 22,
                fontWeight: "700",
              }}
            >
              Magpie 额度
            </Text>
            <Text
              style={{
                color: theme.colors.foregroundMuted,
                fontSize: theme.fontSize?.sm ?? 12,
                fontVariant: ["tabular-nums"],
              }}
            >
              {snapshot?.baseUrl ?? configuredBaseUrl} · 更新于{" "}
              {formatRelativeTime(snapshot?.fetchedAt)} · 每 {pollIntervalSeconds}s
              自动刷新
            </Text>
          </View>

          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <Pressable
              onPress={() => setMasked((prev) => !prev)}
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 6,
                paddingHorizontal: 10,
                paddingVertical: 7,
                borderRadius: 8,
                borderWidth: 1,
                borderColor: masked
                  ? theme.colors.accent
                  : theme.colors.border,
                backgroundColor: masked
                  ? theme.colors.surface2
                  : theme.colors.surface1,
              }}
            >
              <Icon
                name={masked ? "EyeOff" : "Eye"}
                size={14}
                color={masked ? theme.colors.accent : theme.colors.foreground}
              />
              <Text
                style={{
                  color: masked ? theme.colors.accent : theme.colors.foreground,
                  fontSize: theme.fontSize?.sm ?? 12,
                  fontWeight: "600",
                }}
              >
                {masked ? "已脱敏" : "脱敏"}
              </Text>
            </Pressable>

            <Pressable
              onPress={() => openScreen({ screenId: SETTINGS_SCREEN_ID })}
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 6,
                paddingHorizontal: 10,
                paddingVertical: 7,
                borderRadius: 8,
                borderWidth: 1,
                borderColor: theme.colors.border,
                backgroundColor: theme.colors.surface1,
              }}
            >
              <Icon name="Settings" size={14} color={theme.colors.foreground} />
              <Text
                style={{
                  color: theme.colors.foreground,
                  fontSize: theme.fontSize?.sm ?? 12,
                  fontWeight: "600",
                }}
              >
                设置
              </Text>
            </Pressable>

            <Pressable
              onPress={() => void quotasQuery.refetch()}
              disabled={quotasQuery.isFetching}
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 6,
                paddingHorizontal: 12,
                paddingVertical: 7,
                borderRadius: 8,
                backgroundColor: theme.colors.accent,
                opacity: quotasQuery.isFetching ? 0.7 : 1,
              }}
            >
              {quotasQuery.isFetching ? (
                <ActivityIndicator
                  size="small"
                  color={theme.colors.accentForeground}
                />
              ) : (
                <Icon
                  name="RefreshCw"
                  size={14}
                  color={theme.colors.accentForeground}
                />
              )}
              <Text
                style={{
                  color: theme.colors.accentForeground,
                  fontSize: theme.fontSize?.sm ?? 12,
                  fontWeight: "600",
                }}
              >
                刷新
              </Text>
            </Pressable>
          </View>
        </View>

        {/* Error banner (keeps cached snapshot visible) */}
        {fetchError ? (
          <View
            style={{
              padding: 12,
              borderRadius: 10,
              borderWidth: 1,
              borderColor: rpcResult?.stale
                ? theme.colors.statusWarning
                : theme.colors.statusDanger,
              backgroundColor: theme.colors.surface1,
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              flexWrap: "wrap",
              gap: 10,
            }}
          >
            <View style={{ flex: 1, minWidth: 200, gap: 2 }}>
              <Text
                style={{
                  color: rpcResult?.stale
                    ? theme.colors.statusWarning
                    : theme.colors.statusDanger,
                  fontSize: theme.fontSize?.sm ?? 12,
                  fontWeight: "700",
                }}
              >
                {rpcResult?.stale
                  ? "连接 Magpie 失败，正在显示上次成功快照"
                  : "连接 Magpie 失败"}
              </Text>
              <Text
                style={{
                  color: theme.colors.foregroundMuted,
                  fontSize: theme.fontSize?.sm ?? 12,
                }}
              >
                {fetchError}
              </Text>
            </View>
            <Pressable
              onPress={() => void quotasQuery.refetch()}
              style={{
                paddingHorizontal: 12,
                paddingVertical: 6,
                borderRadius: 8,
                borderWidth: 1,
                borderColor: theme.colors.border,
                backgroundColor: theme.colors.surface2,
              }}
            >
              <Text
                style={{
                  color: theme.colors.foreground,
                  fontSize: theme.fontSize?.sm ?? 12,
                  fontWeight: "600",
                }}
              >
                重试
              </Text>
            </Pressable>
          </View>
        ) : null}

        {/* Summary strip */}
        <View
          style={{
            flexDirection: "row",
            flexWrap: "wrap",
            gap: 10,
          }}
        >
          <SummaryCard
            theme={theme}
            label="订阅总数"
            value={String(summary.total)}
            accent={theme.colors.foreground}
            compact={layout.compact}
          />
          <SummaryCard
            theme={theme}
            label="可用"
            value={String(summary.available)}
            accent={theme.colors.statusSuccess}
            compact={layout.compact}
          />
          <SummaryCard
            theme={theme}
            label="已耗尽"
            value={String(summary.exhausted)}
            accent={
              summary.exhausted > 0
                ? theme.colors.statusWarning
                : theme.colors.foregroundMuted
            }
            compact={layout.compact}
          />
          <SummaryCard
            theme={theme}
            label="异常"
            value={String(summary.error)}
            accent={
              summary.error > 0
                ? theme.colors.statusDanger
                : theme.colors.foregroundMuted
            }
            compact={layout.compact}
          />
          <SummaryCard
            theme={theme}
            label="最快重置"
            value={
              summary.earliestResetMs !== null
                ? formatCountdown(new Date(summary.earliestResetMs).toISOString())
                : "—"
            }
            accent={theme.colors.foreground}
            compact={layout.compact}
          />
        </View>

        {/* Status filter chips */}
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 8,
          }}
        >
          {STATUS_FILTER_OPTIONS.map((opt) => {
            const active = statusFilter === opt.value;
            const count =
              opt.value === "all"
                ? summary.total
                : opt.value === "available"
                  ? summary.available
                  : opt.value === "exhausted"
                    ? summary.exhausted
                    : summary.error;
            return (
              <Pressable
                key={opt.value}
                onPress={() => setStatusFilter(opt.value)}
                style={{
                  paddingHorizontal: 12,
                  paddingVertical: 6,
                  borderRadius: 999,
                  borderWidth: 1,
                  borderColor: active
                    ? theme.colors.accent
                    : theme.colors.border,
                  backgroundColor: active
                    ? theme.colors.accent
                    : theme.colors.surface1,
                }}
              >
                <Text
                  style={{
                    color: active
                      ? theme.colors.accentForeground
                      : theme.colors.foreground,
                    fontSize: theme.fontSize?.sm ?? 12,
                    fontWeight: active ? "700" : "500",
                    fontVariant: ["tabular-nums"],
                  }}
                >
                  {opt.label} ({count})
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* Subscription groups */}
        {groups.length === 0 ? (
          <View
            style={{
              padding: 28,
              borderRadius: 12,
              borderWidth: 1,
              borderColor: theme.colors.border,
              backgroundColor: theme.colors.surface1,
              alignItems: "center",
              gap: 6,
            }}
          >
            <Text
              style={{
                color: theme.colors.foreground,
                fontSize: theme.fontSize?.base ?? 14,
                fontWeight: "600",
              }}
            >
              {subscriptions.length === 0
                ? "暂未检测到订阅账号"
                : "当前筛选条件下没有订阅账号"}
            </Text>
            <Text
              style={{
                color: theme.colors.foregroundMuted,
                fontSize: theme.fontSize?.sm ?? 12,
              }}
            >
              {subscriptions.length === 0
                ? "请确认 Magpie 服务已在设置页地址运行"
                : "点击「全部」查看所有订阅"}
            </Text>
          </View>
        ) : (
          groups.map((group) => (
            <View key={group.provider} style={{ gap: 10 }}>
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "space-between",
                }}
              >
                <Text
                  style={{
                    color: theme.colors.foreground,
                    fontSize: theme.fontSize?.lg ?? 16,
                    fontWeight: "700",
                  }}
                >
                  {group.displayName}
                  <Text
                    style={{
                      color: theme.colors.foregroundMuted,
                      fontSize: theme.fontSize?.sm ?? 12,
                      fontWeight: "500",
                    }}
                  >
                    {"  "}({group.accounts.length})
                  </Text>
                </Text>
              </View>

              <View
                style={{
                  flexDirection: "row",
                  flexWrap: "wrap",
                  justifyContent: "space-between",
                  gap: 12,
                }}
              >
                {group.accounts.map((acc) => (
                  <SubscriptionCard
                    key={getAccountKey(acc)}
                    theme={theme}
                    account={acc}
                    masked={masked}
                    width={cardBasis}
                    onPress={() => setSelectedAccount(acc)}
                  />
                ))}
              </View>
            </View>
          ))
        )}

        {/* Balances section (default expanded, compact) */}
        {balances.length > 0 ? (
          <View style={{ gap: 10, paddingTop: 6 }}>
            <Text
              style={{
                color: theme.colors.foreground,
                fontSize: theme.fontSize?.lg ?? 16,
                fontWeight: "700",
              }}
            >
              按量余额
              <Text
                style={{
                  color: theme.colors.foregroundMuted,
                  fontSize: theme.fontSize?.sm ?? 12,
                  fontWeight: "500",
                }}
              >
                {"  "}({balances.length})
              </Text>
            </Text>
            <View
              style={{
                flexDirection: "row",
                flexWrap: "wrap",
                gap: 10,
              }}
            >
              {balances.map((acc) => (
                <BalanceCard
                  key={getAccountKey(acc)}
                  theme={theme}
                  account={acc}
                  compact={layout.compact}
                  onPress={() => setSelectedAccount(acc)}
                />
              ))}
            </View>
          </View>
        ) : null}
      </ScrollView>

      <AccountDetailModal
        theme={theme}
        account={selectedAccount}
        masked={masked}
        onClose={() => setSelectedAccount(null)}
      />
    </View>
  );
}

function SummaryCard({
  theme,
  label,
  value,
  accent,
  compact,
}: {
  theme: PluginScreenProps["theme"];
  label: string;
  value: string;
  accent: string;
  compact: boolean;
}) {
  return (
    <View
      style={{
        flexGrow: 1,
        minWidth: compact ? "46%" : 120,
        paddingHorizontal: 14,
        paddingVertical: 10,
        borderRadius: 10,
        borderWidth: 1,
        borderColor: theme.colors.border,
        backgroundColor: theme.colors.surface1,
        gap: 2,
      }}
    >
      <Text
        style={{
          color: theme.colors.foregroundMuted,
          fontSize: theme.fontSize?.sm ?? 11,
        }}
      >
        {label}
      </Text>
      <Text
        style={{
          color: accent,
          fontSize: theme.fontSize?.xl ?? 19,
          fontWeight: "700",
          fontVariant: ["tabular-nums"],
        }}
      >
        {value}
      </Text>
    </View>
  );
}

function SubscriptionCard({
  theme,
  account,
  masked,
  width,
  onPress,
}: {
  theme: PluginScreenProps["theme"];
  account: QuotaAccount;
  masked: boolean;
  width: `${number}%`;
  onPress: () => void;
}) {
  const status = classifySubscriptionStatus(account);
  const label = getAccountLabel(account);
  const displayLabel = masked ? maskIdentifier(label) : label;
  const primaryWindows = getPrimaryWindows(account);
  const asideWindows = getAsideWindows(account);

  const badge =
    status === "error"
      ? { text: "异常", color: theme.colors.statusDanger }
      : status === "exhausted"
        ? { text: "已耗尽", color: theme.colors.statusWarning }
        : { text: "可用", color: theme.colors.statusSuccess };

  const borderColor =
    status === "error" ? theme.colors.statusDanger : theme.colors.border;

  return (
    <Pressable
      onPress={onPress}
      style={{
        width,
        padding: 14,
        borderRadius: 12,
        borderWidth: 1,
        borderColor,
        backgroundColor: theme.colors.surface1,
        gap: 10,
      }}
    >
      {/* Card Header */}
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 8,
        }}
      >
        <View style={{ flex: 1, gap: 2 }}>
          <Text
            numberOfLines={1}
            style={{
              color: theme.colors.foreground,
              fontSize: theme.fontSize?.base ?? 14,
              fontWeight: "700",
            }}
          >
            {displayLabel}
          </Text>
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              flexWrap: "wrap",
              gap: 8,
            }}
          >
            {account.plan ? (
              <Text
                style={{
                  color: theme.colors.foregroundMuted,
                  fontSize: theme.fontSize?.sm ?? 11,
                }}
              >
                {account.plan}
              </Text>
            ) : null}
            {account.until ? (
              <Text
                style={{
                  color: theme.colors.foregroundMuted,
                  fontSize: theme.fontSize?.sm ?? 11,
                  fontVariant: ["tabular-nums"],
                }}
              >
                到期 {formatDateOnly(account.until)}
              </Text>
            ) : null}
          </View>
        </View>

        <View
          style={{
            paddingHorizontal: 8,
            paddingVertical: 3,
            borderRadius: 999,
            borderWidth: 1,
            borderColor: badge.color,
            backgroundColor: theme.colors.surface0,
          }}
        >
          <Text
            style={{
              color: badge.color,
              fontSize: 11,
              fontWeight: "700",
            }}
          >
            {badge.text}
          </Text>
        </View>
      </View>

      {/* Error message */}
      {account.error ? (
        <View
          style={{
            paddingHorizontal: 10,
            paddingVertical: 8,
            borderRadius: 8,
            backgroundColor: theme.colors.surface0,
            borderWidth: 1,
            borderColor: theme.colors.statusDanger,
          }}
        >
          <Text
            numberOfLines={3}
            style={{
              color: theme.colors.statusDanger,
              fontSize: theme.fontSize?.sm ?? 12,
            }}
          >
            {account.error}
          </Text>
        </View>
      ) : null}

      {/* Quota windows */}
      {primaryWindows.map((win) => {
        const remaining = getWindowRemainingPercent(win);
        const pct = remaining ?? 0;
        const barColor =
          pct <= 0
            ? theme.colors.statusDanger
            : pct <= 25
              ? theme.colors.statusWarning
              : theme.colors.statusSuccess;
        const targetIso = win.resetsAt ?? win.runsOutAt;
        const timeLabel = win.resetsAt ? "重置" : "到期";

        return (
          <View key={win.name} style={{ gap: 5 }}>
            <View
              style={{
                flexDirection: "row",
                justifyContent: "space-between",
                alignItems: "center",
              }}
            >
              <Text
                style={{
                  color: theme.colors.foreground,
                  fontSize: theme.fontSize?.sm ?? 12,
                  fontWeight: "600",
                }}
              >
                {formatWindowName(win.name)}
              </Text>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                {targetIso ? (
                  <Text
                    style={{
                      color: theme.colors.foregroundMuted,
                      fontSize: theme.fontSize?.sm ?? 11,
                      fontVariant: ["tabular-nums"],
                    }}
                  >
                    {timeLabel} {formatCountdown(targetIso)}
                  </Text>
                ) : null}
                <Text
                  style={{
                    color: barColor,
                    fontSize: theme.fontSize?.sm ?? 12,
                    fontWeight: "700",
                    fontVariant: ["tabular-nums"],
                    minWidth: 38,
                    textAlign: "right",
                  }}
                >
                  {remaining !== null ? `${Math.round(remaining)}%` : "—"}
                </Text>
              </View>
            </View>

            <View
              style={{
                height: 7,
                borderRadius: 999,
                backgroundColor: theme.colors.surface2,
                overflow: "hidden",
              }}
            >
              <View
                style={{
                  width: `${Math.max(0, Math.min(100, pct))}%`,
                  height: "100%",
                  borderRadius: 999,
                  backgroundColor: barColor,
                }}
              />
            </View>

            {win.display ? (
              <Text
                style={{
                  color: theme.colors.foregroundMuted,
                  fontSize: 11,
                  fontVariant: ["tabular-nums"],
                }}
              >
                {win.display}
              </Text>
            ) : null}
          </View>
        );
      })}

      {/* Aside / text chips (e.g. Doubao check-in tip) */}
      {asideWindows.map((win) => {
        const highlight = /未签|过期|提醒|可领/.test(win.name);
        return (
          <View
            key={win.name}
            style={{
              paddingHorizontal: 9,
              paddingVertical: 5,
              borderRadius: 8,
              borderWidth: 1,
              borderColor: highlight
                ? theme.colors.statusWarning
                : theme.colors.border,
              backgroundColor: theme.colors.surface0,
            }}
          >
            <Text
              numberOfLines={2}
              style={{
                color: highlight
                  ? theme.colors.statusWarning
                  : theme.colors.foregroundMuted,
                fontSize: 11,
                fontWeight: highlight ? "600" : "400",
              }}
            >
              {win.name}
            </Text>
          </View>
        );
      })}

      {/* Footer hint */}
      <View
        style={{
          flexDirection: "row",
          justifyContent: "space-between",
          alignItems: "center",
          paddingTop: 2,
        }}
      >
        <Text
          style={{
            color: theme.colors.foregroundMuted,
            fontSize: 11,
          }}
        >
          {account.lastServedAt
            ? `最近调度 ${formatRelativeTime(account.lastServedAt)}`
            : "点击查看历史与明细"}
        </Text>
        <Text
          style={{
            color: theme.colors.accent,
            fontSize: 11,
            fontWeight: "600",
          }}
        >
          详情 ›
        </Text>
      </View>
    </Pressable>
  );
}

function BalanceCard({
  theme,
  account,
  compact,
  onPress,
}: {
  theme: PluginScreenProps["theme"];
  account: QuotaAccount;
  compact: boolean;
  onPress: () => void;
}) {
  const asideWindows = getAsideWindows(account);
  return (
    <Pressable
      onPress={onPress}
      style={{
        flexGrow: 1,
        minWidth: compact ? "100%" : 220,
        paddingHorizontal: 14,
        paddingVertical: 11,
        borderRadius: 10,
        borderWidth: 1,
        borderColor: theme.colors.border,
        backgroundColor: theme.colors.surface1,
        gap: 4,
      }}
    >
      <View
        style={{
          flexDirection: "row",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 8,
        }}
      >
        <Text
          style={{
            color: theme.colors.foreground,
            fontSize: theme.fontSize?.base ?? 13,
            fontWeight: "600",
          }}
        >
          {account.name || account.provider}
        </Text>
        <Text
          style={{
            color: account.error
              ? theme.colors.statusDanger
              : theme.colors.foreground,
            fontSize: theme.fontSize?.base ?? 14,
            fontWeight: "700",
            fontVariant: ["tabular-nums"],
          }}
        >
          {account.balance || (account.error ? "异常" : "—")}
        </Text>
      </View>
      {asideWindows.map((win) => (
        <Text
          key={win.name}
          style={{
            color: theme.colors.foregroundMuted,
            fontSize: 11,
            fontVariant: ["tabular-nums"],
          }}
        >
          {win.name}
          {typeof win.amount === "number" && typeof win.limit === "number"
            ? `：${win.amount} / ${win.limit} ${win.unit ?? ""}`
            : ""}
        </Text>
      ))}
    </Pressable>
  );
}
