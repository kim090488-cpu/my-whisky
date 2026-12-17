import { useCallback, useEffect, useRef, useState } from "react";
import {
  View, Text, TextInput, Pressable, StyleSheet, Image,
  ActivityIndicator, ScrollView, KeyboardAvoidingView, Platform, Linking,
} from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-aware-scroll-view";
import { Ionicons } from "@expo/vector-icons";
import { useRouter, useFocusEffect } from "expo-router";
import * as AppleAuthentication from "expo-apple-authentication";
import { useSession } from "@/lib/auth-context";
import { supabase } from "@/lib/supabase";
import {
  registerForPushNotifications, setPushEnabled, sendTestPush,
} from "@/lib/push";
import { signInWithProvider, signInWithApple, type OAuthProvider } from "@/lib/oauth";
import { useTranslation } from "@/lib/i18n-context";

export default function MeScreen() {
  const { session, loading } = useSession();

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color="#fbbf24" />
      </View>
    );
  }

  return session ? <LoggedIn /> : <LoggedOut />;
}

// ───────────────────────── 비로그인: 로그인/가입 폼 ─────────────────────────
function LoggedOut() {
  const router = useRouter();
  const { t } = useTranslation("mobileMe");
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [oauthPending, setOauthPending] = useState<OAuthProvider | "apple" | null>(null);
  const [appleAvailable, setAppleAvailable] = useState(false);

  useEffect(() => {
    if (Platform.OS === "ios") {
      AppleAuthentication.isAvailableAsync().then(setAppleAvailable).catch(() => {});
    }
  }, []);

  async function submit() {
    setError(null);
    setInfo(null);
    if (!email || !password) {
      setError(t("emailOrPasswordMissing"));
      return;
    }
    if (mode === "signup" && password.length < 8) {
      setError(t("passwordTooShort"));
      return;
    }
    setPending(true);
    try {
      if (mode === "login") {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
      } else {
        const { data, error } = await supabase.auth.signUp({ email, password });
        if (error) throw error;
        // 이메일 확인이 켜져 있으면 session이 null로 반환됨 → 메일 확인 안내 후 로그인 모드로 전환
        // identities가 빈 배열이면 "이미 가입된 이메일" 케이스 — 유저 열거 방지로 같은 메시지
        if (!data.session) {
          setInfo(t("signupConfirmEmail", { email }));
          setMode("login");
          setPassword("");
        }
      }
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : t("genericError"));
    } finally {
      setPending(false);
    }
  }

  async function oauth(provider: OAuthProvider) {
    setError(null);
    setOauthPending(provider);
    try {
      const res = await signInWithProvider(provider);
      if (!res.ok && !("cancelled" in res && res.cancelled)) {
        setError("error" in res ? res.error : t("oauthFailed"));
      }
    } finally {
      setOauthPending(null);
    }
  }

  async function apple() {
    setError(null);
    setOauthPending("apple");
    try {
      const res = await signInWithApple();
      if (!res.ok && !("cancelled" in res && res.cancelled)) {
        setError("error" in res ? res.error : t("oauthFailed"));
      }
    } finally {
      setOauthPending(null);
    }
  }

  const busy = pending || oauthPending !== null;

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: "#0a0a0a" }}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <KeyboardAwareScrollView
        contentContainerStyle={styles.formContainer}
        keyboardShouldPersistTaps="handled"
        enableOnAndroid
        extraScrollHeight={80}
      >
        <Text style={styles.brand}>my-whisky</Text>
        <Text style={styles.formTitle}>{mode === "login" ? t("loggedIn") : t("signUp")}</Text>

        <Pressable
          onPress={() => oauth("google")}
          disabled={busy}
          style={({ pressed }) => [
            styles.oauthButton,
            styles.oauthGoogle,
            busy && styles.oauthButtonDisabled,
            pressed && { opacity: 0.85 },
          ]}
        >
          <Text style={styles.oauthGoogleText}>
            {oauthPending === "google" ? t("googlePending") : t("googleContinue")}
          </Text>
        </Pressable>

        {appleAvailable && (
          <AppleAuthentication.AppleAuthenticationButton
            buttonType={AppleAuthentication.AppleAuthenticationButtonType.CONTINUE}
            buttonStyle={AppleAuthentication.AppleAuthenticationButtonStyle.WHITE}
            cornerRadius={8}
            style={styles.appleButton}
            onPress={apple}
          />
        )}

        <Pressable
          onPress={() => oauth("kakao")}
          disabled={busy}
          style={({ pressed }) => [
            styles.oauthButton,
            styles.oauthKakao,
            busy && styles.oauthButtonDisabled,
            pressed && { opacity: 0.85 },
          ]}
        >
          <Text style={styles.oauthKakaoText}>
            {oauthPending === "kakao" ? t("kakaoPending") : t("kakaoContinue")}
          </Text>
        </Pressable>

        <View style={styles.divider}>
          <View style={styles.dividerLine} />
          <Text style={styles.dividerText}>{t("orEmail")}</Text>
          <View style={styles.dividerLine} />
        </View>

        <TextInput
          value={email}
          onChangeText={setEmail}
          placeholder={t("emailPlaceholder")}
          placeholderTextColor="#525252"
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="email-address"
          autoComplete="email"
          style={styles.input}
        />
        <TextInput
          value={password}
          onChangeText={setPassword}
          placeholder={mode === "signup" ? t("passwordPlaceholderSignup") : t("passwordPlaceholder")}
          placeholderTextColor="#525252"
          secureTextEntry
          autoComplete={mode === "login" ? "current-password" : "new-password"}
          style={styles.input}
        />

        {error && <Text style={styles.error}>{error}</Text>}
        {info && <Text style={styles.info}>{info}</Text>}

        <Pressable
          onPress={submit}
          disabled={busy || !email || !password}
          style={({ pressed }) => [
            styles.primaryButton,
            (busy || !email || !password) && styles.primaryButtonDisabled,
            pressed && { opacity: 0.85 },
          ]}
        >
          <Text style={styles.primaryButtonText}>
            {pending ? t("loginPending") : mode === "login" ? t("loggedIn") : t("signUp")}
          </Text>
        </Pressable>

        {mode === "login" && (
          <Pressable onPress={() => router.push("/auth/forgot-password" as never)}>
            <Text style={styles.forgotText}>{t("forgotPassword")}</Text>
          </Pressable>
        )}

        <Pressable onPress={() => { setMode(mode === "login" ? "signup" : "login"); setError(null); setInfo(null); }}>
          <Text style={styles.toggleText}>
            {mode === "login" ? t("toggleToSignup") : t("toggleToLogin")}
          </Text>
        </Pressable>
      </KeyboardAwareScrollView>
    </KeyboardAvoidingView>
  );
}

// ───────────────────────── 로그인: 프로필 + 로그아웃 ─────────────────────────
type Profile = {
  username: string;
  display_name: string | null;
  avatar_url: string | null;
  follower_count: number;
  following_count: number;
  is_admin: boolean;
};

function LoggedIn() {
  const router = useRouter();
  const { session } = useSession();
  const { t } = useTranslation("mobileMe");
  const [profile, setProfile] = useState<Profile | null>(null);
  const [counts, setCounts] = useState({ tastings: 0, collection: 0 });
  const [signingOut, setSigningOut] = useState(false);
  const [pushToken, setPushToken] = useState<string | null>(null);
  const [pushEnabled, setPushEnabledState] = useState<boolean>(false);
  const [pushBusy, setPushBusy] = useState(false);

  const lastLoadRef = useRef<number>(0);
  const loadMe = useCallback(async () => {
    if (!session) return;
    const [pRes, tRes, cRes] = await Promise.all([
      supabase
        .from("profiles")
        .select("username, display_name, avatar_url, follower_count, following_count, is_admin")
        .eq("id", session.user.id)
        .maybeSingle(),
      supabase.from("tastings").select("*", { count: "exact", head: true }).eq("user_id", session.user.id),
      supabase.from("collection_items").select("*", { count: "exact", head: true }).eq("user_id", session.user.id),
    ]);
    setProfile(pRes.data);
    setCounts({ tastings: tRes.count ?? 0, collection: cRes.count ?? 0 });
    lastLoadRef.current = Date.now();
  }, [session]);

  useEffect(() => {
    if (!session) return;
    void loadMe();
    // 본인의 푸시 구독 (가장 최근 1건) — 세션 바뀔 때만
    (async () => {
      const { data: subs } = await supabase
        .from("push_subscriptions")
        .select("expo_push_token, enabled")
        .eq("user_id", session.user.id)
        .order("last_seen_at", { ascending: false })
        .limit(1);
      const sub = subs?.[0];
      if (sub) {
        setPushToken(sub.expo_push_token);
        setPushEnabledState(sub.enabled);
      }
    })();
  }, [session, loadMe]);

  // Me 탭 focus 시마다 프로필·카운트 리프레시 (웹에서 프로필 수정 후 돌아왔을 때 or
  // 다른 탭에서 노트·컬렉션 추가 후 돌아왔을 때 stale 방지)
  useFocusEffect(
    useCallback(() => {
      // 30초 내 재진입은 스킵 — 탭 전환마다 전체 리로드 방지
      if (Date.now() - lastLoadRef.current < 30_000) return;
      void loadMe();
    }, [loadMe]),
  );

  async function enablePush() {
    if (!session) return;
    setPushBusy(true);
    const res = await registerForPushNotifications(session.user.id);
    setPushBusy(false);
    if (!res.ok) {
      const msg =
        res.reason === "not_device" ? t("push.notDevice")
        : res.reason === "permission_denied" ? t("push.permissionDenied")
        : res.reason === "expo_go_limit" ? t("push.expoGoLimit")
        : res.message ?? t("push.registerFailed");
      return alert(msg);
    }
    setPushToken(res.token);
    setPushEnabledState(true);
  }

  async function togglePush() {
    if (!session || !pushToken) return;
    setPushBusy(true);
    try {
      await setPushEnabled(session.user.id, pushToken, !pushEnabled);
      setPushEnabledState(!pushEnabled);
    } catch (e) {
      alert(e instanceof Error ? e.message : t("push.genericFailed"));
    } finally {
      setPushBusy(false);
    }
  }

  async function testPush() {
    if (!pushToken) return;
    try {
      await sendTestPush(pushToken, t("push.testTitle"), t("push.testBody"));
      alert(t("push.testSent"));
    } catch (e) {
      alert(e instanceof Error ? e.message : t("push.genericFailed"));
    }
  }

  async function signOut() {
    setSigningOut(true);
    // 이 기기의 푸시 구독 비활성화 (다른 계정으로 로그인 시 이전 계정에 도달 방지)
    if (session && pushToken) {
      await supabase
        .from("push_subscriptions")
        .update({ enabled: false })
        .eq("user_id", session.user.id)
        .eq("expo_push_token", pushToken);
    }
    await supabase.auth.signOut();
    setSigningOut(false);
  }

  const initial = (profile?.display_name ?? profile?.username ?? session!.user.email ?? "?")
    .trim().charAt(0).toUpperCase();

  return (
    <ScrollView style={styles.meScroll} contentContainerStyle={styles.meContainer}>
      {/* 헤더 카드 */}
      <View style={styles.headerCard}>
        <View style={styles.avatarWrap}>
          {profile?.avatar_url ? (
            <Image source={{ uri: profile.avatar_url }} style={styles.avatarImg} />
          ) : (
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{initial}</Text>
            </View>
          )}
        </View>
        <Text style={styles.meName}>
          {profile?.display_name ?? profile?.username ?? t("fallbackDisplayName")}
        </Text>
        {profile?.username && <Text style={styles.meHandle}>@{profile.username}</Text>}
        <Text style={styles.meEmail}>{session!.user.email}</Text>

        {profile?.username && (
          <Pressable
            onPress={() => router.push(`/profile/${profile.username}`)}
            style={({ pressed }) => [styles.profileCta, pressed && { opacity: 0.7 }]}
          >
            <Text style={styles.profileCtaText}>{t("viewPublicProfile")}</Text>
            <Ionicons name="chevron-forward" size={14} color="#fbbf24" />
          </Pressable>
        )}
      </View>

      {/* Stats 2×2 */}
      <View style={styles.statsGrid}>
        <Stat
          label={t("statFollowers")}
          value={profile?.follower_count ?? 0}
          onPress={profile?.username ? () => router.push(`/profile/${profile.username}/followers`) : undefined}
        />
        <Stat
          label={t("statFollowing")}
          value={profile?.following_count ?? 0}
          onPress={profile?.username ? () => router.push(`/profile/${profile.username}/following`) : undefined}
        />
        <Stat
          label={t("statMyNotes")}
          value={counts.tastings}
          onPress={profile?.username ? () => router.push(`/profile/${profile.username}`) : undefined}
        />
        <Stat
          label={t("statCollection")}
          value={counts.collection}
          onPress={() => router.push("/(tabs)/collection" as never)}
        />
      </View>

      {/* 메뉴 리스트 */}
      <View style={styles.menuCard}>
        <MenuItem
          icon="person-outline"
          label={t("menu.editProfile")}
          onPress={() => router.push("/settings/profile-edit" as never)}
        />
        <MenuDivider />
        <MenuItem
          icon="albums-outline"
          label={t("menu.collection")}
          onPress={() => router.push("/(tabs)/collection" as never)}
        />
        <MenuDivider />
        <MenuItem
          icon="library-outline"
          label={t("menu.shelves")}
          onPress={() => router.push("/collection/shelf" as never)}
        />
        <MenuDivider />
        <MenuItem
          icon="camera-outline"
          label={t("menu.moments")}
          onPress={() => router.push("/posts?mine=1" as never)}
        />
        <MenuDivider />
        <MenuItem
          icon="sparkles-outline"
          label={t("menu.curator")}
          onPress={() => router.push("/curator" as never)}
        />
        <MenuDivider />
        <MenuItem
          icon="notifications-outline"
          label={t("menu.notifications")}
          onPress={() => router.push("/notifications")}
        />
        <MenuDivider />
        <MenuItem
          icon="settings-outline"
          label={t("menu.notificationSettings")}
          onPress={() => router.push("/notification-settings")}
        />
        <MenuDivider />
        <MenuItem
          icon="mail-outline"
          label={t("menu.feedback")}
          onPress={() => router.push("/settings/feedback" as never)}
        />
        <MenuDivider />
        <MenuItem
          icon="key-outline"
          label={t("menu.changePassword")}
          onPress={() => router.push("/settings/password" as never)}
        />
        <MenuDivider />
        <MenuItem
          icon="language-outline"
          label={t("menu.language")}
          onPress={() => router.push("/settings/language" as never)}
        />
        <MenuDivider />
        <MenuItem
          icon="logo-instagram"
          label={t("menu.instagram")}
          onPress={() => Linking.openURL("https://instagram.com/ds.whiskey")}
          accent
        />
        {profile?.is_admin && (
          <>
            <MenuDivider />
            <MenuItem
              icon="shield-checkmark-outline"
              label={t("menu.admin")}
              onPress={() => router.push("/admin" as never)}
            />
          </>
        )}
      </View>

      {/* 푸시 카드 */}
      <View style={styles.pushBox}>
        <View style={styles.pushHead}>
          <Ionicons name="phone-portrait-outline" size={16} color="#a3a3a3" />
          <Text style={styles.pushTitle}>{t("push.title")}</Text>
        </View>
        {!pushToken ? (
          <Pressable
            onPress={enablePush}
            disabled={pushBusy}
            style={({ pressed }) => [styles.pushBtn, pressed && { opacity: 0.85 }, pushBusy && { opacity: 0.5 }]}
          >
            <Text style={styles.pushBtnText}>{pushBusy ? t("push.enabling") : t("push.enableCta")}</Text>
          </Pressable>
        ) : (
          <>
            <View style={styles.pushRow}>
              <Pressable
                onPress={togglePush}
                disabled={pushBusy}
                style={({ pressed }) => [
                  styles.pushToggle,
                  pushEnabled && styles.pushToggleOn,
                  pressed && { opacity: 0.85 },
                ]}
              >
                <Text style={[styles.pushToggleText, pushEnabled && styles.pushToggleTextOn]}>
                  {pushEnabled ? "ON" : "OFF"}
                </Text>
              </Pressable>
              {__DEV__ && (
                <Pressable onPress={testPush}>
                  <Text style={styles.pushTest}>{t("push.testSend")}</Text>
                </Pressable>
              )}
            </View>
            <Text style={styles.pushHint} numberOfLines={1}>
              {pushToken.slice(0, 30)}…
            </Text>
          </>
        )}
      </View>

      <Pressable
        onPress={signOut}
        disabled={signingOut}
        style={({ pressed }) => [
          styles.signOutButton,
          pressed && { opacity: 0.7 },
        ]}
      >
        <Ionicons name="log-out-outline" size={16} color="#f43f5e" />
        <Text style={styles.signOutText}>{signingOut ? t("signingOut") : t("signOut")}</Text>
      </Pressable>

      <Pressable
        onPress={() => router.push("/settings/delete-account" as never)}
        style={({ pressed }) => [styles.deleteLink, pressed && { opacity: 0.6 }]}
      >
        <Ionicons name="trash-outline" size={13} color="#737373" />
        <Text style={styles.deleteLinkText}>{t("deleteAccount")}</Text>
      </Pressable>
    </ScrollView>
  );
}

function MenuItem({
  icon, label, onPress, accent,
}: {
  icon: React.ComponentProps<typeof Ionicons>["name"];
  label: string;
  onPress: () => void;
  accent?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.menuItem, pressed && { backgroundColor: "#1f1f1f" }]}
    >
      <Ionicons name={icon} size={18} color={accent ? "#fbbf24" : "#a3a3a3"} />
      <Text style={[styles.menuLabel, accent && { color: "#fafafa" }]}>{label}</Text>
      <Ionicons name={accent ? "open-outline" : "chevron-forward"} size={16} color="#525252" />
    </Pressable>
  );
}

function MenuDivider() {
  return <View style={styles.menuDivider} />;
}

function Stat({
  label, value, onPress,
}: {
  label: string;
  value: number;
  onPress?: () => void;
}) {
  const inner = (
    <>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={styles.statValue}>{value.toLocaleString()}</Text>
    </>
  );
  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        style={({ pressed }) => [styles.statBox, pressed && { opacity: 0.7 }]}
      >
        {inner}
      </Pressable>
    );
  }
  return <View style={styles.statBox}>{inner}</View>;
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: "#0a0a0a" },

  // 폼 (비로그인)
  formContainer: { padding: 24, paddingTop: 48, gap: 14 },
  brand: { fontSize: 28, fontWeight: "700", color: "#fbbf24", letterSpacing: -0.5 },
  formTitle: { fontSize: 22, fontWeight: "600", color: "#fafafa", marginTop: 16, marginBottom: 8 },
  input: {
    backgroundColor: "#171717",
    borderWidth: 1,
    borderColor: "#262626",
    color: "#fafafa",
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 8,
    fontSize: 15,
  },
  error: { color: "#fca5a5", fontSize: 13 },
  info: { color: "#fbbf24", fontSize: 13, lineHeight: 18 },
  primaryButton: {
    backgroundColor: "#fbbf24",
    paddingVertical: 13,
    borderRadius: 8,
    alignItems: "center",
    marginTop: 4,
  },
  primaryButtonDisabled: { opacity: 0.5 },
  primaryButtonText: { color: "#0a0a0a", fontWeight: "600", fontSize: 15 },
  toggleText: { color: "#a3a3a3", textAlign: "center", marginTop: 16, fontSize: 13 },
  forgotText: { color: "#a3a3a3", textAlign: "center", marginTop: 12, fontSize: 12, textDecorationLine: "underline" },
  oauthButton: {
    paddingVertical: 13,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  oauthButtonDisabled: { opacity: 0.5 },
  oauthGoogle: {
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#d4d4d4",
  },
  oauthGoogleText: { color: "#171717", fontWeight: "600", fontSize: 15 },
  oauthKakao: { backgroundColor: "#FEE500" },
  oauthKakaoText: { color: "#191919", fontWeight: "600", fontSize: 15 },
  appleButton: { width: "100%", height: 46 },
  divider: {
    flexDirection: "row",
    alignItems: "center",
    marginVertical: 4,
    gap: 12,
  },
  dividerLine: { flex: 1, height: 1, backgroundColor: "#262626" },
  dividerText: { color: "#737373", fontSize: 12 },

  // 로그인 상태 (Me)
  meScroll: { flex: 1, backgroundColor: "#0a0a0a" },
  meContainer: { padding: 20, paddingTop: 40, paddingBottom: 40, gap: 16, backgroundColor: "#0a0a0a" },

  // 헤더 카드
  headerCard: {
    padding: 24, borderRadius: 16,
    backgroundColor: "#111",
    borderWidth: 1, borderColor: "#262626",
    alignItems: "center",
  },
  avatarWrap: {
    width: 96, height: 96, borderRadius: 48,
    padding: 3,
    backgroundColor: "#0a0a0a",
    borderWidth: 2, borderColor: "#404040",
    alignItems: "center", justifyContent: "center",
  },
  avatar: {
    width: "100%", height: "100%", borderRadius: 44,
    backgroundColor: "#1f1f1f",
    alignItems: "center", justifyContent: "center",
  },
  avatarImg: {
    width: "100%", height: "100%", borderRadius: 44,
  },
  avatarText: { color: "#fbbf24", fontSize: 36, fontWeight: "700" },
  meName: { marginTop: 14, fontSize: 22, fontWeight: "700", color: "#fafafa" },
  meHandle: { marginTop: 2, fontSize: 13, color: "#a3a3a3" },
  meEmail: { marginTop: 6, fontSize: 11, color: "#525252" },
  profileCta: {
    marginTop: 16, flexDirection: "row", alignItems: "center", gap: 4,
    paddingHorizontal: 14, paddingVertical: 7,
    borderRadius: 999, borderWidth: 1, borderColor: "rgba(251,191,36,0.4)",
    backgroundColor: "rgba(251,191,36,0.06)",
  },
  profileCtaText: { color: "#fbbf24", fontSize: 12, fontWeight: "600" },

  // Stats 2×2
  statsGrid: {
    flexDirection: "row", flexWrap: "wrap", gap: 10,
  },
  statBox: {
    flexBasis: "48%", flexGrow: 1,
    paddingVertical: 16, paddingHorizontal: 14,
    backgroundColor: "#111",
    borderRadius: 12,
    borderWidth: 1, borderColor: "#262626",
  },
  statLabel: { fontSize: 10, color: "#737373", textTransform: "uppercase", letterSpacing: 0.8, fontWeight: "600" },
  statValue: { marginTop: 6, fontSize: 24, fontWeight: "700", color: "#fafafa" },

  // 메뉴 리스트
  menuCard: {
    borderRadius: 12,
    backgroundColor: "#111",
    borderWidth: 1, borderColor: "#262626",
    overflow: "hidden",
  },
  menuItem: {
    flexDirection: "row", alignItems: "center", gap: 12,
    paddingVertical: 14, paddingHorizontal: 16,
  },
  menuLabel: { flex: 1, color: "#fafafa", fontSize: 14 },
  menuDivider: { height: 1, backgroundColor: "#1f1f1f", marginLeft: 46 },

  // 푸시 카드
  pushBox: {
    padding: 16, borderRadius: 12,
    borderWidth: 1, borderColor: "#262626", backgroundColor: "#111",
  },
  pushHead: {
    flexDirection: "row", alignItems: "center", gap: 6,
    marginBottom: 12,
  },
  pushTitle: { color: "#a3a3a3", fontSize: 11, textTransform: "uppercase", letterSpacing: 0.8, fontWeight: "600" },
  pushBtn: { backgroundColor: "#fbbf24", paddingVertical: 11, borderRadius: 8, alignItems: "center" },
  pushBtnText: { color: "#0a0a0a", fontWeight: "700", fontSize: 13 },
  pushRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  pushToggle: {
    paddingHorizontal: 14, paddingVertical: 6,
    borderRadius: 6, borderWidth: 1, borderColor: "#404040",
  },
  pushToggleOn: { borderColor: "#fbbf24", backgroundColor: "rgba(251, 191, 36, 0.15)" },
  pushToggleText: { color: "#a3a3a3", fontSize: 12, fontWeight: "600" },
  pushToggleTextOn: { color: "#fde68a" },
  pushTest: { color: "#fbbf24", fontSize: 12 },
  pushHint: { color: "#525252", fontSize: 10, marginTop: 8 },

  // 로그아웃
  signOutButton: {
    marginTop: 4,
    flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6,
    paddingVertical: 13, borderRadius: 10,
    borderWidth: 1, borderColor: "rgba(244,63,94,0.25)",
    backgroundColor: "rgba(244,63,94,0.04)",
  },
  signOutText: { color: "#f43f5e", fontSize: 14, fontWeight: "600" },

  // 계정 삭제 (subtle danger link)
  deleteLink: {
    marginTop: 16,
    alignSelf: "center",
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  deleteLinkText: { color: "#737373", fontSize: 12 },
});
