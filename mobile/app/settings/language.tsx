import { ScrollView, StyleSheet, Text, View, Pressable } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTranslation } from "@/lib/i18n-context";

type Option = "system" | "ko" | "en" | "ja";

export default function LanguageScreen() {
  const { t, preference, setPreference } = useTranslation("mobileSettings");

  const options: {
    value: Option;
    labelKey: "languageSystem" | "languageKo" | "languageEn" | "languageJa";
  }[] = [
    { value: "system", labelKey: "languageSystem" },
    { value: "ko", labelKey: "languageKo" },
    { value: "en", labelKey: "languageEn" },
    { value: "ja", labelKey: "languageJa" },
  ];

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.container}>
      <Text style={styles.desc}>{t("languageDesc")}</Text>
      <View style={styles.list}>
        {options.map((o, i) => {
          const selected = preference === o.value;
          return (
            <Pressable
              key={o.value}
              onPress={() => setPreference(o.value)}
              style={({ pressed }) => [
                styles.row,
                i === 0 && styles.rowFirst,
                i === options.length - 1 && styles.rowLast,
                pressed && styles.rowPressed,
              ]}
            >
              <Text style={styles.label}>{t(o.labelKey)}</Text>
              {selected ? (
                <Ionicons name="checkmark" size={20} color="#fbbf24" />
              ) : null}
            </Pressable>
          );
        })}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#0a0a0a" },
  container: { padding: 16, gap: 16 },
  desc: { color: "#a3a3a3", fontSize: 13, lineHeight: 19 },
  list: {
    backgroundColor: "#111",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#262626",
    overflow: "hidden",
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderTopWidth: 1,
    borderTopColor: "#262626",
  },
  rowFirst: { borderTopWidth: 0 },
  rowLast: {},
  rowPressed: { backgroundColor: "#1a1a1a" },
  label: { color: "#f5f5f5", fontSize: 15 },
});
