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
  newProfiles: number;
  newTastings: number;
  openReports: number;
  openFeedback: number;
  suspended: number;
  hiddenTastings: number;
  hiddenComments: number;
};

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
    const since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
    const nowIso = new Date().toISOString();

    const [
      profilesC, distilleriesC, bottlingsC, tastingsC, commentsC, likesC, pricesC,
      newProfilesC, newTastingsC, openReportsC, openFeedbackC,
      suspendedC, hiddenTastingsC, hiddenCommentsC,
    ] = await Promise.all([
      supabase.from("profiles").select("*", { count: "exact", head: true }),
      supabase.from("distilleries").select("*", { count: "exact", head: true }),
      supabase.from("bottlings").select("*", { count: "exact", head: true }),
      supabase.from("tastings").select("*", { count: "exact", head: true }),
      supabase.from("tasting_comments").select("*", { count: "exact", head: true }),
      supabase.from("tasting_likes").select("*", { count: "exact", head: true }),
      supabase.from("price_records").select("*", { count: "exact", head: true }),
      supabase.from("profiles").select("*", { count: "exact", head: true }).gt("created_at", since),
      supabase.from("tastings").select("*", { count: "exact", head: true }).gt("created_at", since),
      supabase.from("reports").select("*", { count: "exact", head: true }).in("status", ["open", "in_progress"]),
      supabase.from("feedback").select("*", { count: "exact", head: true }).in("status", ["open", "in_progress"]),
      supabase.from("profiles").select("*", { count: "exact", head: true }).gt("suspended_until", nowIso),
      supabase.from("tastings").select("*", { count: "exact", head: true }).not("hidden_at", "is", null),
      supabase.from("tasting_comments").select("*", { count: "exact", head: true }).not("hidden_at", "is", null),
    ]);

    setCounts({
      profiles: profilesC.count ?? 0,
      distilleries: distilleriesC.count ?? 0,
      bottlings: bottlingsC.count ?? 0,
      tastings: tastingsC.count ?? 0,
      comments: commentsC.count ?? 0,
      likes: likesC.count ?? 0,
      prices: pricesC.count ?? 0,
      newProfiles: newProfilesC.count ?? 0,
      newTastings: newTastingsC.count ?? 0,
      openReports: openReportsC.count ?? 0,
      openFeedback: openFeedbackC.count ?? 0,
      suspended: suspendedC.count ?? 0,
      hiddenTastings: hiddenTastingsC.count ?? 0,
      hiddenComments: hiddenCommentsC.count ?? 0,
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

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.container}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#fbbf24" />}
    >
      {/* 큐 — 가장 중요한 미처리 항목 */}
      <Section title="큐">
        <QueueCard
          icon="flag-outline"
          label="미처리 신고"
          value={counts.openReports}
          onPress={() => router.push("/admin/reports" as never)}
          urgent={counts.openReports > 0}
        />
        <QueueCard
          icon="mail-unread-outline"
          label="미처리 문의"
          value={counts.openFeedback}
          onPress={() => router.push("/admin/feedback" as never)}
          urgent={counts.openFeedback > 0}
          color="amber"
        />
        <QueueCard
          icon="people-outline"
          label="사용자 관리"
          value={counts.suspended}
          subLabel={counts.suspended > 0 ? "정지 중" : "검색·정지"}
          onPress={() => router.push("/admin/users" as never)}
        />
      </Section>

      {/* 데이터 통계 */}
      <Section title="데이터">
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

      <Section title="최근 7일">
        <View style={styles.grid}>
          <Stat label="신규 가입" value={counts.newProfiles} accent />
          <Stat label="신규 노트" value={counts.newTastings} accent />
        </View>
      </Section>

      <Section title="모더레이션">
        <View style={styles.grid}>
          <StatLink
            label="숨김 노트"
            value={counts.hiddenTastings}
            onPress={() => router.push("/admin/tastings?hidden=1" as never)}
          />
          <StatLink
            label="숨김 댓글"
            value={counts.hiddenComments}
            onPress={() => router.push("/admin/comments?hidden=1" as never)}
          />
        </View>
      </Section>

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

function Stat({ label, value, accent }: { label: string; value: number; accent?: boolean }) {
  return (
    <View style={styles.statBox}>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={[styles.statValue, accent && styles.statValueAccent]}>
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

function QueueCard({
  icon, label, value, subLabel, onPress, urgent, color,
}: {
  icon: React.ComponentProps<typeof Ionicons>["name"];
  label: string;
  value: number;
  subLabel?: string;
  onPress: () => void;
  urgent?: boolean;
  color?: "amber";
}) {
  const isAmber = color === "amber";
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.queueCard,
        urgent && !isAmber && styles.queueCardUrgentRed,
        urgent && isAmber && styles.queueCardUrgentAmber,
        pressed && { opacity: 0.75 },
      ]}
    >
      <View style={styles.queueLeft}>
        <Ionicons
          name={icon}
          size={22}
          color={urgent ? (isAmber ? "#fbbf24" : "#f87171") : "#a3a3a3"}
        />
        <View>
          <Text style={styles.queueLabel}>{label}</Text>
          {subLabel && <Text style={styles.queueSubLabel}>{subLabel}</Text>}
        </View>
      </View>
      <View style={styles.queueRight}>
        <Text
          style={[
            styles.queueValue,
            urgent && !isAmber && { color: "#fca5a5" },
            urgent && isAmber && { color: "#fde68a" },
          ]}
        >
          {value.toLocaleString()}
        </Text>
        <Ionicons name="chevron-forward" size={16} color="#525252" />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: "#0a0a0a" },
  scroll: { flex: 1, backgroundColor: "#0a0a0a" },
  container: { padding: 16, paddingBottom: 40, gap: 20 },

  section: { gap: 10 },
  sectionTitle: {
    fontSize: 11, color: "#737373",
    textTransform: "uppercase", letterSpacing: 0.8, fontWeight: "600",
  },

  grid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  statBox: {
    flexBasis: "31%", flexGrow: 1,
    paddingVertical: 14, paddingHorizontal: 12,
    backgroundColor: "#111",
    borderRadius: 10,
    borderWidth: 1, borderColor: "#262626",
  },
  statBoxLink: {
    borderColor: "#333",
  },
  statLabel: { fontSize: 10, color: "#737373", textTransform: "uppercase", letterSpacing: 0.6, fontWeight: "600" },
  statValue: { marginTop: 4, fontSize: 20, fontWeight: "700", color: "#fafafa" },
  statValueAccent: { color: "#fbbf24" },

  queueCard: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    paddingVertical: 14, paddingHorizontal: 14,
    backgroundColor: "#111",
    borderRadius: 10,
    borderWidth: 1, borderColor: "#262626",
  },
  queueCardUrgentRed: {
    borderColor: "rgba(244,63,94,0.4)",
    backgroundColor: "rgba(244,63,94,0.08)",
  },
  queueCardUrgentAmber: {
    borderColor: "rgba(251,191,36,0.4)",
    backgroundColor: "rgba(251,191,36,0.08)",
  },
  queueLeft: { flexDirection: "row", alignItems: "center", gap: 12 },
  queueLabel: { color: "#fafafa", fontSize: 14, fontWeight: "600" },
  queueSubLabel: { color: "#737373", fontSize: 11, marginTop: 2 },
  queueRight: { flexDirection: "row", alignItems: "center", gap: 6 },
  queueValue: { color: "#fafafa", fontSize: 18, fontWeight: "700" },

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
