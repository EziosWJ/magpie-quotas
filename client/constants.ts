export const QUOTAS_SCREEN_ID = "magpie-quotas";
export const SETTINGS_SCREEN_ID = "magpie-quotas-settings";

export const QUERY_KEYS = {
  root: ["magpie-quotas"] as const,
  quotas: ["magpie-quotas", "quotas"] as const,
  history: (provider: string, user: string) =>
    ["magpie-quotas", "history", provider, user] as const,
};

export const STATUS_FILTER_OPTIONS = [
  { value: "all", label: "全部" },
  { value: "available", label: "可用" },
  { value: "exhausted", label: "已耗尽" },
  { value: "error", label: "异常" },
] as const;

export const HISTORY_RANGE_OPTIONS = [
  { value: "24h", label: "24 小时" },
  { value: "7d", label: "7 天" },
  { value: "30d", label: "30 天" },
] as const;
