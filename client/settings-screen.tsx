import {
  type PluginScreenProps,
  type PluginSurfaceProps,
  useRpc,
  useSettings,
  useTranslation,
} from "@getpaseo/plugin/client";
import {
  Icon,
  Loading,
  ScrollView,
  SettingsCard,
  SettingsRow,
  SettingsSection,
  TextInput,
  useToast,
} from "@getpaseo/plugin/client/ui";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import { testConnectionRpc } from "../shared/contracts";
import {
  isValidHttpUrl,
  MAGPIE_SETTINGS_DEFAULTS,
  magpieQuotasSettings,
  normalizeBaseUrl,
  parseIntInRange,
  POLL_INTERVAL_MAX,
  POLL_INTERVAL_MIN,
  TIMEOUT_MAX_MS,
  TIMEOUT_MIN_MS,
} from "../shared/settings";
import { QUERY_KEYS, QUOTAS_SCREEN_ID } from "./constants";
import { messages } from "./i18n";

type SettingsProps = PluginSurfaceProps &
  Partial<Pick<PluginScreenProps, "openScreen">>;

export function MagpieSettingsScreen({
  theme,
  layout,
  openScreen,
}: SettingsProps) {
  const { t, locale } = useTranslation(messages);
  const settings = useSettings(magpieQuotasSettings);
  const testConnection = useRpc(testConnectionRpc);
  const queryClient = useQueryClient();
  const toast = useToast();

  const [baseUrl, setBaseUrl] = useState<string>(
    MAGPIE_SETTINGS_DEFAULTS.baseUrl,
  );
  const [pollIntervalText, setPollIntervalText] = useState<string>(
    String(MAGPIE_SETTINGS_DEFAULTS.pollIntervalSeconds),
  );
  const [timeoutText, setTimeoutText] = useState<string>(
    String(MAGPIE_SETTINGS_DEFAULTS.requestTimeoutMs),
  );
  const [hydratedRevision, setHydratedRevision] = useState<string | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  useEffect(() => {
    if (settings.status !== "ready") return;
    if (hydratedRevision === settings.revision) return;
    setBaseUrl(settings.values.baseUrl);
    setPollIntervalText(String(settings.values.pollIntervalSeconds));
    setTimeoutText(String(settings.values.requestTimeoutMs));
    setHydratedRevision(settings.revision);
  }, [settings, hydratedRevision]);

  if (settings.status === "loading") {
    return <Loading />;
  }

  if (settings.status === "error") {
    return (
      <View
        style={{
          flex: 1,
          padding: 24,
          backgroundColor: theme.colors.surface0,
          gap: 12,
        }}
      >
        <Text
          style={{
            color: theme.colors.statusDanger,
            fontSize: theme.fontSize?.base ?? 14,
            fontWeight: "600",
          }}
        >
          {t("settingsLoadError", { error: settings.error })}
        </Text>
        <Pressable
          onPress={() => void settings.reload()}
          style={{
            alignSelf: "flex-start",
            paddingHorizontal: 14,
            paddingVertical: 8,
            borderRadius: 8,
            backgroundColor: theme.colors.accent,
          }}
        >
          <Text
            style={{
              color: theme.colors.accentForeground,
              fontSize: theme.fontSize?.sm ?? 12,
              fontWeight: "600",
            }}
          >
            {t("settingsReload")}
          </Text>
        </Pressable>
      </View>
    );
  }

  const inputStyle = {
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    color: theme.colors.foreground,
    backgroundColor: theme.colors.surface0,
    fontSize: theme.fontSize?.base ?? 13,
  };

  const handleTest = async () => {
    setTesting(true);
    setTestResult(null);
    const normalized = normalizeBaseUrl(baseUrl);
    const parsedTimeout = parseIntInRange(
      timeoutText,
      TIMEOUT_MIN_MS,
      TIMEOUT_MAX_MS,
      t("labelTimeout"),
      locale,
    );
    try {
      const res = await testConnection({
        baseUrl: normalized,
        requestTimeoutMs: parsedTimeout.ok
          ? parsedTimeout.value
          : MAGPIE_SETTINGS_DEFAULTS.requestTimeoutMs,
      });
      if (res.ok) {
        setTestResult({
          ok: true,
          message: t("settingsTestSuccess", {
            version: res.version ? ` (magpie ${res.version})` : "",
            subs: res.subscriptionCount ?? 0,
            balances: res.balanceCount ?? 0,
          }),
        });
      } else {
        setTestResult({
          ok: false,
          message: res.error || t("settingsTestFailed"),
        });
      }
    } catch (error) {
      setTestResult({
        ok: false,
        message: error instanceof Error ? error.message : String(error),
      });
    } finally {
      setTesting(false);
    }
  };

  const handleSave = async () => {
    setValidationError(null);
    const normalized = normalizeBaseUrl(baseUrl);
    if (!isValidHttpUrl(normalized)) {
      setValidationError(t("settingsUrlInvalid"));
      return;
    }
    const parsedPoll = parseIntInRange(
      pollIntervalText,
      POLL_INTERVAL_MIN,
      POLL_INTERVAL_MAX,
      t("labelPollInterval"),
      locale,
    );
    if (!parsedPoll.ok) {
      setValidationError(parsedPoll.error);
      return;
    }
    const parsedTimeout = parseIntInRange(
      timeoutText,
      TIMEOUT_MIN_MS,
      TIMEOUT_MAX_MS,
      t("labelTimeout"),
      locale,
    );
    if (!parsedTimeout.ok) {
      setValidationError(parsedTimeout.error);
      return;
    }

    const ok = await settings.save(
      {
        baseUrl: normalized,
        pollIntervalSeconds: parsedPoll.value,
        requestTimeoutMs: parsedTimeout.value,
      },
      settings.revision,
    );
    if (ok) {
      await queryClient.invalidateQueries({ queryKey: QUERY_KEYS.root });
      toast.show(t("settingsSaved"), { variant: "success" });
    } else {
      toast.error(settings.saveError ?? t("settingsSaveFailed"));
    }
  };

  const handleReset = async () => {
    const ok = await settings.reset();
    if (ok) {
      setHydratedRevision(null);
      await queryClient.invalidateQueries({ queryKey: QUERY_KEYS.root });
      toast.show(t("settingsResetDone"), { variant: "info" });
    }
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: theme.colors.surface0 }}
      contentContainerStyle={{
        padding: layout.compact ? 16 : 24,
        gap: 18,
        maxWidth: 720,
        width: "100%",
        alignSelf: "center",
      }}
    >
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 12,
        }}
      >
        <Text
          style={{
            color: theme.colors.foreground,
            fontSize: theme.fontSize?.xl ?? 20,
            fontWeight: "700",
          }}
        >
          {t("settingsTitle")}
        </Text>
        {openScreen ? (
          <Pressable
            onPress={() => openScreen({ screenId: QUOTAS_SCREEN_ID })}
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 6,
              paddingHorizontal: 10,
              paddingVertical: 6,
              borderRadius: 8,
              borderWidth: 1,
              borderColor: theme.colors.border,
              backgroundColor: theme.colors.surface1,
            }}
          >
            <Icon name="Gauge" size={14} color={theme.colors.foreground} />
            <Text
              style={{
                color: theme.colors.foreground,
                fontSize: theme.fontSize?.sm ?? 12,
                fontWeight: "600",
              }}
            >
              {t("settingsBack")}
            </Text>
          </Pressable>
        ) : null}
      </View>

      <SettingsSection title={t("settingsSectionConn")}>
        <SettingsCard>
          <SettingsRow
            label={t("settingsUrlLabel")}
            hint={t("settingsUrlHint")}
          >
            <TextInput
              value={baseUrl}
              onChangeText={setBaseUrl}
              placeholder="http://127.0.0.1:3425"
              placeholderTextColor={theme.colors.foregroundMuted}
              autoCapitalize="none"
              autoCorrect={false}
              style={inputStyle}
            />
          </SettingsRow>

          <SettingsRow
            label={t("settingsPollLabel")}
            hint={t("settingsPollHint", {
              min: POLL_INTERVAL_MIN,
              max: POLL_INTERVAL_MAX,
            })}
          >
            <TextInput
              value={pollIntervalText}
              onChangeText={setPollIntervalText}
              placeholder="60"
              placeholderTextColor={theme.colors.foregroundMuted}
              keyboardType="numeric"
              style={inputStyle}
            />
          </SettingsRow>

          <SettingsRow
            label={t("settingsTimeoutLabel")}
            hint={t("settingsTimeoutHint", {
              min: TIMEOUT_MIN_MS,
              max: TIMEOUT_MAX_MS,
            })}
          >
            <TextInput
              value={timeoutText}
              onChangeText={setTimeoutText}
              placeholder="6000"
              placeholderTextColor={theme.colors.foregroundMuted}
              keyboardType="numeric"
              style={inputStyle}
            />
          </SettingsRow>
        </SettingsCard>
      </SettingsSection>

      {validationError ? (
        <Text
          style={{
            color: theme.colors.statusDanger,
            fontSize: theme.fontSize?.sm ?? 12,
          }}
        >
          {validationError}
        </Text>
      ) : null}

      {testResult ? (
        <View
          style={{
            padding: 12,
            borderRadius: 10,
            borderWidth: 1,
            borderColor: testResult.ok
              ? theme.colors.statusSuccess
              : theme.colors.statusDanger,
            backgroundColor: theme.colors.surface1,
          }}
        >
          <Text
            style={{
              color: testResult.ok
                ? theme.colors.statusSuccess
                : theme.colors.statusDanger,
              fontSize: theme.fontSize?.sm ?? 12,
              fontWeight: "600",
            }}
          >
            {testResult.message}
          </Text>
        </View>
      ) : null}

      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
        <Pressable
          onPress={() => void handleSave()}
          style={{
            paddingHorizontal: 16,
            paddingVertical: 9,
            borderRadius: 8,
            backgroundColor: theme.colors.accent,
          }}
        >
          <Text
            style={{
              color: theme.colors.accentForeground,
              fontSize: theme.fontSize?.sm ?? 13,
              fontWeight: "600",
            }}
          >
            {t("settingsSave")}
          </Text>
        </Pressable>

        <Pressable
          onPress={() => void handleTest()}
          disabled={testing}
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 6,
            paddingHorizontal: 14,
            paddingVertical: 9,
            borderRadius: 8,
            borderWidth: 1,
            borderColor: theme.colors.border,
            backgroundColor: theme.colors.surface1,
            opacity: testing ? 0.7 : 1,
          }}
        >
          {testing ? (
            <ActivityIndicator size="small" color={theme.colors.foreground} />
          ) : null}
          <Text
            style={{
              color: theme.colors.foreground,
              fontSize: theme.fontSize?.sm ?? 13,
              fontWeight: "600",
            }}
          >
            {t("settingsTest")}
          </Text>
        </Pressable>

        <Pressable
          onPress={() => void handleReset()}
          style={{
            paddingHorizontal: 14,
            paddingVertical: 9,
            borderRadius: 8,
            borderWidth: 1,
            borderColor: theme.colors.border,
            backgroundColor: theme.colors.surface1,
          }}
        >
          <Text
            style={{
              color: theme.colors.foregroundMuted,
              fontSize: theme.fontSize?.sm ?? 13,
              fontWeight: "600",
            }}
          >
            {t("settingsReset")}
          </Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}
