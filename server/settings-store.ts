import type { PluginSettings, PluginSettingsState } from "@getpaseo/plugin/server";
import {
  magpieQuotasSettingsSchema,
  type MagpieQuotasSettings,
} from "../shared/settings";

export interface MagpieSettingsStore {
  get(): Promise<MagpieQuotasSettings>;
  current(): MagpieQuotasSettings;
  dispose(): void;
}

const DEFAULT_SETTINGS: MagpieQuotasSettings = magpieQuotasSettingsSchema.parse({});

export function createMagpieSettingsStore(
  settings: PluginSettings<typeof magpieQuotasSettingsSchema>,
): MagpieSettingsStore {
  let latest: MagpieQuotasSettings = DEFAULT_SETTINGS;

  const applyState = (state: PluginSettingsState<typeof magpieQuotasSettingsSchema>) => {
    if (state.status === "ready") {
      latest = state.values;
    }
  };

  const unsubscribe = settings.subscribe((state) => {
    applyState(state);
  });

  const refresh = async (): Promise<MagpieQuotasSettings> => {
    try {
      const state = await settings.read();
      applyState(state);
    } catch (error) {
      console.error("[magpie-quotas] Failed to read settings:", error);
    }
    return latest;
  };

  void refresh();

  return {
    get: refresh,
    current() {
      return latest;
    },
    dispose() {
      unsubscribe();
    },
  };
}
