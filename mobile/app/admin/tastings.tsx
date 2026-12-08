import { useCallback, useState } from "react";
import {
  View, Text, StyleSheet, ScrollView, Pressable, ActivityIndicator, RefreshControl,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import { supabase } from "@/lib/supabase";

type Row = {
  id: string;
  user_id: string;
  bottling_id: string;
  score: number | null;
  notes: string | null;
  visibility: string;
  created_at: string;
  hidden_at: string | null;
  hidden_reason: string | null;
};

export default function AdminTastingsScreen() {
  const router = useRouter();
  const [onlyHidden, setOnlyHidden] = useState(false);
  const [rows, setRows] = useState<Row[]>([]);
  const [usersById, setUsersById] = useState<Record<string, { username: string; display_name: string | null }>>({});
  const [bottlingsById, setBottlingsById] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    let q = supabase
      .from("tastings")
      .select("id, user_id, bottling_id, score, notes, visibility, created_at, hidden_at, hidden_reason")
      .order("created_at", { ascending: false })
      .limit(50);
    if (onlyHidden) q = q.not("hidden_at", "is", null);
    const { data } = await q;
    const list = (data ?? []) as Row[];
    setRows(list);

    const uids = Array.from(new Set(list.map((t) => t.user_id)));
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

    const bids = Array.from(new Set(list.map((t) => t.bottling_id)));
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
          숨김 노트만
        </Text>
      </Pressable>

      {rows.length === 0 ? (
        <View style={styles.emptyBox}>
          <Ionicons name="document-text-outline" size={32} color="#525252" />
          <Text style={styles.emptyText}>결과 없음</Text>
        </View>
      ) : (
        <View style={{ gap: 8 }}>
          {rows.map((t) => {
            const user = usersById[t.user_id];
            const bottlingName = bottlingsById[t.bottling_id] ?? "—";
            const isHidden = !!t.hidden_at;
            return (
              <Pressable
                key={t.id}
                onPress={() => router.push(`/tastings/${t.id}` as never)}
                style={({ pressed }) => [
                  styles.card,
                  isHidden && styles.cardHidden,
                  pressed && { opacity: 0.75 },
                ]}
              >
                <View style={{ flex: 1 }}>
                  <View style={styles.titleRow}>
                    <Text style={styles.name} numberOfLines={1}>{bottlingName}</Text>
                    {t.score != null && <Text style={styles.score}>{t.score.toFixed(1)}</Text>}
                    {isHidden && <Text style={styles.hiddenBadge}>숨김</Text>}
                  </View>
                  <Text style={styles.meta} numberOfLines={1}>
                    {user ? `@${user.username}` : "?"}
                    {" · "}
                    {t.visibility}
                    {" · "}
                    {new Date(t.created_at).toISOString().slice(0, 10)}
                  </Text>
                  {t.notes && (
                    <Text style={styles.notes} numberOfLines={2}>{t.notes}</Text>
                  )}
                  {isHidden && t.hidden_reason && (
                    <Text style={styles.hiddenReason}>사유: {t.hidden_reason}</Text>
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
    flexDirection: "row", alignItems: "center", gap: 10,
    padding: 12, borderRadius: 10,
    backgroundColor: "#111", borderWidth: 1, borderColor: "#262626",
  },
  cardHidden: {
    borderColor: "rgba(244,63,94,0.3)",
    backgroundColor: "rgba(244,63,94,0.05)",
  },
  titleRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  name: { color: "#fafafa", fontSize: 14, fontWeight: "600", flexShrink: 1 },
  score: { color: "#fbbf24", fontSize: 13, fontWeight: "600" },
  hiddenBadge: {
    backgroundColor: "rgba(244,63,94,0.2)", color: "#fca5a5",
    paddingHorizontal: 6, paddingVertical: 2,
    borderRadius: 4, fontSize: 10, fontWeight: "600",
  },
  meta: { color: "#737373", fontSize: 11, marginTop: 3 },
  notes: { color: "#a3a3a3", fontSize: 12, marginTop: 6 },
  hiddenReason: { color: "#fca5a5", fontSize: 11, marginTop: 4 },
});
