import { useCallback, useState } from "react";
import {
  View, Text, StyleSheet, ScrollView, Pressable, ActivityIndicator, RefreshControl,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useRouter, useFocusEffect } from "expo-router";
import { supabase } from "@/lib/supabase";

type Counts = {
  profiles: number;
  distilleries: number;
  bottlings: number;
  tastings: number;
  comments: number;
  likes: number;
  prices: number;
  openReports: number;
  openFeedback: number;
  suspended: number;
  hiddenTastings: number;
  hiddenComments: number;
  liveNow: number;        // 지금(최근 10분) 접속자
  dauTodayKst: number;    // 오늘(KST 자정~) 접속자
  dau24h: number;         // 24h 롤링
  today24Profiles: number;
  today24Tastings: number;
  today24Comments: number;
  today24Reports: number;
  today24Feedback: number;
  new7dProfiles: number;
  new7dTastings: number;
};

function getKstTodayStartIso(): string {
  const kst = new Date(Date.now() + 9 * 60 * 60 * 1000);
  const y = kst.getUTCFullYear();
  const m = kst.getUTCMonth();
  const d = kst.getUTCDate();
  return new Date(Date.UTC(y, m, d) - 9 * 60 * 60 * 1000).toISOString();
}

type RecentAction = {
  id: string;
  admin_id: string;
  action: string;
  target_table: string | null;
  target_id: string | null;
  reason: string | null;
  created_at: string;
};

export default function AdminDashboard() {
  const router = useRouter();
  const [counts, setCounts] = useState<Counts | null>(null);
  const [actions, setActions] = useState<RecentAction[]>([]);
  const [adminsById, setAdminsById] = useState<Record<string, { username: string; display_name: string | null }>>({});
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    const nowIso = new Date().toISOString();
    const since24h = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    const since7d = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
    const since10min = new Date(Date.now() - 10 * 60 * 1000).toISOString();
    const kstTodayStart = getKstTodayStartIso();

    const [
      profilesC, distilleriesC, bottlingsC, tastingsC, commentsC, likesC, pricesC,
      openReportsC, openFeedbackC, suspendedC, hiddenTastingsC, hiddenCommentsC,
      liveNowC, dauTodayKstC, dau24hC,
      t24ProfilesC, t24TastingsC, t24CommentsC, t24ReportsC, t24FeedbackC,
      n7dProfilesC, n7dTastingsC,
    ] = await Promise.all([
      supabase.from("profiles").select("*", { count: "exact", head: true }),
      supabase.from("distilleries").select("*", { count: "exact", head: true }),
      supabase.from("bottlings").select("*", { count: "exact", head: true }),
      supabase.from("tastings").select("*", { count: "exact", head: true }),
      supabase.from("tasting_comments").select("*", { count: "exact", head: true }),
      supabase.from("tasting_likes").select("*", { count: "exact", head: true }),
      supabase.from("price_records").select("*", { count: "exact", head: true }),
      supabase.from("reports").select("*", { count: "exact", head: true }).in("status", ["open", "in_progress"]),
      supabase.from("feedback").select("*", { count: "exact", head: true }).in("status", ["open", "in_progress"]),
      supabase.from("profiles").select("*", { count: "exact", head: true }).gt("suspended_until", nowIso),
      supabase.from("tastings").select("*", { count: "exact", head: true }).not("hidden_at", "is", null),
      supabase.from("tasting_comments").select("*", { count: "exact", head: true }).not("hidden_at", "is", null),
      supabase.from("profiles").select("*", { count: "exact", head: true }).gt("last_seen_at", since10min),
      supabase.from("profiles").select("*", { count: "exact", head: true }).gt("last_seen_at", kstTodayStart),
      supabase.from("profiles").select("*", { count: "exact", head: true }).gt("last_seen_at", since24h),
      supabase.from("profiles").select("*", { count: "exact", head: true }).gt("created_at", since24h),
      supabase.from("tastings").select("*", { count: "exact", head: true }).gt("created_at", since24h),
      supabase.from("tasting_comments").select("*", { count: "exact", head: true }).gt("created_at", since24h),
      supabase.from("reports").select("*", { count: "exact", head: true }).gt("created_at", since24h),
      supabase.from("feedback").select("*", { count: "exact", head: true }).gt("created_at", since24h),
      supabase.from("profiles").select("*", { count: "exact", head: true }).gt("created_at", since7d),
      supabase.from("tastings").select("*", { count: "exact", head: true }).gt("created_at", since7d),
    ]);

    setCounts({
      profiles: profilesC.count ?? 0,
      distilleries: distilleriesC.count ?? 0,
      bottlings: bottlingsC.count ?? 0,
      tastings: tastingsC.count ?? 0,
      comments: commentsC.count ?? 0,
      likes: likesC.count ?? 0,
      prices: pricesC.count ?? 0,
      openReports: openReportsC.count ?? 0,
      openFeedback: openFeedbackC.count ?? 0,
      suspended: suspendedC.count ?? 0,
      hiddenTastings: hiddenTastingsC.count ?? 0,
      hiddenComments: hiddenCommentsC.count ?? 0,
      liveNow: liveNowC.count ?? 0,
      dauTodayKst: dauTodayKstC.count ?? 0,
      dau24h: dau24hC.count ?? 0,
      today24Profiles: t24ProfilesC.count ?? 0,
      today24Tastings: t24TastingsC.count ?? 0,
      today24Comments: t24CommentsC.count ?? 0,
      today24Reports: t24ReportsC.count ?? 0,
      today24Feedback: t24FeedbackC.count ?? 0,
      new7dProfiles: n7dProfilesC.count ?? 0,
      new7dTastings: n7dTastingsC.count ?? 0,
    });

    const { data: actionsData } = await supabase
      .from("admin_actions")
      .select("id, admin_id, action, target_table, target_id, reason, created_at")
      .order("created_at", { ascending: false })
      .limit(10);
    const acts = actionsData ?? [];
    setActions(acts);

    const adminIds = Array.from(new Set(acts.map((a) => a.admin_id)));
    if (adminIds.length > 0) {
      const { data: admins } = await supabase
        .from("profiles")
        .select("id, username, display_name")
        .in("id", adminIds);
      const map: Record<string, { username: string; display_name: string | null }> = {};
      for (const a of admins ?? []) map[a.id] = { username: a.username, display_name: a.display_name };
      setAdminsById(map);
    } else {
      setAdminsById({});
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  async function onRefresh() {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }

  if (!counts) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color="#fbbf24" />
      </View>
    );
  }

  const urgentTotal = counts.openReports + counts.openFeedback;

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.container}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#fbbf24" />}
    >
      {/* ─── 긴급 큐 ─── */}
      {urgentTotal > 0 ? (
        <View style={styles.urgentCard}>
          <Text style={styles.urgentLabel}>처리 대기</Text>
          <Text style={styles.urgentValue}>{urgentTotal}건</Text>
          <Text style={styles.urgentSub}>
            신고 {counts.openReports} · 문의 {counts.openFeedback}
          </Text>
          <View style={styles.urgentActions}>
            {counts.openReports > 0 && (
              <Pressable
                onPress={() => router.push("/admin/reports" as never)}
                style={({ pressed }) => [styles.urgentBtn, styles.urgentBtnRed, pressed && { opacity: 0.75 }]}
              >
                <Text style={styles.urgentBtnRedText}>신고 {counts.openReports}건</Text>
                <Ionicons name="chevron-forward" size={14} color="#fca5a5" />
              </Pressable>
            )}
            {counts.openFeedback > 0 && (
              <Pressable
                onPress={() => router.push("/admin/feedback" as never)}
                style={({ pressed }) => [styles.urgentBtn, styles.urgentBtnAmber, pressed && { opacity: 0.75 }]}
              >
                <Text style={styles.urgentBtnAmberText}>문의 {counts.openFeedback}건</Text>
                <Ionicons name="chevron-forward" size={14} color="#fde68a" />
              </Pressable>
            )}
          </View>
        </View>
      ) : (
        <View style={styles.calmCard}>
          <Ionicons name="checkmark-circle" size={20} color="#86efac" />
          <View style={{ flex: 1 }}>
            <Text style={styles.calmLabel}>처리 대기</Text>
            <Text style={styles.calmText}>모두 처리됨</Text>
          </View>
        </View>
      )}

      {/* ─── 접속 현황 ─── */}
      <View style={styles.liveRow}>
        <View style={[styles.liveCell, styles.liveCellLive]}>
          <View style={styles.liveDotRow}>
            <View style={styles.liveDot} />
            <Text style={styles.liveLabelLive}>지금 접속</Text>
          </View>
          <Text style={styles.liveValueLive}>{counts.liveNow.toLocaleString()}</Text>
          <Text style={styles.liveSub}>최근 10분</Text>
        </View>
        <View style={[styles.liveCell, styles.liveCellToday]}>
          <Text style={styles.liveLabelToday}>오늘 접속</Text>
          <Text style={styles.liveValueToday}>{counts.dauTodayKst.toLocaleString()}</Text>
          <Text style={styles.liveSub}>KST 00:00~</Text>
        </View>
        <View style={[styles.liveCell, styles.liveCell24h]}>
          <Text style={styles.liveLabel24h}>24h 접속</Text>
          <Text style={styles.liveValue24h}>{counts.dau24h.toLocaleString()}</Text>
          <Text style={styles.liveSub}>롤링 24시간</Text>
        </View>
      </View>

      {/* ─── 빠른 접근 ─── */}
      <Section title="빠른 접근">
        <View style={styles.quickGrid}>
          <QuickLink label="사용자" onPress={() => router.push("/admin/users" as never)} />
          <QuickLink label="정지 사용자" onPress={() => router.push("/admin/users?suspended=1" as never)} />
          <QuickLink label="숨김 노트" onPress={() => router.push("/admin/tastings?hidden=1" as never)} />
          <QuickLink label="숨김 댓글" onPress={() => router.push("/admin/comments?hidden=1" as never)} />
          <QuickLink label="시세 제보" onPress={() => router.push("/admin/prices" as never)} />
          <QuickLink label="증류소" onPress={() => router.push("/admin/distilleries" as never)} />
        </View>
      </Section>

      {/* ─── 오늘 24시간 ─── */}
      <Section title="오늘 24시간">
        <View style={styles.grid}>
          <Stat label="신규 유저" value={counts.today24Profiles} accent />
          <Stat label="신규 노트" value={counts.today24Tastings} accent />
          <Stat label="신규 댓글" value={counts.today24Comments} />
          <Stat label="신규 신고" value={counts.today24Reports} danger={counts.today24Reports > 0} />
          <Stat label="신규 문의" value={counts.today24Feedback} warn={counts.today24Feedback > 0} />
        </View>
      </Section>

      {/* ─── 최근 7일 ─── */}
      <Section title="최근 7일">
        <View style={styles.grid}>
          <Stat label="신규 가입" value={counts.new7dProfiles} />
          <Stat label="신규 노트" value={counts.new7dTastings} />
          <Stat label="정지 중" value={counts.suspended} danger={counts.suspended > 0} />
          <Stat label="숨김 처리" value={counts.hiddenTastings + counts.hiddenComments} />
        </View>
      </Section>

      {/* ─── 전체 데이터 ─── */}
      <Section title="전체 데이터">
        <View style={styles.grid}>
          <StatLink label="사용자" value={counts.profiles} onPress={() => router.push("/admin/users" as never)} />
          <StatLink label="증류소" value={counts.distilleries} onPress={() => router.push("/admin/distilleries" as never)} />
          <StatLink label="보틀링" value={counts.bottlings} onPress={() => router.push("/admin/bottlings" as never)} />
          <StatLink label="테이스팅" value={counts.tastings} onPress={() => router.push("/admin/tastings" as never)} />
          <StatLink label="댓글" value={counts.comments} onPress={() => router.push("/admin/comments" as never)} />
          <Stat label="좋아요" value={counts.likes} />
          <StatLink label="시세 제보" value={counts.prices} onPress={() => router.push("/admin/prices" as never)} />
        </View>
      </Section>

      {/* ─── 최근 관리 액션 ─── */}
      <Section title="최근 관리 액션">
        {actions.length === 0 ? (
          <View style={styles.emptyBox}>
            <Text style={styles.emptyText}>아직 기록된 액션이 없어요.</Text>
          </View>
        ) : (
          <View style={styles.actionsList}>
            {actions.map((a) => {
              const admin = adminsById[a.admin_id];
              const adminName = admin?.display_name ?? admin?.username ?? "?";
              return (
                <View key={a.id} style={styles.actionItem}>
                  <Text style={styles.actionWhen}>
                    {new Date(a.created_at).toLocaleString("ko-KR")}
                  </Text>
                  <Text style={styles.actionLine}>
                    <Text style={styles.actionAdmin}>{adminName}</Text>
                    <Text style={styles.actionArrow}> → </Text>
                    <Text style={styles.actionAction}>{a.action}</Text>
                    {a.target_id && (
                      <Text style={styles.actionTarget}>
                        {" "}· {a.target_table}:{a.target_id.slice(0, 8)}
                      </Text>
                    )}
                  </Text>
                  {a.reason && <Text style={styles.actionReason}>({a.reason})</Text>}
                </View>
              );
            })}
          </View>
        )}
      </Section>
    </ScrollView>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {children}
    </View>
  );
}

function Stat({
  label, value, accent, warn, danger,
}: { label: string; value: number; accent?: boolean; warn?: boolean; danger?: boolean }) {
  return (
    <View style={[
      styles.statBox,
      danger && styles.statBoxDanger,
      warn && !danger && styles.statBoxWarn,
    ]}>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={[
        styles.statValue,
        danger && styles.statValueDanger,
        warn && !danger && styles.statValueWarn,
        accent && !danger && !warn && styles.statValueAccent,
      ]}>
        {value.toLocaleString()}
      </Text>
    </View>
  );
}

function StatLink({ label, value, onPress }: { label: string; value: number; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.statBox, styles.statBoxLink, pressed && { opacity: 0.75 }]}
    >
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={styles.statValue}>{value.toLocaleString()}</Text>
    </Pressable>
  );
}

function QuickLink({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.quickBtn, pressed && { opacity: 0.75 }]}
    >
      <Text style={styles.quickBtnText}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: "#0a0a0a" },
  scroll: { flex: 1, backgroundColor: "#0a0a0a" },
  container: { padding: 16, paddingBottom: 40, gap: 20 },

  // Urgent
  urgentCard: {
    padding: 16, borderRadius: 14,
    borderWidth: 1, borderColor: "rgba(244,63,94,0.4)",
    backgroundColor: "rgba(244,63,94,0.08)",
    gap: 6,
  },
  urgentLabel: {
    fontSize: 10, color: "#fca5a5",
    textTransform: "uppercase", letterSpacing: 0.8, fontWeight: "700",
  },
  urgentValue: { fontSize: 26, fontWeight: "700", color: "#fecaca" },
  urgentSub: { fontSize: 11, color: "#a3a3a3" },
  urgentActions: { flexDirection: "row", gap: 8, marginTop: 6, flexWrap: "wrap" },
  urgentBtn: {
    flexDirection: "row", alignItems: "center", gap: 4,
    paddingHorizontal: 10, paddingVertical: 7,
    borderRadius: 8, borderWidth: 1,
  },
  urgentBtnRed: {
    borderColor: "rgba(244,63,94,0.5)",
    backgroundColor: "rgba(244,63,94,0.15)",
  },
  urgentBtnRedText: { color: "#fca5a5", fontSize: 12, fontWeight: "600" },
  urgentBtnAmber: {
    borderColor: "rgba(251,191,36,0.5)",
    backgroundColor: "rgba(251,191,36,0.15)",
  },
  urgentBtnAmberText: { color: "#fde68a", fontSize: 12, fontWeight: "600" },

  calmCard: {
    flexDirection: "row", alignItems: "center", gap: 12,
    padding: 16, borderRadius: 14,
    borderWidth: 1, borderColor: "rgba(16,185,129,0.3)",
    backgroundColor: "rgba(16,185,129,0.06)",
  },
  calmLabel: {
    fontSize: 10, color: "#86efac",
    textTransform: "uppercase", letterSpacing: 0.8, fontWeight: "700",
  },
  calmText: { fontSize: 13, color: "#d1fae5", marginTop: 2 },

  // Live stats
  liveRow: { flexDirection: "row", gap: 8 },
  liveCell: {
    flex: 1,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  liveCellLive: {
    borderColor: "rgba(16,185,129,0.4)",
    backgroundColor: "rgba(16,185,129,0.08)",
  },
  liveCellToday: {
    borderColor: "rgba(251,191,36,0.4)",
    backgroundColor: "rgba(251,191,36,0.08)",
  },
  liveCell24h: {
    borderColor: "#262626",
    backgroundColor: "rgba(23,23,23,0.5)",
  },
  liveDotRow: { flexDirection: "row", alignItems: "center", gap: 5 },
  liveDot: {
    width: 6, height: 6, borderRadius: 3,
    backgroundColor: "#34d399",
  },
  liveLabelLive: {
    color: "#6ee7b7", fontSize: 10, fontWeight: "700",
    textTransform: "uppercase", letterSpacing: 0.6,
  },
  liveLabelToday: {
    color: "#fcd34d", fontSize: 10, fontWeight: "700",
    textTransform: "uppercase", letterSpacing: 0.6,
  },
  liveLabel24h: {
    color: "#a3a3a3", fontSize: 10, fontWeight: "700",
    textTransform: "uppercase", letterSpacing: 0.6,
  },
  liveValueLive: {
    marginTop: 6, fontSize: 22, fontWeight: "700", color: "#d1fae5",
    fontVariant: ["tabular-nums"],
  },
  liveValueToday: {
    marginTop: 6, fontSize: 22, fontWeight: "700", color: "#fde68a",
    fontVariant: ["tabular-nums"],
  },
  liveValue24h: {
    marginTop: 6, fontSize: 22, fontWeight: "700", color: "#fafafa",
    fontVariant: ["tabular-nums"],
  },
  liveSub: { marginTop: 2, color: "#525252", fontSize: 9 },

  // Section
  section: { gap: 10 },
  sectionTitle: {
    fontSize: 11, color: "#737373",
    textTransform: "uppercase", letterSpacing: 0.8, fontWeight: "600",
  },

  // Quick
  quickGrid: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  quickBtn: {
    flexBasis: "31%", flexGrow: 1,
    paddingVertical: 10, paddingHorizontal: 10,
    borderRadius: 8, borderWidth: 1,
    borderColor: "#262626", backgroundColor: "#0a0a0a",
    alignItems: "center",
  },
  quickBtnText: { color: "#d4d4d4", fontSize: 12, fontWeight: "600" },

  // Grid
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  statBox: {
    flexBasis: "31%", flexGrow: 1,
    paddingVertical: 14, paddingHorizontal: 12,
    backgroundColor: "#111",
    borderRadius: 10,
    borderWidth: 1, borderColor: "#262626",
  },
  statBoxLink: { borderColor: "#333" },
  statBoxDanger: {
    borderColor: "rgba(244,63,94,0.3)",
    backgroundColor: "rgba(244,63,94,0.05)",
  },
  statBoxWarn: {
    borderColor: "rgba(251,191,36,0.3)",
    backgroundColor: "rgba(251,191,36,0.05)",
  },
  statLabel: { fontSize: 10, color: "#737373", textTransform: "uppercase", letterSpacing: 0.6, fontWeight: "600" },
  statValue: { marginTop: 4, fontSize: 20, fontWeight: "700", color: "#fafafa" },
  statValueAccent: { color: "#fbbf24" },
  statValueDanger: { color: "#fca5a5" },
  statValueWarn: { color: "#fde68a" },

  emptyBox: {
    padding: 20, borderRadius: 10,
    backgroundColor: "#111",
    borderWidth: 1, borderColor: "#262626",
    alignItems: "center",
  },
  emptyText: { color: "#737373", fontSize: 13 },

  actionsList: { gap: 6 },
  actionItem: {
    paddingVertical: 8, paddingHorizontal: 12,
    backgroundColor: "#0a0a0a",
    borderRadius: 8,
    borderWidth: 1, borderColor: "#171717",
  },
  actionWhen: { color: "#525252", fontSize: 10 },
  actionLine: { marginTop: 2, fontSize: 12 },
  actionAdmin: { color: "#fbbf24", fontWeight: "600" },
  actionArrow: { color: "#525252" },
  actionAction: { color: "#e5e5e5" },
  actionTarget: { color: "#737373" },
  actionReason: { color: "#737373", fontSize: 11, marginTop: 2 },
});
