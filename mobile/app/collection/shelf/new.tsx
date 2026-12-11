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
import type { ShelfTheme } from "@/types/database";

export default function NewShelfScreen() {
  const router = useRouter();
  const { session } = useSession();
  const [name, setName] = useState("");
  const [theme, setTheme] = useState<ShelfTheme>("wood");
  const [isPublic, setIsPublic] = useState(true);
  const [saving, setSaving] = useState(false);

  async function save() {
    const trimmed = name.trim().slice(0, 40);
    if (!session) return;
    if (trimmed.length === 0) {
      Alert.alert("이름을 입력해주세요");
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
      Alert.alert("저장 실패", error?.message ?? "다시 시도해주세요");
      return;
    }
    router.replace(`/collection/shelf/${data.id}` as never);
  }

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: "#0a0a0a" }}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <Stack.Screen options={{ title: "새 선반" }} />
      <ScrollView contentContainerStyle={styles.container}>
        <Text style={styles.title}>새 선반 만들기</Text>

        <View style={styles.field}>
          <Text style={styles.label}>선반 이름</Text>
          <TextInput
            value={name}
            onChangeText={setName}
            placeholder="예: 홈바 · 위시리스트 · 숙성중"
            placeholderTextColor="#525252"
            maxLength={40}
            style={styles.input}
          />
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>테마</Text>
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
            <Text style={styles.toggleLabel}>공개 선반</Text>
            <Text style={styles.toggleHint}>
              다른 유저가 내 프로필에서 볼 수 있어요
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
            {saving ? "저장 중…" : "선반 만들기"}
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
