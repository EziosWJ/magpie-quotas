import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  classifySubscriptionStatus,
  downsampleHistoryPoints,
  filterHistoryByRange,
  formatCountdown,
  maskIdentifier,
  sortSubscriptions,
  summarizeSubscriptions,
} from "../shared/format";
import { isValidHttpUrl, parseIntInRange } from "../shared/settings";
import { matchHistoryLines, MagpieQuotasService } from "../server/magpie-client";
import type { HistoryEntry, QuotaAccount } from "../shared/types";

describe("format helpers", () => {
  it("masks email and alias identifiers cleanly", () => {
    assert.equal(maskIdentifier("alice@example.com"), "al***e@e***.com");
    assert.equal(maskIdentifier("ab@example.org"), "a***@e***.org");
    assert.equal(maskIdentifier("示例账号 · Edge 登录"), "示***号 · Edge 登录");
  });

  it("classifies subscriptions into available, exhausted, and error", () => {
    const ok: QuotaAccount = {
      provider: "codex",
      kind: "subscription",
      windows: [{ name: "5 hours", remaining: 40, used: 60 }],
    };
    const depleted: QuotaAccount = {
      provider: "codex",
      kind: "subscription",
      windows: [
        { name: "5 hours", remaining: 0, used: 100 },
        { name: "7 days", remaining: 50, used: 50 },
      ],
    };
    const err: QuotaAccount = {
      provider: "codex",
      kind: "subscription",
      error: "sign-in has expired",
      windows: [],
    };
    const doubao: QuotaAccount = {
      provider: "doubao",
      kind: "subscription",
      windows: [
        { name: "活动赠送额度", remaining: 100, used: 0 },
        { name: "每日签到", text: true, aside: true },
      ],
    };

    assert.equal(classifySubscriptionStatus(ok), "available");
    assert.equal(classifySubscriptionStatus(depleted), "exhausted");
    assert.equal(classifySubscriptionStatus(err), "error");
    assert.equal(classifySubscriptionStatus(doubao), "available");
  });

  it("sorts errors first, then short-window remaining desc, then earliest reset asc", () => {
    const now = Date.parse("2026-12-27T00:00:00Z");
    const accounts: QuotaAccount[] = [
      {
        provider: "codex",
        user: "later@example.com",
        kind: "subscription",
        windows: [
          { name: "5 hours", remaining: 0, resetsAt: "2026-12-27T04:00:00Z" },
        ],
      },
      {
        provider: "codex",
        user: "expired@example.com",
        kind: "subscription",
        error: "expired",
        windows: [],
      },
      {
        provider: "codex",
        user: "rich@example.com",
        kind: "subscription",
        windows: [
          { name: "5 hours", remaining: 80, resetsAt: "2026-12-27T05:00:00Z" },
        ],
      },
      {
        provider: "codex",
        user: "sooner@example.com",
        kind: "subscription",
        windows: [
          { name: "5 hours", remaining: 0, resetsAt: "2026-12-27T01:00:00Z" },
        ],
      },
    ];

    const sorted = sortSubscriptions(accounts, now).map((a) => a.user);
    assert.deepEqual(sorted, [
      "expired@example.com",
      "rich@example.com",
      "sooner@example.com",
      "later@example.com",
    ]);

    const summary = summarizeSubscriptions(accounts, now);
    assert.deepEqual(summary, {
      total: 4,
      available: 1,
      exhausted: 2,
      error: 1,
      earliestResetMs: Date.parse("2026-12-27T01:00:00Z"),
    });
  });

  it("filters and downsamples history points accurately", () => {
    const now = Date.parse("2026-12-27T12:00:00Z");
    const points = Array.from({ length: 120 }, (_, i) => ({
      at: new Date(now - i * 60 * 60_000).toISOString(),
      left: i % 100,
    }));

    const dayPoints = filterHistoryByRange(points, "24h", now);
    assert.equal(dayPoints.length, 25);

    const sampled = downsampleHistoryPoints(points, 48);
    assert.equal(sampled.length, 48);
  });

  it("formats countdown and validates settings helpers", () => {
    const now = Date.parse("2026-12-27T00:00:00Z");
    assert.equal(formatCountdown("2026-12-27T02:15:00Z", now), "2小时 15分");
    assert.equal(formatCountdown("2026-12-26T23:00:00Z", now), "已到时间");
    assert.equal(isValidHttpUrl("http://127.0.0.1:3425"), true);
    assert.equal(isValidHttpUrl("ftp://127.0.0.1:3425"), false);
    assert.deepEqual(parseIntInRange("60", 10, 3600, "间隔"), { ok: true, value: 60 });
    assert.equal(parseIntInRange("5", 10, 3600, "间隔").ok, false);
  });
});

describe("magpie client helpers", () => {
  it("matches history entries case-insensitively and handles empty user fallback", () => {
    const entries: HistoryEntry[] = [
      {
        provider: "doubao",
        user: "示例账号 · edge 登录",
        lines: [{ name: "活动赠送额度", points: [{ at: "2026-12-27T00:00:00Z", left: 100 }] }],
      },
      {
        provider: "openrouter",
        user: "",
        lines: [{ name: "Free models", points: [{ at: "2026-12-27T00:00:00Z", left: 99.9 }] }],
      },
    ];

    assert.equal(matchHistoryLines(entries, "doubao", "示例账号 · Edge 登录").length, 1);
    assert.equal(matchHistoryLines(entries, "openrouter", undefined).length, 1);
    assert.equal(matchHistoryLines(entries, "codex", "missing@example.com").length, 0);
  });

  it("keeps last successful snapshot when magpie fails after a previous read", async () => {
    const service = new MagpieQuotasService();
    const originalFetch = globalThis.fetch;
    let calls = 0;
    globalThis.fetch = (async () => {
      calls += 1;
      if (calls === 1) {
        return new Response(
          JSON.stringify({
            object: "list",
            data: [
              {
                provider: "codex",
                kind: "subscription",
                user: "a@example.com",
                windows: [{ name: "5 hours", remaining: 50, used: 50 }],
              },
            ],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      throw new Error("ECONNREFUSED");
    }) as typeof fetch;

    try {
      const first = await service.fetchQuotas("http://127.0.0.1:3425", 2000);
      assert.equal(first.ok, true);
      assert.equal(first.stale, false);
      assert.equal(first.snapshot?.accounts.length, 1);

      const second = await service.fetchQuotas("http://127.0.0.1:3425", 2000);
      assert.equal(second.ok, false);
      assert.equal(second.stale, true);
      assert.equal(second.snapshot?.accounts.length, 1);
      assert.match(second.error ?? "", /ECONNREFUSED/);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
});
