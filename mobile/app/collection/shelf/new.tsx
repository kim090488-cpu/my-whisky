import { useState } from "react";
import {
  View, Text, TextInput, Pressable, StyleSheet, ScrollView, Alert,
  KeyboardAvoidingView, Platform, Switch,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter, Stack } from "expo-router";
import { useSession } from "@/lib/auth-context";
import { supabase } from "@/lib/supabase";
import { SHELF_THEMES, SHELF_THEME_LIST } from "@/lib/shelves/theme";
import { useTranslation } from "@/lib/i18n-context";
import type { ShelfTheme } from "@/types/database";

export default function NewShelfScreen() {
  const router = useRouter();
  const { session } = useSession();
  const { t } = useTranslation("mobileCollection.shelfNew");
  const [name, setName] = useState("");
  const [theme, setTheme] = useState<ShelfTheme>("wood");
  const [isPublic, setIsPublic] = useState(true);
  const [saving, setSaving] = useState(false);

  async function save() {
    const trimmed = name.trim().slice(0, 40);
    if (!session) return;
    if (trimmed.length === 0) {
      Alert.alert(t("alertNameRequired"));
      return;
    }
    setSaving(true);
    const { data, error } = await supabase
      .from("collection_shelves")
      .insert({ user_id: session.user.id, name: trimmed, theme, is_public: isPublic })
      .select("id")
      .single();
    setSaving(false);
    if (error || !data) {
      Alert.alert(t("alertSaveFail"), error?.message ?? t("alertSaveFailFallback"));
      return;
    }
    router.replace(`/collection/shelf/${data.id}` as never);
  }

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: "#0a0a0a" }}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <Stack.Screen options={{ title: t("title") }} />
      <ScrollView contentContainerStyle={styles.container}>
        <Text style={styles.title}>{t("heading")}</Text>

        <View style={styles.field}>
          <Text style={styles.label}>{t("nameLabel")}</Text>
          <TextInput
            value={name}
            onChangeText={setName}
            placeholder={t("namePlaceholder")}
            placeholderTextColor="#525252"
            maxLength={40}
            style={styles.input}
          />
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>{t("themeLabel")}</Text>
          <View style={styles.themeGrid}>
            {SHELF_THEME_LIST.map((t) => (
              <ThemeOption
                key={t}
                theme={t}
                selected={theme === t}
                onPress={() => setTheme(t)}
              />
            ))}
          </View>
        </View>

        <View style={styles.toggleCard}>
          <View style={{ flex: 1 }}>
            <Text style={styles.toggleLabel}>{t("publicLabel")}</Text>
            <Text style={styles.toggleHint}>
              {t("publicHint")}
            </Text>
          </View>
          <Switch
            value={isPublic}
            onValueChange={setIsPublic}
            trackColor={{ false: "#404040", true: "rgba(251,191,36,0.4)" }}
            thumbColor={isPublic ? "#fbbf24" : "#a3a3a3"}
          />
        </View>

        <Pressable
          onPress={save}
          disabled={saving || name.trim().length === 0}
          style={({ pressed }) => [
            styles.primaryBtn,
            (saving || name.trim().length === 0) && { opacity: 0.5 },
            pressed && { opacity: 0.85 },
          ]}
        >
          <Text style={styles.primaryBtnText}>
            {saving ? t("saving") : t("create")}
          </Text>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function ThemeOption({
  theme,
  selected,
  onPress,
}: {
  theme: ShelfTheme;
  selected: boolean;
  onPress: () => void;
}) {
  const spec = SHELF_THEMES[theme];
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.themeCard, pressed && { opacity: 0.85 }]}
    >
      <LinearGradient
        colors={spec.containerGradient}
        style={[
          styles.themeInner,
          {
            borderColor: selected ? "#fbbf24" : spec.containerBorder,
            borderWidth: selected ? 2 : 1,
          },
        ]}
      >
        <Text style={styles.themeEmoji}>{spec.emoji}</Text>
        <Text style={styles.themeLabel}>{spec.label}</Text>
        <Text style={styles.themeDesc}>{spec.description}</Text>
      </LinearGradient>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: { padding: 20, paddingBottom: 48, gap: 20 },
  title: { fontSize: 22, fontWeight: "700", color: "#fafafa", letterSpacing: -0.3 },

  field: { gap: 8 },
  label: { color: "#a3a3a3", fontSize: 12, fontWeight: "600" },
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

  themeGrid: {
    flexDirection: "row", flexWrap: "wrap", gap: 10,
  },
  themeCard: {
    width: "48%",
    borderRadius: 12,
    overflow: "hidden",
  },
  themeInner: {
    borderRadius: 12,
    padding: 16,
    alignItems: "center",
    gap: 4,
    minHeight: 110,
    justifyContent: "center",
  },
  themeEmoji: { fontSize: 26 },
  themeLabel: { color: "#fafafa", fontSize: 14, fontWeight: "600" },
  themeDesc: { color: "#a3a3a3", fontSize: 10, textAlign: "center", lineHeight: 14 },

  toggleCard: {
    flexDirection: "row", alignItems: "center", gap: 12,
    padding: 14,
    backgroundColor: "#111",
    borderRadius: 10,
    borderWidth: 1, borderColor: "#262626",
  },
  toggleLabel: { color: "#fafafa", fontSize: 14, fontWeight: "500" },
  toggleHint: { color: "#737373", fontSize: 11, marginTop: 2 },

  primaryBtn: {
    backgroundColor: "#fbbf24",
    paddingVertical: 14,
    borderRadius: 10,
    alignItems: "center",
    marginTop: 8,
  },
  primaryBtnText: { color: "#0a0a0a", fontSize: 15, fontWeight: "700" },
});
