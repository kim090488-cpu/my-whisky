import { useState } from "react";
import {
  View, Text, TextInput, Pressable, StyleSheet, Platform, Alert,
  KeyboardAvoidingView,
} from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-aware-scroll-view";
import { useRouter, Stack } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { supabase } from "@/lib/supabase";
import { useSession } from "@/lib/auth-context";
import { useTranslation } from "@/lib/i18n-context";

export default function ChangePasswordScreen() {
  const router = useRouter();
  const { session } = useSession();
  const { t } = useTranslation("mobileSettings.password");
  const [password, setPassword] = useState("");
  const [password2, setPassword2] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    setError(null);
    if (!password || !password2) { setError(t("bothRequired")); return; }
    if (password !== password2) { setError(t("mismatch")); return; }
    if (password.length < 8) { setError(t("tooShort")); return; }

    setPending(true);
    const { error: updErr } = await supabase.auth.updateUser({ password });
    setPending(false);

    if (updErr) {
      const m = updErr.message.toLowerCase();
      if (m.includes("new password should be different") || m.includes("same_password")) {
        setError(t("samePassword"));
      } else if (m.includes("password should be at least")) {
        setError(t("tooShort"));
      } else if (m.includes("password is known to be weak") || m.includes("pwned")) {
        setError(t("weakPassword"));
      } else {
        setError(updErr.message);
      }
      return;
    }
    Alert.alert(
      t("doneTitle"),
      t("doneBody"),
      [{ text: t("doneConfirm"), onPress: () => router.back() }],
    );
  }

  if (!session) {
    return (
      <View style={styles.center}>
        <Text style={styles.muted}>{t("loginRequired")}</Text>
      </View>
    );
  }

  const canSubmit = !!password && !!password2 && !pending;

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: "#0a0a0a" }}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <Stack.Screen options={{ title: t("title") }} />
      <KeyboardAwareScrollView
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
        enableOnAndroid
        extraScrollHeight={80}
      >
        <View style={styles.introCard}>
          <Ionicons name="key-outline" size={16} color="#fbbf24" />
          <Text style={styles.introText}>
            {t("intro")}
          </Text>
        </View>

        <View style={{ gap: 6 }}>
          <Text style={styles.label}>{t("newLabel")}</Text>
          <TextInput
            value={password}
            onChangeText={setPassword}
            placeholder={t("newPlaceholder")}
            placeholderTextColor="#525252"
            secureTextEntry
            autoComplete="new-password"
            style={styles.input}
          />
        </View>

        <View style={{ gap: 6 }}>
          <Text style={styles.label}>{t("confirmLabel")}</Text>
          <TextInput
            value={password2}
            onChangeText={setPassword2}
            placeholder={t("confirmPlaceholder")}
            placeholderTextColor="#525252"
            secureTextEntry
            autoComplete="new-password"
            style={styles.input}
          />
        </View>

        {error && <Text style={styles.error}>{error}</Text>}

        <Pressable
          onPress={submit}
          disabled={!canSubmit}
          style={({ pressed }) => [
            styles.submit,
            !canSubmit && { opacity: 0.5 },
            pressed && { opacity: 0.85 },
          ]}
        >
          <Text style={styles.submitText}>{pending ? t("submitting") : t("submit")}</Text>
        </Pressable>

        <Pressable onPress={() => router.back()} disabled={pending}>
          <Text style={styles.cancel}>{t("cancel")}</Text>
        </Pressable>
      </KeyboardAwareScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1, alignItems: "center", justifyContent: "center",
    backgroundColor: "#0a0a0a", padding: 24,
  },
  muted: { color: "#737373", textAlign: "center" },

  container: { padding: 16, gap: 16, paddingBottom: 40 },

  introCard: {
    flexDirection: "row",
    gap: 8,
    padding: 12,
    borderRadius: 10,
    backgroundColor: "rgba(251,191,36,0.06)",
    borderWidth: 1,
    borderColor: "rgba(251,191,36,0.25)",
  },
  introText: {
    flex: 1,
    color: "#d4d4d4",
    fontSize: 12,
    lineHeight: 18,
  },

  label: {
    color: "#a3a3a3",
    fontSize: 11,
    textTransform: "uppercase",
    letterSpacing: 0.5,
    fontWeight: "600",
  },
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

  error: {
    color: "#fca5a5",
    fontSize: 12,
    padding: 10,
    borderRadius: 6,
    backgroundColor: "rgba(244,63,94,0.08)",
  },

  submit: {
    backgroundColor: "#fbbf24",
    paddingVertical: 13,
    borderRadius: 8,
    alignItems: "center",
    marginTop: 4,
  },
  submitText: { color: "#0a0a0a", fontWeight: "700", fontSize: 15 },
  cancel: { color: "#737373", textAlign: "center", padding: 12 },
});
