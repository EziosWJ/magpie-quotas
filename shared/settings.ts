import { defineSettings } from "@getpaseo/plugin";
import { z } from "zod";

export const POLL_INTERVAL_MIN = 10;
export const POLL_INTERVAL_MAX = 3600;
export const TIMEOUT_MIN_MS = 1000;
export const TIMEOUT_MAX_MS = 30000;

export const MAGPIE_SETTINGS_DEFAULTS = {
  baseUrl: "http://127.0.0.1:3425",
  pollIntervalSeconds: 60,
  requestTimeoutMs: 6000,
} as const;

export const magpieQuotasSettingsSchema = z.object({
  baseUrl: z
    .string()
    .trim()
    .default(MAGPIE_SETTINGS_DEFAULTS.baseUrl),
  pollIntervalSeconds: z
    .number()
    .int()
    .min(POLL_INTERVAL_MIN)
    .max(POLL_INTERVAL_MAX)
    .default(MAGPIE_SETTINGS_DEFAULTS.pollIntervalSeconds),
  requestTimeoutMs: z
    .number()
    .int()
    .min(TIMEOUT_MIN_MS)
    .max(TIMEOUT_MAX_MS)
    .default(MAGPIE_SETTINGS_DEFAULTS.requestTimeoutMs),
});

export type MagpieQuotasSettings = z.output<typeof magpieQuotasSettingsSchema>;

export const magpieQuotasSettings = defineSettings({
  id: "magpie-quotas",
  scope: "host",
  version: 1,
  schema: magpieQuotasSettingsSchema,
});

export function normalizeBaseUrl(raw: string): string {
  return raw.trim().replace(/\/+$/, "");
}

export function isValidHttpUrl(raw: string): boolean {
  const normalized = normalizeBaseUrl(raw);
  if (!/^https?:\/\/.+/i.test(normalized)) return false;
  try {
    const parsed = new URL(normalized);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

export function parseIntInRange(
  raw: string,
  min: number,
  max: number,
  label: string,
  locale = "zh-CN",
): { ok: true; value: number } | { ok: false; error: string } {
  const isEn = locale.toLowerCase().startsWith("en");
  const trimmed = raw.trim();
  if (!trimmed) {
    return { ok: false, error: isEn ? `Please enter ${label}` : `请填写${label}` };
  }
  if (!/^\d+$/.test(trimmed)) {
    return {
      ok: false,
      error: isEn ? `${label} must be a positive integer` : `${label}必须为正整数`,
    };
  }
  const value = Number(trimmed);
  if (!Number.isSafeInteger(value) || value < min || value > max) {
    return {
      ok: false,
      error: isEn
        ? `${label} must be between ${min} and ${max}`
        : `${label}需在 ${min} 到 ${max} 之间`,
    };
  }
  return { ok: true, value };
}
