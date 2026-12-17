import { useState } from "react";
import {
  View, Text, TextInput, Pressable, ScrollView, StyleSheet, Alert,
} from "react-native";
import { useRouter } from "expo-router";
import { supabase } from "@/lib/supabase";
import { useSession } from "@/lib/auth-context";
import { useTranslation } from "@/lib/i18n-context";

const API_BASE = process.env.EXPO_PUBLIC_API_BASE ?? "https://dswhiskey.com";

export default function DeleteAccountScreen() {
  const router = useRouter();
  const { session } = useSession();
  const { t } = useTranslation("mobileSettings.deleteAccount");
  const [confirm, setConfirm] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const confirmWord = t("confirmWord");
  const canSubmit = confirm.trim() === confirmWord && !!session;

  async function submit() {
    if (!canSubmit || !session) return;
    setError(null);
    setPending(true);
    try {
      const res = await fetch(`${API_BASE}/api/account/delete`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${session.access_token}`,
        },
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body?.error ?? t("failed"));
      }
      // 서버가 auth user를 지웠으므로 클라이언트 세션도 클리어
      await supabase.auth.signOut();
      Alert.alert(t("doneTitle"), t("doneBody"), [
        { text: t("doneConfirm"), onPress: () => router.replace("/(tabs)") },
      ]);
    } catch (e) {
      setError(e instanceof Error ? e.message : t("unknownError"));
    } finally {
      setPending(false);
    }
  }

  return (
    <ScrollView style={styles.scroll} contentContainerStyle={styles.container}>
      <Text style={styles.title}>{t("title")}</Text>
      <Text style={styles.sub}>
        {t("desc")}
      </Text>

      <View style={styles.dangerCard}>
        <Text style={styles.cardHead}>{t("deletedHead")}</Text>
        <Bullet>{t("deleted1")}</Bullet>
        <Bullet>{t("deleted2")}</Bullet>
        <Bullet>{t("deleted3")}</Bullet>
        <Bullet>{t("deleted4")}</Bullet>
        <Bullet>{t("deleted5")}</Bullet>
        <Bullet>{t("deleted6")}</Bullet>
        <Bullet>{t("deleted7")}</Bullet>
      </View>

      <View style={styles.neutralCard}>
        <Text style={styles.cardHeadNeutral}>{t("retainedHead")}</Text>
        <Bullet color="#a3a3a3">
          {t("retained1")}
        </Bullet>
        <Bullet color="#a3a3a3">
          {t("retained2")}
        </Bullet>
      </View>

      <Text style={styles.label}>
        {t("confirmBefore")}<Text style={styles.labelStrong}>{confirmWord}</Text>{t("confirmAfter")}
      </Text>
      <TextInput
        value={confirm}
        onChangeText={setConfirm}
        placeholder={t("confirmPlaceholder")}
        placeholderTextColor="#525252"
        autoCapitalize="none"
        autoCorrect={false}
        style={styles.input}
      />

      {error && <Text style={styles.errorText}>{error}</Text>}

      <Pressable
        onPress={submit}
        disabled={!canSubmit || pending}
        style={({ pressed }) => [
          styles.dangerBtn,
          (!canSubmit || pending) && styles.dangerBtnDisabled,
          pressed && { opacity: 0.85 },
        ]}
      >
        <Text style={styles.dangerBtnText}>
          {pending ? t("submitting") : t("submit")}
        </Text>
      </Pressable>
    </ScrollView>
  );
}

function Bullet({ children, color = "#e5e5e5" }: { children: React.ReactNode; color?: string }) {
  return (
    <View style={styles.bulletRow}>
      <Text style={[styles.bulletDot, { color }]}>·</Text>
      <Text style={[styles.bulletText, { color }]}>{children}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: "#0a0a0a" },
  container: { padding: 20, paddingBottom: 60, gap: 14 },
  title: { fontSize: 24, fontWeight: "700", color: "#fafafa" },
  sub: { fontSize: 13, color: "#a3a3a3", lineHeight: 20 },
  dangerCard: {
    marginTop: 8,
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "rgba(244,63,94,0.35)",
    backgroundColor: "rgba(244,63,94,0.06)",
    gap: 6,
  },
  neutralCard: {
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#262626",
    backgroundColor: "#111",
    gap: 6,
  },
  cardHead: {
    fontSize: 13,
    fontWeight: "700",
    color: "#fda4af",
    marginBottom: 4,
  },
  cardHeadNeutral: {
    fontSize: 13,
    fontWeight: "700",
    color: "#fafafa",
    marginBottom: 4,
  },
  bulletRow: { flexDirection: "row", gap: 6 },
  bulletDot: { fontSize: 13, lineHeight: 20 },
  bulletText: { flex: 1, fontSize: 13, lineHeight: 20 },
  label: { marginTop: 8, fontSize: 12, color: "#a3a3a3", lineHeight: 18 },
  labelStrong: { color: "#fda4af", fontWeight: "700" },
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
  errorText: {
    color: "#fca5a5",
    fontSize: 12,
    padding: 8,
    backgroundColor: "rgba(244,63,94,0.08)",
    borderRadius: 6,
  },
  dangerBtn: {
    marginTop: 4,
    paddingVertical: 13,
    borderRadius: 10,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "rgba(244,63,94,0.6)",
    backgroundColor: "rgba(244,63,94,0.12)",
  },
  dangerBtnDisabled: { opacity: 0.4 },
  dangerBtnText: { color: "#fecdd3", fontSize: 14, fontWeight: "700" },
});
