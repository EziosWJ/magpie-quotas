import type { PluginTheme } from "@getpaseo/plugin";
import { Text, View } from "react-native";
import {
  downsampleHistoryPoints,
  filterHistoryByRange,
  formatShortDateTime,
  type HistoryRange,
} from "../shared/format";
import type { HistoryPoint } from "../shared/types";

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
          该时间范围内暂无历史采样点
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
          最新 {Math.round(latestLeft)}% · 最低 {Math.round(minLeft)}% · 均值{" "}
          {Math.round(avgLeft)}% · 最高 {Math.round(maxLeft)}%
        </Text>
        <Text
          style={{
            color: theme.colors.foregroundMuted,
            fontSize: theme.fontSize?.sm ?? 11,
            fontVariant: ["tabular-nums"],
          }}
        >
          {filtered.length} 个采样点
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
