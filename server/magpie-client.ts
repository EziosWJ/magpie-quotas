import { isValidHttpUrl, normalizeBaseUrl } from "../shared/settings";
import {
  MagpieHistoryApiResponseSchema,
  MagpieQuotasApiResponseSchema,
  type HistoryEntry,
  type HistoryLine,
  type QuotasSnapshot,
} from "../shared/types";

export class MagpieClientError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "MagpieClientError";
  }
}

async function fetchJson(url: string, timeoutMs: number): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, {
      method: "GET",
      headers: { Accept: "application/json" },
      signal: controller.signal,
    });
    if (!response.ok) {
      throw new MagpieClientError(`Magpie 返回 HTTP ${response.status}`);
    }
    return await response.json();
  } catch (error) {
    if (error instanceof MagpieClientError) throw error;
    if (error instanceof Error && error.name === "AbortError") {
      throw new MagpieClientError(`请求超时（>${timeoutMs}ms）`);
    }
    throw new MagpieClientError(
      error instanceof Error ? `无法连接 Magpie：${error.message}` : String(error),
    );
  } finally {
    clearTimeout(timer);
  }
}

export function matchHistoryLines(
  entries: readonly HistoryEntry[],
  provider: string,
  user: string | undefined,
): HistoryLine[] {
  const targetProvider = provider.trim().toLowerCase();
  const targetUser = (user ?? "").trim().toLowerCase();

  const sameProvider = entries.filter(
    (entry) => entry.provider.trim().toLowerCase() === targetProvider,
  );
  if (sameProvider.length === 0) return [];

  if (targetUser) {
    const exact = sameProvider.find(
      (entry) => (entry.user ?? "").trim().toLowerCase() === targetUser,
    );
    if (exact) return exact.lines;
  }

  // Fallback for balance providers whose history entry has empty user
  if (sameProvider.length === 1 && !(sameProvider[0].user ?? "").trim()) {
    return sameProvider[0].lines;
  }
  return [];
}

export class MagpieQuotasService {
  private lastSnapshotByUrl = new Map<string, QuotasSnapshot>();

  async fetchQuotas(
    rawBaseUrl: string,
    timeoutMs: number,
  ): Promise<{
    ok: boolean;
    stale: boolean;
    error: string | null;
    baseUrl: string;
    checkedAt: string;
    snapshot: QuotasSnapshot | null;
  }> {
    const baseUrl = normalizeBaseUrl(rawBaseUrl);
    const checkedAt = new Date().toISOString();

    if (!isValidHttpUrl(baseUrl)) {
      return {
        ok: false,
        stale: this.lastSnapshotByUrl.has(baseUrl),
        error: `无效的 Magpie 地址：${baseUrl || "(空)"}`,
        baseUrl,
        checkedAt,
        snapshot: this.lastSnapshotByUrl.get(baseUrl) ?? null,
      };
    }

    try {
      const payload = await fetchJson(`${baseUrl}/v1/magpie/quotas`, timeoutMs);
      const parsed = MagpieQuotasApiResponseSchema.safeParse(payload);
      if (!parsed.success) {
        throw new MagpieClientError(`Magpie /quotas 数据格式异常：${parsed.error.issues[0]?.message ?? "parse error"}`);
      }

      const snapshot: QuotasSnapshot = {
        baseUrl,
        fetchedAt: checkedAt,
        accounts: parsed.data.data,
      };
      this.lastSnapshotByUrl.set(baseUrl, snapshot);

      return {
        ok: true,
        stale: false,
        error: null,
        baseUrl,
        checkedAt,
        snapshot,
      };
    } catch (error) {
      const cached = this.lastSnapshotByUrl.get(baseUrl) ?? null;
      return {
        ok: false,
        stale: cached !== null,
        error: error instanceof Error ? error.message : String(error),
        baseUrl,
        checkedAt,
        snapshot: cached,
      };
    }
  }

  async fetchHistory(
    rawBaseUrl: string,
    timeoutMs: number,
    provider: string,
    user: string | undefined,
  ): Promise<{
    ok: boolean;
    error: string | null;
    fetchedAt: string;
    lines: HistoryLine[];
  }> {
    const baseUrl = normalizeBaseUrl(rawBaseUrl);
    const fetchedAt = new Date().toISOString();

    if (!isValidHttpUrl(baseUrl)) {
      return {
        ok: false,
        error: `无效的 Magpie 地址：${baseUrl || "(空)"}`,
        fetchedAt,
        lines: [],
      };
    }

    try {
      const payload = await fetchJson(`${baseUrl}/v1/magpie/quotas/history`, timeoutMs);
      const parsed = MagpieHistoryApiResponseSchema.safeParse(payload);
      if (!parsed.success) {
        throw new MagpieClientError(
          `Magpie /quotas/history 数据格式异常：${parsed.error.issues[0]?.message ?? "parse error"}`,
        );
      }
      const lines = matchHistoryLines(parsed.data.data, provider, user);
      return {
        ok: true,
        error: null,
        fetchedAt,
        lines,
      };
    } catch (error) {
      return {
        ok: false,
        error: error instanceof Error ? error.message : String(error),
        fetchedAt,
        lines: [],
      };
    }
  }

  async testConnection(
    rawBaseUrl: string,
    timeoutMs: number,
  ): Promise<{
    ok: boolean;
    error: string | null;
    baseUrl: string;
    subscriptionCount: number | null;
    balanceCount: number | null;
    version: string | null;
  }> {
    const baseUrl = normalizeBaseUrl(rawBaseUrl);
    if (!isValidHttpUrl(baseUrl)) {
      return {
        ok: false,
        error: "地址必须以 http:// 或 https:// 开头",
        baseUrl,
        subscriptionCount: null,
        balanceCount: null,
        version: null,
      };
    }

    try {
      const [infoPayload, quotasPayload] = await Promise.all([
        fetchJson(`${baseUrl}/`, timeoutMs).catch(() => null),
        fetchJson(`${baseUrl}/v1/magpie/quotas`, timeoutMs),
      ]);
      const parsed = MagpieQuotasApiResponseSchema.safeParse(quotasPayload);
      if (!parsed.success) {
        throw new MagpieClientError("返回数据不符合 /v1/magpie/quotas 结构");
      }
      const version =
        infoPayload &&
        typeof infoPayload === "object" &&
        "version" in infoPayload &&
        typeof (infoPayload as { version?: unknown }).version === "string"
          ? (infoPayload as { version: string }).version
          : null;

      let subscriptionCount = 0;
      let balanceCount = 0;
      for (const acc of parsed.data.data) {
        if (acc.kind === "subscription") subscriptionCount += 1;
        else if (acc.kind === "balance") balanceCount += 1;
      }

      return {
        ok: true,
        error: null,
        baseUrl,
        subscriptionCount,
        balanceCount,
        version,
      };
    } catch (error) {
      return {
        ok: false,
        error: error instanceof Error ? error.message : String(error),
        baseUrl,
        subscriptionCount: null,
        balanceCount: null,
        version: null,
      };
    }
  }
}
