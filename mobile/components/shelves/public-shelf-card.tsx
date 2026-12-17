import { View, Text, Pressable, Image, StyleSheet } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { bottlingImageUrl, collectionCutoutUrl } from "@/lib/uploads";
import { SHELF_THEMES } from "@/lib/shelves/theme";
import { useTranslation } from "@/lib/i18n-context";
import type { PublicShelf, PublicShelfBottle } from "@/lib/shelves/load-public-shelves";

const ROW_CAPACITY = 4;

export function PublicShelfCard({ shelf }: { shelf: PublicShelf }) {
  const router = useRouter();
  const { t } = useTranslation("mobileComponents.publicShelfCard");
  const spec = SHELF_THEMES[shelf.theme];
  const row1 = shelf.bottles.slice(0, ROW_CAPACITY);
  const row2 = shelf.bottles.slice(ROW_CAPACITY, ROW_CAPACITY * 2);
  const displayName = shelf.user.display_name || `@${shelf.user.username}`;
  const avatarInitial = displayName.trim().charAt(0).toUpperCase();

  return (
    <View style={styles.wrap}>
      <Pressable
        onPress={() => router.push(`/profile/${shelf.user.username}` as never)}
        style={({ pressed }) => [styles.author, pressed && { opacity: 0.6 }]}
        hitSlop={4}
      >
        {shelf.user.avatar_url ? (
          <Image source={{ uri: shelf.user.avatar_url }} style={styles.avatar} />
        ) : (
          <View style={styles.avatarPlaceholder}>
            <Text style={styles.avatarText}>{avatarInitial}</Text>
          </View>
        )}
        <Text style={styles.authorName} numberOfLines={1}>
          {displayName}
        </Text>
      </Pressable>

      <Pressable
        onPress={() =>
          router.push(
            `/profile/${shelf.user.username}/shelf/${shelf.id}` as never,
          )
        }
        style={({ pressed }) => [styles.card, pressed && { opacity: 0.8 }]}
      >
        <LinearGradient
          colors={spec.containerGradient}
          style={[styles.cardGradient, { borderColor: spec.containerBorder }]}
        >
          {[row1, row2].map((row, i) => (
            <View key={i} style={styles.thumbRow}>
              <View style={styles.thumbBottlesRow}>
                {row.map((b) => (
                  <ThumbBottle key={b.itemId} bottle={b} />
                ))}
                {row.length === 0 && i === 0 && (
                  <Text style={styles.thumbEmpty}>{t("empty")}</Text>
                )}
              </View>
              <LinearGradient colors={spec.plankGradient} style={styles.plank} />
            </View>
          ))}
        </LinearGradient>
        <View style={styles.cardFooter}>
          <View style={styles.cardFooterText}>
            <Text style={styles.cardName} numberOfLines={1}>
              {spec.emoji} {shelf.name}
            </Text>
            <Text style={styles.cardLabel}>{spec.label}</Text>
          </View>
          <Text style={styles.cardCount}>{t("bottlesCount", { count: shelf.totalCount })}</Text>
        </View>
      </Pressable>
    </View>
  );
}

function ThumbBottle({ bottle }: { bottle: PublicShelfBottle }) {
  const cutoutUrl = collectionCutoutUrl(bottle.cutout_url);
  const labelUrl = bottlingImageUrl(bottle.label_image_url);
  const imgUrl = cutoutUrl ?? labelUrl;
  if (imgUrl) {
    return (
      <Image
        source={{ uri: imgUrl }}
        style={styles.thumbBottleImg}
        resizeMode="contain"
      />
    );
  }
  return <View style={styles.thumbBottlePlaceholder} />;
}

const styles = StyleSheet.create({
  wrap: { width: "48%", gap: 6 },
  author: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  avatar: {
    width: 20,
    height: 20,
    borderRadius: 10,
  },
  avatarPlaceholder: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: "rgba(180, 83, 9, 0.3)",
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { color: "#fde68a", fontSize: 10, fontWeight: "600" },
  authorName: { flex: 1, color: "#a3a3a3", fontSize: 11, fontWeight: "500" },

  card: {
    borderRadius: 12,
    overflow: "hidden",
    backgroundColor: "#0a0a0a",
    borderWidth: 1,
    borderColor: "#262626",
  },
  cardGradient: { padding: 10, borderBottomWidth: 1 },
  thumbRow: { marginBottom: 6 },
  thumbBottlesRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "center",
    minHeight: 40,
    gap: 2,
  },
  thumbEmpty: { color: "#525252", fontSize: 10 },
  thumbBottleImg: { height: 38, width: 12 },
  thumbBottlePlaceholder: {
    height: 38,
    width: 8,
    borderRadius: 2,
    backgroundColor: "#44403c",
  },
  plank: { height: 4, borderRadius: 1, marginTop: 2 },

  cardFooter: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 10,
    paddingVertical: 8,
    backgroundColor: "rgba(10,10,10,0.6)",
    borderTopWidth: 1,
    borderTopColor: "#1f1f1f",
  },
  cardFooterText: { flex: 1 },
  cardName: { color: "#fafafa", fontSize: 13, fontWeight: "500" },
  cardLabel: { color: "#737373", fontSize: 10, marginTop: 1 },
  cardCount: { color: "#a3a3a3", fontSize: 12, fontVariant: ["tabular-nums"] },
});
