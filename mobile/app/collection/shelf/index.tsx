import { useCallback, useEffect, useRef, useState } from "react";
import {
  View, Text, ScrollView, Pressable, Image, StyleSheet,
  ActivityIndicator, RefreshControl,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter, useFocusEffect, Stack } from "expo-router";
import { useSession } from "@/lib/auth-context";
import { supabase } from "@/lib/supabase";
import { bottlingImageUrl, collectionCutoutUrl } from "@/lib/uploads";
import { SHELF_THEMES } from "@/lib/shelves/theme";
import { useTranslation } from "@/lib/i18n-context";
import type { CollectionStatus, ShelfTheme, WhiskyCountry } from "@/types/database";

const BASE_SHELF_ID = "base";

type ShelfBottle = {
  itemId: string;
  bottlingId: string;
  status: CollectionStatus;
  name: string;
  name_kr: string | null;
  distillery_name: string | null;
  distillery_name_kr: string | null;
  country: WhiskyCountry | null;
  label_image_url: string | null;
  cutout_url: string | null;
};

type ShelfRow = {
  id: string;
  name: string;
  theme: ShelfTheme;
  bottles: ShelfBottle[];
  count: number;
  isPublic: boolean | null; // "base" 는 null, 유저 shelf 는 true/false
};

export default function ShelfListScreen() {
  const router = useRouter();
  const { session, loading: sessionLoading } = useSession();
  const { t } = useTranslation("mobileCollection.shelfList");
  const [shelves, setShelves] = useState<ShelfRow[]>([]);
  const [totalBottles, setTotalBottles] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const lastLoadRef = useRef<number>(0);

  const load = useCallback(async () => {
    if (!session) return;
    setLoading(true);

    const [shelvesRes, itemsRes] = await Promise.all([
      supabase
        .from("collection_shelves")
        .select("id, name, theme, is_public, sort_order, created_at")
        .eq("user_id", session.user.id)
        .order("sort_order")
        .order("created_at"),
      supabase
        .from("collection_items")
        .select("id, bottling_id, status, cutout_url, shelf_id, created_at")
        .eq("user_id", session.user.id)
        .order("created_at", { ascending: false }),
    ]);

    const userShelves = shelvesRes.data ?? [];
    const items = itemsRes.data ?? [];

    const ids = items
      .map((it) => it.bottling_id)
      .filter((x): x is string => typeof x === "string");
    const bottlingMap = new Map<string, Omit<ShelfBottle, "itemId" | "status" | "bottlingId" | "cutout_url">>();
    if (ids.length > 0) {
      const { data: rows } = await supabase
        .from("bottling_card_stats")
        .select("id, name, name_kr, distillery_name, distillery_name_kr, country, label_image_url")
        .in("id", ids);
      (rows ?? []).forEach((r) => {
        if (!r.id || !r.name) return;
        bottlingMap.set(r.id, {
          name: r.name,
          name_kr: r.name_kr,
          distillery_name: r.distillery_name,
          distillery_name_kr: r.distillery_name_kr,
          country: r.country,
          label_image_url: r.label_image_url,
        });
      });
    }

    const byShelf = new Map<string, ShelfBottle[]>();
    for (const it of items) {
      if (!it.bottling_id) continue;
      const b = bottlingMap.get(it.bottling_id);
      if (!b) continue;
      const bottle: ShelfBottle = {
        itemId: it.id,
        bottlingId: it.bottling_id,
        status: it.status,
        cutout_url: it.cutout_url,
        ...b,
      };
      const key = it.shelf_id ?? BASE_SHELF_ID;
      const list = byShelf.get(key) ?? [];
      list.push(bottle);
      byShelf.set(key, list);
    }

    const next: ShelfRow[] = [];
    const baseBottles = byShelf.get(BASE_SHELF_ID) ?? [];
    if (baseBottles.length > 0 || userShelves.length === 0) {
      next.push({
        id: BASE_SHELF_ID,
        name: t("baseName"),
        theme: "wood",
        bottles: baseBottles,
        count: baseBottles.length,
        isPublic: null,
      });
    }
    for (const s of userShelves) {
      const b = byShelf.get(s.id) ?? [];
      next.push({
        id: s.id,
        name: s.name,
        theme: s.theme,
        bottles: b,
        count: b.length,
        isPublic: s.is_public ?? false,
      });
    }

    setShelves(next);
    setTotalBottles(items.length);
    setLoading(false);
    lastLoadRef.current = Date.now();
  }, [session]);

  useEffect(() => {
    if (sessionLoading || !session) return;
    void load();
  }, [session, sessionLoading, load]);

  useFocusEffect(
    useCallback(() => {
      if (sessionLoading || !session) return;
      if (Date.now() - lastLoadRef.current < 5_000) return;
      void load();
    }, [session, sessionLoading, load]),
  );

  if (sessionLoading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color="#fbbf24" />
      </View>
    );
  }
  if (!session) {
    return (
      <View style={styles.center}>
        <Text style={styles.muted}>{t("loginRequired")}</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Stack.Screen options={{ title: t("title") }} />
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={async () => {
              setRefreshing(true);
              await load();
              setRefreshing(false);
            }}
            tintColor="#fbbf24"
          />
        }
      >
        <View style={styles.header}>
          <Text style={styles.title}>{t("title")}</Text>
          <Text style={styles.subtitle}>
            {t("summary", { shelves: shelves.length, bottles: totalBottles })}
          </Text>
        </View>

        {loading ? (
          <View style={styles.centerFill}>
            <ActivityIndicator color="#fbbf24" />
          </View>
        ) : (
          <View style={styles.grid}>
            {shelves.map((s) => (
              <ShelfThumbnail
                key={s.id}
                bottles={s.bottles.slice(0, 8)}
                theme={s.theme}
                name={s.name}
                count={s.count}
                isPublic={s.isPublic}
                onPress={() => router.push(`/collection/shelf/${s.id}` as never)}
                badgePublic={t("badgePublic")}
                badgePrivate={t("badgePrivate")}
                empty={t("empty")}
                countSuffix={t("countSuffix", { count: s.count })}
              />
            ))}
            <Pressable
              onPress={() => router.push("/collection/shelf/new" as never)}
              style={({ pressed }) => [styles.newCard, pressed && { opacity: 0.7 }]}
            >
              <View style={styles.newCircle}>
                <Ionicons name="add" size={22} color="#a3a3a3" />
              </View>
              <Text style={styles.newLabel}>{t("createNew")}</Text>
            </Pressable>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

function ShelfThumbnail({
  bottles,
  theme,
  name,
  count,
  isPublic,
  onPress,
  badgePublic,
  badgePrivate,
  empty,
  countSuffix,
}: {
  bottles: ShelfBottle[];
  theme: ShelfTheme;
  name: string;
  count: number;
  isPublic: boolean | null;
  onPress: () => void;
  badgePublic: string;
  badgePrivate: string;
  empty: string;
  countSuffix: string;
}) {
  const spec = SHELF_THEMES[theme];
  const row1 = bottles.slice(0, 4);
  const row2 = bottles.slice(4, 8);
  const rows = [row1, row2];

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.card, pressed && { opacity: 0.75 }]}
    >
      {isPublic !== null && (
        <View
          style={[
            styles.visibilityBadge,
            isPublic ? styles.visibilityBadgePublic : styles.visibilityBadgePrivate,
          ]}
        >
          <Text
            style={[
              styles.visibilityBadgeText,
              isPublic
                ? styles.visibilityBadgeTextPublic
                : styles.visibilityBadgeTextPrivate,
            ]}
          >
            {isPublic ? badgePublic : badgePrivate}
          </Text>
        </View>
      )}
      <LinearGradient
        colors={spec.containerGradient}
        style={[styles.cardGradient, { borderColor: spec.containerBorder }]}
      >
        {rows.map((row, i) => (
          <View key={i} style={styles.thumbRow}>
            <View style={styles.thumbBottlesRow}>
              {row.map((b) => (
                <ThumbBottle key={b.itemId} bottle={b} />
              ))}
              {row.length === 0 && i === 0 && (
                <Text style={styles.thumbEmpty}>{empty}</Text>
              )}
            </View>
            <LinearGradient colors={spec.plankGradient} style={styles.plank} />
          </View>
        ))}
      </LinearGradient>
      <View style={styles.cardFooter}>
        <View style={{ flex: 1 }}>
          <Text style={styles.cardName} numberOfLines={1}>
            {spec.emoji} {name}
          </Text>
          <Text style={styles.cardLabel}>{spec.label}</Text>
        </View>
        <Text style={styles.cardCount}>{countSuffix}</Text>
      </View>
    </Pressable>
  );
}

function ThumbBottle({ bottle }: { bottle: ShelfBottle }) {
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
  container: { flex: 1, backgroundColor: "#0a0a0a" },
  center: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: "#0a0a0a", padding: 24 },
  centerFill: { paddingVertical: 48, alignItems: "center" },
  muted: { color: "#737373", fontSize: 14 },

  scroll: { padding: 16, paddingBottom: 48 },
  header: { marginBottom: 16 },
  title: { fontSize: 26, fontWeight: "700", color: "#fafafa", letterSpacing: -0.4 },
  subtitle: { marginTop: 4, color: "#a3a3a3", fontSize: 13 },

  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },

  card: {
    width: "48%",
    borderRadius: 12,
    overflow: "hidden",
    backgroundColor: "#0a0a0a",
    borderWidth: 1,
    borderColor: "#262626",
    position: "relative",
  },
  visibilityBadge: {
    position: "absolute",
    top: 6,
    right: 6,
    zIndex: 1,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 999,
    borderWidth: 1,
  },
  visibilityBadgePublic: {
    borderColor: "rgba(251,191,36,0.5)",
    backgroundColor: "rgba(251,191,36,0.2)",
  },
  visibilityBadgePrivate: {
    borderColor: "#404040",
    backgroundColor: "rgba(10,10,10,0.7)",
  },
  visibilityBadgeText: { fontSize: 9, fontWeight: "600" },
  visibilityBadgeTextPublic: { color: "#fde68a" },
  visibilityBadgeTextPrivate: { color: "#a3a3a3" },

  cardGradient: {
    padding: 10,
    borderBottomWidth: 1,
  },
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
    height: 38, width: 8, borderRadius: 2, backgroundColor: "#44403c",
  },
  plank: {
    height: 4,
    borderRadius: 1,
    marginTop: 2,
  },

  cardFooter: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 10,
    paddingVertical: 8,
    backgroundColor: "rgba(10,10,10,0.6)",
    borderTopWidth: 1,
    borderTopColor: "#1f1f1f",
  },
  cardName: { color: "#fafafa", fontSize: 13, fontWeight: "500" },
  cardLabel: { color: "#737373", fontSize: 10, marginTop: 1 },
  cardCount: { color: "#a3a3a3", fontSize: 12, fontVariant: ["tabular-nums"] },

  newCard: {
    width: "48%",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#262626",
    borderStyle: "dashed",
    backgroundColor: "rgba(23,23,23,0.4)",
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
    minHeight: 160,
    gap: 8,
  },
  newCircle: {
    width: 44, height: 44, borderRadius: 22,
    borderWidth: 1, borderColor: "#404040",
    alignItems: "center", justifyContent: "center",
  },
  newLabel: { color: "#a3a3a3", fontSize: 12 },
});
