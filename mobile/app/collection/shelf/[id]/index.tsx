import { useCallback, useEffect, useRef, useState } from "react";
import {
  View, Text, ScrollView, Pressable, Image, StyleSheet,
  ActivityIndicator, RefreshControl, Share, Alert,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import Svg, { Rect, Path, Ellipse, Text as SvgText } from "react-native-svg";
import { useRouter, useLocalSearchParams, useFocusEffect, Stack } from "expo-router";
import { useSession } from "@/lib/auth-context";
import { supabase } from "@/lib/supabase";
import { bottlingImageUrl, collectionCutoutUrl } from "@/lib/uploads";
import { SHELF_THEMES } from "@/lib/shelves/theme";
import { useTranslation } from "@/lib/i18n-context";
import type { CollectionStatus, ShelfTheme, WhiskyCountry } from "@/types/database";

const BASE_SHELF_ID = "base";
const PER_SHELF = 7;
const MIN_SHELVES = 3;

const PUBLIC_WEB_BASE = "https://dswhiskey.com";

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

type ShelfMeta = {
  name: string;
  theme: ShelfTheme;
  isBase: boolean;
  isPublic: boolean;
  isOwner: boolean;
};

export default function ShelfDetailScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { session, loading: sessionLoading } = useSession();
  const { t } = useTranslation("mobileCollection.shelfDetail");

  const [meta, setMeta] = useState<ShelfMeta | null>(null);
  const [bottles, setBottles] = useState<ShelfBottle[]>([]);
  const [username, setUsername] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [notFound, setNotFound] = useState(false);
  const lastLoadRef = useRef<number>(0);

  const load = useCallback(async () => {
    if (!session || !id) return;
    setLoading(true);
    setNotFound(false);

    const isBase = id === BASE_SHELF_ID;
    let nextMeta: ShelfMeta;

    if (isBase) {
      nextMeta = {
        name: t("baseName"),
        theme: "wood",
        isBase: true,
        isPublic: false,
        isOwner: true,
      };
    } else {
      const { data: shelf } = await supabase
        .from("collection_shelves")
        .select("id, name, theme, is_public, user_id")
        .eq("id", id)
        .maybeSingle();
      if (!shelf || shelf.user_id !== session.user.id) {
        setNotFound(true);
        setLoading(false);
        return;
      }
      nextMeta = {
        name: shelf.name,
        theme: shelf.theme as ShelfTheme,
        isBase: false,
        isPublic: !!shelf.is_public,
        isOwner: true,
      };
    }

    // username — 공유 URL용
    const { data: profile } = await supabase
      .from("profiles")
      .select("username")
      .eq("id", session.user.id)
      .maybeSingle();

    let itemsQ = supabase
      .from("collection_items")
      .select("id, bottling_id, status, cutout_url, created_at")
      .eq("user_id", session.user.id);
    if (isBase) itemsQ = itemsQ.is("shelf_id", null);
    else itemsQ = itemsQ.eq("shelf_id", id);
    const { data: items } = await itemsQ.order("created_at", { ascending: false });

    const ids = (items ?? [])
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

    const next: ShelfBottle[] = [];
    for (const it of items ?? []) {
      if (!it.bottling_id) continue;
      const b = bottlingMap.get(it.bottling_id);
      if (!b) continue;
      next.push({
        itemId: it.id,
        bottlingId: it.bottling_id,
        status: it.status,
        cutout_url: it.cutout_url,
        ...b,
      });
    }

    setMeta(nextMeta);
    setBottles(next);
    setUsername(profile?.username ?? null);
    setLoading(false);
    lastLoadRef.current = Date.now();
  }, [session, id]);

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

  async function togglePublic() {
    if (!meta || !id || meta.isBase || !session) return;
    const next = !meta.isPublic;
    const { error } = await supabase
      .from("collection_shelves")
      .update({ is_public: next })
      .eq("id", id)
      .eq("user_id", session.user.id);
    if (error) {
      Alert.alert(t("alertVisibilityFailTitle"), t("alertVisibilityFailMsg"));
      return;
    }
    setMeta({ ...meta, isPublic: next });
  }

  async function onShare() {
    if (!meta || meta.isBase || !username) return;
    if (!meta.isPublic) {
      Alert.alert(
        t("alertPrivateTitle"),
        t("alertPrivateMsg"),
      );
      return;
    }
    const url = `${PUBLIC_WEB_BASE}/profile/${username}/shelf/${id}`;
    try {
      await Share.share({
        message: t("shareMessage", { name: meta.name, url }),
        url,
        title: meta.name,
      });
    } catch (_e) {
      // 사용자가 공유 취소 — 무시
    }
  }

  if (sessionLoading || loading) {
    return (
      <View style={styles.center}>
        <Stack.Screen options={{ title: "" }} />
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
  if (notFound || !meta) {
    return (
      <View style={styles.center}>
        <Stack.Screen options={{ title: "" }} />
        <Ionicons name="alert-circle-outline" size={40} color="#737373" />
        <Text style={styles.muted}>{t("notFound")}</Text>
        <Pressable onPress={() => router.replace("/collection/shelf" as never)}>
          <Text style={styles.link}>{t("backToList")}</Text>
        </Pressable>
      </View>
    );
  }

  const spec = SHELF_THEMES[meta.theme];
  const rows: ShelfBottle[][] = [];
  for (let i = 0; i < bottles.length; i += PER_SHELF) {
    rows.push(bottles.slice(i, i + PER_SHELF));
  }
  while (rows.length < MIN_SHELVES) rows.push([]);
  const isEmpty = bottles.length === 0;

  return (
    <View style={styles.container}>
      <Stack.Screen
        options={{
          title: meta.name,
          headerRight: () =>
            !meta.isBase ? (
              <View style={{ flexDirection: "row", gap: 16 }}>
                {meta.isPublic && username && (
                  <Pressable onPress={onShare} hitSlop={8}>
                    <Ionicons name="share-outline" size={22} color="#fbbf24" />
                  </Pressable>
                )}
                <Pressable
                  onPress={() => router.push(`/collection/shelf/${id}/edit` as never)}
                  hitSlop={8}
                >
                  <Ionicons name="pencil-outline" size={20} color="#fafafa" />
                </Pressable>
              </View>
            ) : null,
        }}
      />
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
          <Text style={styles.title}>
            {spec.emoji}  {meta.name}
          </Text>
          <Text style={styles.subtitle}>
            {t("subtitle", { theme: spec.label, count: bottles.length })}
          </Text>
        </View>

        <Pressable
          onPress={() =>
            router.push(
              `/collection/add-photo?shelf_id=${id ?? BASE_SHELF_ID}` as never,
            )
          }
          style={({ pressed }) => [styles.addBtn, pressed && { opacity: 0.85 }]}
        >
          <Ionicons name="camera-outline" size={16} color="#0a0a0a" />
          <Text style={styles.addBtnText}>{t("addPhoto")}</Text>
        </Pressable>

        {!meta.isBase && (
          <Pressable
            onPress={togglePublic}
            style={({ pressed }) => [
              styles.visibilityRow,
              meta.isPublic
                ? styles.visibilityRowPublic
                : styles.visibilityRowPrivate,
              pressed && { opacity: 0.8 },
            ]}
          >
            <View style={{ flex: 1 }}>
              <View style={styles.visibilityRowHead}>
                <View
                  style={[
                    styles.visibilityPill,
                    meta.isPublic
                      ? styles.visibilityPillPublic
                      : styles.visibilityPillPrivate,
                  ]}
                >
                  <Text
                    style={[
                      styles.visibilityPillText,
                      meta.isPublic
                        ? styles.visibilityPillTextPublic
                        : styles.visibilityPillTextPrivate,
                    ]}
                  >
                    {meta.isPublic ? t("badgePublic") : t("badgePrivate")}
                  </Text>
                </View>
                <Text style={styles.visibilityHeadText}>
                  {meta.isPublic
                    ? t("publicLineOn")
                    : t("publicLineOff")}
                </Text>
              </View>
              <Text style={styles.visibilityDesc}>
                {meta.isPublic
                  ? t("publicDescOn")
                  : t("publicDescOff")}
              </Text>
            </View>
            <Ionicons
              name={meta.isPublic ? "lock-open-outline" : "earth-outline"}
              size={18}
              color={meta.isPublic ? "#fde68a" : "#a3a3a3"}
            />
          </Pressable>
        )}

        <View style={{ marginTop: 16 }}>
          <LinearGradient
            colors={spec.containerGradient}
            style={[styles.shelfContainer, { borderColor: spec.containerBorder }]}
          >
            {rows.map((row, i) => (
              <ShelfRow key={i} bottles={row} plankGradient={spec.plankGradient} />
            ))}
          </LinearGradient>

          {isEmpty && (
            <View style={styles.emptyOverlay} pointerEvents="box-none">
              <View style={styles.emptyCard}>
                <Text style={styles.emptyText}>{t("emptyShelf")}</Text>
                <Pressable
                  onPress={() =>
                    router.push(
                      `/collection/add-photo?shelf_id=${id ?? BASE_SHELF_ID}` as never,
                    )
                  }
                >
                  <Text style={styles.emptyLink}>{t("emptyShelfCta")}</Text>
                </Pressable>
              </View>
            </View>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

function ShelfRow({
  bottles,
  plankGradient,
}: {
  bottles: ShelfBottle[];
  plankGradient: readonly [string, string, ...string[]];
}) {
  return (
    <View style={styles.row}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.rowBottles}
      >
        {bottles.map((b) => (
          <Bottle key={b.itemId} bottle={b} />
        ))}
      </ScrollView>
      <LinearGradient colors={plankGradient} style={styles.plankLarge} />
    </View>
  );
}

function Bottle({ bottle }: { bottle: ShelfBottle }) {
  const cutoutUrl = collectionCutoutUrl(bottle.cutout_url);
  const labelUrl = bottlingImageUrl(bottle.label_image_url);
  const imgUrl = cutoutUrl ?? labelUrl;
  const displayName = bottle.name_kr ?? bottle.name;
  const router = useRouter();

  return (
    <Pressable
      onPress={() => router.push(`/whiskies/${bottle.bottlingId}`)}
      style={({ pressed }) => [styles.bottleWrap, pressed && { opacity: 0.6 }]}
    >
      {imgUrl ? (
        <Image
          source={{ uri: imgUrl }}
          style={styles.bottleImg}
          resizeMode="contain"
        />
      ) : (
        <BottleSvg name={displayName} />
      )}
    </Pressable>
  );
}

function BottleSvg({ name }: { name: string }) {
  const initial = name.trim().charAt(0).toUpperCase();
  return (
    <Svg width={40} height={128} viewBox="0 0 40 128">
      <Rect x={17} y={2} width={6} height={18} fill="#1a0a05" rx={1} />
      <Path
        d="M14,20 Q12,24 12,30 L12,120 Q12,126 18,126 L22,126 Q28,126 28,120 L28,30 Q28,24 26,20 Z"
        fill="#2a1810"
        stroke="#0a0500"
        strokeWidth={0.5}
      />
      <Rect x={14} y={55} width={12} height={35} fill="#d4a860" rx={0.5} />
      <SvgText
        x={20}
        y={78}
        fontSize={9}
        fontFamily="serif"
        textAnchor="middle"
        fill="#2a1810"
        fontWeight="bold"
      >
        {initial}
      </SvgText>
      <Ellipse cx={16} cy={70} rx={1.5} ry={25} fill="#ffffff" opacity={0.08} />
    </Svg>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#0a0a0a" },
  center: {
    flex: 1, alignItems: "center", justifyContent: "center",
    backgroundColor: "#0a0a0a", padding: 24, gap: 12,
  },
  muted: { color: "#737373", fontSize: 14, textAlign: "center" },
  link: { color: "#fbbf24", fontSize: 13, fontWeight: "600" },

  scroll: { padding: 16, paddingBottom: 48 },
  header: { marginBottom: 12 },
  title: { fontSize: 24, fontWeight: "700", color: "#fafafa", letterSpacing: -0.4 },
  subtitle: { marginTop: 4, color: "#a3a3a3", fontSize: 13 },

  addBtn: {
    alignSelf: "flex-start",
    flexDirection: "row", alignItems: "center", gap: 6,
    backgroundColor: "#fbbf24",
    paddingHorizontal: 14, paddingVertical: 9, borderRadius: 8,
    marginTop: 4,
  },
  addBtnText: { color: "#0a0a0a", fontSize: 13, fontWeight: "700" },

  visibilityRow: {
    marginTop: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
  },
  visibilityRowPublic: {
    borderColor: "rgba(251,191,36,0.4)",
    backgroundColor: "rgba(251,191,36,0.07)",
  },
  visibilityRowPrivate: {
    borderColor: "#262626",
    backgroundColor: "rgba(23,23,23,0.5)",
  },
  visibilityRowHead: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  visibilityPill: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
    borderWidth: 1,
  },
  visibilityPillPublic: {
    borderColor: "rgba(251,191,36,0.5)",
    backgroundColor: "rgba(251,191,36,0.2)",
  },
  visibilityPillPrivate: {
    borderColor: "#404040",
    backgroundColor: "transparent",
  },
  visibilityPillText: { fontSize: 10, fontWeight: "700" },
  visibilityPillTextPublic: { color: "#fde68a" },
  visibilityPillTextPrivate: { color: "#a3a3a3" },
  visibilityHeadText: { color: "#fafafa", fontSize: 12, fontWeight: "500" },
  visibilityDesc: { color: "#737373", fontSize: 11, marginTop: 3 },

  shelfContainer: {
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
  },
  row: { marginBottom: 14 },
  rowBottles: {
    minHeight: 110,
    alignItems: "flex-end",
    justifyContent: "center",
    gap: 4,
    paddingHorizontal: 2,
  },
  bottleWrap: { alignItems: "center" },
  bottleImg: { height: 110, width: 42 },
  plankLarge: {
    height: 10,
    borderRadius: 2,
    marginTop: 4,
  },

  emptyOverlay: {
    position: "absolute",
    top: 0, left: 0, right: 0, bottom: 0,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyCard: {
    backgroundColor: "rgba(10,10,10,0.9)",
    borderWidth: 1, borderColor: "#262626",
    borderRadius: 10,
    paddingVertical: 14, paddingHorizontal: 18,
    alignItems: "center", gap: 6,
  },
  emptyText: { color: "#a3a3a3", fontSize: 13 },
  emptyLink: { color: "#fbbf24", fontSize: 13, fontWeight: "600" },
});
