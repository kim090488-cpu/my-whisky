import { useCallback, useEffect, useState } from "react";
import {
  View, Text, StyleSheet, ScrollView, Pressable, ActivityIndicator,
  RefreshControl, TextInput,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import { supabase } from "@/lib/supabase";
import { SortChips, type SortOption } from "@/components/admin/sort-chips";

type Row = {
  id: string;
  name: string;
  name_kr: string | null;
  country: string;
  region: string | null;
  status: string;
  created_at: string;
};

const PER_PAGE = 50;

type SortKey = "newest" | "oldest" | "name";

const SORT_OPTIONS: SortOption<SortKey>[] = [
  { value: "newest", label: "최신" },
  { value: "oldest", label: "오래된" },
  { value: "name", label: "이름순" },
];

export default function AdminDistilleriesScreen() {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<SortKey>("newest");
  const [rows, setRows] = useState<Row[]>([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);

  const load = useCallback(async (targetPage: number, append: boolean) => {
    const safe = query.trim().replace(/[^\p{L}\p{N}\s]/gu, "").slice(0, 40);
    const from = (targetPage - 1) * PER_PAGE;
    const to = from + PER_PAGE - 1;
    const SELECT = "id, name, name_kr, country, region, status, created_at";
    let q =
      sort === "oldest"
        ? supabase.from("distilleries").select(SELECT, { count: "exact" })
            .order("created_at", { ascending: true }).range(from, to)
        : sort === "name"
        ? supabase.from("distilleries").select(SELECT, { count: "exact" })
            .order("name", { ascending: true }).range(from, to)
        : supabase.from("distilleries").select(SELECT, { count: "exact" })
            .order("created_at", { ascending: false }).range(from, to);
    if (safe) q = q.or(`name.ilike.%${safe}%,name_kr.ilike.%${safe}%`);
    const { data, count } = await q;
    const list = (data ?? []) as Row[];
    if (append) {
      setRows((prev) => [...prev, ...list]);
    } else {
      setRows(list);
    }
    setPage(targetPage);
    setTotal(count ?? 0);
    setLoading(false);
  }, [query, sort]);

  useFocusEffect(useCallback(() => { setLoading(true); void load(1, false); }, [load]));

  // sort 변경 시 자동 reload (useFocusEffect는 focus event에만 반응)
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
      keyboardShouldPersistTaps="handled"
    >
      <View style={styles.searchRow}>
        <TextInput
          value={query}
          onChangeText={setQuery}
          onSubmitEditing={() => void load(1, false)}
          returnKeyType="search"
          placeholder="이름 검색 (name / name_kr)"
          placeholderTextColor="#525252"
          autoCapitalize="none"
          autoCorrect={false}
          style={styles.searchInput}
        />
        <Pressable
          onPress={() => void load(1, false)}
          style={({ pressed }) => [styles.searchBtn, pressed && { opacity: 0.75 }]}
        >
          <Ionicons name="search" size={16} color="#fbbf24" />
        </Pressable>
      </View>

      <SortChips options={SORT_OPTIONS} current={sort} onChange={setSort} />

      {rows.length === 0 ? (
        <View style={styles.emptyBox}>
          <Ionicons name="business-outline" size={32} color="#525252" />
          <Text style={styles.emptyText}>결과 없음</Text>
        </View>
      ) : (
        <View style={{ gap: 8 }}>
          {rows.map((d) => {
            const name = d.name_kr ?? d.name;
            return (
              <Pressable
                key={d.id}
                onPress={() => router.push(`/distilleries/${d.id}` as never)}
                style={({ pressed }) => [styles.card, pressed && { opacity: 0.75 }]}
              >
                <View style={{ flex: 1 }}>
                  <Text style={styles.name}>{name}</Text>
                  {d.name_kr && <Text style={styles.sub}>{d.name}</Text>}
                  <Text style={styles.meta} numberOfLines={1}>
                    {d.country}
                    {d.region ? ` · ${d.region}` : ""}
                    {" · "}상태: {d.status}
                    {" · "}
                    {new Date(d.created_at).toISOString().slice(0, 10)}
                  </Text>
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
