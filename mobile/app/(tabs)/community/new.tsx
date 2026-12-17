import { useEffect, useState } from "react";
import {
  View, Text, TextInput, Pressable, StyleSheet, KeyboardAvoidingView, Platform, Alert, ActivityIndicator,
} from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-aware-scroll-view";
import { useLocalSearchParams, useRouter, Stack } from "expo-router";
import { useSession } from "@/lib/auth-context";
import { supabase } from "@/lib/supabase";
import { useTranslation } from "@/lib/i18n-context";

const CATEGORY_VALUES = ["question", "recommendation", "tip", "free"] as const;
type Category = (typeof CATEGORY_VALUES)[number];

export default function CommunityNew() {
  const { edit: editId } = useLocalSearchParams<{ edit?: string }>();
  const isEdit = !!editId;
  const router = useRouter();
  const { session } = useSession();
  const { t } = useTranslation("mobileCommunityNew");
  const { t: tCat } = useTranslation("community.category");
  const CATEGORIES = CATEGORY_VALUES.map((v) => ({ v, label: tCat(v) }));

  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [category, setCategory] = useState<Category>("free");
  const [loading, setLoading] = useState(isEdit);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!editId || !session) return;
    (async () => {
      const { data } = await supabase
        .from("community_posts")
        .select("id, user_id, category, title, body")
        .eq("id", editId)
        .maybeSingle();
      const p = data as unknown as { id: string; user_id: string; category: Category; title: string; body: string } | null;
      if (!p || p.user_id !== session.user.id) {
        Alert.alert(t("accessDeniedTitle"), t("accessDeniedBody"));
        router.back();
        return;
      }
      setCategory(p.category);
      setTitle(p.title);
      setBody(p.body);
      setLoading(false);
    })();
  }, [editId, session, router]);

  async function submit() {
    if (!session || saving) return;
    setError(null);
    const ttl = title.trim();
    const b = body.trim();
    if (ttl.length < 1) { setError(t("errorTitleRequired")); return; }
    if (ttl.length > 200) { setError(t("errorTitleMax")); return; }
    if (b.length < 1) { setError(t("errorBodyRequired")); return; }
    if (b.length > 10000) { setError(t("errorBodyMax")); return; }

    setSaving(true);
    if (isEdit && editId) {
      const { error: updateError } = await supabase
        .from("community_posts")
        .update({ category, title: ttl, body: b } as never)
        .eq("id", editId)
        .eq("user_id", session.user.id);
      setSaving(false);
      if (updateError) { setError(updateError.message); return; }
      router.replace(`/community/${editId}` as never);
      return;
    }

    const { data, error: insertError } = await supabase
      .from("community_posts")
      .insert({ user_id: session.user.id, category, title: ttl, body: b } as never)
      .select("id")
      .single();
    setSaving(false);
    if (insertError) { setError(insertError.message); return; }
    const newId = (data as unknown as { id: string } | null)?.id;
    if (newId) router.replace(`/community/${newId}` as never);
    else router.replace("/community" as never);
  }

  if (!session) {
    return <View style={styles.center}><Text style={styles.muted}>{t("loginRequired")}</Text></View>;
  }
  if (loading) return <View style={styles.center}><ActivityIndicator color="#fbbf24" /></View>;

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: "#0a0a0a" }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <Stack.Screen options={{ title: isEdit ? t("stackTitleEdit") : t("stackTitleNew") }} />
      <KeyboardAwareScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled" enableOnAndroid extraScrollHeight={80}>
        <Text style={styles.lead}>{t("lead")}</Text>

        <View style={{ gap: 6 }}>
          <Text style={styles.label}>{t("labelCategory")}</Text>
          <View style={styles.catRow}>
            {CATEGORIES.map((c) => (
              <Pressable
                key={c.v}
                onPress={() => setCategory(c.v)}
                style={({ pressed }) => [styles.catPill, category === c.v && styles.catPillActive, pressed && { opacity: 0.7 }]}
              >
                <Text style={[styles.catText, category === c.v && styles.catTextActive]}>{c.label}</Text>
              </Pressable>
            ))}
          </View>
        </View>

        <View style={{ gap: 6 }}>
          <Text style={styles.label}>{t("labelTitle")}</Text>
          <TextInput
            value={title}
            onChangeText={setTitle}
            maxLength={200}
            placeholder={t("titlePlaceholder")}
            placeholderTextColor="#525252"
            style={styles.input}
          />
        </View>

        <View style={{ gap: 6 }}>
          <Text style={styles.label}>{t("labelBody", { count: body.length })}</Text>
          <TextInput
            value={body}
            onChangeText={setBody}
            multiline
            maxLength={10000}
            placeholder={t("bodyPlaceholder")}
            placeholderTextColor="#525252"
            style={[styles.input, styles.textareaTall]}
          />
        </View>

        {error && <Text style={styles.error}>{error}</Text>}

        <Pressable
          onPress={submit}
          disabled={saving || !title.trim() || !body.trim()}
          style={({ pressed }) => [
            styles.submitBtn,
            (saving || !title.trim() || !body.trim()) && { opacity: 0.5 },
            pressed && { opacity: 0.85 },
          ]}
        >
          <Text style={styles.submitText}>{saving ? t("submitPending") : isEdit ? t("submitEdit") : t("submitCreate")}</Text>
        </Pressable>

        <Pressable onPress={() => router.back()}>
          <Text style={styles.cancelText}>{t("cancel")}</Text>
        </Pressable>
      </KeyboardAwareScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: "#0a0a0a", padding: 24 },
  muted: { color: "#737373", textAlign: "center" },
  container: { padding: 16, gap: 14, paddingBottom: 40 },
  lead: { color: "#a3a3a3", fontSize: 12, lineHeight: 18 },
  label: { color: "#a3a3a3", fontSize: 11, textTransform: "uppercase", letterSpacing: 0.5 },
  input: {
    backgroundColor: "#171717",
    borderWidth: 1, borderColor: "#262626",
    color: "#fafafa",
    paddingHorizontal: 12, paddingVertical: 10,
    borderRadius: 8, fontSize: 14,
  },
  textareaTall: { minHeight: 200, textAlignVertical: "top" },
  catRow: { flexDirection: "row", gap: 6, flexWrap: "wrap" },
  catPill: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 16, borderWidth: 1, borderColor: "#262626", backgroundColor: "#171717" },
  catPillActive: { borderColor: "#fbbf24", backgroundColor: "rgba(251, 191, 36, 0.1)" },
  catText: { color: "#a3a3a3", fontSize: 12 },
  catTextActive: { color: "#fbbf24", fontWeight: "600" },
  error: { color: "#fca5a5", fontSize: 12 },
  submitBtn: {
    backgroundColor: "#fbbf24",
    paddingVertical: 13, borderRadius: 8, alignItems: "center", marginTop: 8,
  },
  submitText: { color: "#0a0a0a", fontWeight: "700", fontSize: 15 },
  cancelText: { color: "#737373", textAlign: "center", padding: 12 },
});
