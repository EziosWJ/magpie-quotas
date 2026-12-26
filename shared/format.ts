import type { HistoryPoint, QuotaAccount, QuotaWindow } from "./types";

export type AccountStatus = "available" | "exhausted" | "error";
export type HistoryRange = "24h" | "7d" | "30d";

export function isPrimaryWindow(win: QuotaWindow): boolean {
  return !win.aside && !win.text;
}

export function getPrimaryWindows(account: QuotaAccount): QuotaWindow[] {
  return (account.windows ?? []).filter(isPrimaryWindow);
}

export function getAsideWindows(account: QuotaAccount): QuotaWindow[] {
  return (account.windows ?? []).filter((win) => !isPrimaryWindow(win));
}

export function getWindowRemainingPercent(win: QuotaWindow): number | null {
  if (typeof win.remaining === "number" && Number.isFinite(win.remaining)) {
    return Math.max(0, Math.min(100, win.remaining));
  }
  if (typeof win.used === "number" && Number.isFinite(win.used)) {
    return Math.max(0, Math.min(100, 100 - win.used));
  }
  return null;
}

export function classifySubscriptionStatus(account: QuotaAccount): AccountStatus {
  if (account.error && account.error.trim().length > 0) {
    return "error";
  }
  const primary = getPrimaryWindows(account);
  if (primary.length === 0) {
    return "available";
  }
  const anyDepleted = primary.some((win) => {
    const remaining = getWindowRemainingPercent(win);
    return remaining !== null && remaining <= 0;
  });
  return anyDepleted ? "exhausted" : "available";
}

function getShortestWindow(account: QuotaAccount): QuotaWindow | null {
  const primary = getPrimaryWindows(account);
  if (primary.length === 0) return null;
  // Prefer explicit short-window names like "5 hours" / "1 hour" / "24 hours"
  const shortByName = primary.find((w) => /\b\d+\s*(min|hour|h)\b/i.test(w.name));
  if (shortByName) return shortByName;
  // Otherwise prefer the window with the earliest resetsAt / runsOutAt
  const withTime = [...primary].sort((a, b) => {
    const ta = parseTimestamp(a.resetsAt ?? a.runsOutAt) ?? Number.POSITIVE_INFINITY;
    const tb = parseTimestamp(b.resetsAt ?? b.runsOutAt) ?? Number.POSITIVE_INFINITY;
    return ta - tb;
  });
  return withTime[0] ?? primary[0] ?? null;
}

export function parseTimestamp(value: string | undefined): number | null {
  if (!value) return null;
  const ms = Date.parse(value);
  return Number.isFinite(ms) ? ms : null;
}

export function getNextResetMs(account: QuotaAccount, nowMs = Date.now()): number | null {
  const times: number[] = [];
  for (const win of getPrimaryWindows(account)) {
    const ms = parseTimestamp(win.resetsAt ?? win.runsOutAt);
    if (ms !== null && ms > nowMs) {
      times.push(ms);
    }
  }
  if (times.length === 0) return null;
  return Math.min(...times);
}

/**
 * Sort within a provider group:
 * 1. error / expired first
 * 2. normal accounts by short-window remaining % descending
 * 3. ties broken by earliest resetsAt/runsOutAt ascending
 * 4. stable fallback by user/alias/pin
 */
export function sortSubscriptions(
  accounts: readonly QuotaAccount[],
  nowMs = Date.now(),
): QuotaAccount[] {
  return [...accounts].sort((a, b) => {
    const sa = classifySubscriptionStatus(a);
    const sb = classifySubscriptionStatus(b);
    const aIsErr = sa === "error";
    const bIsErr = sb === "error";
    if (aIsErr !== bIsErr) return aIsErr ? -1 : 1;

    if (!aIsErr && !bIsErr) {
      const wa = getShortestWindow(a);
      const wb = getShortestWindow(b);
      const ra = wa ? (getWindowRemainingPercent(wa) ?? -1) : -1;
      const rb = wb ? (getWindowRemainingPercent(wb) ?? -1) : -1;
      if (Math.abs(ra - rb) > 0.001) return rb - ra;

      const ta = getNextResetMs(a, nowMs) ?? Number.POSITIVE_INFINITY;
      const tb = getNextResetMs(b, nowMs) ?? Number.POSITIVE_INFINITY;
      if (ta !== tb) return ta - tb;
    }

    const la = getAccountLabel(a);
    const lb = getAccountLabel(b);
    return la.localeCompare(lb);
  });
}

export function getAccountLabel(account: QuotaAccount): string {
  return (
    account.user?.trim() ||
    account.alias?.trim() ||
    account.name?.trim() ||
    account.provider
  );
}

export function getAccountKey(account: QuotaAccount): string {
  return (
    account.pin?.trim() ||
    `${account.provider}:${account.user ?? account.alias ?? account.kind}`
  );
}

export function maskIdentifier(raw: string): string {
  const value = raw.trim();
  if (!value) return value;

  const atIdx = value.indexOf("@");
  if (atIdx > 0) {
    const local = value.slice(0, atIdx);
    const domain = value.slice(atIdx + 1);
    const maskedLocal =
      local.length <= 2
        ? `${local[0] ?? "*"}***`
        : `${local.slice(0, 2)}***${local.slice(-1)}`;
    const dotIdx = domain.lastIndexOf(".");
    const maskedDomain =
      dotIdx > 1
        ? `${domain[0] ?? "*"}***${domain.slice(dotIdx)}`
        : domain;
    return `${maskedLocal}@${maskedDomain}`;
  }

  // Non-email aliases like "示例账号 · Edge 登录"
  const parts = value.split(" · ");
  const head = parts[0] ?? value;
  const chars = Array.from(head);
  const maskedHead =
    chars.length <= 1
      ? "*"
      : chars.length === 2
        ? `${chars[0]}*`
        : `${chars[0]}***${chars[chars.length - 1]}`;
  return parts.length > 1 ? `${maskedHead} · ${parts.slice(1).join(" · ")}` : maskedHead;
}

export function formatCountdown(
  targetIso: string | undefined,
  nowMs = Date.now(),
  locale = "zh-CN",
): string {
  const isEn = locale.toLowerCase().startsWith("en");
  const targetMs = parseTimestamp(targetIso);
  if (targetMs === null) return "—";
  const diffMs = targetMs - nowMs;
  if (diffMs <= 0) return isEn ? "Due" : "已到时间";
  const totalMinutes = Math.floor(diffMs / 60_000);
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const minutes = totalMinutes % 60;
  if (isEn) {
    if (days > 0) return `${days}d ${hours}h`;
    if (hours > 0) return `${hours}h ${minutes}m`;
    return `${Math.max(1, minutes)}m`;
  }
  if (days > 0) return `${days}天 ${hours}小时`;
  if (hours > 0) return `${hours}小时 ${minutes}分`;
  return `${Math.max(1, minutes)}分`;
}

export function formatRelativeTime(
  iso: string | undefined,
  nowMs = Date.now(),
  locale = "zh-CN",
): string {
  const isEn = locale.toLowerCase().startsWith("en");
  const ms = parseTimestamp(iso);
  if (ms === null) return "—";
  const diffSec = Math.round((nowMs - ms) / 1000);
  if (diffSec < 10) return isEn ? "just now" : "刚刚";
  if (diffSec < 60) return isEn ? `${diffSec}s ago` : `${diffSec}秒前`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return isEn ? `${diffMin}m ago` : `${diffMin}分钟前`;
  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) return isEn ? `${diffHour}h ago` : `${diffHour}小时前`;
  const diffDay = Math.floor(diffHour / 24);
  return isEn ? `${diffDay}d ago` : `${diffDay}天前`;
}

export function formatShortDateTime(iso: string | undefined): string {
  const ms = parseTimestamp(iso);
  if (ms === null) return "—";
  const d = new Date(ms);
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  const hh = String(d.getHours()).padStart(2, "0");
  const min = String(d.getMinutes()).padStart(2, "0");
  return `${mm}-${dd} ${hh}:${min}`;
}

export function formatDateOnly(iso: string | undefined): string {
  const ms = parseTimestamp(iso);
  if (ms === null) return "—";
  const d = new Date(ms);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

export function formatCompactNumber(value: number | undefined): string {
  if (typeof value !== "number" || !Number.isFinite(value)) return "—";
  if (value >= 1_000_000_000) return `${(value / 1_000_000_000).toFixed(2)}B`;
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(2)}M`;
  if (value >= 1_000) return `${(value / 1_000).toFixed(1)}K`;
  return String(Math.round(value));
}

export function formatUsdCost(value: number | undefined): string {
  if (typeof value !== "number" || !Number.isFinite(value)) return "—";
  if (value < 0.01 && value > 0) return `$${value.toFixed(4)}`;
  return `$${value.toFixed(2)}`;
}

export function filterHistoryByRange(
  points: readonly HistoryPoint[],
  range: HistoryRange,
  nowMs = Date.now(),
): HistoryPoint[] {
  const durationMs =
    range === "24h"
      ? 24 * 60 * 60_000
      : range === "7d"
        ? 7 * 24 * 60 * 60_000
        : 30 * 24 * 60 * 60_000;
  const cutoff = nowMs - durationMs;
  return points
    .filter((pt) => {
      const ms = parseTimestamp(pt.at);
      return ms !== null && ms >= cutoff;
    })
    .sort((a, b) => (parseTimestamp(a.at) ?? 0) - (parseTimestamp(b.at) ?? 0));
}

export function downsampleHistoryPoints(
  points: readonly HistoryPoint[],
  maxBars = 48,
): HistoryPoint[] {
  if (points.length <= maxBars || maxBars <= 1) {
    return [...points];
  }
  const result: HistoryPoint[] = [];
  const step = (points.length - 1) / (maxBars - 1);
  for (let i = 0; i < maxBars; i += 1) {
    const idx = Math.round(i * step);
    const point = points[Math.min(points.length - 1, Math.max(0, idx))];
    if (point) result.push(point);
  }
  return result;
}

export function formatWindowName(name: string, locale = "zh-CN"): string {
  if (locale.toLowerCase().startsWith("en")) return name;
  if (name === "5 hours") return "5 小时";
  if (name === "7 days") return "7 天";
  return name;
}

export function summarizeSubscriptions(
  accounts: readonly QuotaAccount[],
  nowMs = Date.now(),
): {
  total: number;
  available: number;
  exhausted: number;
  error: number;
  earliestResetMs: number | null;
} {
  let available = 0;
  let exhausted = 0;
  let error = 0;
  let earliestResetMs: number | null = null;

  for (const acc of accounts) {
    const status = classifySubscriptionStatus(acc);
    if (status === "error") error += 1;
    else if (status === "exhausted") exhausted += 1;
    else available += 1;

    if (status === "exhausted") {
      const resetMs = getNextResetMs(acc, nowMs);
      if (resetMs !== null && (earliestResetMs === null || resetMs < earliestResetMs)) {
        earliestResetMs = resetMs;
      }
    }
  }

  return {
    total: accounts.length,
    available,
    exhausted,
    error,
    earliestResetMs,
  };
}
