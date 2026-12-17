import { useState } from "react";
import {
  View, Text, TextInput, Pressable, StyleSheet, Alert, Platform,
  KeyboardAvoidingView,
} from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-aware-scroll-view";
import { useRouter, Stack } from "expo-router";
import Constants from "expo-constants";
import { Ionicons } from "@expo/vector-icons";
import { supabase } from "@/lib/supabase";
import { useSession } from "@/lib/auth-context";
import { useTranslation } from "@/lib/i18n-context";

type Category = "bug" | "suggestion" | "question" | "other";

export default function FeedbackScreen() {
  const router = useRouter();
  const { session } = useSession();
  const { t } = useTranslation("mobileSettings.feedback");
  const [category, setCategory] = useState<Category>("suggestion");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const categories: { key: Category; labelKey: string; icon: keyof typeof Ionicons.glyphMap }[] = [
    { key: "bug",        labelKey: "categoryBug",        icon: "bug-outline" },
    { key: "suggestion", labelKey: "categorySuggestion", icon: "bulb-outline" },
    { key: "question",   labelKey: "categoryQuestion",   icon: "help-circle-outline" },
    { key: "other",      labelKey: "categoryOther",      icon: "chatbubble-outline" },
  ];

  async function submit() {
    if (!session || pending) return;
    setError(null);

    const s = subject.trim();
    const b = body.trim();
    if (!s) { setError(t("subjectMissing")); return; }
    if (!b) { setError(t("bodyMissing")); return; }
    if (s.length > 200) { setError(t("subjectTooLong")); return; }
    if (b.length > 5000) { setError(t("bodyTooLong")); return; }

    setPending(true);
    const { error: insErr } = await supabase
      .from("feedback")
      .insert({
        user_id: session.user.id,
        category,
        subject: s,
        body: b,
        app_version: Constants.expoConfig?.version ?? null,
        platform: Platform.OS,
      } as never);
    setPending(false);

    if (insErr) {
      setError(insErr.message);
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

  const canSubmit = !!subject.trim() && !!body.trim() && !pending;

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
          <Ionicons name="mail-outline" size={16} color="#fbbf24" />
          <Text style={styles.introText}>
            {t("intro")}
          </Text>
        </View>

        <View style={{ gap: 6 }}>
          <Text style={styles.label}>{t("categoryLabel")}</Text>
          <View style={styles.pillWrap}>
            {categories.map((c) => (
              <Pressable
                key={c.key}
                onPress={() => setCategory(c.key)}
                style={({ pressed }) => [
                  styles.pill,
                  category === c.key && styles.pillActive,
                  pressed && { opacity: 0.7 },
                ]}
              >
                <Ionicons
                  name={c.icon}
                  size={13}
                  color={category === c.key ? "#fbbf24" : "#a3a3a3"}
                />
                <Text style={[styles.pillText, category === c.key && styles.pillTextActive]}>
                  {t(c.labelKey)}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>

        <View style={{ gap: 6 }}>
          <Text style={styles.label}>{t("subjectLabel")}</Text>
          <TextInput
            value={subject}
            onChangeText={setSubject}
            maxLength={200}
            placeholder={t("subjectPlaceholder")}
            placeholderTextColor="#525252"
            style={styles.input}
          />
          <Text style={styles.counter}>{subject.length}/200</Text>
        </View>

        <View style={{ gap: 6 }}>
          <Text style={styles.label}>{t("bodyLabel")}</Text>
          <TextInput
            value={body}
            onChangeText={setBody}
            maxLength={5000}
            placeholder={t("bodyPlaceholder")}
            placeholderTextColor="#525252"
            multiline
            numberOfLines={8}
            style={[styles.input, styles.textarea]}
          />
          <Text style={styles.counter}>{body.length}/5000</Text>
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

        <Text style={styles.footNote}>
          {t("footerNote")}
        </Text>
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
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 8,
    fontSize: 14,
  },
  textarea: { minHeight: 160, textAlignVertical: "top", paddingTop: 12 },
  counter: { alignSelf: "flex-end", fontSize: 10, color: "#525252" },

  pillWrap: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  pill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#262626",
    backgroundColor: "#171717",
  },
  pillActive: { borderColor: "#fbbf24", backgroundColor: "rgba(251,191,36,0.1)" },
  pillText: { color: "#a3a3a3", fontSize: 12 },
  pillTextActive: { color: "#fbbf24", fontWeight: "600" },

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

  footNote: {
    color: "#525252",
    fontSize: 11,
    lineHeight: 16,
    textAlign: "center",
  },
});
