import { type PluginTheme } from "@getpaseo/plugin";
import { useRpc } from "@getpaseo/plugin/client";
import { Icon, Modal } from "@getpaseo/plugin/client/ui";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import { getHistoryRpc } from "../shared/contracts";
import {
  classifySubscriptionStatus,
  formatCompactNumber,
  formatCountdown,
  formatDateOnly,
  formatRelativeTime,
  formatShortDateTime,
  formatUsdCost,
  formatWindowName,
  getAccountLabel,
  getAsideWindows,
  getPrimaryWindows,
  getWindowRemainingPercent,
  maskIdentifier,
  type HistoryRange,
} from "../shared/format";
import type { QuotaAccount } from "../shared/types";
import { HISTORY_RANGE_OPTIONS, QUERY_KEYS } from "./constants";
import { SparklineChart } from "./sparkline-chart";

interface AccountDetailModalProps {
  theme: PluginTheme;
  account: QuotaAccount | null;
  masked: boolean;
  onClose: () => void;
}

export function AccountDetailModal({
  theme,
  account,
  masked,
  onClose,
}: AccountDetailModalProps) {
  const getHistory = useRpc(getHistoryRpc);
  const [range, setRange] = useState<HistoryRange>("7d");

  const provider = account?.provider ?? "";
  const user = account?.user ?? "";

  const historyQuery = useQuery({
    queryKey: QUERY_KEYS.history(provider, user),
    queryFn: () => getHistory({ provider, user: user || undefined }),
    enabled: Boolean(account),
    staleTime: 30_000,
  });

  if (!account) {
    return null;
  }

  const rawLabel = getAccountLabel(account);
  const displayLabel = masked ? maskIdentifier(rawLabel) : rawLabel;
  const status = classifySubscriptionStatus(account);
  const primaryWindows = getPrimaryWindows(account);
  const asideWindows = getAsideWindows(account);

  const statusMeta =
    status === "error"
      ? { label: "异常 / 需重新登录", color: theme.colors.statusDanger }
      : status === "exhausted"
        ? { label: "当前已耗尽", color: theme.colors.statusWarning }
        : { label: "可用", color: theme.colors.statusSuccess };

  return (
    <Modal
      open={Boolean(account)}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title={displayLabel}
      icon={<Icon name="Gauge" size={18} color={theme.colors.foreground} />}
    >
      <Modal.Content>
        <View style={{ gap: 16 }}>
          {/* Meta header */}
          <View
            style={{
              padding: 12,
              borderRadius: 10,
              borderWidth: 1,
              borderColor: theme.colors.border,
              backgroundColor: theme.colors.surface1,
              gap: 8,
            }}
          >
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
                flexWrap: "wrap",
                gap: 8,
              }}
            >
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                <Text
                  style={{
                    color: theme.colors.foreground,
                    fontSize: theme.fontSize?.base ?? 14,
                    fontWeight: "600",
                  }}
                >
                  {account.name || account.provider}
                </Text>
                {account.plan ? (
                  <View
                    style={{
                      paddingHorizontal: 8,
                      paddingVertical: 2,
                      borderRadius: 999,
                      borderWidth: 1,
                      borderColor: theme.colors.border,
                      backgroundColor: theme.colors.surface2,
                    }}
                  >
                    <Text
                      style={{
                        color: theme.colors.foregroundMuted,
                        fontSize: theme.fontSize?.sm ?? 11,
                        fontWeight: "600",
                      }}
                    >
                      {account.plan}
                    </Text>
                  </View>
                ) : null}
              </View>
              <Text
                style={{
                  color: statusMeta.color,
                  fontSize: theme.fontSize?.sm ?? 12,
                  fontWeight: "700",
                }}
              >
                {statusMeta.label}
              </Text>
            </View>

            <View
              style={{
                flexDirection: "row",
                flexWrap: "wrap",
                gap: 14,
              }}
            >
              {account.until ? (
                <Text
                  style={{
                    color: theme.colors.foregroundMuted,
                    fontSize: theme.fontSize?.sm ?? 12,
                    fontVariant: ["tabular-nums"],
                  }}
                >
                  订阅到期：{formatDateOnly(account.until)}
                </Text>
              ) : null}
              {account.lastServedAt ? (
                <Text
                  style={{
                    color: theme.colors.foregroundMuted,
                    fontSize: theme.fontSize?.sm ?? 12,
                  }}
                >
                  最近调度：{formatRelativeTime(account.lastServedAt)}
                </Text>
              ) : null}
              {account.readAt ? (
                <Text
                  style={{
                    color: theme.colors.foregroundMuted,
                    fontSize: theme.fontSize?.sm ?? 12,
                  }}
                >
                  采集时间：{formatShortDateTime(account.readAt)}
                </Text>
              ) : null}
              {account.pin ? (
                <Text
                  style={{
                    color: theme.colors.foregroundMuted,
                    fontSize: theme.fontSize?.sm ?? 12,
                    fontFamily: "monospace",
                  }}
                >
                  {account.pin}
                </Text>
              ) : null}
            </View>
          </View>

          {/* Error banner */}
          {account.error ? (
            <View
              style={{
                padding: 12,
                borderRadius: 10,
                borderWidth: 1,
                borderColor: theme.colors.statusDanger,
                backgroundColor: theme.colors.surface1,
                gap: 4,
              }}
            >
              <Text
                style={{
                  color: theme.colors.statusDanger,
                  fontSize: theme.fontSize?.sm ?? 12,
                  fontWeight: "700",
                }}
              >
                账号报错
              </Text>
              <Text
                style={{
                  color: theme.colors.foreground,
                  fontSize: theme.fontSize?.sm ?? 12,
                }}
              >
                {account.error}
              </Text>
            </View>
          ) : null}

          {/* Balance if applicable */}
          {account.balance ? (
            <View
              style={{
                padding: 12,
                borderRadius: 10,
                borderWidth: 1,
                borderColor: theme.colors.border,
                backgroundColor: theme.colors.surface1,
                gap: 4,
              }}
            >
              <Text
                style={{
                  color: theme.colors.foregroundMuted,
                  fontSize: theme.fontSize?.sm ?? 12,
                }}
              >
                当前余额
              </Text>
              <Text
                style={{
                  color: theme.colors.foreground,
                  fontSize: theme.fontSize?.xl ?? 20,
                  fontWeight: "700",
                  fontVariant: ["tabular-nums"],
                }}
              >
                {account.balance}
              </Text>
              {(account.balanceSplit ?? []).map((entry, idx) => (
                <Text
                  key={`${entry.label}-${idx}`}
                  style={{
                    color: theme.colors.foregroundMuted,
                    fontSize: theme.fontSize?.sm ?? 11,
                  }}
                >
                  {entry.label}
                  {entry.error ? `：${entry.error}` : entry.text ? `：${entry.text}` : ""}
                </Text>
              ))}
            </View>
          ) : null}

          {/* Primary windows & holds */}
          {primaryWindows.length > 0 ? (
            <View style={{ gap: 10 }}>
              <Text
                style={{
                  color: theme.colors.foreground,
                  fontSize: theme.fontSize?.base ?? 14,
                  fontWeight: "600",
                }}
              >
                额度窗口与消耗明细
              </Text>
              {primaryWindows.map((win) => {
                const remaining = getWindowRemainingPercent(win);
                const pct = remaining ?? 0;
                const fillColor =
                  pct <= 0
                    ? theme.colors.statusDanger
                    : pct <= 25
                      ? theme.colors.statusWarning
                      : theme.colors.statusSuccess;
                const targetIso = win.resetsAt ?? win.runsOutAt;
                const timePrefix = win.resetsAt ? "重置" : "到期/耗尽";
                const holds = win.holds;

                return (
                  <View
                    key={win.name}
                    style={{
                      padding: 12,
                      borderRadius: 10,
                      borderWidth: 1,
                      borderColor: theme.colors.border,
                      backgroundColor: theme.colors.surface1,
                      gap: 8,
                    }}
                  >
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
                          fontSize: theme.fontSize?.base ?? 13,
                          fontWeight: "600",
                        }}
                      >
                        {formatWindowName(win.name)}
                      </Text>
                      <Text
                        style={{
                          color: fillColor,
                          fontSize: theme.fontSize?.base ?? 13,
                          fontWeight: "700",
                          fontVariant: ["tabular-nums"],
                        }}
                      >
                        {remaining !== null ? `剩余 ${Math.round(remaining)}%` : "—"}
                      </Text>
                    </View>

                    <View
                      style={{
                        height: 8,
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
                          backgroundColor: fillColor,
                        }}
                      />
                    </View>

                    <View
                      style={{
                        flexDirection: "row",
                        justifyContent: "space-between",
                        flexWrap: "wrap",
                        gap: 8,
                      }}
                    >
                      <Text
                        style={{
                          color: theme.colors.foregroundMuted,
                          fontSize: theme.fontSize?.sm ?? 11,
                        }}
                      >
                        {win.display
                          ? win.display
                          : targetIso
                            ? `${timePrefix}：${formatCountdown(targetIso)}（${formatShortDateTime(targetIso)}）`
                            : "无重置时间"}
                      </Text>
                      {win.display && targetIso ? (
                        <Text
                          style={{
                            color: theme.colors.foregroundMuted,
                            fontSize: theme.fontSize?.sm ?? 11,
                          }}
                        >
                          {timePrefix}：{formatCountdown(targetIso)}
                        </Text>
                      ) : null}
                    </View>

                    {holds ? (
                      <View
                        style={{
                          marginTop: 2,
                          paddingTop: 8,
                          borderTopWidth: 1,
                          borderTopColor: theme.colors.border,
                          flexDirection: "row",
                          flexWrap: "wrap",
                          gap: 14,
                        }}
                      >
                        <Text
                          style={{
                            color: theme.colors.foregroundMuted,
                            fontSize: theme.fontSize?.sm ?? 11,
                            fontVariant: ["tabular-nums"],
                          }}
                        >
                          Token：{formatCompactNumber(holds.tokens)}
                        </Text>
                        <Text
                          style={{
                            color: theme.colors.foregroundMuted,
                            fontSize: theme.fontSize?.sm ?? 11,
                            fontVariant: ["tabular-nums"],
                          }}
                        >
                          预估成本：{formatUsdCost(holds.cost)}
                        </Text>
                        {holds.routed ? (
                          <>
                            <Text
                              style={{
                                color: theme.colors.foregroundMuted,
                                fontSize: theme.fontSize?.sm ?? 11,
                                fontVariant: ["tabular-nums"],
                              }}
                            >
                              路由调用：{formatCompactNumber(holds.routed.calls)} 次
                            </Text>
                            <Text
                              style={{
                                color: theme.colors.foregroundMuted,
                                fontSize: theme.fontSize?.sm ?? 11,
                                fontVariant: ["tabular-nums"],
                              }}
                            >
                              缓存读取：{formatCompactNumber(holds.routed.cacheRead)}
                            </Text>
                            <Text
                              style={{
                                color: theme.colors.foregroundMuted,
                                fontSize: theme.fontSize?.sm ?? 11,
                                fontVariant: ["tabular-nums"],
                              }}
                            >
                              路由成本：{formatUsdCost(holds.routed.cost)}
                            </Text>
                          </>
                        ) : null}
                      </View>
                    ) : null}
                  </View>
                );
              })}
            </View>
          ) : null}

          {/* Aside / text tips */}
          {asideWindows.length > 0 ? (
            <View style={{ gap: 6 }}>
              <Text
                style={{
                  color: theme.colors.foreground,
                  fontSize: theme.fontSize?.base ?? 14,
                  fontWeight: "600",
                }}
              >
                附加提示
              </Text>
              {asideWindows.map((win) => (
                <View
                  key={win.name}
                  style={{
                    paddingHorizontal: 10,
                    paddingVertical: 8,
                    borderRadius: 8,
                    borderWidth: 1,
                    borderColor: theme.colors.border,
                    backgroundColor: theme.colors.surface1,
                    flexDirection: "row",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: 8,
                  }}
                >
                  <Text
                    style={{
                      color: theme.colors.foreground,
                      fontSize: theme.fontSize?.sm ?? 12,
                      flex: 1,
                    }}
                  >
                    {win.name}
                  </Text>
                  {!win.text && typeof win.amount === "number" && typeof win.limit === "number" ? (
                    <Text
                      style={{
                        color: theme.colors.foregroundMuted,
                        fontSize: theme.fontSize?.sm ?? 11,
                        fontVariant: ["tabular-nums"],
                      }}
                    >
                      {win.amount} / {win.limit} {win.unit ?? ""}
                    </Text>
                  ) : null}
                </View>
              ))}
            </View>
          ) : null}

          {/* Reset history */}
          {(account.resetsUsed ?? []).length > 0 ? (
            <View style={{ gap: 6 }}>
              <Text
                style={{
                  color: theme.colors.foreground,
                  fontSize: theme.fontSize?.base ?? 14,
                  fontWeight: "600",
                }}
              >
                重置记录
              </Text>
              {(account.resetsUsed ?? []).map((entry, idx) => (
                <Text
                  key={`${entry.at}-${idx}`}
                  style={{
                    color: theme.colors.foregroundMuted,
                    fontSize: theme.fontSize?.sm ?? 12,
                    fontVariant: ["tabular-nums"],
                  }}
                >
                  {formatShortDateTime(entry.at)}
                  {entry.why ? ` · 方式：${entry.why}` : ""}
                  {typeof entry.windows === "number" ? ` · 影响 ${entry.windows} 个窗口` : ""}
                </Text>
              ))}
            </View>
          ) : null}

          {/* History trend charts */}
          <View style={{ gap: 10 }}>
            <View
              style={{
                flexDirection: "row",
                justifyContent: "space-between",
                alignItems: "center",
                flexWrap: "wrap",
                gap: 8,
              }}
            >
              <Text
                style={{
                  color: theme.colors.foreground,
                  fontSize: theme.fontSize?.base ?? 14,
                  fontWeight: "600",
                }}
              >
                剩余额度历史趋势
              </Text>
              <View style={{ flexDirection: "row", gap: 6 }}>
                {HISTORY_RANGE_OPTIONS.map((opt) => {
                  const active = range === opt.value;
                  return (
                    <Pressable
                      key={opt.value}
                      onPress={() => setRange(opt.value)}
                      style={{
                        paddingHorizontal: 10,
                        paddingVertical: 4,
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
                            : theme.colors.foregroundMuted,
                          fontSize: theme.fontSize?.sm ?? 11,
                          fontWeight: active ? "700" : "500",
                        }}
                      >
                        {opt.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {historyQuery.isLoading ? (
              <View
                style={{
                  paddingVertical: 20,
                  alignItems: "center",
                  gap: 8,
                }}
              >
                <ActivityIndicator color={theme.colors.accent} />
                <Text
                  style={{
                    color: theme.colors.foregroundMuted,
                    fontSize: theme.fontSize?.sm ?? 12,
                  }}
                >
                  正在加载历史曲线…
                </Text>
              </View>
            ) : historyQuery.data && !historyQuery.data.ok ? (
              <View
                style={{
                  padding: 10,
                  borderRadius: 8,
                  borderWidth: 1,
                  borderColor: theme.colors.statusDanger,
                  backgroundColor: theme.colors.surface1,
                }}
              >
                <Text
                  style={{
                    color: theme.colors.statusDanger,
                    fontSize: theme.fontSize?.sm ?? 12,
                  }}
                >
                  历史曲线加载失败：{historyQuery.data.error}
                </Text>
              </View>
            ) : (historyQuery.data?.lines ?? []).length === 0 ? (
              <Text
                style={{
                  color: theme.colors.foregroundMuted,
                  fontSize: theme.fontSize?.sm ?? 12,
                }}
              >
                暂无该账号的历史数据
              </Text>
            ) : (
              <View style={{ gap: 14 }}>
                {(historyQuery.data?.lines ?? []).map((line) => (
                  <View
                    key={line.name}
                    style={{
                      padding: 12,
                      borderRadius: 10,
                      borderWidth: 1,
                      borderColor: theme.colors.border,
                      backgroundColor: theme.colors.surface1,
                      gap: 8,
                    }}
                  >
                    <Text
                      style={{
                        color: theme.colors.foreground,
                        fontSize: theme.fontSize?.sm ?? 12,
                        fontWeight: "600",
                      }}
                    >
                      {formatWindowName(line.name)}
                    </Text>
                    <SparklineChart
                      theme={theme}
                      points={line.points}
                      range={range}
                    />
                  </View>
                ))}
              </View>
            )}
          </View>
        </View>
      </Modal.Content>
    </Modal>
  );
}
