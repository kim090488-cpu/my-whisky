import { useCallback, useState } from "react";
import {
  View, Text, StyleSheet, ScrollView, Pressable, ActivityIndicator,
  RefreshControl, TextInput,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import { supabase } from "@/lib/supabase";

type Row = {
  id: string;
  name: string;
  name_kr: string | null;
  age_years: number | null;
  abv: number | null;
  bottler: string;
  bottler_name: string | null;
  distillery_id: string;
  created_at: string;
};

export default function AdminBottlingsScreen() {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [rows, setRows] = useState<Row[]>([]);
  const [distNames, setDistNames] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    const safe = query.trim().replace(/[^\p{L}\p{N}\s]/gu, "").slice(0, 40);
    let q = supabase
      .from("bottlings")
      .select("id, name, name_kr, age_years, abv, bottler, bottler_name, distillery_id, created_at")
      .order("created_at", { ascending: false })
      .limit(50);
    if (safe) q = q.or(`name.ilike.%${safe}%,name_kr.ilike.%${safe}%`);
    const { data } = await q;
    const list = (data ?? []) as Row[];
    setRows(list);

    const distIds = Array.from(new Set(list.map((b) => b.distillery_id)));
    if (distIds.length > 0) {
      const { data: dists } = await supabase
        .from("distilleries")
        .select("id, name, name_kr")
        .in("id", distIds);
      const map: Record<string, string> = {};
      for (const d of (dists ?? []) as Array<{ id: string; name: string; name_kr: string | null }>) {
        map[d.id] = d.name_kr ?? d.name;
      }
      setDistNames(map);
    } else {
      setDistNames({});
    }
    setLoading(false);
  }, [query]);

  useFocusEffect(useCallback(() => { setLoading(true); void load(); }, [load]));

  async function onRefresh() {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }

  if (loading) {
    return <View style={styles.center}><ActivityIndicator color="#fbbf24" /></View>;
  }

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.container}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#fbbf24" />}
      keyboardShouldPersistTaps="handled"
    >
      <View style={styles.searchRow}>
        <TextInput
          value={query}
          onChangeText={setQuery}
          onSubmitEditing={() => void load()}
          returnKeyType="search"
          placeholder="이름 검색"
          placeholderTextColor="#525252"
          autoCapitalize="none"
          autoCorrect={false}
          style={styles.searchInput}
        />
        <Pressable
          onPress={() => void load()}
          style={({ pressed }) => [styles.searchBtn, pressed && { opacity: 0.75 }]}
        >
          <Ionicons name="search" size={16} color="#fbbf24" />
        </Pressable>
      </View>

      {rows.length === 0 ? (
        <View style={styles.emptyBox}>
          <Ionicons name="wine-outline" size={32} color="#525252" />
          <Text style={styles.emptyText}>결과 없음</Text>
        </View>
      ) : (
        <View style={{ gap: 8 }}>
          {rows.map((b) => {
            const name = b.name_kr ?? b.name;
            const distName = distNames[b.distillery_id] ?? "—";
            return (
              <Pressable
                key={b.id}
                onPress={() => router.push(`/(tabs)/whiskies/${b.id}` as never)}
                style={({ pressed }) => [styles.card, pressed && { opacity: 0.75 }]}
              >
                <View style={{ flex: 1 }}>
                  <Text style={styles.name}>{name}</Text>
                  {b.name_kr && <Text style={styles.sub}>{b.name}</Text>}
                  <Text style={styles.meta} numberOfLines={2}>
                    {distName}
                    {b.age_years != null ? ` · ${b.age_years}년` : ""}
                    {b.abv != null ? ` · ${b.abv}%` : ""}
                    {" · "}
                    {b.bottler}
                    {b.bottler_name ? `(${b.bottler_name})` : ""}
                    {" · "}
                    {new Date(b.created_at).toISOString().slice(0, 10)}
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color="#525252" />
              </Pressable>
            );
          })}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: "#0a0a0a" },
  scroll: { flex: 1, backgroundColor: "#0a0a0a" },
  container: { padding: 16, paddingBottom: 40, gap: 12 },
  searchRow: { flexDirection: "row", gap: 8 },
  searchInput: {
    flex: 1, paddingHorizontal: 12, paddingVertical: 10,
    borderRadius: 8, borderWidth: 1, borderColor: "#262626",
    backgroundColor: "#111", color: "#fafafa", fontSize: 14,
  },
  searchBtn: {
    width: 44, alignItems: "center", justifyContent: "center",
    borderRadius: 8, borderWidth: 1, borderColor: "rgba(251,191,36,0.4)",
    backgroundColor: "rgba(251,191,36,0.08)",
  },
  emptyBox: {
    marginTop: 20, padding: 40, borderRadius: 10,
    backgroundColor: "#111", borderWidth: 1, borderColor: "#262626",
    alignItems: "center", gap: 10,
  },
  emptyText: { color: "#737373", fontSize: 13 },
  card: {
    flexDirection: "row", alignItems: "center", gap: 10,
    padding: 12, borderRadius: 10,
    backgroundColor: "#111", borderWidth: 1, borderColor: "#262626",
  },
  name: { color: "#fafafa", fontSize: 14, fontWeight: "600" },
  sub: { color: "#737373", fontSize: 11, marginTop: 2 },
  meta: { color: "#525252", fontSize: 11, marginTop: 3 },
});
