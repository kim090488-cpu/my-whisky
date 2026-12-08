import { useCallback, useEffect, useState } from "react";
import {
  View, Text, StyleSheet, ScrollView, Pressable, ActivityIndicator, RefreshControl, Linking,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import { supabase } from "@/lib/supabase";
import { formatPrice, PRICE_SOURCE_LABEL } from "@/lib/format";
import type { PriceSource } from "@/types/database";
import { SortChips, type SortOption } from "@/components/admin/sort-chips";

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

const PER_PAGE = 50;

type SortKey = "newest" | "oldest" | "price_desc" | "price_asc";

const SORT_OPTIONS: SortOption<SortKey>[] = [
  { value: "newest", label: "최신" },
  { value: "oldest", label: "오래된" },
  { value: "price_desc", label: "가격 ↓" },
  { value: "price_asc", label: "가격 ↑" },
];

export default function AdminPricesScreen() {
  const router = useRouter();
  const [sort, setSort] = useState<SortKey>("newest");
  const [rows, setRows] = useState<Row[]>([]);
  const [usersById, setUsersById] = useState<Record<string, { username: string; display_name: string | null }>>({});
  const [bottlingsById, setBottlingsById] = useState<Record<string, string>>({});
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);

  const load = useCallback(async (targetPage: number, append: boolean) => {
    const from = (targetPage - 1) * PER_PAGE;
    const to = from + PER_PAGE - 1;
    const SELECT = "id, bottling_id, user_id, price, currency, source, source_url, place, recorded_at, created_at";
    const query =
      sort === "oldest"
        ? supabase.from("price_records").select(SELECT, { count: "exact" })
            .order("created_at", { ascending: true }).range(from, to)
        : sort === "price_desc"
        ? supabase.from("price_records").select(SELECT, { count: "exact" })
            .order("price", { ascending: false, nullsFirst: false }).range(from, to)
        : sort === "price_asc"
        ? supabase.from("price_records").select(SELECT, { count: "exact" })
            .order("price", { ascending: true, nullsFirst: false }).range(from, to)
        : supabase.from("price_records").select(SELECT, { count: "exact" })
            .order("created_at", { ascending: false }).range(from, to);
    const { data, count } = await query;
    const list = (data ?? []) as Row[];
    if (append) {
      setRows((prev) => [...prev, ...list]);
    } else {
      setRows(list);
    }
    setPage(targetPage);
    setTotal(count ?? 0);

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
      if (append) setUsersById((prev) => ({ ...prev, ...m }));
      else setUsersById(m);
    } else if (!append) {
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
      if (append) setBottlingsById((prev) => ({ ...prev, ...m }));
      else setBottlingsById(m);
    } else if (!append) {
      setBottlingsById({});
    }
    setLoading(false);
  }, [sort]);

  useFocusEffect(useCallback(() => { setLoading(true); void load(1, false); }, [load]));

  // sort 변경 시 자동 reload
  useEffect(() => { void load(1, false); }, [sort]);

  async function onRefresh() {
    setRefreshing(true);
    await load(1, false);
    setRefreshing(false);
  }

  async function loadMore() {
    if (loadingMore) return;
    setLoadingMore(true);
    await load(page + 1, true);
    setLoadingMore(false);
  }

  const hasMore = rows.length < total;

  if (loading) {
    return <View style={styles.center}><ActivityIndicator color="#fbbf24" /></View>;
  }

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.container}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#fbbf24" />}
    >
      <SortChips options={SORT_OPTIONS} current={sort} onChange={setSort} />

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

          {hasMore && (
            <Pressable
              onPress={() => void loadMore()}
              disabled={loadingMore}
              style={({ pressed }) => [styles.moreBtn, pressed && { opacity: 0.75 }]}
            >
              {loadingMore ? (
                <ActivityIndicator size="small" color="#fbbf24" />
              ) : (
                <Text style={styles.moreBtnText}>더 보기 ({total - rows.length}건 남음)</Text>
              )}
            </Pressable>
          )}

          {total > 0 && (
            <Text style={styles.counter}>
              {total.toLocaleString()}건 중 {rows.length.toLocaleString()}건 표시
            </Text>
          )}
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

  moreBtn: {
    marginTop: 4, paddingVertical: 12,
    borderRadius: 8, borderWidth: 1,
    borderColor: "rgba(251,191,36,0.3)",
    backgroundColor: "rgba(251,191,36,0.06)",
    alignItems: "center",
  },
  moreBtnText: { color: "#fde68a", fontSize: 13, fontWeight: "600" },
  counter: {
    textAlign: "center", color: "#525252", fontSize: 10,
    marginTop: 4,
  },
});
