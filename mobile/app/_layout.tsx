import { Stack, type ErrorBoundaryProps } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import Constants from "expo-constants";
import * as Sentry from "@sentry/react-native";
import { SessionProvider } from "@/lib/auth-context";
import { I18nProvider, useTranslation } from "@/lib/i18n-context";
import { AppVersionGate } from "@/components/app-version-gate";
import { InAppUpdateGate } from "@/components/in-app-update-gate";

const SENTRY_DSN = process.env.EXPO_PUBLIC_SENTRY_DSN;

if (SENTRY_DSN && !__DEV__) {
  Sentry.init({
    dsn: SENTRY_DSN,
    tracesSampleRate: 0.1,
    debug: false,
    // native crash + JS error 자동 수집. session replay는 RN에선 기본 off.
  });
}

export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  const version = Constants.expoConfig?.version ?? "";
  // ErrorBoundary는 I18nProvider 안/밖 양쪽에서 호출될 수 있어서
  // i18n context를 쓰지 않고 device locale로 간단 분기한다.
  // (앱 부팅 전 에러도 잡아야 함)
  const isEn = typeof navigator !== "undefined"
    ? /^en/i.test(navigator.language ?? "")
    : false;
  const copy = isEn
    ? {
        title: "Something went wrong",
        subtitle:
          "A brief error occurred. Please tap the button below to retry.\nIf the problem persists, fully close and restart the app.",
        retry: "Retry",
      }
    : {
        title: "문제가 생겼어요",
        subtitle:
          "잠깐의 오류가 있었어요. 아래 버튼을 눌러 다시 시도해 주세요.\n문제가 반복되면 앱을 완전히 종료했다가 다시 켜주세요.",
        retry: "다시 시도",
      };

  return (
    <SafeAreaProvider>
      <SafeAreaView style={errorStyles.root}>
        <StatusBar style="light" />
        <ScrollView contentContainerStyle={errorStyles.container}>
          <Text style={errorStyles.title}>{copy.title}</Text>
          <Text style={errorStyles.subtitle}>{copy.subtitle}</Text>
          {__DEV__ && error?.message ? (
            <View style={errorStyles.errorBox}>
              <Text style={errorStyles.errorText}>{error.message}</Text>
            </View>
          ) : null}
          <Pressable
            style={({ pressed }) => [errorStyles.button, pressed && errorStyles.buttonPressed]}
            onPress={retry}
          >
            <Text style={errorStyles.buttonText}>{copy.retry}</Text>
          </Pressable>
          {version ? <Text style={errorStyles.version}>my-whisky v{version}</Text> : null}
        </ScrollView>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const errorStyles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#0a0a0a" },
  container: { flexGrow: 1, justifyContent: "center", padding: 24, gap: 14 },
  title: { fontSize: 22, fontWeight: "700", color: "#fafafa", textAlign: "center" },
  subtitle: { fontSize: 14, color: "#a3a3a3", textAlign: "center", lineHeight: 21 },
  errorBox: {
    marginTop: 8,
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#262626",
    backgroundColor: "#111",
  },
  errorText: { color: "#fca5a5", fontSize: 12, fontFamily: "monospace" },
  button: {
    marginTop: 16,
    paddingVertical: 13,
    borderRadius: 10,
    alignItems: "center",
    backgroundColor: "#fbbf24",
  },
  buttonPressed: { opacity: 0.85 },
  buttonText: { color: "#0a0a0a", fontSize: 15, fontWeight: "700" },
  version: { marginTop: 24, fontSize: 11, color: "#525252", textAlign: "center" },
});

// Stack 스크린 타이틀은 locale에 반응해야 해서 Provider 안에서 렌더링한다.
function StackRoutes() {
  const { t } = useTranslation("mobileStack");
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: "#0a0a0a" },
        headerTintColor: "#f5f5f5",
        headerTitleStyle: { fontWeight: "600" },
        contentStyle: { backgroundColor: "#0a0a0a" },
      }}
    >
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="profile/[username]/index" options={{ title: "" }} />
      <Stack.Screen name="profile/[username]/followers" options={{ title: t("followers") }} />
      <Stack.Screen name="profile/[username]/following" options={{ title: t("following") }} />
      <Stack.Screen name="ranking" options={{ title: t("ranking") }} />
      <Stack.Screen name="picks" options={{ title: t("picks") }} />
      <Stack.Screen name="distilleries/index" options={{ title: t("distilleries") }} />
      <Stack.Screen name="distilleries/[id]" options={{ title: "" }} />
      <Stack.Screen name="collection/shelf/index" options={{ title: t("myShelves") }} />
      <Stack.Screen name="collection/shelf/[id]/index" options={{ title: "" }} />
      <Stack.Screen name="collection/shelf/[id]/edit" options={{ title: t("shelfEdit") }} />
      <Stack.Screen name="collection/shelf/new" options={{ title: t("shelfNew") }} />
      <Stack.Screen name="collection/add-photo" options={{ title: t("addPhoto") }} />
      <Stack.Screen name="tastings/index" options={{ title: t("tastings") }} />
      <Stack.Screen name="tastings/[id]/index" options={{ title: t("note") }} />
      <Stack.Screen name="tastings/[id]/edit" options={{ title: t("noteEdit") }} />
      <Stack.Screen name="notifications" options={{ title: t("notifications") }} />
      <Stack.Screen name="posts/index" options={{ title: t("moments") }} />
      <Stack.Screen name="posts/[id]" options={{ title: t("moments") }} />
      <Stack.Screen name="posts/new" options={{ title: t("momentNew") }} />
      <Stack.Screen name="notification-settings" options={{ title: t("notificationSettings") }} />
      <Stack.Screen name="curator" options={{ title: t("curator") }} />
      <Stack.Screen name="settings/profile-edit" options={{ title: t("profileEdit") }} />
      <Stack.Screen name="settings/feedback" options={{ title: t("feedback") }} />
      <Stack.Screen name="settings/delete-account" options={{ title: t("deleteAccount") }} />
      <Stack.Screen name="settings/password" options={{ title: t("changePassword") }} />
      <Stack.Screen name="settings/language" options={{ title: t("language") }} />
      <Stack.Screen name="auth/forgot-password" options={{ title: t("forgotPassword") }} />
      <Stack.Screen name="admin" options={{ headerShown: false }} />
    </Stack>
  );
}

function RootLayout() {
  return (
    <SafeAreaProvider>
      <I18nProvider>
        <SessionProvider>
          <StatusBar style="light" />
          <AppVersionGate>
            <InAppUpdateGate>
              <StackRoutes />
            </InAppUpdateGate>
          </AppVersionGate>
        </SessionProvider>
      </I18nProvider>
    </SafeAreaProvider>
  );
}

export default SENTRY_DSN ? Sentry.wrap(RootLayout) : RootLayout;
