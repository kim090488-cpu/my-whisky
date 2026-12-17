import { View, Text, StyleSheet } from "react-native";
import Svg, { Polygon, Line, Circle, G, Text as SvgText } from "react-native-svg";
import { useTranslation } from "@/lib/i18n-context";

export type FlavorProfileData = {
  avg_sweetness: number | null;
  avg_smokiness: number | null;
  avg_fruitiness: number | null;
  avg_spiciness: number | null;
  avg_smoothness: number | null;
  avg_complexity: number | null;
  avg_finish_length: number | null;
  total_reviews?: number;
};

const AXIS_KEYS = [
  { key: "avg_sweetness",     i18n: "axisSweetness" },
  { key: "avg_smokiness",     i18n: "axisSmokiness" },
  { key: "avg_spiciness",     i18n: "axisSpiciness" },
  { key: "avg_finish_length", i18n: "axisFinishLength" },
  { key: "avg_complexity",    i18n: "axisComplexity" },
  { key: "avg_smoothness",    i18n: "axisSmoothness" },
] as const;

const MAX = 10;
const SIZE = 300;
const PADDING = 52;
const RADIUS = (SIZE - PADDING * 2) / 2;
const CENTER = SIZE / 2;
const RINGS = 5;

function polar(angle: number, distance: number): [number, number] {
  return [
    CENTER + distance * Math.cos(angle),
    CENTER + distance * Math.sin(angle),
  ];
}

export function FlavorProfile({ data }: { data: FlavorProfileData }) {
  const { t } = useTranslation("mobileWhisky.flavorProfile");
  const AXES = AXIS_KEYS.map((a) => ({ key: a.key, label: t(a.i18n) }));
  const values = AXES.map((axis) => data[axis.key as keyof FlavorProfileData] as number | null | undefined);
  const hasAny = values.some((v) => v !== null && v !== undefined);
  const reviews = data.total_reviews ?? 0;
  const lowSample = hasAny && reviews > 0 && reviews < 3;

  const angleFor = (i: number) => -Math.PI / 2 + (i * 2 * Math.PI) / AXES.length;

  const polyPoints = values
    .map((v, i) => {
      const distance = ((v ?? 0) / MAX) * RADIUS;
      const [x, y] = polar(angleFor(i), distance);
      return `${x.toFixed(2)},${y.toFixed(2)}`;
    })
    .join(" ");

  return (
    <View style={styles.container}>
      <Text style={styles.title}>{t("title")}</Text>
      <Text style={styles.subtitle}>
        {hasAny
          ? t("withReviews", { reviews: reviews.toLocaleString() })
          : t("withoutReviews")}
      </Text>
      {lowSample && (
        <Text style={styles.lowSample}>{t("lowSample")}</Text>
      )}

      <View style={styles.chartWrap}>
        <Svg width={SIZE} height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`}>
          {/* 동심 폴리곤 그리드 */}
          {Array.from({ length: RINGS }, (_, ringIdx) => {
            const ringRadius = (RADIUS * (ringIdx + 1)) / RINGS;
            const ringPoints = AXES.map((_, i) => {
              const [x, y] = polar(angleFor(i), ringRadius);
              return `${x.toFixed(2)},${y.toFixed(2)}`;
            }).join(" ");
            return (
              <Polygon
                key={ringIdx}
                points={ringPoints}
                fill="none"
                stroke="#fafafa"
                strokeOpacity={ringIdx === RINGS - 1 ? 0.25 : 0.12}
                strokeWidth={1}
              />
            );
          })}

          {/* 중심 → 각 축 라인 */}
          {AXES.map((_, i) => {
            const [x, y] = polar(angleFor(i), RADIUS);
            return (
              <Line
                key={i}
                x1={CENTER}
                y1={CENTER}
                x2={x}
                y2={y}
                stroke="#fafafa"
                strokeOpacity={0.12}
                strokeWidth={1}
              />
            );
          })}

          {/* 데이터 폴리곤 */}
          {hasAny && (
            <Polygon
              points={polyPoints}
              fill="rgba(251, 191, 36, 0.18)"
              stroke="#fbbf24"
              strokeWidth={1.5}
              strokeLinejoin="round"
            />
          )}

          {/* 데이터 포인트 */}
          {values.map((v, i) => {
            if (v === null || v === undefined) return null;
            const distance = (v / MAX) * RADIUS;
            const [x, y] = polar(angleFor(i), distance);
            return <Circle key={i} cx={x} cy={y} r={3} fill="#fbbf24" />;
          })}

          {/* 축 라벨 */}
          {AXES.map((axis, i) => {
            const angle = angleFor(i);
            const [x, y] = polar(angle, RADIUS + 18);
            const dx = Math.cos(angle);
            const dy = Math.sin(angle);
            const anchor: "start" | "middle" | "end" =
              Math.abs(dx) < 0.2 ? "middle" : dx > 0 ? "start" : "end";
            const yOffset = Math.abs(dy) < 0.2 ? 4 : dy > 0 ? 10 : -2;
            const value = values[i];
            return (
              <G key={axis.key}>
                <SvgText
                  x={x}
                  y={y + yOffset}
                  textAnchor={anchor}
                  fontSize={11}
                  fontWeight="500"
                  fill="rgba(250, 250, 250, 0.8)"
                >
                  {axis.label}
                </SvgText>
                {value !== null && value !== undefined && (
                  <SvgText
                    x={x}
                    y={y + yOffset + 12}
                    textAnchor={anchor}
                    fontSize={10}
                    fill="#fcd34d"
                  >
                    {value.toFixed(1)}
                  </SvgText>
                )}
              </G>
            );
          })}
        </Svg>
      </View>

      {/* 축별 텍스트 요약 */}
      <View style={styles.grid}>
        {AXES.map((axis, i) => {
          const v = values[i];
          return (
            <View key={axis.key} style={styles.row}>
              <Text style={styles.rowLabel}>{axis.label}</Text>
              <Text style={[styles.rowValue, (v === null || v === undefined) && styles.rowValueEmpty]}>
                {v === null || v === undefined ? "—" : v.toFixed(1)}
              </Text>
            </View>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginHorizontal: 16,
    marginTop: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: "#262626",
    borderRadius: 16,
    backgroundColor: "rgba(23, 23, 23, 0.4)",
  },
  title: { color: "#fafafa", fontSize: 20, fontWeight: "600", letterSpacing: -0.3 },
  subtitle: { color: "#737373", fontSize: 11, marginTop: 4 },
  lowSample: { color: "rgba(251,191,36,0.75)", fontSize: 11, marginTop: 3 },
  chartWrap: { alignItems: "center", marginTop: 12 },
  grid: {
    marginTop: 16,
    flexDirection: "row",
    flexWrap: "wrap",
    rowGap: 6,
  },
  row: {
    width: "50%",
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "baseline",
    paddingRight: 12,
  },
  rowLabel: { color: "rgba(250, 250, 250, 0.8)", fontSize: 13 },
  rowValue: { color: "#fcd34d", fontSize: 13, fontVariant: ["tabular-nums"] },
  rowValueEmpty: { color: "rgba(115, 115, 115, 0.6)" },
});
