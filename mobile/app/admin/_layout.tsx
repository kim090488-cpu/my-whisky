import { useEffect, useState } from "react";
import { ActivityIndicator, View, Text, StyleSheet } from "react-native";
import { Stack, Redirect } from "expo-router";
import { useSession } from "@/lib/auth-context";
import { supabase } from "@/lib/supabase";

export default function AdminLayout() {
  const { session, loading } = useSession();
  const [checked, setChecked] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);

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
  center: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: "#0a0a0a" },
  denied: { color: "#a3a3a3", fontSize: 14 },
});
