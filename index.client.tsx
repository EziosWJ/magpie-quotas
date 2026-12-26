import type { PluginClientContext } from "@getpaseo/plugin/client";
import { QUOTAS_SCREEN_ID, SETTINGS_SCREEN_ID } from "./client/constants";
import { messages } from "./client/i18n";
import { MagpieQuotasScreen } from "./client/quotas-screen";
import { MagpieSettingsScreen } from "./client/settings-screen";
import { MagpieSidebarItem } from "./client/sidebar-item";

export default function contribute(client: PluginClientContext) {
  const removeQuotasScreen = client.addScreen({
    id: QUOTAS_SCREEN_ID,
    title: messages.message("screenTitle"),
    Component: MagpieQuotasScreen,
  });

  const removeSettingsNavScreen = client.addScreen({
    id: SETTINGS_SCREEN_ID,
    title: messages.message("settingsTitle"),
    Component: MagpieSettingsScreen,
  });

  const removeSettingsScreen = client.addSettingsScreen({
    id: SETTINGS_SCREEN_ID,
    title: messages.message("settingsNavLabel"),
    icon: "Gauge",
    Component: MagpieSettingsScreen,
  });

  const removeSidebarItem = client.addSidebarHeaderItem({
    id: "magpie-quotas",
    title: messages.message("screenTitle"),
    Component: MagpieSidebarItem,
  });

  const removeCommandItem = client.addCommandCenterItem({
    id: "open-magpie-quotas",
    title: messages.message("openCommandTitle"),
    icon: "Gauge",
    context: "global",
    keywords: ["magpie", "quota", "quotas", "subscription", "额度", "订阅", "余额"],
    onSelect(context) {
      context.openScreen({ screenId: QUOTAS_SCREEN_ID });
    },
  });

  return () => {
    removeCommandItem();
    removeSidebarItem();
    removeSettingsScreen();
    removeSettingsNavScreen();
    removeQuotasScreen();
  };
}
