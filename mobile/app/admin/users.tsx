import { useCallback, useEffect, useState } from "react";
import {
  View, Text, StyleSheet, ScrollView, Pressable, ActivityIndicator,
  RefreshControl, Alert, TextInput, Image, Modal, KeyboardAvoidingView, Platform,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import { supabase } from "@/lib/supabase";
import { useSession } from "@/lib/auth-context";
import { SortChips, type SortOption } from "@/components/admin/sort-chips";

type UserRow = {
  id: string;
  username: string;
  display_name: string | null;
  avatar_url: string | null;
  follower_count: number;
  following_count: number;
  is_admin: boolean;
  suspended_until: string | null;
  suspension_reason: string | null;
  created_at: string;
};

const PER_PAGE = 50;

type SortKey = "newest" | "oldest" | "followers" | "name";

const SORT_OPTIONS: SortOption<SortKey>[] = [
  { value: "newest", label: "가입 최신" },
  { value: "oldest", label: "가입 오래됨" },
  { value: "followers", label: "팔로워 ↓" },
  { value: "name", label: "이름순" },
];

export default function AdminUsersScreen() {
  const router = useRouter();
  const { session } = useSession();
  const [query, setQuery] = useState("");
  const [onlySuspended, setOnlySuspended] = useState(false);
  const [sort, setSort] = useState<SortKey>("newest");
  const [users, setUsers] = useState<UserRow[]>([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [suspendModal, setSuspendModal] = useState<UserRow | null>(null);

  const load = useCallback(async (targetPage: number, append: boolean) => {
    // 웹과 동일한 안전 필터: 알파벳·숫자·공백·한글만
    const safe = query.trim().replace(/[^\p{L}\p{N}\s]/gu, "").slice(0, 40);
    const from = (targetPage - 1) * PER_PAGE;
    const to = from + PER_PAGE - 1;

    const SELECT = "id, username, display_name, avatar_url, follower_count, following_count, is_admin, suspended_until, suspension_reason, created_at";
    let q =
      sort === "oldest"
        ? supabase.from("profiles").select(SELECT, { count: "exact" })
            .order("created_at", { ascending: true }).range(from, to)
        : sort === "followers"
        ? supabase.from("profiles").select(SELECT, { count: "exact" })
            .order("follower_count", { ascending: false }).range(from, to)
        : sort === "name"
        ? supabase.from("profiles").select(SELECT, { count: "exact" })
            .order("username", { ascending: true }).range(from, to)
        : supabase.from("profiles").select(SELECT, { count: "exact" })
            .order("created_at", { ascending: false }).range(from, to);
    if (safe) q = q.or(`username.ilike.%${safe}%,display_name.ilike.%${safe}%`);
    if (onlySuspended) q = q.gt("suspended_until", new Date().toISOString());

    const { data, count } = await q;
    const list = (data ?? []) as UserRow[];
    if (append) {
      setUsers((prev) => [...prev, ...list]);
    } else {
      setUsers(list);
    }
    setPage(targetPage);
    setTotal(count ?? 0);
    setLoading(false);
  }, [query, onlySuspended, sort]);

  useFocusEffect(
    useCallback(() => {
      setLoading(true);
      void load(1, false);
    }, [load]),
  );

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

  const hasMore = users.length < total;

  async function unsuspend(userId: string) {
    if (!session) return;
    const { error } = await supabase
      .from("profiles")
      .update({
        suspended_at: null,
        suspended_until: null,
        suspension_reason: null,
      })
      .eq("id", userId);
    if (error) {
      Alert.alert("실패", error.message);
      return;
    }
    await supabase.from("admin_actions").insert({
      admin_id: session.user.id,
      action: "unsuspend_user",
      target_table: "user",
      target_id: userId,
    });
    await load(1, false);
  }

  function confirmUnsuspend(user: UserRow) {
    Alert.alert(
      "정지 해제",
      `@${user.username} 의 정지를 해제할까요?`,
      [
        { text: "취소", style: "cancel" },
        { text: "해제", onPress: () => unsuspend(user.id) },
      ],
    );
  }

  async function suspend(user: UserRow, days: number, reason: string) {
    if (!session) return;
    if (user.id === session.user.id) {
      Alert.alert("실패", "본인을 정지할 수 없어요.");
      return;
    }
    if (!Number.isFinite(days) || days < 1 || days > 365) {
      Alert.alert("실패", "정지 기간은 1~365일.");
      return;
    }
    const now = new Date();
    const until = new Date(now.getTime() + days * 24 * 60 * 60 * 1000);
    const { error } = await supabase
      .from("profiles")
      .update({
        suspended_at: now.toISOString(),
        suspended_until: until.toISOString(),
        suspension_reason: reason.trim() || null,
      })
      .eq("id", user.id);
    if (error) {
      Alert.alert("실패", error.message);
      return;
    }
    await supabase.from("admin_actions").insert({
      admin_id: session.user.id,
      action: "suspend_user",
      target_table: "user",
      target_id: user.id,
      reason: reason.trim() || null,
    });
    setSuspendModal(null);
    await load(1, false);
  }

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color="#fbbf24" />
      </View>
    );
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
          placeholder="username · display_name 검색"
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

      <Pressable
        onPress={() => setOnlySuspended((v) => !v)}
        style={({ pressed }) => [
          styles.filterToggle,
          onlySuspended && styles.filterToggleOn,
          pressed && { opacity: 0.75 },
        ]}
      >
        <Ionicons
          name={onlySuspended ? "checkbox" : "square-outline"}
          size={16}
          color={onlySuspended ? "#fbbf24" : "#737373"}
        />
        <Text style={[styles.filterToggleText, onlySuspended && styles.filterToggleTextOn]}>
          정지된 사용자만
        </Text>
      </Pressable>

      <SortChips options={SORT_OPTIONS} current={sort} onChange={setSort} />

      {users.length === 0 ? (
        <View style={styles.emptyBox}>
          <Ionicons name="people-outline" size={32} color="#525252" />
          <Text style={styles.emptyText}>검색 결과 없음</Text>
        </View>
      ) : (
        <View style={{ gap: 8 }}>
          {users.map((u) => {
            const isSuspended =
              u.suspended_until !== null && new Date(u.suspended_until) > new Date();
            const name = u.display_name ?? u.username;
            const initial = name.trim().charAt(0).toUpperCase();
            return (
              <View
                key={u.id}
                style={[styles.userCard, isSuspended && styles.userCardSuspended]}
              >
                <Pressable
                  onPress={() => router.push(`/profile/${u.username}` as never)}
                  style={({ pressed }) => [styles.userMain, pressed && { opacity: 0.75 }]}
                >
                  <View style={styles.avatarWrap}>
                    {u.avatar_url ? (
                      <Image source={{ uri: u.avatar_url }} style={styles.avatarImg} />
                    ) : (
                      <View style={styles.avatar}>
                        <Text style={styles.avatarText}>{initial}</Text>
                      </View>
                    )}
                  </View>
                  <View style={{ flex: 1 }}>
                    <View style={styles.nameRow}>
                      <Text style={styles.userName} numberOfLines={1}>{name}</Text>
                      {u.is_admin && <Text style={styles.adminBadge}>admin</Text>}
                      {isSuspended && <Text style={styles.suspendBadge}>정지</Text>}
                    </View>
                    <Text style={styles.userHandle} numberOfLines={1}>@{u.username}</Text>
                    <Text style={styles.userMeta} numberOfLines={1}>
                      팔로워 {u.follower_count} · 팔로잉 {u.following_count} ·{" "}
                      {new Date(u.created_at).toISOString().slice(0, 10)}
                    </Text>
                    {isSuspended && u.suspended_until && (
                      <Text style={styles.suspendDetail} numberOfLines={2}>
                        ~{new Date(u.suspended_until).toLocaleString("ko-KR")}
                        {u.suspension_reason ? ` · ${u.suspension_reason}` : ""}
                      </Text>
                    )}
                  </View>
                </Pressable>

                {!u.is_admin && (
                  <View style={styles.userActions}>
                    {isSuspended ? (
                      <Pressable
                        onPress={() => confirmUnsuspend(u)}
                        style={({ pressed }) => [styles.unsuspendBtn, pressed && { opacity: 0.75 }]}
                      >
                        <Text style={styles.unsuspendBtnText}>정지 해제</Text>
                      </Pressable>
                    ) : (
                      <Pressable
                        onPress={() => setSuspendModal(u)}
                        style={({ pressed }) => [styles.suspendBtn, pressed && { opacity: 0.75 }]}
                      >
                        <Text style={styles.suspendBtnText}>정지</Text>
                      </Pressable>
                    )}
                  </View>
                )}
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
                <Text style={styles.moreBtnText}>더 보기 ({total - users.length}건 남음)</Text>
              )}
            </Pressable>
          )}

          {total > 0 && (
            <Text style={styles.counter}>
              {total.toLocaleString()}건 중 {users.length.toLocaleString()}건 표시
            </Text>
          )}
        </View>
      )}

      <SuspendModal
        user={suspendModal}
        onCancel={() => setSuspendModal(null)}
        onSubmit={(days, reason) => {
          if (suspendModal) void suspend(suspendModal, days, reason);
        }}
      />
    </ScrollView>
  );
}

function SuspendModal({
  user, onCancel, onSubmit,
}: {
  user: UserRow | null;
  onCancel: () => void;
  onSubmit: (days: number, reason: string) => void;
}) {
  const [days, setDays] = useState("7");
  const [reason, setReason] = useState("");

  return (
    <Modal visible={user !== null} transparent animationType="fade" onRequestClose={onCancel}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={styles.modalBackdrop}
      >
        <View style={styles.modalCard}>
          <Text style={styles.modalTitle}>
            @{user?.username} 정지
          </Text>

          <Text style={styles.modalLabel}>정지 일수 (1~365)</Text>
          <TextInput
            value={days}
            onChangeText={setDays}
            keyboardType="numeric"
            maxLength={3}
            style={styles.modalInput}
          />

          <Text style={styles.modalLabel}>사유 (선택)</Text>
          <TextInput
            value={reason}
            onChangeText={setReason}
            placeholder="예: 반복적 스팸"
            placeholderTextColor="#525252"
            multiline
            maxLength={200}
            style={[styles.modalInput, { minHeight: 60, textAlignVertical: "top" }]}
          />

          <View style={styles.modalBtns}>
            <Pressable
              onPress={onCancel}
              style={({ pressed }) => [styles.modalBtn, styles.modalBtnCancel, pressed && { opacity: 0.75 }]}
            >
              <Text style={styles.modalBtnCancelText}>취소</Text>
            </Pressable>
            <Pressable
              onPress={() => onSubmit(Number(days), reason)}
              style={({ pressed }) => [styles.modalBtn, styles.modalBtnDanger, pressed && { opacity: 0.75 }]}
            >
              <Text style={styles.modalBtnDangerText}>정지</Text>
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

  searchRow: { flexDirection: "row", gap: 8 },
  searchInput: {
    flex: 1,
    paddingHorizontal: 12, paddingVertical: 10,
    borderRadius: 8, borderWidth: 1, borderColor: "#262626",
    backgroundColor: "#111", color: "#fafafa", fontSize: 14,
  },
  searchBtn: {
    width: 44, alignItems: "center", justifyContent: "center",
    borderRadius: 8, borderWidth: 1, borderColor: "rgba(251,191,36,0.4)",
    backgroundColor: "rgba(251,191,36,0.08)",
  },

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
    marginTop: 20,
    padding: 40, borderRadius: 10,
    backgroundColor: "#111",
    borderWidth: 1, borderColor: "#262626",
    alignItems: "center", gap: 10,
  },
  emptyText: { color: "#737373", fontSize: 13 },

  userCard: {
    padding: 12, borderRadius: 10,
    backgroundColor: "#111",
    borderWidth: 1, borderColor: "#262626",
    gap: 10,
  },
  userCardSuspended: {
    borderColor: "rgba(244,63,94,0.3)",
    backgroundColor: "rgba(244,63,94,0.05)",
  },
  userMain: { flexDirection: "row", gap: 10, alignItems: "center" },
  avatarWrap: { width: 44, height: 44, borderRadius: 22, overflow: "hidden" },
  avatar: {
    flex: 1, backgroundColor: "#1f1f1f",
    alignItems: "center", justifyContent: "center",
  },
  avatarImg: { width: "100%", height: "100%" },
  avatarText: { color: "#fbbf24", fontSize: 18, fontWeight: "700" },

  nameRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  userName: { color: "#fafafa", fontSize: 14, fontWeight: "600" },
  adminBadge: {
    backgroundColor: "rgba(251,191,36,0.2)", color: "#fde68a",
    paddingHorizontal: 6, paddingVertical: 2,
    borderRadius: 4, fontSize: 10, fontWeight: "600",
  },
  suspendBadge: {
    backgroundColor: "rgba(244,63,94,0.2)", color: "#fca5a5",
    paddingHorizontal: 6, paddingVertical: 2,
    borderRadius: 4, fontSize: 10, fontWeight: "600",
  },
  userHandle: { color: "#737373", fontSize: 12, marginTop: 2 },
  userMeta: { color: "#525252", fontSize: 11, marginTop: 2 },
  suspendDetail: { color: "#fca5a5", fontSize: 11, marginTop: 4 },

  userActions: { flexDirection: "row", justifyContent: "flex-end" },
  suspendBtn: {
    paddingHorizontal: 14, paddingVertical: 7,
    borderRadius: 8, borderWidth: 1,
    borderColor: "rgba(244,63,94,0.4)",
    backgroundColor: "rgba(244,63,94,0.08)",
  },
  suspendBtnText: { color: "#fca5a5", fontSize: 12, fontWeight: "600" },
  unsuspendBtn: {
    paddingHorizontal: 14, paddingVertical: 7,
    borderRadius: 8, borderWidth: 1,
    borderColor: "rgba(16,185,129,0.4)",
    backgroundColor: "rgba(16,185,129,0.08)",
  },
  unsuspendBtnText: { color: "#86efac", fontSize: 12, fontWeight: "600" },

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

  modalBackdrop: {
    flex: 1, backgroundColor: "rgba(0,0,0,0.7)",
    alignItems: "center", justifyContent: "center",
    padding: 24,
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
});
