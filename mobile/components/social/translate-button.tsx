import { useState, useCallback } from "react";
import { Pressable, Text, View, StyleSheet, ActivityIndicator } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTranslation } from "@/lib/i18n-context";
import { supabase } from "@/lib/supabase";

const API_BASE = process.env.EXPO_PUBLIC_API_BASE ?? "https://dswhiskey.com";

type EntityType = "tasting" | "community_post" | "moment" | "comment";
type TargetLang = "en" | "ja";

type Props = {
  entityType: EntityType;
  entityId: string;
  field: string;
  text: string;
  targetLang?: TargetLang;
  // 상위 컨테이너와 간격을 맞추고 싶으면 넘겨준다
  style?: object;
};

type State =
  | { kind: "idle" }
  | { kind: "pending" }
  | { kind: "ok"; translated: string }
  | { kind: "error"; message: string };

export function TranslateButton({
  entityType,
  entityId,
  field,
  text,
  targetLang,
  style,
}: Props) {
  const { t, locale } = useTranslation("translate");
  const effectiveTarget: TargetLang =
    targetLang ?? (locale === "ja" ? "ja" : "en");
  const [state, setState] = useState<State>({ kind: "idle" });
  const [showTranslated, setShowTranslated] = useState(false);

  const onPress = useCallback(async () => {
    if (state.kind === "pending") return;
    if (state.kind === "ok") {
      setShowTranslated((v) => !v);
      return;
    }
    setState({ kind: "pending" });
    try {
      const { data: sessionRes } = await supabase.auth.getSession();
      const token = sessionRes.session?.access_token;
      const res = await fetch(`${API_BASE}/api/translate`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          entityType,
          entityId,
          field,
          text,
          targetLang: effectiveTarget,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        translated?: string;
        error?: string;
      };
      if (!res.ok) {
        const message =
          data.error === "user_hourly_limit" || data.error === "user_daily_limit"
            ? t("limitUser")
            : data.error === "global_daily_limit"
            ? t("limitGlobal")
            : t("error");
        setState({ kind: "error", message });
        return;
      }
      const translated = data.translated ?? "";
      if (!translated) {
        setState({ kind: "error", message: t("error") });
        return;
      }
      setState({ kind: "ok", translated });
      setShowTranslated(true);
    } catch {
      setState({ kind: "error", message: t("error") });
    }
  }, [entityType, entityId, field, text, effectiveTarget, state, t]);

  const label =
    state.kind === "pending"
      ? t("pending")
      : state.kind === "ok" && showTranslated
      ? t("showOriginal")
      : t("action");

  return (
    <View style={[styles.wrap, style]}>
      <Pressable
        onPress={onPress}
        disabled={state.kind === "pending"}
        style={({ pressed }) => [
          styles.button,
          pressed && { opacity: 0.8 },
          state.kind === "pending" && { opacity: 0.7 },
        ]}
      >
        {state.kind === "pending" ? (
          <ActivityIndicator size="small" color="#a3a3a3" />
        ) : (
          <Ionicons name="language" size={12} color="#a3a3a3" />
        )}
        <Text style={styles.label}>{label}</Text>
      </Pressable>

      {state.kind === "error" && <Text style={styles.error}>{state.message}</Text>}

      {state.kind === "ok" && showTranslated && (
        <View style={styles.resultBox}>
          <Text style={styles.resultBadge}>{t("translatedBadge")}</Text>
          <Text style={styles.resultText}>{state.translated}</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginTop: 8, gap: 6, alignItems: "flex-start" },
  button: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "#262626",
    backgroundColor: "#111",
  },
  label: { color: "#a3a3a3", fontSize: 11 },
  error: { color: "#f87171", fontSize: 11 },
  resultBox: {
    alignSelf: "stretch",
    padding: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#262626",
    backgroundColor: "#131313",
    gap: 4,
  },
  resultBadge: {
    color: "#737373",
    fontSize: 9,
    fontWeight: "600",
    textTransform: "uppercase",
    letterSpacing: 1,
  },
  resultText: { color: "#e5e5e5", fontSize: 14, lineHeight: 21 },
});
