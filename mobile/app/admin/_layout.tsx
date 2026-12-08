import { useEffect, useState } from "react";
import { ActivityIndicator, View, Text, StyleSheet } from "react-native";
import { Stack, Redirect } from "expo-router";
import * as ScreenCapture from "expo-screen-capture";
import JailMonkey from "jail-monkey";
import { useSession } from "@/lib/auth-context";
import { supabase } from "@/lib/supabase";

export default function AdminLayout() {
  const { session, loading } = useSession();
  const [checked, setChecked] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [jailbroken, setJailbroken] = useState(false);

  // 관리자 섹션 진입/이탈 시 screen capture 차단·해제.
  // iOS: UIScreen.capturedDidChangeNotification 기반 Overlay 처리
  // Android: FLAG_SECURE 세팅
  useEffect(() => {
    void ScreenCapture.preventScreenCaptureAsync("admin-section");
    return () => {
      void ScreenCapture.allowScreenCaptureAsync("admin-section");
    };
  }, []);

  // 루팅/탈옥 탐지 — 네이티브 모듈 없는 환경(Expo Go·웹)에선 catch하고 통과.
  useEffect(() => {
    try {
      setJailbroken(JailMonkey.isJailBroken());
    } catch {
      setJailbroken(false);
    }
  }, []);

  useEffect(() => {
    if (loading) return;
    if (!session) {
      setChecked(true);
      return;
    }
    (async () => {
      const { data } = await supabase
        .from("profiles")
        .select("is_admin")
        .eq("id", session.user.id)
        .maybeSingle();
      setIsAdmin(data?.is_admin ?? false);
      setChecked(true);
    })();
  }, [session, loading]);

  if (loading || !checked) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color="#fbbf24" />
      </View>
    );
  }

  if (!session) return <Redirect href="/(tabs)/me" />;
  if (!isAdmin) {
    return (
      <View style={styles.center}>
        <Text style={styles.denied}>관리자 권한이 필요합니다.</Text>
        <Redirect href="/(tabs)/me" />
      </View>
    );
  }
  if (jailbroken) {
    return (
      <View style={styles.center}>
        <Text style={styles.deniedTitle}>보안 정책</Text>
        <Text style={styles.deniedDetail}>
          루팅·탈옥된 기기에서는 관리자 기능을 사용할 수 없습니다.
        </Text>
      </View>
    );
  }

  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: "#0a0a0a" },
        headerTintColor: "#fbbf24",
        headerTitleStyle: { fontWeight: "600" },
        contentStyle: { backgroundColor: "#0a0a0a" },
      }}
    >
      <Stack.Screen name="index" options={{ title: "관리" }} />
      <Stack.Screen name="reports" options={{ title: "신고 큐" }} />
      <Stack.Screen name="feedback" options={{ title: "문의·건의" }} />
      <Stack.Screen name="users" options={{ title: "사용자" }} />
      <Stack.Screen name="distilleries" options={{ title: "증류소" }} />
      <Stack.Screen name="bottlings" options={{ title: "보틀링" }} />
      <Stack.Screen name="tastings" options={{ title: "노트" }} />
      <Stack.Screen name="comments" options={{ title: "댓글" }} />
      <Stack.Screen name="prices" options={{ title: "시세 제보" }} />
    </Stack>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1, alignItems: "center", justifyContent: "center",
    backgroundColor: "#0a0a0a", padding: 32, gap: 10,
  },
  denied: { color: "#a3a3a3", fontSize: 14 },
  deniedTitle: { color: "#fca5a5", fontSize: 14, fontWeight: "600", letterSpacing: 0.8, textTransform: "uppercase" },
  deniedDetail: { color: "#a3a3a3", fontSize: 13, textAlign: "center", lineHeight: 19 },
});
