import { useCallback, useState } from "react";
import {
  View, Text, StyleSheet, ScrollView, Pressable, ActivityIndicator, RefreshControl,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import { supabase } from "@/lib/supabase";

type Row = {
  id: string;
  tasting_id: string;
  user_id: string;
  body: string;
  created_at: string;
  hidden_at: string | null;
  hidden_reason: string | null;
};

export default function AdminCommentsScreen() {
  const router = useRouter();
  const [onlyHidden, setOnlyHidden] = useState(false);
  const [rows, setRows] = useState<Row[]>([]);
  const [usersById, setUsersById] = useState<Record<string, { username: string; display_name: string | null }>>({});
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    let q = supabase
      .from("tasting_comments")
      .select("id, tasting_id, user_id, body, created_at, hidden_at, hidden_reason")
      .order("created_at", { ascending: false })
      .limit(50);
    if (onlyHidden) q = q.not("hidden_at", "is", null);
    const { data } = await q;
    const list = (data ?? []) as Row[];
    setRows(list);

    const uids = Array.from(new Set(list.map((c) => c.user_id)));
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
    setLoading(false);
  }, [onlyHidden]);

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
      <Pressable
        onPress={() => setOnlyHidden((v) => !v)}
        style={({ pressed }) => [
          styles.filterToggle,
          onlyHidden && styles.filterToggleOn,
          pressed && { opacity: 0.75 },
        ]}
      >
        <Ionicons
          name={onlyHidden ? "checkbox" : "square-outline"}
          size={16}
          color={onlyHidden ? "#fbbf24" : "#737373"}
        />
        <Text style={[styles.filterToggleText, onlyHidden && styles.filterToggleTextOn]}>
          숨김 댓글만
        </Text>
      </Pressable>

      {rows.length === 0 ? (
        <View style={styles.emptyBox}>
          <Ionicons name="chatbubble-outline" size={32} color="#525252" />
          <Text style={styles.emptyText}>결과 없음</Text>
        </View>
      ) : (
        <View style={{ gap: 8 }}>
          {rows.map((c) => {
            const user = usersById[c.user_id];
            const isHidden = !!c.hidden_at;
            return (
              <Pressable
                key={c.id}
                onPress={() => router.push(`/tastings/${c.tasting_id}` as never)}
                style={({ pressed }) => [
                  styles.card,
                  isHidden && styles.cardHidden,
                  pressed && { opacity: 0.75 },
                ]}
              >
                <View style={{ flex: 1 }}>
                  <View style={styles.headerRow}>
                    <Text style={styles.name} numberOfLines={1}>
                      {user?.display_name ?? user?.username ?? "?"}
                    </Text>
                    <Text style={styles.when}>
                      {new Date(c.created_at).toLocaleString("ko-KR")}
                    </Text>
                    {isHidden && <Text style={styles.hiddenBadge}>숨김</Text>}
                  </View>
                  <Text style={styles.body} numberOfLines={3}>{c.body}</Text>
                  {isHidden && c.hidden_reason && (
                    <Text style={styles.hiddenReason}>사유: {c.hidden_reason}</Text>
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

  filterToggle: {
    alignSelf: "flex-start",
    flexDirection: "row", alignItems: "center", gap: 6,
    paddingHorizontal: 12, paddingVertical: 7,
    borderRadius: 8, borderWidth: 1, borderColor: "#262626",
    backgroundColor: "#111",
  },
  filterToggleOn: {
    borderColor: "rgba(251,191,36,0.4)",
    backgroundColor: "rgba(251,191,36,0.08)",
  },
  filterToggleText: { color: "#a3a3a3", fontSize: 12, fontWeight: "600" },
  filterToggleTextOn: { color: "#fde68a" },

  emptyBox: {
    marginTop: 20, padding: 40, borderRadius: 10,
    backgroundColor: "#111", borderWidth: 1, borderColor: "#262626",
    alignItems: "center", gap: 10,
  },
  emptyText: { color: "#737373", fontSize: 13 },

  card: {
    flexDirection: "row", alignItems: "flex-start", gap: 10,
    padding: 12, borderRadius: 10,
    backgroundColor: "#111", borderWidth: 1, borderColor: "#262626",
  },
  cardHidden: {
    borderColor: "rgba(244,63,94,0.3)",
    backgroundColor: "rgba(244,63,94,0.05)",
  },
  headerRow: { flexDirection: "row", alignItems: "center", gap: 6, flexWrap: "wrap" },
  name: { color: "#fafafa", fontSize: 13, fontWeight: "600" },
  when: { color: "#525252", fontSize: 10 },
  hiddenBadge: {
    backgroundColor: "rgba(244,63,94,0.2)", color: "#fca5a5",
    paddingHorizontal: 6, paddingVertical: 2,
    borderRadius: 4, fontSize: 10, fontWeight: "600",
  },
  body: { color: "#e5e5e5", fontSize: 13, marginTop: 6, lineHeight: 18 },
  hiddenReason: { color: "#fca5a5", fontSize: 11, marginTop: 4 },
});
