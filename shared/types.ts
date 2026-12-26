import { z } from "zod";

export const WindowHoldsRoutedSchema = z.object({
  calls: z.number().optional(),
  tokens: z.number().optional(),
  cacheRead: z.number().optional(),
  cost: z.number().optional(),
});

export const WindowHoldsSchema = z.object({
  tokens: z.number().optional(),
  cost: z.number().optional(),
  priced: z.boolean().optional(),
  used: z.number().optional(),
  since: z.string().optional(),
  routed: WindowHoldsRoutedSchema.optional(),
});

export const QuotaWindowSchema = z.object({
  name: z.string(),
  used: z.number().optional(),
  remaining: z.number().optional(),
  resetsAt: z.string().optional(),
  runsOutAt: z.string().optional(),
  runsOut: z.number().optional(),
  holdsWhy: z.string().optional(),
  display: z.string().optional(),
  amount: z.number().optional(),
  limit: z.number().optional(),
  unit: z.string().optional(),
  text: z.boolean().optional(),
  aside: z.boolean().optional(),
  holds: WindowHoldsSchema.optional(),
});

export const ResetUsedEntrySchema = z.object({
  user: z.string().optional(),
  at: z.string(),
  why: z.string().optional(),
  windows: z.number().optional(),
});

export const BalanceSplitEntrySchema = z.object({
  label: z.string(),
  text: z.string().optional(),
  error: z.string().optional(),
});

export const QuotaAccountSchema = z.object({
  provider: z.string(),
  name: z.string().optional(),
  kind: z.enum(["subscription", "balance"]).or(z.string()),
  plan: z.string().optional(),
  user: z.string().optional(),
  alias: z.string().optional(),
  pin: z.string().optional(),
  balance: z.string().optional(),
  balanceSplit: z.array(BalanceSplitEntrySchema).optional(),
  windows: z.array(QuotaWindowSchema).optional().default([]),
  readAt: z.string().optional(),
  until: z.string().optional(),
  lastServedAt: z.string().optional(),
  last: z.boolean().optional(),
  error: z.string().optional(),
  resetsUsed: z.array(ResetUsedEntrySchema).optional(),
});

export const MagpieQuotasApiResponseSchema = z.object({
  object: z.string().optional(),
  data: z.array(QuotaAccountSchema).default([]),
});

export const HistoryPointSchema = z.object({
  at: z.string(),
  left: z.number(),
  start: z.string().optional(),
  resetsAt: z.string().optional(),
  limit: z.number().optional(),
});

export const HistoryLineSchema = z.object({
  name: z.string(),
  points: z.array(HistoryPointSchema).default([]),
});

export const HistoryEntrySchema = z.object({
  provider: z.string(),
  user: z.string().optional(),
  lines: z.array(HistoryLineSchema).default([]),
});

export const MagpieHistoryApiResponseSchema = z.object({
  object: z.string().optional(),
  data: z.array(HistoryEntrySchema).default([]),
});

export const QuotasSnapshotSchema = z.object({
  baseUrl: z.string(),
  fetchedAt: z.string(),
  accounts: z.array(QuotaAccountSchema),
});

export type QuotaWindow = z.infer<typeof QuotaWindowSchema>;
export type QuotaAccount = z.infer<typeof QuotaAccountSchema>;
export type ResetUsedEntry = z.infer<typeof ResetUsedEntrySchema>;
export type HistoryPoint = z.infer<typeof HistoryPointSchema>;
export type HistoryLine = z.infer<typeof HistoryLineSchema>;
export type HistoryEntry = z.infer<typeof HistoryEntrySchema>;
export type QuotasSnapshot = z.infer<typeof QuotasSnapshotSchema>;
