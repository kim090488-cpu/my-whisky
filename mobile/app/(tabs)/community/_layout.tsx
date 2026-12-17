import { Stack } from "expo-router";
import { useTranslation } from "@/lib/i18n-context";

export default function CommunityStackLayout() {
  const { t } = useTranslation("mobileCommunity");
  const { t: tc } = useTranslation("common");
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
      <Stack.Screen name="index" options={{ title: t("headerTitle") }} />
      <Stack.Screen name="[id]" options={{ title: t("headerPost") }} />
      <Stack.Screen name="new" options={{ title: t("headerNewPost"), presentation: "modal" }} />
      <Stack.Screen name="shelves" options={{ title: t("headerPublicShelves") }} />
    </Stack>
  );
}
