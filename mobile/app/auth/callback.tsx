import { useEffect, useState } from "react";
import { View, Text, ActivityIndicator, StyleSheet } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { supabase } from "@/lib/supabase";
import { useTranslation } from "@/lib/i18n-context";

export default function AuthCallback() {
  const params = useLocalSearchParams<{ code?: string; error_description?: string }>();
  const router = useRouter();
  const { t } = useTranslation("mobileAuth");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      if (params.error_description) {
        setError(String(params.error_description));
        return;
      }
      const code = typeof params.code === "string" ? params.code : null;
      if (!code) {
        router.replace("/(tabs)/me");
        return;
      }
      const { error: exchangeErr } = await supabase.auth.exchangeCodeForSession(code);
      if (exchangeErr) {
        setError(exchangeErr.message);
        return;
      }
      router.replace("/(tabs)/me");
    })();
  }, [params.code, params.error_description, router]);

  return (
    <View style={styles.center}>
      {error ? (
        <>
          <Text style={styles.errorTitle}>{t("callbackFailTitle")}</Text>
          <Text style={styles.errorText}>{error}</Text>
          <Text
            style={styles.link}
            onPress={() => router.replace("/(tabs)/me")}
          >
            {t("callbackBack")}
          </Text>
        </>
      ) : (
        <>
          <ActivityIndicator color="#fbbf24" />
          <Text style={styles.hint}>{t("callbackPending")}</Text>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    backgroundColor: "#0a0a0a",
    justifyContent: "center",
    alignItems: "center",
    gap: 12,
    padding: 24,
  },
  hint: { color: "#a3a3a3", fontSize: 14 },
  errorTitle: { color: "#fca5a5", fontSize: 18, fontWeight: "600" },
  errorText: { color: "#a3a3a3", fontSize: 13, textAlign: "center" },
  link: { color: "#fbbf24", fontSize: 14, marginTop: 12 },
});
