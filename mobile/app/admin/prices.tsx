import { useCallback, useState } from "react";
import {
  View, Text, StyleSheet, ScrollView, Pressable, ActivityIndicator, RefreshControl, Linking,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import { supabase } from "@/lib/supabase";
import { formatPrice, PRICE_SOURCE_LABEL } from "@/lib/format";
import type { PriceSource } from "@/types/database";

type Row = {
  id: string;
  bottling_id: string;
  user_id: string | null;
  price: number | null;
  currency: string;
  source: PriceSource;
  source_url: string | null;
  place: string | null;
  recorded_at: string;
  created_at: string;
};

export default function AdminPricesScreen() {
  const router = useRouter();
  const [rows, setRows] = useState<Row[]>([]);
  const [usersById, setUsersById] = useState<Record<string, { username: string; display_name: string | null }>>({});
  const [bottlingsById, setBottlingsById] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    const { data } = await supabase
      .from("price_records")
      .select("id, bottling_id, user_id, price, currency, source, source_url, place, recorded_at, created_at")
      .order("created_at", { ascending: false })
      .limit(50);
    const list = (data ?? []) as Row[];
    setRows(list);

    const uids = Array.from(new Set(list.map((r) => r.user_id).filter((v): v is string => !!v)));
    if (uids.length > 0) {
      const { data: profs } = await supabase
        .from("profiles")
        .select("id, username, display_name")
        .in("id", uids);
      const m: Record<string, { username: string; display_name: string | null }> = {};
      for (const p of (profs ?? []) as Array<{ id: string; username: string; display_name: string | null }>) {
        m[p.id] = { username: p.username, display_name: p.display_name };
      }
      setUsersById(m);
    } else {
      setUsersById({});
    }

    const bids = Array.from(new Set(list.map((r) => r.bottling_id)));
    if (bids.length > 0) {
      const { data: bs } = await supabase
        .from("bottlings")
        .select("id, name, name_kr")
        .in("id", bids);
      const m: Record<string, string> = {};
      for (const b of (bs ?? []) as Array<{ id: string; name: string; name_kr: string | null }>) {
        m[b.id] = b.name_kr ?? b.name;
      }
      setBottlingsById(m);
    } else {
      setBottlingsById({});
    }
    setLoading(false);
  }, []);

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
    >
      {rows.length === 0 ? (
        <View style={styles.emptyBox}>
          <Ionicons name="pricetag-outline" size={32} color="#525252" />
          <Text style={styles.emptyText}>결과 없음</Text>
        </View>
      ) : (
        <View style={{ gap: 8 }}>
          {rows.map((r) => {
            const user = r.user_id ? usersById[r.user_id] : null;
            const bottlingName = bottlingsById[r.bottling_id] ?? "—";
            return (
              <Pressable
                key={r.id}
                onPress={() => router.push(`/(tabs)/whiskies/${r.bottling_id}` as never)}
                style={({ pressed }) => [styles.card, pressed && { opacity: 0.75 }]}
              >
                <View style={{ flex: 1 }}>
                  <Text style={styles.name} numberOfLines={1}>{bottlingName}</Text>
                  <View style={styles.row}>
                    <Text style={styles.priceText}>
                      {r.price !== null ? formatPrice(Number(r.price), r.currency) : "가격 미제보"}
                    </Text>
                    <Text style={styles.sourceTag}>{PRICE_SOURCE_LABEL[r.source]}</Text>
                  </View>
                  <Text style={styles.meta} numberOfLines={1}>
                    {r.place ?? "—"}
                    {" · "}
                    {r.recorded_at}
                    {user ? ` · 제보: @${user.username}` : ""}
                  </Text>
                  {r.source_url && (
                    <Pressable
                      onPress={(e) => {
                        e.stopPropagation?.();
                        Linking.openURL(r.source_url!).catch(() => {});
                      }}
                    >
                      <Text style={styles.link} numberOfLines={1}>출처 ↗</Text>
                    </Pressable>
                  )}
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
  row: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 4 },
  priceText: { color: "#fafafa", fontSize: 13, fontWeight: "600" },
  sourceTag: {
    backgroundColor: "#262626", color: "#a3a3a3",
    paddingHorizontal: 6, paddingVertical: 2,
    borderRadius: 4, fontSize: 10, fontWeight: "600",
  },
  meta: { color: "#737373", fontSize: 11, marginTop: 4 },
  link: { color: "#fbbf24", fontSize: 11, marginTop: 4 },
});
