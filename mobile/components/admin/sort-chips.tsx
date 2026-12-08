import { View, Text, StyleSheet, ScrollView, Pressable } from "react-native";

export type SortOption<T extends string> = { value: T; label: string };

type Props<T extends string> = {
  options: SortOption<T>[];
  current: T;
  onChange: (value: T) => void;
};

export function SortChips<T extends string>({ options, current, onChange }: Props<T>) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false}>
      <View style={styles.row}>
        <Text style={styles.label}>정렬</Text>
        {options.map((o) => {
          const active = current === o.value;
          return (
            <Pressable
              key={o.value}
              onPress={() => onChange(o.value)}
              style={({ pressed }) => [
                styles.chip,
                active && styles.chipActive,
                pressed && { opacity: 0.75 },
              ]}
            >
              <Text style={[styles.text, active && styles.textActive]}>{o.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 6, paddingVertical: 2 },
  label: { color: "#737373", fontSize: 11, marginRight: 4, fontWeight: "600" },
  chip: {
    paddingHorizontal: 10, paddingVertical: 5,
    borderRadius: 7, borderWidth: 1,
    borderColor: "#262626", backgroundColor: "#111",
  },
  chipActive: {
    borderColor: "rgba(251,191,36,0.4)",
    backgroundColor: "rgba(251,191,36,0.08)",
  },
  text: { color: "#a3a3a3", fontSize: 11, fontWeight: "600" },
  textActive: { color: "#fde68a" },
});
