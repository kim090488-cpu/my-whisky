import { useEffect, useState } from "react";
import {
  View, Text, TextInput, Pressable, Image, StyleSheet,
  ScrollView, ActivityIndicator, Alert, KeyboardAvoidingView, Platform,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import * as ImageManipulator from "expo-image-manipulator";
import { useRouter, useLocalSearchParams, Stack } from "expo-router";
import { useSession } from "@/lib/auth-context";
import { supabase } from "@/lib/supabase";
import { COLLECTION_CUTOUTS_BUCKET } from "@/lib/uploads";
import { SHELF_THEMES } from "@/lib/shelves/theme";
import { useTranslation } from "@/lib/i18n-context";
import type { ShelfTheme } from "@/types/database";

const API_BASE = process.env.EXPO_PUBLIC_API_BASE ?? "https://dswhiskey.com";
const MAX_EDGE = 2048;
const JPEG_QUALITY = 0.85;

type Stage = "picker" | "removing" | "removed" | "saving";

type ShelfOption = {
  id: string;
  name: string;
  theme: ShelfTheme;
};

type Bottling = {
  id: string;
  name: string;
  name_kr: string | null;
  distillery_name: string | null;
  distillery_name_kr: string | null;
};

export default function AddPhotoScreen() {
  const router = useRouter();
  const { shelf_id } = useLocalSearchParams<{ shelf_id?: string }>();
  const { session } = useSession();
  const { t } = useTranslation("mobileCollection.addPhoto");

  const [shelves, setShelves] = useState<ShelfOption[]>([]);
  const [shelfId, setShelfId] = useState<string>(shelf_id ?? "base");
  const [stage, setStage] = useState<Stage>("picker");
  const [cutoutUri, setCutoutUri] = useState<string | null>(null);
  const [cutoutBytes, setCutoutBytes] = useState<Uint8Array | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [query, setQuery] = useState("");
  const [bottlings, setBottlings] = useState<Bottling[]>([]);
  const [selectedBottling, setSelectedBottling] = useState<Bottling | null>(null);
  const [searching, setSearching] = useState(false);

  // 유저 선반 목록 로드
  useEffect(() => {
    if (!session) return;
    (async () => {
      const { data } = await supabase
        .from("collection_shelves")
        .select("id, name, theme")
        .eq("user_id", session.user.id)
        .order("sort_order")
        .order("created_at");
      setShelves(((data ?? []) as ShelfOption[]));
    })();
  }, [session]);

  // 보틀링 fuzzy 검색 (debounce 250ms)
  useEffect(() => {
    const q = query.trim();
    if (q.length < 1) {
      setBottlings([]);
      return;
    }
    const timer = setTimeout(async () => {
      setSearching(true);
      const { data } = await supabase.rpc("search_bottlings_fuzzy", { q, lim: 8 });
      const rows = (data ?? []) as Array<Record<string, unknown>>;
      setBottlings(
        rows.map((r) => ({
          id: r.id as string,
          name: r.name as string,
          name_kr: (r.name_kr as string | null) ?? null,
          distillery_name: (r.distillery_name as string | null) ?? null,
          distillery_name_kr: (r.distillery_name_kr as string | null) ?? null,
        })),
      );
      setSearching(false);
    }, 250);
    return () => clearTimeout(timer);
  }, [query]);

  async function pickFromCamera() {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      Alert.alert(t("alertCameraPerm"));
      return;
    }
    const picked = await ImagePicker.launchCameraAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 1,
      exif: false,
    });
    if (picked.canceled || picked.assets.length === 0) return;
    await processImage(picked.assets[0].uri);
  }

  async function pickFromLibrary() {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert(t("alertLibraryPerm"));
      return;
    }
    const picked = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 1,
      exif: false,
    });
    if (picked.canceled || picked.assets.length === 0) return;
    await processImage(picked.assets[0].uri);
  }

  async function processImage(sourceUri: string) {
    if (!session) return;
    setError(null);
    setStage("removing");
    try {
      // 리사이즈 + JPEG85 재인코딩 (업로드 용량 ↓)
      const manipulated = await ImageManipulator.manipulateAsync(
        sourceUri,
        [{ resize: { width: MAX_EDGE } }],
        { compress: JPEG_QUALITY, format: ImageManipulator.SaveFormat.JPEG },
      );

      // file:// → ArrayBuffer → base64 data URI
      // (RN/Hermes 는 Blob([ArrayBuffer]) 미지원 → FileReader 경로 대신 직접 변환)
      const srcBuf = await (await fetch(manipulated.uri)).arrayBuffer();
      const dataUri = `data:image/jpeg;base64,${uint8ToBase64(new Uint8Array(srcBuf))}`;

      // 세션 토큰 — API route가 Bearer로 유저 확인
      const { data: { session: s } } = await supabase.auth.getSession();
      const accessToken = s?.access_token;
      if (!accessToken) throw new Error(t("errSessionExpired"));

      const resp = await fetch(`${API_BASE}/api/shelf/remove-background`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({ image: dataUri }),
      });
      if (!resp.ok) {
        const text = await resp.text().catch(() => "");
        let msg = text;
        try {
          const j = JSON.parse(text) as { error?: string };
          if (j.error) msg = j.error;
        } catch {}
        throw new Error(`${resp.status} ${msg.slice(0, 140)}`);
      }

      // RN/Hermes 는 new Blob([ArrayBuffer]) 를 지원 안 함 → Uint8Array + btoa 로 직접 base64 변환
      const buf = await resp.arrayBuffer();
      const u8 = new Uint8Array(buf);
      setCutoutBytes(u8);
      setCutoutUri(`data:image/png;base64,${uint8ToBase64(u8)}`);
      setStage("removed");
    } catch (e) {
      setError(e instanceof Error ? e.message : t("errBgRemovalFail"));
      setStage("picker");
    }
  }

  async function save() {
    if (!session || !cutoutBytes || !selectedBottling) return;
    setStage("saving");
    setError(null);
    try {
      const uuid = cryptoUuid();
      const path = `${session.user.id}/${uuid}.png`;

      const { error: uploadErr } = await supabase.storage
        .from(COLLECTION_CUTOUTS_BUCKET)
        .upload(path, cutoutBytes, {
          contentType: "image/png",
          upsert: false,
        });
      if (uploadErr) throw new Error(uploadErr.message);

      const { error: insertErr } = await supabase.from("collection_items").insert({
        user_id: session.user.id,
        bottling_id: selectedBottling.id,
        status: "owned",
        cutout_url: path,
        shelf_id: shelfId === "base" ? null : shelfId,
      });
      if (insertErr) throw new Error(insertErr.message);

      router.replace(`/collection/shelf/${shelfId}` as never);
    } catch (e) {
      setError(e instanceof Error ? e.message : t("errSaveFail"));
      setStage("removed");
    }
  }

  function retake() {
    setCutoutBytes(null);
    setCutoutUri(null);
    setSelectedBottling(null);
    setQuery("");
    setBottlings([]);
    setError(null);
    setStage("picker");
  }

  if (!session) {
    return (
      <View style={styles.center}>
        <Text style={styles.muted}>{t("loginRequired")}</Text>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: "#0a0a0a" }}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <Stack.Screen options={{ title: t("title") }} />
      <ScrollView contentContainerStyle={styles.container}>
        <Text style={styles.title}>{t("heading")}</Text>
        <Text style={styles.subtitle}>
          {t("subtitle")}
        </Text>

        {/* 미리보기 영역 */}
        <View style={styles.previewBox}>
          {stage === "picker" && (
            <View style={styles.previewEmpty}>
              <Ionicons name="image-outline" size={48} color="#404040" />
              <Text style={styles.muted}>{t("pickPrompt")}</Text>
            </View>
          )}
          {stage === "removing" && (
            <View style={styles.previewEmpty}>
              <ActivityIndicator color="#fbbf24" size="large" />
              <Text style={styles.muted}>{t("removing")}</Text>
              <Text style={styles.hint}>
                {t("removingHint")}
              </Text>
            </View>
          )}
          {(stage === "removed" || stage === "saving") && cutoutUri && (
            <>
              <View style={styles.checker} />
              <Image
                source={{ uri: cutoutUri }}
                style={styles.previewImg}
                resizeMode="contain"
              />
              {stage === "saving" && (
                <View style={styles.previewOverlay}>
                  <ActivityIndicator color="#fbbf24" />
                  <Text style={{ color: "#fafafa", marginTop: 6 }}>{t("saving")}</Text>
                </View>
              )}
            </>
          )}
        </View>

        {error && (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        )}

        {/* 액션 */}
        {stage === "picker" && (
          <View style={styles.pickerRow}>
            <Pressable
              onPress={pickFromCamera}
              style={({ pressed }) => [styles.actionBtn, styles.primaryAction, pressed && { opacity: 0.85 }]}
            >
              <Ionicons name="camera" size={18} color="#0a0a0a" />
              <Text style={styles.primaryActionText}>{t("shoot")}</Text>
            </Pressable>
            <Pressable
              onPress={pickFromLibrary}
              style={({ pressed }) => [styles.actionBtn, styles.secondaryAction, pressed && { opacity: 0.85 }]}
            >
              <Ionicons name="images-outline" size={18} color="#fafafa" />
              <Text style={styles.secondaryActionText}>{t("gallery")}</Text>
            </Pressable>
          </View>
        )}

        {stage === "removed" && (
          <>
            <Pressable
              onPress={retake}
              style={({ pressed }) => [styles.retakeBtn, pressed && { opacity: 0.7 }]}
            >
              <Ionicons name="refresh" size={14} color="#a3a3a3" />
              <Text style={styles.retakeText}>{t("retake")}</Text>
            </Pressable>

            {/* 선반 선택 */}
            <View style={styles.formCard}>
              <Text style={styles.label}>{t("chooseShelfLabel")}</Text>
              <View style={styles.chipRow}>
                <ShelfChip
                  label={t("baseShelfChip")}
                  selected={shelfId === "base"}
                  onPress={() => setShelfId("base")}
                />
                {shelves.map((s) => {
                  const spec = SHELF_THEMES[s.theme];
                  return (
                    <ShelfChip
                      key={s.id}
                      label={`${spec.emoji} ${s.name}`}
                      selected={shelfId === s.id}
                      onPress={() => setShelfId(s.id)}
                    />
                  );
                })}
                <Pressable
                  onPress={() => router.push("/collection/shelf/new" as never)}
                  style={({ pressed }) => [styles.chip, styles.chipDashed, pressed && { opacity: 0.7 }]}
                >
                  <Text style={styles.chipDashedText}>{t("newShelfChip")}</Text>
                </Pressable>
              </View>
            </View>

            {/* 보틀링 검색 */}
            <View style={styles.formCard}>
              <Text style={styles.label}>{t("chooseBottlingLabel")}</Text>
              <TextInput
                value={query}
                onChangeText={(txt) => {
                  setQuery(txt);
                  setSelectedBottling(null);
                }}
                placeholder={t("bottlingPlaceholder")}
                placeholderTextColor="#525252"
                style={styles.input}
              />
              {searching && (
                <Text style={styles.hint}>{t("searching")}</Text>
              )}
              {!selectedBottling && bottlings.length > 0 && (
                <View style={styles.searchResults}>
                  {bottlings.map((b) => (
                    <Pressable
                      key={b.id}
                      onPress={() => {
                        setSelectedBottling(b);
                        setQuery(b.name_kr ?? b.name);
                        setBottlings([]);
                      }}
                      style={({ pressed }) => [
                        styles.searchItem,
                        pressed && { backgroundColor: "#1f1f1f" },
                      ]}
                    >
                      <Text style={styles.searchName}>{b.name_kr ?? b.name}</Text>
                      <Text style={styles.searchDist}>
                        {b.distillery_name_kr ?? b.distillery_name ?? t("distilleryUnknown")}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              )}
              {query.trim().length > 0 && !searching && bottlings.length === 0 && !selectedBottling && (
                <Text style={styles.hint}>
                  {t("emptyResults")}
                </Text>
              )}
            </View>

            <Pressable
              onPress={save}
              disabled={!selectedBottling}
              style={({ pressed }) => [
                styles.saveBtn,
                !selectedBottling && { opacity: 0.4 },
                pressed && { opacity: 0.85 },
              ]}
            >
              <Ionicons name="checkmark" size={18} color="#0a0a0a" />
              <Text style={styles.saveBtnText}>{t("putOnShelf")}</Text>
            </Pressable>
          </>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function ShelfChip({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.chip,
        selected && styles.chipSelected,
        pressed && { opacity: 0.7 },
      ]}
    >
      <Text style={[styles.chipText, selected && styles.chipTextSelected]}>{label}</Text>
    </Pressable>
  );
}

function cryptoUuid(): string {
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

// RN/Hermes 안전 base64 — chunk 로 끊어 String.fromCharCode 스택 폭발 방지
function uint8ToBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode.apply(
      null,
      Array.from(bytes.subarray(i, i + chunk)),
    );
  }
  return btoa(binary);
}

const styles = StyleSheet.create({
  container: { padding: 20, paddingBottom: 48, gap: 16 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: "#0a0a0a", padding: 24 },

  title: { fontSize: 22, fontWeight: "700", color: "#fafafa", letterSpacing: -0.3 },
  subtitle: { color: "#a3a3a3", fontSize: 13 },
  muted: { color: "#737373", fontSize: 13 },
  hint: { color: "#737373", fontSize: 11, marginTop: 6 },

  previewBox: {
    aspectRatio: 3 / 4,
    width: "100%",
    borderRadius: 14,
    overflow: "hidden",
    backgroundColor: "#000",
    borderWidth: 1,
    borderColor: "#262626",
    position: "relative",
  },
  previewEmpty: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },
  previewImg: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, width: "100%", height: "100%" },
  checker: {
    position: "absolute", top: 0, left: 0, right: 0, bottom: 0,
    backgroundColor: "#1a1a1a",
  },
  previewOverlay: {
    position: "absolute", top: 0, left: 0, right: 0, bottom: 0,
    backgroundColor: "rgba(0,0,0,0.6)",
    alignItems: "center", justifyContent: "center",
  },

  errorBox: {
    borderWidth: 1, borderColor: "rgba(244,63,94,0.3)",
    backgroundColor: "rgba(244,63,94,0.08)",
    borderRadius: 8, padding: 12,
  },
  errorText: { color: "#fca5a5", fontSize: 12 },

  pickerRow: { flexDirection: "row", gap: 10 },
  actionBtn: {
    flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6,
    paddingVertical: 14, borderRadius: 10,
  },
  primaryAction: { backgroundColor: "#fbbf24" },
  primaryActionText: { color: "#0a0a0a", fontSize: 14, fontWeight: "700" },
  secondaryAction: {
    borderWidth: 1, borderColor: "#262626", backgroundColor: "#111",
  },
  secondaryActionText: { color: "#fafafa", fontSize: 14, fontWeight: "600" },

  retakeBtn: {
    alignSelf: "flex-start",
    flexDirection: "row", alignItems: "center", gap: 4,
    paddingHorizontal: 10, paddingVertical: 6,
  },
  retakeText: { color: "#a3a3a3", fontSize: 12 },

  formCard: {
    padding: 14, borderRadius: 12,
    backgroundColor: "#111", borderWidth: 1, borderColor: "#262626",
    gap: 10,
  },
  label: { color: "#a3a3a3", fontSize: 12, fontWeight: "600" },

  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  chip: {
    paddingHorizontal: 12, paddingVertical: 7,
    borderRadius: 8, borderWidth: 1, borderColor: "#262626",
    backgroundColor: "#171717",
  },
  chipSelected: {
    borderColor: "#fbbf24",
    backgroundColor: "rgba(251,191,36,0.1)",
  },
  chipText: { color: "#a3a3a3", fontSize: 12 },
  chipTextSelected: { color: "#fbbf24", fontWeight: "600" },
  chipDashed: {
    borderStyle: "dashed",
    backgroundColor: "transparent",
  },
  chipDashedText: { color: "#737373", fontSize: 12 },

  input: {
    backgroundColor: "#0a0a0a",
    borderWidth: 1, borderColor: "#262626",
    color: "#fafafa",
    paddingHorizontal: 12, paddingVertical: 10,
    borderRadius: 8, fontSize: 14,
  },
  searchResults: {
    borderWidth: 1, borderColor: "#262626",
    borderRadius: 8, backgroundColor: "#0a0a0a",
    overflow: "hidden",
  },
  searchItem: {
    paddingHorizontal: 12, paddingVertical: 10,
    borderBottomWidth: 1, borderBottomColor: "#1a1a1a",
  },
  searchName: { color: "#fafafa", fontSize: 13, fontWeight: "500" },
  searchDist: { color: "#737373", fontSize: 11, marginTop: 2 },

  saveBtn: {
    flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6,
    backgroundColor: "#fbbf24",
    paddingVertical: 14, borderRadius: 10,
  },
  saveBtnText: { color: "#0a0a0a", fontSize: 15, fontWeight: "700" },
});
