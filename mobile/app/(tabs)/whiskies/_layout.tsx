import { Stack } from "expo-router";
import { useTranslation } from "@/lib/i18n-context";

export default function WhiskiesStackLayout() {
  const { t: tc } = useTranslation("common");
  const { t: tw } = useTranslation("mobileWhisky");
  const { t: tt } = useTranslation("mobileTasting.form");
  return (
    <Stack
      initialRouteName="index"
      screenOptions={{
        headerStyle: { backgroundColor: "#0a0a0a" },
        headerTintColor: "#f5f5f5",
        headerTitleStyle: { fontWeight: "600" },
        contentStyle: { backgroundColor: "#0a0a0a" },
        headerBackTitle: tc("back"),
      }}
    >
      <Stack.Screen name="index" options={{ title: tw("list.title") }} />
      <Stack.Screen name="[id]/index" options={{ title: "" }} />
      <Stack.Screen
        name="[id]/new-tasting"
        options={{ title: tt("titleNew"), presentation: "modal" }}
      />
      <Stack.Screen
        name="[id]/edit"
        options={{ title: tw("edit.title"), presentation: "modal" }}
      />
      <Stack.Screen name="[id]/history" options={{ title: tw("history.title") }} />
      <Stack.Screen
        name="scan"
        options={{ title: tw("scan.title"), presentation: "modal" }}
      />
      <Stack.Screen name="new" options={{ title: tw("new.title"), presentation: "modal" }} />
      <Stack.Screen name="link-barcode" options={{ title: tw("link.title"), presentation: "modal" }} />
      <Stack.Screen name="compare" options={{ title: tw("compare.title") }} />
    </Stack>
  );
}
