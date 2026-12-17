import { useCallback, useEffect, useState } from "react";
import {
  View, Text, ScrollView, Pressable, Image, StyleSheet,
  ActivityIndicator, Share,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import Svg, { Rect, Path, Ellipse, Text as SvgText } from "react-native-svg";
import { useRouter, useLocalSearchParams, Stack } from "expo-router";
import { supabase } from "@/lib/supabase";
import { bottlingImageUrl, collectionCutoutUrl } from "@/lib/uploads";
import { SHELF_THEMES } from "@/lib/shelves/theme";
import type { CollectionStatus, ShelfTheme, WhiskyCountry } from "@/types/database";
import { useTranslation } from "@/lib/i18n-context";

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

type PublicShelfMeta = {
  name: string;
  theme: ShelfTheme;
  owner: {
    username: string;
    display_name: string | null;
    avatar_url: string | null;
  };
};

export default function PublicShelfDetailScreen() {
  const router = useRouter();
  const { t } = useTranslation("mobileShelf");
  const { username: rawUsername, id } = useLocalSearchParams<{
    username: string;
    id: string;
  }>();
  const username =
    typeof rawUsername === "string" ? rawUsername.toLowerCase() : "";

  const [meta, setMeta] = useState<PublicShelfMeta | null>(null);
  const [bottles, setBottles] = useState<ShelfBottle[]>([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  const load = useCallback(async () => {
    if (!username || !id) return;
    setLoading(true);
    setNotFound(false);

    const { data: profile } = await supabase
      .from("profiles")
      .select("id, username, display_name, avatar_url")
      .eq("username", username)
      .maybeSingle();
    if (!profile) {
      setNotFound(true);
      setLoading(false);
      return;
    }

    const { data: shelf } = await supabase
      .from("collection_shelves")
      .select("id, name, theme, is_public, user_id")
      .eq("id", id)
      .maybeSingle();
    if (!shelf || !shelf.is_public || shelf.user_id !== profile.id) {
      setNotFound(true);
      setLoading(false);
      return;
    }

    const { data: items } = await supabase
      .from("collection_items")
      .select("id, bottling_id, status, cutout_url, created_at")
      .eq("shelf_id", id)
      .order("created_at", { ascending: false });

    const ids = (items ?? [])
      .map((it) => it.bottling_id)
      .filter((x): x is string => typeof x === "string");
    const bottlingMap = new Map<
      string,
      Omit<ShelfBottle, "itemId" | "status" | "bottlingId" | "cutout_url">
    >();
    if (ids.length > 0) {
      const { data: rows } = await supabase
        .from("bottling_card_stats")
        .select(
          "id, name, name_kr, distillery_name, distillery_name_kr, country, label_image_url",
        )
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

    setMeta({
      name: shelf.name,
      theme: shelf.theme as ShelfTheme,
      owner: {
        username: profile.username,
        display_name: profile.display_name,
        avatar_url: profile.avatar_url,
      },
    });
    setBottles(next);
    setLoading(false);
  }, [username, id]);

  useEffect(() => {
    void load();
  }, [load]);

  async function onShare() {
    if (!meta) return;
    const url = `${PUBLIC_WEB_BASE}/profile/${meta.owner.username}/shelf/${id}`;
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

  if (loading) {
    return (
      <View style={styles.center}>
        <Stack.Screen options={{ title: "" }} />
        <ActivityIndicator color="#fbbf24" />
      </View>
    );
  }

  if (notFound || !meta) {
    return (
      <View style={styles.center}>
        <Stack.Screen options={{ title: "" }} />
        <Ionicons name="alert-circle-outline" size={40} color="#737373" />
        <Text style={styles.muted}>{t("notFound")}</Text>
        <Pressable onPress={() => router.replace("/community/shelves" as never)}>
          <Text style={styles.link}>{t("browsePublic")}</Text>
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
  const ownerName = meta.owner.display_name || `@${meta.owner.username}`;
  const avatarInitial = ownerName.trim().charAt(0).toUpperCase();

  return (
    <View style={styles.container}>
      <Stack.Screen
        options={{
          title: meta.name,
          headerRight: () => (
            <Pressable onPress={onShare} hitSlop={8}>
              <Ionicons name="share-outline" size={22} color="#fbbf24" />
            </Pressable>
          ),
        }}
      />
      <ScrollView contentContainerStyle={styles.scroll}>
        <Pressable
          onPress={() =>
            router.push(`/profile/${meta.owner.username}` as never)
          }
          style={({ pressed }) => [styles.author, pressed && { opacity: 0.6 }]}
        >
          {meta.owner.avatar_url ? (
            <Image
              source={{ uri: meta.owner.avatar_url }}
              style={styles.avatar}
            />
          ) : (
            <View style={styles.avatarPlaceholder}>
              <Text style={styles.avatarText}>{avatarInitial}</Text>
            </View>
          )}
          <View style={{ flex: 1 }}>
            <Text style={styles.authorName}>{ownerName}</Text>
            <Text style={styles.authorHandle}>@{meta.owner.username}</Text>
          </View>
          <Ionicons name="chevron-forward" size={16} color="#525252" />
        </Pressable>

        <View style={styles.header}>
          <Text style={styles.title}>
            {spec.emoji}  {meta.name}
          </Text>
          <Text style={styles.subtitle}>
            {spec.label} · {t("bottlesCount", { count: bottles.length })}
          </Text>
        </View>

        <View style={{ marginTop: 16 }}>
          <LinearGradient
            colors={spec.containerGradient}
            style={[styles.shelfContainer, { borderColor: spec.containerBorder }]}
          >
            {rows.map((row, i) => (
              <ShelfRow key={i} bottles={row} plankGradient={spec.plankGradient} />
            ))}
          </LinearGradient>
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
  author: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 10,
    marginBottom: 14,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#262626",
    backgroundColor: "#171717",
  },
  avatar: { width: 36, height: 36, borderRadius: 18 },
  avatarPlaceholder: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "rgba(180, 83, 9, 0.3)",
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { color: "#fde68a", fontSize: 14, fontWeight: "600" },
  authorName: { color: "#fafafa", fontSize: 14, fontWeight: "600" },
  authorHandle: { color: "#737373", fontSize: 11, marginTop: 2 },

  header: { marginBottom: 4 },
  title: { fontSize: 24, fontWeight: "700", color: "#fafafa", letterSpacing: -0.4 },
  subtitle: { marginTop: 4, color: "#a3a3a3", fontSize: 13 },

  shelfContainer: {
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
  },
  row: { marginBottom: 14 },
  rowBottles: { alignItems: "flex-end", gap: 6, paddingHorizontal: 4 },
  plankLarge: { height: 10, borderRadius: 2, marginTop: 4 },
  bottleWrap: { height: 110 },
  bottleImg: { height: 110, width: 42 },
});
