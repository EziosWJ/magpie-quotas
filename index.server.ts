import type { PluginServerContext } from "@getpaseo/plugin/server";
import { getHistoryRpc, getQuotasRpc, testConnectionRpc } from "./shared/contracts";
import { magpieQuotasSettings } from "./shared/settings";
import { MagpieQuotasService } from "./server/magpie-client";
import { createMagpieSettingsStore } from "./server/settings-store";

export default function contribute(server: PluginServerContext) {
  const settingsStore = createMagpieSettingsStore(
    server.registerSettings(magpieQuotasSettings),
  );
  const service = new MagpieQuotasService();

  server.handle(getQuotasRpc, async () => {
    const settings = await settingsStore.get();
    return service.fetchQuotas(settings.baseUrl, settings.requestTimeoutMs);
  });

  server.handle(getHistoryRpc, async (input) => {
    const settings = await settingsStore.get();
    return service.fetchHistory(
      settings.baseUrl,
      settings.requestTimeoutMs,
      input.provider,
      input.user,
    );
  });

  server.handle(testConnectionRpc, async (input) => {
    const settings = await settingsStore.get();
    const baseUrl = input.baseUrl?.trim() || settings.baseUrl;
    const timeoutMs = input.requestTimeoutMs ?? settings.requestTimeoutMs;
    return service.testConnection(baseUrl, timeoutMs);
  });

  return () => {
    settingsStore.dispose();
  };
}
