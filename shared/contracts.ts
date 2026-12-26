import { defineRpc } from "@getpaseo/plugin";
import { z } from "zod";
import { HistoryLineSchema, QuotasSnapshotSchema } from "./types";

export const getQuotasRpc = defineRpc({
  name: "magpie_quotas.get_quotas",
  input: z.object({}),
  output: z.object({
    ok: z.boolean(),
    stale: z.boolean(),
    error: z.string().nullable(),
    baseUrl: z.string(),
    checkedAt: z.string(),
    snapshot: QuotasSnapshotSchema.nullable(),
  }),
});

export const getHistoryRpc = defineRpc({
  name: "magpie_quotas.get_history",
  input: z.object({
    provider: z.string().min(1),
    user: z.string().optional(),
  }),
  output: z.object({
    ok: z.boolean(),
    error: z.string().nullable(),
    fetchedAt: z.string(),
    lines: z.array(HistoryLineSchema),
  }),
});

export const testConnectionRpc = defineRpc({
  name: "magpie_quotas.test_connection",
  input: z.object({
    baseUrl: z.string().optional(),
    requestTimeoutMs: z.number().int().optional(),
  }),
  output: z.object({
    ok: z.boolean(),
    error: z.string().nullable(),
    baseUrl: z.string(),
    subscriptionCount: z.number().nullable(),
    balanceCount: z.number().nullable(),
    version: z.string().nullable(),
  }),
});
