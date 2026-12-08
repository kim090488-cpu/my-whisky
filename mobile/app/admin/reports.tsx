import { useCallback, useEffect, useState } from "react";
import {
  View, Text, StyleSheet, ScrollView, Pressable, ActivityIndicator,
  RefreshControl, Alert, Modal, TextInput, KeyboardAvoidingView, Platform,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import { supabase } from "@/lib/supabase";
import { useSession } from "@/lib/auth-context";
import { SortChips, type SortOption } from "@/components/admin/sort-chips";

type ReportStatus = "open" | "in_progress" | "resolved" | "dismissed";
type ReportTarget = "tasting" | "comment" | "user" | "bottling";
type ReportReason = "spam" | "abuse" | "false_info" | "copyright" | "other";

type Report = {
  id: string;
  reporter_id: string;
  target_table: ReportTarget;
  target_id: string;
  reason: ReportReason;
  body: string | null;
  status: ReportStatus;
  resolution_note: string | null;
  created_at: string;
};

const STATUS_TABS: { v: ReportStatus | "all"; l: string }[] = [
  { v: "open", l: "미처리" },
  { v: "in_progress", l: "진행 중" },
  { v: "resolved", l: "해결됨" },
  { v: "dismissed", l: "기각됨" },
  { v: "all", l: "전체" },
];

const REASON_LABEL: Record<ReportReason, string> = {
  spam: "스팸·광고",
  abuse: "욕설·괴롭힘",
  false_info: "잘못된 정보",
  copyright: "저작권 침해",
  other: "기타",
};

const STATUS_LABEL: Record<ReportStatus, string> = {
  open: "미처리",
  in_progress: "진행 중",
  resolved: "해결됨",
  dismissed: "기각됨",
};

const TARGET_LABEL: Record<ReportTarget, string> = {
  tasting: "노트",
  comment: "댓글",
  user: "사용자",
  bottling: "보틀링",
};

type Reporter = { username: string; display_name: string | null };
type TastingPreview = { id: string; notes: string | null; score: number | null; user_id: string };
type CommentPreview = { id: string; body: string; tasting_id: string; user_id: string };
type UserPreview = { id: string; username: string; display_name: string | null };
type BottlingPreview = { id: string; name_kr: string | null; name_en: string | null };

const PER_PAGE = 50;

type SortKey = "newest" | "oldest";

const SORT_OPTIONS: SortOption<SortKey>[] = [
  { value: "newest", label: "최신" },
  { value: "oldest", label: "오래된" },
];

export default function AdminReportsScreen() {
  const router = useRouter();
  const { session } = useSession();
  const [status, setStatus] = useState<ReportStatus | "all">("open");
  const [sort, setSort] = useState<SortKey>("newest");
  const [reports, setReports] = useState<Report[]>([]);
  const [reporters, setReporters] = useState<Record<string, Reporter>>({});
  const [tastings, setTastings] = useState<Record<string, TastingPreview>>({});
  const [comments, setComments] = useState<Record<string, CommentPreview>>({});
  const [users, setUsers] = useState<Record<string, UserPreview>>({});
  const [bottlings, setBottlings] = useState<Record<string, BottlingPreview>>({});
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);

  const load = useCallback(async (targetPage: number, append: boolean) => {
    const from = (targetPage - 1) * PER_PAGE;
    const to = from + PER_PAGE - 1;
    const SELECT = "id, reporter_id, target_table, target_id, reason, body, status, resolution_note, created_at";
    let q =
      sort === "oldest"
        ? supabase.from("reports").select(SELECT, { count: "exact" })
            .order("created_at", { ascending: true }).range(from, to)
        : supabase.from("reports").select(SELECT, { count: "exact" })
            .order("created_at", { ascending: false }).range(from, to);
    if (status !== "all") q = q.eq("status", status);
    const { data, count } = await q;
    const list = (data ?? []) as Report[];
    if (append) {
      setReports((prev) => [...prev, ...list]);
    } else {
      setReports(list);
    }
    setPage(targetPage);
    setTotal(count ?? 0);

    const reporterIds = Array.from(new Set(list.map((r) => r.reporter_id)));
    const tastingIds = list.filter((r) => r.target_table === "tasting").map((r) => r.target_id);
    const commentIds = list.filter((r) => r.target_table === "comment").map((r) => r.target_id);
    const userIds = list.filter((r) => r.target_table === "user").map((r) => r.target_id);
    const bottlingIds = list.filter((r) => r.target_table === "bottling").map((r) => r.target_id);

    const [rRes, tRes, cRes, uRes, bRes] = await Promise.all([
      reporterIds.length
        ? supabase.from("profiles").select("id, username, display_name").in("id", reporterIds)
        : Promise.resolve({ data: [] as Array<{ id: string } & Reporter> }),
      tastingIds.length
        ? supabase.from("tastings").select("id, notes, score, user_id").in("id", tastingIds)
        : Promise.resolve({ data: [] as TastingPreview[] }),
      commentIds.length
        ? supabase.from("tasting_comments").select("id, body, tasting_id, user_id").in("id", commentIds)
        : Promise.resolve({ data: [] as CommentPreview[] }),
      userIds.length
        ? supabase.from("profiles").select("id, username, display_name").in("id", userIds)
        : Promise.resolve({ data: [] as UserPreview[] }),
      bottlingIds.length
        ? supabase.from("bottlings").select("id, name_kr, name_en").in("id", bottlingIds)
        : Promise.resolve({ data: [] as BottlingPreview[] }),
    ]);

    const rMap: Record<string, Reporter> = {};
    for (const r of rRes.data ?? []) rMap[r.id] = { username: r.username, display_name: r.display_name };
    if (append) setReporters((prev) => ({ ...prev, ...rMap }));
    else setReporters(rMap);

    const tMap: Record<string, TastingPreview> = {};
    for (const t of tRes.data ?? []) tMap[t.id] = t;
    if (append) setTastings((prev) => ({ ...prev, ...tMap }));
    else setTastings(tMap);

    const cMap: Record<string, CommentPreview> = {};
    for (const c of cRes.data ?? []) cMap[c.id] = c;
    if (append) setComments((prev) => ({ ...prev, ...cMap }));
    else setComments(cMap);

    const uMap: Record<string, UserPreview> = {};
    for (const u of uRes.data ?? []) uMap[u.id] = u;
    if (append) setUsers((prev) => ({ ...prev, ...uMap }));
    else setUsers(uMap);

    const bMap: Record<string, BottlingPreview> = {};
    for (const b of bRes.data ?? []) bMap[b.id] = b;
    if (append) setBottlings((prev) => ({ ...prev, ...bMap }));
    else setBottlings(bMap);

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

  const hasMore = reports.length < total;

  async function changeStatus(reportId: string, newStatus: ReportStatus, note?: string) {
    if (!session) return;
    const isFinal = newStatus === "resolved" || newStatus === "dismissed";
    const { error } = await supabase
      .from("reports")
      .update({
        status: newStatus,
        resolution_note: note?.trim() || null,
        resolved_by: isFinal ? session.user.id : null,
        resolved_at: isFinal ? new Date().toISOString() : null,
      })
      .eq("id", reportId);
    if (error) {
      Alert.alert("실패", error.message);
      return;
    }
    await load(1, false);
  }

  async function hideTasting(tastingId: string, reportId: string) {
    if (!session) return;
    const { error } = await supabase
      .from("tastings")
      .update({
        hidden_at: new Date().toISOString(),
        hidden_by: session.user.id,
        hidden_reason: "신고 처리",
      })
      .eq("id", tastingId);
    if (error) {
      Alert.alert("실패", error.message);
      return;
    }
    await supabase.from("admin_actions").insert({
      admin_id: session.user.id,
      action: "hide_tasting",
      target_table: "tasting",
      target_id: tastingId,
      related_report_id: reportId,
      reason: "신고 처리",
    });
    Alert.alert("완료", "노트를 숨겼어요.");
    await load(1, false);
  }

  async function hideComment(commentId: string, reportId: string) {
    if (!session) return;
    const { error } = await supabase
      .from("tasting_comments")
      .update({
        hidden_at: new Date().toISOString(),
        hidden_by: session.user.id,
        hidden_reason: "신고 처리",
      })
      .eq("id", commentId);
    if (error) {
      Alert.alert("실패", error.message);
      return;
    }
    await supabase.from("admin_actions").insert({
      admin_id: session.user.id,
      action: "hide_comment",
      target_table: "comment",
      target_id: commentId,
      related_report_id: reportId,
      reason: "신고 처리",
    });
    Alert.alert("완료", "댓글을 숨겼어요.");
    await load(1, false);
  }

  function confirmHideTasting(tastingId: string, reportId: string) {
    Alert.alert("노트 숨김", "이 테이스팅 노트를 숨길까요?", [
      { text: "취소", style: "cancel" },
      { text: "숨김", style: "destructive", onPress: () => hideTasting(tastingId, reportId) },
    ]);
  }

  function confirmHideComment(commentId: string, reportId: string) {
    Alert.alert("댓글 숨김", "이 댓글을 숨길까요?", [
      { text: "취소", style: "cancel" },
      { text: "숨김", style: "destructive", onPress: () => hideComment(commentId, reportId) },
    ]);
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
      {/* 상태 탭 */}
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

      {reports.length === 0 ? (
        <View style={styles.emptyBox}>
          <Ionicons name="checkmark-circle-outline" size={32} color="#525252" />
          <Text style={styles.emptyText}>
            {status === "open" ? "처리할 신고가 없어요." : "이 상태의 신고가 없어요."}
          </Text>
        </View>
      ) : (
        <View style={{ gap: 10 }}>
          {reports.map((r) => (
            <ReportCard
              key={r.id}
              report={r}
              reporter={reporters[r.reporter_id]}
              tasting={r.target_table === "tasting" ? tastings[r.target_id] : undefined}
              comment={r.target_table === "comment" ? comments[r.target_id] : undefined}
              targetUser={r.target_table === "user" ? users[r.target_id] : undefined}
              bottling={r.target_table === "bottling" ? bottlings[r.target_id] : undefined}
              onChangeStatus={(newStatus, note) => changeStatus(r.id, newStatus, note)}
              onHideTasting={() => confirmHideTasting(r.target_id, r.id)}
              onHideComment={() => confirmHideComment(r.target_id, r.id)}
              onNavigateUser={(username) => router.push(`/profile/${username}` as never)}
              onNavigateTasting={(id) => router.push(`/tastings/${id}` as never)}
              onNavigateBottling={(id) => router.push(`/(tabs)/whiskies/${id}` as never)}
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
                <Text style={styles.moreBtnText}>더 보기 ({total - reports.length}건 남음)</Text>
              )}
            </Pressable>
          )}

          {total > 0 && (
            <Text style={styles.counter}>
              {total.toLocaleString()}건 중 {reports.length.toLocaleString()}건 표시
            </Text>
          )}
        </View>
      )}
    </ScrollView>
  );
}

function ReportCard({
  report, reporter, tasting, comment, targetUser, bottling,
  onChangeStatus, onHideTasting, onHideComment,
  onNavigateUser, onNavigateTasting, onNavigateBottling,
}: {
  report: Report;
  reporter?: Reporter;
  tasting?: TastingPreview;
  comment?: CommentPreview;
  targetUser?: UserPreview;
  bottling?: BottlingPreview;
  onChangeStatus: (status: ReportStatus, note?: string) => void;
  onHideTasting: () => void;
  onHideComment: () => void;
  onNavigateUser: (username: string) => void;
  onNavigateTasting: (id: string) => void;
  onNavigateBottling: (id: string) => void;
}) {
  const [noteModal, setNoteModal] = useState<{ status: ReportStatus } | null>(null);
  const [noteText, setNoteText] = useState("");

  const reporterName = reporter?.display_name ?? reporter?.username ?? "?";
  const active = report.status === "open" || report.status === "in_progress";

  function openResolve(targetStatus: ReportStatus) {
    setNoteText("");
    setNoteModal({ status: targetStatus });
  }

  function submitResolve() {
    if (!noteModal) return;
    onChangeStatus(noteModal.status, noteText);
    setNoteModal(null);
  }

  return (
    <View style={styles.card}>
      <View style={styles.cardHead}>
        <View style={styles.badges}>
          <Text style={styles.reasonBadge}>{REASON_LABEL[report.reason]}</Text>
          <Text style={styles.targetBadge}>{TARGET_LABEL[report.target_table]}</Text>
        </View>
        <Text style={[styles.statusBadge, statusBadgeStyle(report.status)]}>
          {STATUS_LABEL[report.status]}
        </Text>
      </View>

      <Text style={styles.meta}>
        {new Date(report.created_at).toLocaleString("ko-KR")} · reporter{" "}
        {reporter?.username ? (
          <Text style={styles.link} onPress={() => onNavigateUser(reporter.username)}>
            {reporterName}
          </Text>
        ) : (
          reporterName
        )}
      </Text>

      {report.body && (
        <View style={styles.bodyBox}>
          <Text style={styles.bodyText}>{report.body}</Text>
        </View>
      )}

      {/* 대상 미리보기 */}
      <View style={styles.targetBox}>
        {report.target_table === "tasting" && (
          tasting ? (
            <View>
              <Text style={styles.targetLabel}>
                노트 · 점수 {tasting.score ?? "—"}
                {"  "}
                <Text style={styles.link} onPress={() => onNavigateTasting(tasting.id)}>
                  보기 ↗
                </Text>
              </Text>
              {tasting.notes && (
                <Text style={styles.targetBody} numberOfLines={3}>
                  {tasting.notes}
                </Text>
              )}
            </View>
          ) : (
            <Text style={styles.deleted}>[삭제됨]</Text>
          )
        )}
        {report.target_table === "comment" && (
          comment ? (
            <View>
              <Text style={styles.targetLabel}>
                댓글 ·{" "}
                <Text style={styles.link} onPress={() => onNavigateTasting(comment.tasting_id)}>
                  상위 노트 보기 ↗
                </Text>
              </Text>
              <Text style={styles.targetBody} numberOfLines={3}>
                {comment.body}
              </Text>
            </View>
          ) : (
            <Text style={styles.deleted}>[삭제됨]</Text>
          )
        )}
        {report.target_table === "user" && (
          targetUser ? (
            <Text style={styles.targetLabel}>
              사용자 ·{" "}
              <Text style={styles.link} onPress={() => onNavigateUser(targetUser.username)}>
                @{targetUser.username}
                {targetUser.display_name ? ` (${targetUser.display_name})` : ""} ↗
              </Text>
            </Text>
          ) : (
            <Text style={styles.deleted}>[삭제됨]</Text>
          )
        )}
        {report.target_table === "bottling" && (
          bottling ? (
            <Text style={styles.targetLabel}>
              보틀링 ·{" "}
              <Text style={styles.link} onPress={() => onNavigateBottling(bottling.id)}>
                {bottling.name_kr ?? bottling.name_en ?? "(이름 없음)"} ↗
              </Text>
            </Text>
          ) : (
            <Text style={styles.deleted}>[삭제됨]</Text>
          )
        )}
      </View>

      {active && (
        <>
          <View style={styles.actionRow}>
            {report.status !== "in_progress" && (
              <ActionBtn label="진행 중" variant="amber" onPress={() => onChangeStatus("in_progress")} />
            )}
            <ActionBtn label="해결됨" variant="emerald" onPress={() => openResolve("resolved")} />
            <ActionBtn label="기각" variant="neutral" onPress={() => openResolve("dismissed")} />
          </View>
          <View style={styles.actionRow}>
            {report.target_table === "tasting" && tasting && (
              <ActionBtn label="노트 숨김" variant="red" onPress={onHideTasting} />
            )}
            {report.target_table === "comment" && comment && (
              <ActionBtn label="댓글 숨김" variant="red" onPress={onHideComment} />
            )}
          </View>
        </>
      )}

      {!active && report.resolution_note && (
        <Text style={styles.resolutionNote}>처리 메모: {report.resolution_note}</Text>
      )}

      {/* 메모 입력 모달 */}
      <Modal visible={noteModal !== null} transparent animationType="fade" onRequestClose={() => setNoteModal(null)}>
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          style={styles.modalBackdrop}
        >
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>
              {noteModal?.status === "resolved" ? "해결됨" : "기각"}으로 변경
            </Text>
            <TextInput
              value={noteText}
              onChangeText={setNoteText}
              placeholder="처리 메모 (선택)"
              placeholderTextColor="#525252"
              multiline
              maxLength={500}
              style={styles.modalInput}
            />
            <View style={styles.modalBtns}>
              <Pressable
                onPress={() => setNoteModal(null)}
                style={({ pressed }) => [styles.modalBtn, styles.modalBtnCancel, pressed && { opacity: 0.75 }]}
              >
                <Text style={styles.modalBtnCancelText}>취소</Text>
              </Pressable>
              <Pressable
                onPress={submitResolve}
                style={({ pressed }) => [styles.modalBtn, styles.modalBtnPrimary, pressed && { opacity: 0.75 }]}
              >
                <Text style={styles.modalBtnPrimaryText}>확인</Text>
              </Pressable>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

function ActionBtn({
  label, variant, onPress,
}: {
  label: string;
  variant: "red" | "amber" | "emerald" | "neutral";
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.actionBtn,
        variant === "red" && styles.actionBtnRed,
        variant === "amber" && styles.actionBtnAmber,
        variant === "emerald" && styles.actionBtnEmerald,
        variant === "neutral" && styles.actionBtnNeutral,
        pressed && { opacity: 0.75 },
      ]}
    >
      <Text
        style={[
          styles.actionBtnText,
          variant === "red" && { color: "#fca5a5" },
          variant === "amber" && { color: "#fde68a" },
          variant === "emerald" && { color: "#86efac" },
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

function statusBadgeStyle(s: ReportStatus) {
  switch (s) {
    case "open": return styles.statusOpen;
    case "in_progress": return styles.statusProgress;
    case "resolved": return styles.statusResolved;
    case "dismissed": return styles.statusDismissed;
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
  tabActive: {
    borderColor: "#fbbf24",
    backgroundColor: "rgba(251,191,36,0.1)",
  },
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
  reasonBadge: {
    backgroundColor: "rgba(244,63,94,0.15)",
    color: "#fca5a5",
    paddingHorizontal: 8, paddingVertical: 3,
    borderRadius: 4, fontSize: 11, fontWeight: "600",
  },
  targetBadge: {
    backgroundColor: "#1f1f1f",
    color: "#a3a3a3",
    paddingHorizontal: 8, paddingVertical: 3,
    borderRadius: 4, fontSize: 11, fontWeight: "600",
  },
  statusBadge: {
    paddingHorizontal: 8, paddingVertical: 3,
    borderRadius: 4, fontSize: 11, fontWeight: "600",
  },
  statusOpen: { backgroundColor: "rgba(244,63,94,0.15)", color: "#fca5a5" },
  statusProgress: { backgroundColor: "rgba(251,191,36,0.15)", color: "#fde68a" },
  statusResolved: { backgroundColor: "rgba(16,185,129,0.15)", color: "#86efac" },
  statusDismissed: { backgroundColor: "#1f1f1f", color: "#a3a3a3" },

  meta: { color: "#737373", fontSize: 11 },
  link: { color: "#fbbf24" },

  bodyBox: {
    padding: 10, borderRadius: 8,
    backgroundColor: "#0a0a0a",
  },
  bodyText: { color: "#e5e5e5", fontSize: 13, lineHeight: 19 },

  targetBox: {
    padding: 10, borderRadius: 8,
    backgroundColor: "#0a0a0a",
    borderWidth: 1, borderColor: "#171717",
  },
  targetLabel: { color: "#a3a3a3", fontSize: 11 },
  targetBody: { color: "#d4d4d4", fontSize: 13, marginTop: 4, lineHeight: 19 },
  deleted: { color: "#525252", fontSize: 12, fontStyle: "italic" },

  actionRow: { flexDirection: "row", gap: 6, flexWrap: "wrap" },
  actionBtn: {
    paddingHorizontal: 12, paddingVertical: 7,
    borderRadius: 8,
    borderWidth: 1,
  },
  actionBtnRed: { borderColor: "rgba(244,63,94,0.4)", backgroundColor: "rgba(244,63,94,0.08)" },
  actionBtnAmber: { borderColor: "rgba(251,191,36,0.4)", backgroundColor: "rgba(251,191,36,0.08)" },
  actionBtnEmerald: { borderColor: "rgba(16,185,129,0.4)", backgroundColor: "rgba(16,185,129,0.08)" },
  actionBtnNeutral: { borderColor: "#404040", backgroundColor: "#1a1a1a" },
  actionBtnText: { color: "#d4d4d4", fontSize: 12, fontWeight: "600" },

  resolutionNote: { color: "#737373", fontSize: 11, fontStyle: "italic" },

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
  modalInput: {
    minHeight: 80,
    padding: 10,
    borderRadius: 8,
    borderWidth: 1, borderColor: "#262626",
    backgroundColor: "#0a0a0a",
    color: "#fafafa", fontSize: 13,
    textAlignVertical: "top",
  },
  modalBtns: { flexDirection: "row", gap: 8, justifyContent: "flex-end", marginTop: 4 },
  modalBtn: {
    paddingHorizontal: 16, paddingVertical: 9,
    borderRadius: 8,
    borderWidth: 1,
  },
  modalBtnCancel: { borderColor: "#404040", backgroundColor: "transparent" },
  modalBtnCancelText: { color: "#a3a3a3", fontSize: 13, fontWeight: "600" },
  modalBtnPrimary: { borderColor: "#fbbf24", backgroundColor: "rgba(251,191,36,0.15)" },
  modalBtnPrimaryText: { color: "#fde68a", fontSize: 13, fontWeight: "600" },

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
