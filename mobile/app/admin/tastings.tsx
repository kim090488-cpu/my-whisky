import { useCallback, useEffect, useState } from "react";
import {
  View, Text, StyleSheet, ScrollView, Pressable, ActivityIndicator, RefreshControl,
  Alert, Modal, TextInput, KeyboardAvoidingView, Platform,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import { supabase } from "@/lib/supabase";
import { useSession } from "@/lib/auth-context";
import { SortChips, type SortOption } from "@/components/admin/sort-chips";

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

const PER_PAGE = 50;

type SortKey = "newest" | "oldest" | "score_desc" | "score_asc";

const SORT_OPTIONS: SortOption<SortKey>[] = [
  { value: "newest", label: "최신" },
  { value: "oldest", label: "오래된" },
  { value: "score_desc", label: "점수 ↓" },
  { value: "score_asc", label: "점수 ↑" },
];

export default function AdminTastingsScreen() {
  const router = useRouter();
  const { session } = useSession();
  const [onlyHidden, setOnlyHidden] = useState(false);
  const [sort, setSort] = useState<SortKey>("newest");
  const [rows, setRows] = useState<Row[]>([]);
  const [usersById, setUsersById] = useState<Record<string, { username: string; display_name: string | null }>>({});
  const [bottlingsById, setBottlingsById] = useState<Record<string, string>>({});
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hideModal, setHideModal] = useState<Row | null>(null);

  const load = useCallback(async (targetPage: number, append: boolean) => {
    const from = (targetPage - 1) * PER_PAGE;
    const to = from + PER_PAGE - 1;
    const SELECT = "id, user_id, bottling_id, score, notes, visibility, created_at, hidden_at, hidden_reason";
    let q =
      sort === "oldest"
        ? supabase.from("tastings").select(SELECT, { count: "exact" })
            .order("created_at", { ascending: true }).range(from, to)
        : sort === "score_desc"
        ? supabase.from("tastings").select(SELECT, { count: "exact" })
            .order("score", { ascending: false, nullsFirst: false }).range(from, to)
        : sort === "score_asc"
        ? supabase.from("tastings").select(SELECT, { count: "exact" })
            .order("score", { ascending: true, nullsFirst: false }).range(from, to)
        : supabase.from("tastings").select(SELECT, { count: "exact" })
            .order("created_at", { ascending: false }).range(from, to);
    if (onlyHidden) q = q.not("hidden_at", "is", null);
    const { data, count } = await q;
    const list = (data ?? []) as Row[];
    if (append) {
      setRows((prev) => [...prev, ...list]);
    } else {
      setRows(list);
    }
    setPage(targetPage);
    setTotal(count ?? 0);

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
      if (append) setUsersById((prev) => ({ ...prev, ...m }));
      else setUsersById(m);
    } else if (!append) {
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
      if (append) setBottlingsById((prev) => ({ ...prev, ...m }));
      else setBottlingsById(m);
    } else if (!append) {
      setBottlingsById({});
    }
    setLoading(false);
  }, [onlyHidden, sort]);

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

  async function hideTasting(row: Row, reason: string) {
    if (!session) return;
    const { error } = await supabase
      .from("tastings")
      .update({
        hidden_at: new Date().toISOString(),
        hidden_by: session.user.id,
        hidden_reason: reason.trim() || null,
      })
      .eq("id", row.id);
    if (error) {
      Alert.alert("실패", error.message);
      return;
    }
    await supabase.from("admin_actions").insert({
      admin_id: session.user.id,
      action: "hide_tasting",
      target_table: "tasting",
      target_id: row.id,
      reason: reason.trim() || null,
    });
    setHideModal(null);
    await load(1, false);
  }

  async function unhideTasting(row: Row) {
    if (!session) return;
    const { error } = await supabase
      .from("tastings")
      .update({ hidden_at: null, hidden_by: null, hidden_reason: null })
      .eq("id", row.id);
    if (error) {
      Alert.alert("실패", error.message);
      return;
    }
    await supabase.from("admin_actions").insert({
      admin_id: session.user.id,
      action: "unhide_tasting",
      target_table: "tasting",
      target_id: row.id,
    });
    await load(1, false);
  }

  function confirmUnhide(row: Row) {
    Alert.alert("복구", "이 노트를 공개 상태로 복구할까요?", [
      { text: "취소", style: "cancel" },
      { text: "복구", onPress: () => unhideTasting(row) },
    ]);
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

      <SortChips options={SORT_OPTIONS} current={sort} onChange={setSort} />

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
              <View
                key={t.id}
                style={[styles.card, isHidden && styles.cardHidden]}
              >
                <Pressable
                  onPress={() => router.push(`/tastings/${t.id}` as never)}
                  style={({ pressed }) => [styles.cardMain, pressed && { opacity: 0.75 }]}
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

                <View style={styles.actionBar}>
                  {isHidden ? (
                    <Pressable
                      onPress={() => confirmUnhide(t)}
                      style={({ pressed }) => [styles.unhideBtn, pressed && { opacity: 0.75 }]}
                    >
                      <Text style={styles.unhideBtnText}>복구</Text>
                    </Pressable>
                  ) : (
                    <Pressable
                      onPress={() => setHideModal(t)}
                      style={({ pressed }) => [styles.hideBtn, pressed && { opacity: 0.75 }]}
                    >
                      <Text style={styles.hideBtnText}>숨김</Text>
                    </Pressable>
                  )}
                </View>
              </View>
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

      <HideReasonModal
        target={hideModal}
        label="노트 숨김"
        onCancel={() => setHideModal(null)}
        onSubmit={(reason) => {
          if (hideModal) void hideTasting(hideModal, reason);
        }}
      />
    </ScrollView>
  );
}

function HideReasonModal({
  target, label, onCancel, onSubmit,
}: {
  target: Row | null;
  label: string;
  onCancel: () => void;
  onSubmit: (reason: string) => void;
}) {
  const [reason, setReason] = useState("");

  return (
    <Modal visible={target !== null} transparent animationType="fade" onRequestClose={onCancel}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={styles.modalBackdrop}
      >
        <View style={styles.modalCard}>
          <Text style={styles.modalTitle}>{label}</Text>
          <Text style={styles.modalLabel}>사유 (선택, 200자)</Text>
          <TextInput
            value={reason}
            onChangeText={setReason}
            placeholder="예: 스팸·광고"
            placeholderTextColor="#525252"
            multiline
            maxLength={200}
            style={[styles.modalInput, { minHeight: 70, textAlignVertical: "top" }]}
          />
          <View style={styles.modalBtns}>
            <Pressable
              onPress={onCancel}
              style={({ pressed }) => [styles.modalBtn, styles.modalBtnCancel, pressed && { opacity: 0.75 }]}
            >
              <Text style={styles.modalBtnCancelText}>취소</Text>
            </Pressable>
            <Pressable
              onPress={() => onSubmit(reason)}
              style={({ pressed }) => [styles.modalBtn, styles.modalBtnDanger, pressed && { opacity: 0.75 }]}
            >
              <Text style={styles.modalBtnDangerText}>숨김</Text>
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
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
    borderRadius: 10,
    backgroundColor: "#111", borderWidth: 1, borderColor: "#262626",
    overflow: "hidden",
  },
  cardHidden: {
    borderColor: "rgba(244,63,94,0.3)",
    backgroundColor: "rgba(244,63,94,0.05)",
  },
  cardMain: {
    flexDirection: "row", alignItems: "center", gap: 10,
    padding: 12,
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

  actionBar: {
    flexDirection: "row", gap: 8, justifyContent: "flex-end",
    paddingHorizontal: 12, paddingVertical: 8,
    borderTopWidth: 1, borderTopColor: "#262626",
    backgroundColor: "#0a0a0a",
  },
  hideBtn: {
    paddingHorizontal: 14, paddingVertical: 6,
    borderRadius: 8, borderWidth: 1,
    borderColor: "rgba(244,63,94,0.4)",
    backgroundColor: "rgba(244,63,94,0.08)",
  },
  hideBtnText: { color: "#fca5a5", fontSize: 12, fontWeight: "600" },
  unhideBtn: {
    paddingHorizontal: 14, paddingVertical: 6,
    borderRadius: 8, borderWidth: 1,
    borderColor: "rgba(16,185,129,0.4)",
    backgroundColor: "rgba(16,185,129,0.08)",
  },
  unhideBtnText: { color: "#86efac", fontSize: 12, fontWeight: "600" },

  modalBackdrop: {
    flex: 1, backgroundColor: "rgba(0,0,0,0.7)",
    alignItems: "center", justifyContent: "center", padding: 24,
  },
  modalCard: {
    width: "100%",
    padding: 16, borderRadius: 12,
    backgroundColor: "#171717",
    borderWidth: 1, borderColor: "#262626",
    gap: 10,
  },
  modalTitle: { color: "#fafafa", fontSize: 15, fontWeight: "600" },
  modalLabel: {
    color: "#a3a3a3", fontSize: 11, marginTop: 4,
    textTransform: "uppercase", letterSpacing: 0.6, fontWeight: "600",
  },
  modalInput: {
    padding: 10, borderRadius: 8,
    borderWidth: 1, borderColor: "#262626",
    backgroundColor: "#0a0a0a",
    color: "#fafafa", fontSize: 13,
  },
  modalBtns: { flexDirection: "row", gap: 8, justifyContent: "flex-end", marginTop: 4 },
  modalBtn: {
    paddingHorizontal: 16, paddingVertical: 9,
    borderRadius: 8, borderWidth: 1,
  },
  modalBtnCancel: { borderColor: "#404040", backgroundColor: "transparent" },
  modalBtnCancelText: { color: "#a3a3a3", fontSize: 13, fontWeight: "600" },
  modalBtnDanger: { borderColor: "rgba(244,63,94,0.4)", backgroundColor: "rgba(244,63,94,0.15)" },
  modalBtnDangerText: { color: "#fca5a5", fontSize: 13, fontWeight: "600" },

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
