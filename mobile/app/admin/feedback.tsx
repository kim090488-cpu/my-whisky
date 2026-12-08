import { useCallback, useEffect, useState } from "react";
import {
  View, Text, StyleSheet, ScrollView, Pressable, ActivityIndicator,
  RefreshControl, Alert, TextInput,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import { supabase } from "@/lib/supabase";
import { useSession } from "@/lib/auth-context";
import { SortChips, type SortOption } from "@/components/admin/sort-chips";

type FeedbackCategory = "bug" | "suggestion" | "question" | "other";
type FeedbackStatus = "open" | "in_progress" | "resolved";

type FeedbackRow = {
  id: string;
  user_id: string;
  category: FeedbackCategory;
  subject: string;
  body: string;
  status: FeedbackStatus;
  admin_note: string | null;
  app_version: string | null;
  platform: string | null;
  created_at: string;
};

const STATUS_TABS: { v: FeedbackStatus | "all"; l: string }[] = [
  { v: "open", l: "미처리" },
  { v: "in_progress", l: "진행 중" },
  { v: "resolved", l: "해결됨" },
  { v: "all", l: "전체" },
];

const CATEGORY_LABEL: Record<FeedbackCategory, string> = {
  bug: "버그",
  suggestion: "건의",
  question: "질문",
  other: "기타",
};

const STATUS_LABEL: Record<FeedbackStatus, string> = {
  open: "미처리",
  in_progress: "진행 중",
  resolved: "해결됨",
};

type Author = { username: string; display_name: string | null };

const PER_PAGE = 50;

type SortKey = "newest" | "oldest";

const SORT_OPTIONS: SortOption<SortKey>[] = [
  { value: "newest", label: "최신" },
  { value: "oldest", label: "오래된" },
];

export default function AdminFeedbackScreen() {
  const router = useRouter();
  const { session } = useSession();
  const [status, setStatus] = useState<FeedbackStatus | "all">("open");
  const [sort, setSort] = useState<SortKey>("newest");
  const [rows, setRows] = useState<FeedbackRow[]>([]);
  const [authors, setAuthors] = useState<Record<string, Author>>({});
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);

  const load = useCallback(async (targetPage: number, append: boolean) => {
    const from = (targetPage - 1) * PER_PAGE;
    const to = from + PER_PAGE - 1;
    const SELECT = "id, user_id, category, subject, body, status, admin_note, app_version, platform, created_at";
    let q =
      sort === "oldest"
        ? supabase.from("feedback").select(SELECT, { count: "exact" })
            .order("created_at", { ascending: true }).range(from, to)
        : supabase.from("feedback").select(SELECT, { count: "exact" })
            .order("created_at", { ascending: false }).range(from, to);
    if (status !== "all") q = q.eq("status", status);
    const { data, count } = await q;
    const list = (data ?? []) as FeedbackRow[];
    if (append) {
      setRows((prev) => [...prev, ...list]);
    } else {
      setRows(list);
    }
    setPage(targetPage);
    setTotal(count ?? 0);

    const userIds = Array.from(new Set(list.map((r) => r.user_id)));
    if (userIds.length > 0) {
      const { data: profs } = await supabase
        .from("profiles")
        .select("id, username, display_name")
        .in("id", userIds);
      const map: Record<string, Author> = {};
      for (const p of profs ?? []) map[p.id] = { username: p.username, display_name: p.display_name };
      if (append) setAuthors((prev) => ({ ...prev, ...map }));
      else setAuthors(map);
    } else if (!append) {
      setAuthors({});
    }
    setLoading(false);
  }, [status, sort]);

  useFocusEffect(
    useCallback(() => {
      setLoading(true);
      void load(1, false);
    }, [load]),
  );

  // sort 변경 시 자동 reload
  useEffect(() => { void load(1, false); }, [sort]);

  async function loadMore() {
    if (loadingMore) return;
    setLoadingMore(true);
    await load(page + 1, true);
    setLoadingMore(false);
  }

  const hasMore = rows.length < total;

  async function onRefresh() {
    setRefreshing(true);
    await load(1, false);
    setRefreshing(false);
  }

  async function updateFeedback(id: string, newStatus: FeedbackStatus, note: string | null) {
    const { error } = await supabase
      .from("feedback")
      .update({
        status: newStatus,
        admin_note: note?.trim() || null,
        resolved_at: newStatus === "resolved" ? new Date().toISOString() : null,
      })
      .eq("id", id);
    if (error) {
      Alert.alert("실패", error.message);
      return;
    }
    if (session) {
      await supabase.from("admin_actions").insert({
        admin_id: session.user.id,
        action: "update_feedback",
        target_table: "feedback",
        target_id: id,
        reason: `status: ${newStatus}`,
      });
    }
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
    >
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabs}>
        {STATUS_TABS.map((t) => (
          <Pressable
            key={t.v}
            onPress={() => setStatus(t.v)}
            style={({ pressed }) => [
              styles.tab,
              status === t.v && styles.tabActive,
              pressed && { opacity: 0.75 },
            ]}
          >
            <Text style={[styles.tabText, status === t.v && styles.tabTextActive]}>{t.l}</Text>
          </Pressable>
        ))}
      </ScrollView>

      <SortChips options={SORT_OPTIONS} current={sort} onChange={setSort} />

      {rows.length === 0 ? (
        <View style={styles.emptyBox}>
          <Ionicons name="mail-outline" size={32} color="#525252" />
          <Text style={styles.emptyText}>
            {status === "open" ? "처리할 문의가 없어요." : "이 상태의 문의가 없어요."}
          </Text>
        </View>
      ) : (
        <View style={{ gap: 10 }}>
          {rows.map((f) => (
            <FeedbackCard
              key={f.id}
              row={f}
              author={authors[f.user_id]}
              onSubmit={(newStatus, note) => updateFeedback(f.id, newStatus, note)}
              onNavigateUser={(username) => router.push(`/profile/${username}` as never)}
            />
          ))}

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

function FeedbackCard({
  row, author, onSubmit, onNavigateUser,
}: {
  row: FeedbackRow;
  author?: Author;
  onSubmit: (status: FeedbackStatus, note: string | null) => void;
  onNavigateUser: (username: string) => void;
}) {
  const [note, setNote] = useState(row.admin_note ?? "");
  const [saving, setSaving] = useState<FeedbackStatus | null>(null);
  const authorName = author?.display_name ?? author?.username ?? "?";

  async function submit(newStatus: FeedbackStatus) {
    setSaving(newStatus);
    await onSubmit(newStatus, note);
    setSaving(null);
  }

  return (
    <View style={styles.card}>
      <View style={styles.cardHead}>
        <View style={styles.badges}>
          <Text style={[styles.categoryBadge, categoryBadgeStyle(row.category)]}>
            {CATEGORY_LABEL[row.category]}
          </Text>
          {row.platform && (
            <Text style={styles.platformBadge}>
              {row.platform}{row.app_version ? ` v${row.app_version}` : ""}
            </Text>
          )}
        </View>
        <Text style={[styles.statusBadge, statusBadgeStyle(row.status)]}>
          {STATUS_LABEL[row.status]}
        </Text>
      </View>

      <Text style={styles.meta}>
        {new Date(row.created_at).toLocaleString("ko-KR")} · by{" "}
        {author?.username ? (
          <Text style={styles.link} onPress={() => onNavigateUser(author.username)}>
            {authorName}
          </Text>
        ) : (
          authorName
        )}
      </Text>

      <Text style={styles.subject}>{row.subject}</Text>
      <View style={styles.bodyBox}>
        <Text style={styles.bodyText}>{row.body}</Text>
      </View>

      <View style={styles.noteSection}>
        <Text style={styles.noteLabel}>관리자 메모</Text>
        <TextInput
          value={note}
          onChangeText={setNote}
          placeholder="응답 내용·처리 결과 (선택)"
          placeholderTextColor="#525252"
          multiline
          maxLength={2000}
          style={styles.noteInput}
        />
      </View>

      <View style={styles.actionRow}>
        {(["open", "in_progress", "resolved"] as FeedbackStatus[]).map((s) => {
          const disabled = row.status === s && note === (row.admin_note ?? "");
          return (
            <Pressable
              key={s}
              onPress={() => submit(s)}
              disabled={disabled || saving !== null}
              style={({ pressed }) => [
                styles.actionBtn,
                row.status === s ? styles.actionBtnCurrent : styles.actionBtnDefault,
                disabled && styles.actionBtnDisabled,
                pressed && !disabled && { opacity: 0.75 },
              ]}
            >
              <Text
                style={[
                  styles.actionBtnText,
                  row.status === s && styles.actionBtnTextCurrent,
                  disabled && styles.actionBtnTextDisabled,
                ]}
              >
                {saving === s ? "저장중…" : `${STATUS_LABEL[s]}${row.status === s ? " (현재)" : "로"}`}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

function categoryBadgeStyle(c: FeedbackCategory) {
  switch (c) {
    case "bug": return { backgroundColor: "rgba(244,63,94,0.15)", color: "#fca5a5" };
    case "suggestion": return { backgroundColor: "rgba(251,191,36,0.15)", color: "#fde68a" };
    case "question": return { backgroundColor: "rgba(14,165,233,0.15)", color: "#7dd3fc" };
    case "other": return { backgroundColor: "#1f1f1f", color: "#a3a3a3" };
  }
}

function statusBadgeStyle(s: FeedbackStatus) {
  switch (s) {
    case "open": return styles.statusOpen;
    case "in_progress": return styles.statusProgress;
    case "resolved": return styles.statusResolved;
  }
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: "#0a0a0a" },
  scroll: { flex: 1, backgroundColor: "#0a0a0a" },
  container: { padding: 16, paddingBottom: 40, gap: 14 },

  tabs: { flexDirection: "row", gap: 6, paddingVertical: 4 },
  tab: {
    paddingHorizontal: 12, paddingVertical: 7,
    borderRadius: 8,
    borderWidth: 1, borderColor: "#262626",
    backgroundColor: "#111",
  },
  tabActive: { borderColor: "#fbbf24", backgroundColor: "rgba(251,191,36,0.1)" },
  tabText: { color: "#a3a3a3", fontSize: 12, fontWeight: "600" },
  tabTextActive: { color: "#fde68a" },

  emptyBox: {
    padding: 40, borderRadius: 10,
    backgroundColor: "#111",
    borderWidth: 1, borderColor: "#262626",
    alignItems: "center", gap: 10,
  },
  emptyText: { color: "#737373", fontSize: 13 },

  card: {
    padding: 14, borderRadius: 10,
    backgroundColor: "#111",
    borderWidth: 1, borderColor: "#262626",
    gap: 10,
  },
  cardHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  badges: { flexDirection: "row", gap: 6, flexWrap: "wrap" },
  categoryBadge: {
    paddingHorizontal: 8, paddingVertical: 3,
    borderRadius: 4, fontSize: 11, fontWeight: "600",
  },
  platformBadge: {
    backgroundColor: "#1f1f1f",
    color: "#737373",
    paddingHorizontal: 8, paddingVertical: 3,
    borderRadius: 4, fontSize: 11,
  },
  statusBadge: {
    paddingHorizontal: 8, paddingVertical: 3,
    borderRadius: 4, fontSize: 11, fontWeight: "600",
  },
  statusOpen: { backgroundColor: "rgba(244,63,94,0.15)", color: "#fca5a5" },
  statusProgress: { backgroundColor: "rgba(251,191,36,0.15)", color: "#fde68a" },
  statusResolved: { backgroundColor: "rgba(16,185,129,0.15)", color: "#86efac" },

  meta: { color: "#737373", fontSize: 11 },
  link: { color: "#fbbf24" },

  subject: { color: "#fafafa", fontSize: 15, fontWeight: "600" },
  bodyBox: {
    padding: 10, borderRadius: 8,
    backgroundColor: "#0a0a0a",
  },
  bodyText: { color: "#e5e5e5", fontSize: 13, lineHeight: 19 },

  noteSection: {
    paddingTop: 8,
    borderTopWidth: 1, borderTopColor: "#262626",
    gap: 6,
  },
  noteLabel: {
    color: "#86efac", fontSize: 10,
    textTransform: "uppercase", letterSpacing: 0.6, fontWeight: "600",
  },
  noteInput: {
    minHeight: 60,
    padding: 10, borderRadius: 8,
    borderWidth: 1, borderColor: "rgba(16,185,129,0.25)",
    backgroundColor: "rgba(16,185,129,0.04)",
    color: "#e5e5e5", fontSize: 13,
    textAlignVertical: "top",
  },

  actionRow: { flexDirection: "row", gap: 6, flexWrap: "wrap" },
  actionBtn: {
    paddingHorizontal: 11, paddingVertical: 7,
    borderRadius: 8,
    borderWidth: 1,
  },
  actionBtnDefault: { borderColor: "#404040", backgroundColor: "transparent" },
  actionBtnCurrent: { borderColor: "#262626", backgroundColor: "#1a1a1a" },
  actionBtnDisabled: { opacity: 0.5 },
  actionBtnText: { color: "#d4d4d4", fontSize: 12, fontWeight: "600" },
  actionBtnTextCurrent: { color: "#737373" },
  actionBtnTextDisabled: { color: "#525252" },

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
