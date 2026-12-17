import { useEffect, useState } from "react";
import {
  View, Text, Image, Pressable, StyleSheet, ScrollView, Alert,
} from "react-native";
import { useRouter } from "expo-router";
import { supabase } from "@/lib/supabase";
import { adminRpc } from "@/lib/admin-rpc";
import { tastingPhotoUrl } from "@/lib/uploads";
import { isEdited } from "@/lib/format";
import { useTranslation } from "@/lib/i18n-context";
import { CommentsThread } from "@/app/tastings/[id]/_comments-thread";
import type { TastingVisibility } from "@/types/database";

export type TastingCardData = {
  id: string;
  tasted_at: string;
  score: number | null;
  notes: string | null;
  visibility: TastingVisibility;
  user_id: string;
  like_count: number;
  comment_count: number;
  photos: string[] | null;
  profile: { username: string; display_name: string | null } | null;
  created_at?: string;
  updated_at?: string;
};

type Props = {
  tasting: TastingCardData;
  currentUserId: string | null;
  /** 부모가 batch로 미리 조회해 넘기면 카드별 쿼리 스킵. */
  initialLiked?: boolean;
  /** 관리자일 때만 true. 노트 숨김 버튼 노출. */
  isAdmin?: boolean;
  /** 관리자 숨김 성공 시 호출 (부모가 리스트 새로고침). */
  onAdminHide?: () => void;
};

export function TastingCard({
  tasting: t, currentUserId, initialLiked, isAdmin, onAdminHide,
}: Props) {
  const router = useRouter();
  const { t: tr } = useTranslation("mobileComponents.tastingCard");
  const [liked, setLiked] = useState(initialLiked ?? false);
  const [likeCount, setLikeCount] = useState(t.like_count);
  const [commentCount, setCommentCount] = useState(t.comment_count);
  const [likePending, setLikePending] = useState(false);
  const [adminPending, setAdminPending] = useState(false);
  const [showComments, setShowComments] = useState(false);

  useEffect(() => {
    // 부모가 batch로 넘겼으면 여기선 아무 쿼리도 안 날림
    if (initialLiked !== undefined) return;
    if (!currentUserId) {
      setLiked(false);
      return;
    }
    (async () => {
      const { data } = await supabase
        .from("tasting_likes")
        .select("id")
        .eq("tasting_id", t.id)
        .eq("user_id", currentUserId)
        .maybeSingle();
      setLiked(!!data);
    })();
  }, [t.id, currentUserId, initialLiked]);

  async function adminHide() {
    if (!currentUserId || adminPending) return;
    setAdminPending(true);
    // RPC 중앙화: security definer + is_admin 체크 + 원자적 update+log
    const { error } = await adminRpc.hideTasting(t.id, tr("adminHideReason"));
    if (error) {
      Alert.alert(tr("adminHideFailed"), error.message);
      setAdminPending(false);
      return;
    }
    setAdminPending(false);
    onAdminHide?.();
  }

  function confirmAdminHide() {
    Alert.alert(
      tr("adminHideConfirmTitle"),
      tr("adminHideConfirmBody"),
      [
        { text: tr("confirmCancel"), style: "cancel" },
        { text: tr("confirmHide"), style: "destructive", onPress: () => void adminHide() },
      ],
    );
  }

  async function toggleLike() {
    if (!currentUserId) {
      router.push("/(tabs)/me" as never);
      return;
    }
    if (likePending) return;

    const prev = { liked, count: likeCount };
    setLikePending(true);
    setLiked(!prev.liked);
    setLikeCount(prev.liked ? Math.max(0, prev.count - 1) : prev.count + 1);

    const op = prev.liked
      ? supabase.from("tasting_likes").delete().eq("user_id", currentUserId).eq("tasting_id", t.id)
      : supabase.from("tasting_likes").insert({ user_id: currentUserId, tasting_id: t.id });
    const { error } = await op;
    if (error) {
      setLiked(prev.liked);
      setLikeCount(prev.count);
    }
    setLikePending(false);
  }

  return (
    <View style={styles.card}>
      <View style={styles.topRow}>
        <Pressable
          onPress={() => t.profile?.username && router.push(`/profile/${t.profile.username}` as never)}
          style={{ flex: 1 }}
          hitSlop={6}
        >
          <Text style={styles.author} numberOfLines={1}>
            <Text style={styles.authorName}>
              {t.profile?.display_name ?? t.profile?.username ?? tr("anonymous")}
            </Text>
            {"  "}
            <Text style={styles.date}>· {t.tasted_at}</Text>
            {isEdited(t.created_at, t.updated_at) && (
              <Text style={styles.editedBadge}>  {tr("edited")}</Text>
            )}
            {t.user_id === currentUserId && (
              <Text style={styles.myNoteBadge}>  {tr("myNote")}</Text>
            )}
            {t.visibility !== "public" && (
              <Text style={styles.visibilityBadge}>
                {"  "}{t.visibility === "private" ? tr("visibilityPrivate") : tr("visibilityFollowers")}
              </Text>
            )}
          </Text>
        </Pressable>
        {t.score !== null && <Text style={styles.score}>{t.score}</Text>}
      </View>

      <Pressable
        onPress={() => router.push(`/tastings/${t.id}` as never)}
        style={({ pressed }) => [pressed && { opacity: 0.7 }]}
      >
        {t.notes && <Text style={styles.notes}>{t.notes}</Text>}
        {t.photos && t.photos.length > 0 && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.photoStrip}>
            {t.photos.map((p) => {
              const url = tastingPhotoUrl(p);
              return url ? (
                <Image key={p} source={{ uri: url }} style={styles.photo} />
              ) : null;
            })}
          </ScrollView>
        )}
      </Pressable>

      <View style={styles.actionRow}>
        <Pressable
          onPress={toggleLike}
          disabled={likePending}
          hitSlop={8}
          style={({ pressed }) => [styles.actionBtn, pressed && { opacity: 0.6 }]}
        >
          <Text style={[styles.actionIcon, liked && styles.actionIconActive]}>
            {liked ? "♥" : "♡"}
          </Text>
          <Text style={styles.actionCount}>{likeCount}</Text>
        </Pressable>

        <Pressable
          onPress={() => setShowComments((v) => !v)}
          hitSlop={8}
          style={({ pressed }) => [styles.actionBtn, pressed && { opacity: 0.6 }]}
        >
          <Text style={styles.actionIcon}>💬</Text>
          <Text style={styles.actionCount}>{commentCount}</Text>
        </Pressable>

        {isAdmin && currentUserId && (
          <Pressable
            onPress={confirmAdminHide}
            disabled={adminPending}
            hitSlop={8}
            style={({ pressed }) => [styles.adminHideBtn, pressed && { opacity: 0.6 }]}
          >
            <Text style={styles.adminHideText}>{adminPending ? tr("adminProcessing") : tr("adminHide")}</Text>
          </Pressable>
        )}

        <Pressable
          onPress={() => router.push(`/tastings/${t.id}` as never)}
          hitSlop={8}
          style={({ pressed }) => [pressed && { opacity: 0.6 }]}
        >
          <Text style={styles.detailLink}>{tr("detail")}</Text>
        </Pressable>
      </View>

      {showComments && (
        <View style={styles.commentsInline}>
          <CommentsThread
            tastingId={t.id}
            initialCount={commentCount}
            currentUserId={currentUserId}
            onCountChange={setCommentCount}
          />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: "#111",
    borderWidth: 1, borderColor: "#262626",
    borderRadius: 10, padding: 14, gap: 8,
  },
  topRow: { flexDirection: "row", alignItems: "flex-start", gap: 8 },
  author: { fontSize: 12, color: "#a3a3a3" },
  authorName: { color: "#fafafa", fontSize: 13, fontWeight: "600" },
  date: { color: "#737373", fontSize: 11 },
  myNoteBadge: { color: "#fbbf24", fontSize: 10 },
  visibilityBadge: { color: "#525252", fontSize: 10 },
  editedBadge: { color: "#737373", fontSize: 10, fontStyle: "italic" },
  score: { color: "#fbbf24", fontSize: 22, fontWeight: "700", minWidth: 44, textAlign: "right" },
  notes: { color: "#e5e5e5", fontSize: 13, lineHeight: 19, marginTop: 4 },
  photoStrip: { marginTop: 8 },
  photo: { width: 80, height: 80, borderRadius: 6, marginRight: 6, backgroundColor: "#262626" },
  actionRow: {
    flexDirection: "row", alignItems: "center", gap: 16,
    marginTop: 8, paddingTop: 8,
    borderTopWidth: 1, borderTopColor: "#262626",
  },
  actionBtn: { flexDirection: "row", alignItems: "center", gap: 4 },
  actionIcon: { fontSize: 16, color: "#a3a3a3" },
  actionIconActive: { color: "#f43f5e" },
  actionCount: { fontSize: 12, color: "#a3a3a3" },
  detailLink: { fontSize: 11, color: "#fbbf24", marginLeft: "auto" },
  adminHideBtn: {
    paddingHorizontal: 8, paddingVertical: 3,
    borderRadius: 6, borderWidth: 1,
    borderColor: "rgba(244,63,94,0.4)",
    backgroundColor: "rgba(244,63,94,0.08)",
  },
  adminHideText: { color: "#fca5a5", fontSize: 11, fontWeight: "600" },
  commentsInline: {
    marginTop: 10, paddingTop: 10,
    borderTopWidth: 1, borderTopColor: "#262626",
  },
});
