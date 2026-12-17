import { useEffect, useState } from "react";
import {
  View, Text, TextInput, Pressable, StyleSheet, ScrollView, Alert,
  KeyboardAvoidingView, Platform, Switch, ActivityIndicator,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter, useLocalSearchParams, Stack } from "expo-router";
import { useSession } from "@/lib/auth-context";
import { supabase } from "@/lib/supabase";
import { SHELF_THEMES, SHELF_THEME_LIST } from "@/lib/shelves/theme";
import { useTranslation } from "@/lib/i18n-context";
import type { ShelfTheme } from "@/types/database";

export default function EditShelfScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { session } = useSession();
  const { t } = useTranslation("mobileCollection.shelfEdit");

  const [loading, setLoading] = useState(true);
  const [name, setName] = useState("");
  const [theme, setTheme] = useState<ShelfTheme>("wood");
  const [isPublic, setIsPublic] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    (async () => {
      if (!session || !id) return;
      const { data: shelf } = await supabase
        .from("collection_shelves")
        .select("id, name, theme, is_public, user_id")
        .eq("id", id)
        .maybeSingle();
      if (!shelf || shelf.user_id !== session.user.id) {
        setNotFound(true);
        setLoading(false);
        return;
      }
      setName(shelf.name);
      setTheme(shelf.theme as ShelfTheme);
      setIsPublic(!!shelf.is_public);
      setLoading(false);
    })();
  }, [session, id]);

  async function save() {
    if (!session || !id) return;
    const trimmed = name.trim().slice(0, 40);
    if (trimmed.length === 0) {
      Alert.alert(t("alertNameRequired"));
      return;
    }
    setSaving(true);
    const { error } = await supabase
      .from("collection_shelves")
      .update({ name: trimmed, theme, is_public: isPublic })
      .eq("id", id)
      .eq("user_id", session.user.id);
    setSaving(false);
    if (error) {
      Alert.alert(t("alertSaveFail"), error.message);
      return;
    }
    router.back();
  }

  function confirmDelete() {
    Alert.alert(
      t("alertDeleteTitle"),
      t("alertDeleteMsg"),
      [
        { text: t("alertDeleteCancel"), style: "cancel" },
        { text: t("alertDeleteConfirm"), style: "destructive", onPress: doDelete },
      ],
    );
  }

  async function doDelete() {
    if (!session || !id) return;
    setDeleting(true);
    const { error } = await supabase
      .from("collection_shelves")
      .delete()
      .eq("id", id)
      .eq("user_id", session.user.id);
    setDeleting(false);
    if (error) {
      Alert.alert(t("alertDeleteFail"), error.message);
      return;
    }
    router.replace("/collection/shelf" as never);
  }

  if (loading) {
    return (
      <View style={styles.center}>
        <Stack.Screen options={{ title: t("title") }} />
        <ActivityIndicator color="#fbbf24" />
      </View>
    );
  }
  if (notFound) {
    return (
      <View style={styles.center}>
        <Stack.Screen options={{ title: "" }} />
        <Text style={styles.muted}>{t("notFound")}</Text>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: "#0a0a0a" }}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <Stack.Screen options={{ title: t("title") }} />
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.field}>
          <Text style={styles.label}>{t("nameLabel")}</Text>
          <TextInput
            value={name}
            onChangeText={setName}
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
            {saving ? t("saving") : t("save")}
          </Text>
        </Pressable>

        <View style={styles.dangerBox}>
          <Text style={styles.dangerHint}>
            {t("deleteHint")}
          </Text>
          <Pressable
            onPress={confirmDelete}
            disabled={deleting}
            style={({ pressed }) => [
              styles.dangerBtn,
              deleting && { opacity: 0.5 },
              pressed && { opacity: 0.85 },
            ]}
          >
            <Text style={styles.dangerBtnText}>
              {deleting ? t("deleting") : t("deleteShelf")}
            </Text>
          </Pressable>
        </View>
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
      </LinearGradient>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: { padding: 20, paddingBottom: 48, gap: 20 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: "#0a0a0a" },
  muted: { color: "#737373", fontSize: 14 },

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

  themeGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  themeCard: { width: "48%", borderRadius: 12, overflow: "hidden" },
  themeInner: {
    borderRadius: 12,
    padding: 16,
    alignItems: "center",
    gap: 4,
    minHeight: 92,
    justifyContent: "center",
  },
  themeEmoji: { fontSize: 24 },
  themeLabel: { color: "#fafafa", fontSize: 13, fontWeight: "600" },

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
  },
  primaryBtnText: { color: "#0a0a0a", fontSize: 15, fontWeight: "700" },

  dangerBox: {
    marginTop: 12,
    paddingTop: 20,
    borderTopWidth: 1, borderTopColor: "#262626",
    gap: 10,
  },
  dangerHint: { color: "#737373", fontSize: 11 },
  dangerBtn: {
    borderWidth: 1, borderColor: "rgba(244,63,94,0.4)",
    backgroundColor: "rgba(244,63,94,0.08)",
    paddingVertical: 12, borderRadius: 8, alignItems: "center",
  },
  dangerBtnText: { color: "#f43f5e", fontSize: 13, fontWeight: "600" },
});
