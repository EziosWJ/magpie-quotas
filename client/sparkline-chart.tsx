import type { PluginTheme } from "@getpaseo/plugin";
import { useTranslation } from "@getpaseo/plugin/client";
import { Text, View } from "react-native";
import {
  downsampleHistoryPoints,
  filterHistoryByRange,
  formatShortDateTime,
  type HistoryRange,
} from "../shared/format";
import type { HistoryPoint } from "../shared/types";
import { messages } from "./i18n";

interface SparklineChartProps {
  theme: PluginTheme;
  points: readonly HistoryPoint[];
  range: HistoryRange;
  height?: number;
}

export function SparklineChart({
  theme,
  points,
  range,
  height = 96,
}: SparklineChartProps) {
  const { t } = useTranslation(messages);
  const filtered = filterHistoryByRange(points, range);
  const sampled = downsampleHistoryPoints(filtered, 48);

  if (sampled.length === 0) {
    return (
      <View
        style={{
          height: 64,
          borderRadius: 8,
          borderWidth: 1,
          borderColor: theme.colors.border,
          backgroundColor: theme.colors.surface0,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Text
          style={{
            color: theme.colors.foregroundMuted,
            fontSize: theme.fontSize?.sm ?? 12,
          }}
        >
          {t("chartEmpty")}
        </Text>
      </View>
    );
  }

  let minLeft = 100;
  let maxLeft = 0;
  let sumLeft = 0;
  for (const pt of filtered) {
    const clamped = Math.max(0, Math.min(100, pt.left));
    if (clamped < minLeft) minLeft = clamped;
    if (clamped > maxLeft) maxLeft = clamped;
    sumLeft += clamped;
  }
  const avgLeft = filtered.length > 0 ? sumLeft / filtered.length : 0;
  const latestLeft = filtered[filtered.length - 1]?.left ?? 0;

  const firstAt = filtered[0]?.at;
  const lastAt = filtered[filtered.length - 1]?.at;

  return (
    <View style={{ gap: 6 }}>
      <View
        style={{
          flexDirection: "row",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 8,
        }}
      >
        <Text
          style={{
            color: theme.colors.foregroundMuted,
            fontSize: theme.fontSize?.sm ?? 11,
            fontVariant: ["tabular-nums"],
          }}
        >
          {t("chartStats", {
            latest: Math.round(latestLeft),
            min: Math.round(minLeft),
            avg: Math.round(avgLeft),
            max: Math.round(maxLeft),
          })}
        </Text>
        <Text
          style={{
            color: theme.colors.foregroundMuted,
            fontSize: theme.fontSize?.sm ?? 11,
            fontVariant: ["tabular-nums"],
          }}
        >
          {t("chartSamples", { count: filtered.length })}
        </Text>
      </View>

      <View
        style={{
          flexDirection: "row",
          alignItems: "stretch",
          gap: 6,
        }}
      >
        <View
          style={{
            height,
            justifyContent: "space-between",
            alignItems: "flex-end",
            width: 30,
          }}
        >
          <Text
            style={{
              color: theme.colors.foregroundMuted,
              fontSize: 10,
              fontVariant: ["tabular-nums"],
            }}
          >
            100%
          </Text>
          <Text
            style={{
              color: theme.colors.foregroundMuted,
              fontSize: 10,
              fontVariant: ["tabular-nums"],
            }}
          >
            50%
          </Text>
          <Text
            style={{
              color: theme.colors.foregroundMuted,
              fontSize: 10,
              fontVariant: ["tabular-nums"],
            }}
          >
            0%
          </Text>
        </View>

        <View
          style={{
            flex: 1,
            height,
            borderRadius: 8,
            borderWidth: 1,
            borderColor: theme.colors.border,
            backgroundColor: theme.colors.surface0,
            paddingHorizontal: 4,
            paddingTop: 6,
            paddingBottom: 2,
            flexDirection: "row",
            alignItems: "flex-end",
            gap: 2,
            overflow: "hidden",
          }}
        >
          {sampled.map((pt, idx) => {
            const pct = Math.max(0, Math.min(100, pt.left));
            const barHeight = pct <= 0 ? 2 : Math.max(4, Math.round((pct / 100) * (height - 10)));
            const barColor =
              pct <= 0
                ? theme.colors.statusDanger
                : pct <= 25
                  ? theme.colors.statusWarning
                  : theme.colors.statusSuccess;
            return (
              <View
                key={`${pt.at}-${idx}`}
                style={{
                  flex: 1,
                  height: barHeight,
                  borderTopLeftRadius: 2,
                  borderTopRightRadius: 2,
                  backgroundColor: barColor,
                  opacity: pct <= 0 ? 0.55 : 0.85,
                }}
              />
            );
          })}
        </View>
      </View>

      <View
        style={{
          flexDirection: "row",
          justifyContent: "space-between",
          paddingLeft: 36,
        }}
      >
        <Text
          style={{
            color: theme.colors.foregroundMuted,
            fontSize: 10,
            fontVariant: ["tabular-nums"],
          }}
        >
          {formatShortDateTime(firstAt)}
        </Text>
        <Text
          style={{
            color: theme.colors.foregroundMuted,
            fontSize: 10,
            fontVariant: ["tabular-nums"],
          }}
        >
          {formatShortDateTime(lastAt)}
        </Text>
      </View>
    </View>
  );
}
