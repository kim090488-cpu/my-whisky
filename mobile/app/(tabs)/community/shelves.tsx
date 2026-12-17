import { useCallback, useEffect, useState } from "react";
import {
  View, Text, ScrollView, Pressable, StyleSheet,
  ActivityIndicator, RefreshControl,
} from "react-native";
import { Stack } from "expo-router";
import { PublicShelfCard } from "@/components/shelves/public-shelf-card";
import {
  loadRecentPublicShelves,
  type PublicShelf,
} from "@/lib/shelves/load-public-shelves";
import { useTranslation } from "@/lib/i18n-context";

type Sort = "recent" | "popular";

export default function PublicShelvesScreen() {
  const { t } = useTranslation("mobilePublicShelves");
  const [sort, setSort] = useState<Sort>("recent");
  const [shelves, setShelves] = useState<PublicShelf[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async (nextSort: Sort) => {
    setLoading(true);
    const data = await loadRecentPublicShelves({ limit: 24, sort: nextSort });
    setShelves(data);
    setLoading(false);
  }, []);

  useEffect(() => {
    void load(sort);
  }, [sort, load]);

  return (
    <View style={styles.container}>
      <Stack.Screen options={{ title: t("stackTitle") }} />
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={async () => {
              setRefreshing(true);
              await load(sort);
              setRefreshing(false);
            }}
            tintColor="#fbbf24"
          />
        }
      >
        <View style={styles.header}>
          <Text style={styles.title}>{t("heading")}</Text>
          <Text style={styles.subtitle}>
            {t("subtitle")}
          </Text>
        </View>

        <View style={styles.sortRow}>
          <Text style={styles.sortLabel}>{t("sortLabel")}</Text>
          <SortChip
            active={sort === "recent"}
            label={t("sortRecent")}
            onPress={() => setSort("recent")}
          />
          <SortChip
            active={sort === "popular"}
            label={t("sortPopular")}
            onPress={() => setSort("popular")}
          />
        </View>

        {loading ? (
          <View style={styles.centerFill}>
            <ActivityIndicator color="#fbbf24" />
          </View>
        ) : shelves.length === 0 ? (
          <View style={styles.empty}>
            <Text style={styles.muted}>{t("empty")}</Text>
          </View>
        ) : (
          <View style={styles.grid}>
            {shelves.map((s) => (
              <PublicShelfCard key={s.id} shelf={s} />
            ))}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

function SortChip({
  active,
  label,
  onPress,
}: {
  active: boolean;
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.chip,
        active && styles.chipActive,
        pressed && { opacity: 0.7 },
      ]}
    >
      <Text style={[styles.chipText, active && styles.chipTextActive]}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#0a0a0a" },
  scroll: { padding: 16, paddingBottom: 48 },
  header: { marginBottom: 14 },
  title: { fontSize: 24, fontWeight: "700", color: "#fafafa", letterSpacing: -0.4 },
  subtitle: { marginTop: 6, color: "#a3a3a3", fontSize: 12, lineHeight: 17 },

  sortRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 6,
    marginBottom: 14,
  },
  sortLabel: { color: "#737373", fontSize: 11, marginRight: 4 },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "#262626",
    backgroundColor: "rgba(23,23,23,0.5)",
  },
  chipActive: {
    backgroundColor: "#fafafa",
    borderColor: "#fafafa",
  },
  chipText: { color: "#a3a3a3", fontSize: 11 },
  chipTextActive: { color: "#0a0a0a", fontWeight: "600" },

  centerFill: { paddingVertical: 48, alignItems: "center" },
  empty: {
    padding: 40,
    alignItems: "center",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#262626",
    backgroundColor: "rgba(23,23,23,0.4)",
  },
  muted: { color: "#737373", fontSize: 13 },

  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
});
