import type { PluginClientContext } from "@getpaseo/plugin/client";
import { QUOTAS_SCREEN_ID, SETTINGS_SCREEN_ID } from "./client/constants";
import { MagpieQuotasScreen } from "./client/quotas-screen";
import { MagpieSettingsScreen } from "./client/settings-screen";
import { MagpieSidebarItem } from "./client/sidebar-item";

export default function contribute(client: PluginClientContext) {
  const removeQuotasScreen = client.addScreen({
    id: QUOTAS_SCREEN_ID,
    title: "Magpie 额度",
    Component: MagpieQuotasScreen,
  });

  const removeSettingsNavScreen = client.addScreen({
    id: SETTINGS_SCREEN_ID,
    title: "Magpie 额度设置",
    Component: MagpieSettingsScreen,
  });

  const removeSettingsScreen = client.addSettingsScreen({
    id: SETTINGS_SCREEN_ID,
    title: "Magpie 额度",
    icon: "Gauge",
    Component: MagpieSettingsScreen,
  });

  const removeSidebarItem = client.addSidebarHeaderItem({
    id: "magpie-quotas",
    title: "Magpie 额度",
    Component: MagpieSidebarItem,
  });

  const removeCommandItem = client.addCommandCenterItem({
    id: "open-magpie-quotas",
    title: "打开 Magpie 额度",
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
