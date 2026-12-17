import { useEffect, useState } from "react";
import {
  View, Text, TextInput, Pressable, StyleSheet,
  KeyboardAvoidingView, Platform, Alert, ActivityIndicator,
} from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-aware-scroll-view";
import { useLocalSearchParams, useRouter, Stack } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { supabase } from "@/lib/supabase";
import { useSession } from "@/lib/auth-context";
import { CASK_LABEL, BOTTLER_LABEL, COUNTRY_FLAG } from "@/lib/format";
import { useTranslation } from "@/lib/i18n-context";
import type { CaskType, BottlerKind, WhiskyCountry } from "@/types/database";

type DuplicateHit = {
  id: string;
  name: string;
  name_kr: string | null;
  age_years: number | null;
  distillery_name: string;
  distillery_name_kr: string | null;
  country: WhiskyCountry;
  tasting_count: number;
};

const CASKS: CaskType[] = ["bourbon", "sherry", "port", "wine", "rum", "virgin_oak", "refill", "mixed", "other", "unknown"];
const BOTTLERS: BottlerKind[] = ["official", "independent", "private"];

type BarcodeSource = "manufacturer" | "importer" | "retailer" | "unknown";

export default function NewBottling() {
  const { barcode, prefillName } = useLocalSearchParams<{
    barcode?: string;
    prefillName?: string;
  }>();
  const router = useRouter();
  const { session } = useSession();
  const { t } = useTranslation("mobileWhisky.new");
  const { t: tBarcodeLong } = useTranslation("mobileWhisky.barcodeSourceLong");
  const SOURCE_OPTIONS: { key: BarcodeSource; label: string }[] = [
    { key: "manufacturer", label: tBarcodeLong("manufacturer") },
    { key: "importer", label: tBarcodeLong("importer") },
    { key: "retailer", label: tBarcodeLong("retailer") },
    { key: "unknown", label: tBarcodeLong("unknown") },
  ];

  const [nameKr, setNameKr] = useState(prefillName ?? "");
  const [name, setName] = useState("");
  const [ageYears, setAgeYears] = useState("");
  const [abv, setAbv] = useState("");
  const [caskType, setCaskType] = useState<CaskType>("unknown");
  const [bottler, setBottler] = useState<BottlerKind>("official");
  const [source, setSource] = useState<BarcodeSource>("unknown");
  const [place, setPlace] = useState("");
  const [price, setPrice] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [dupes, setDupes] = useState<DuplicateHit[]>([]);
  const [dupeChecking, setDupeChecking] = useState(false);
  const [dupeDismissed, setDupeDismissed] = useState(false);

  const [placeSuggestions, setPlaceSuggestions] = useState<string[]>([]);
  const [showPlaceSuggestions, setShowPlaceSuggestions] = useState(false);

  // 한글 이름 입력에 debounce 검색 — 이미 등록된 유사 이름 노출
  useEffect(() => {
    const q = nameKr.trim();
    if (q.length < 2) {
      setDupes([]);
      setDupeChecking(false);
      return;
    }
    setDupeChecking(true);
    const safe = q.replace(/[%_\\]/g, (m) => `\\${m}`);
    const pattern = `%${safe}%`;
    let cancelled = false;
    const timer = setTimeout(async () => {
      const [krRes, enRes] = await Promise.all([
        supabase
          .from("bottling_card_stats")
          .select("id, name, name_kr, age_years, distillery_name, distillery_name_kr, country, tasting_count")
          .ilike("name_kr", pattern)
          .limit(5),
        supabase
          .from("bottling_card_stats")
          .select("id, name, name_kr, age_years, distillery_name, distillery_name_kr, country, tasting_count")
          .ilike("name", pattern)
          .limit(5),
      ]);
      if (cancelled) return;
      const map = new Map<string, DuplicateHit>();
      for (const row of [...(krRes.data ?? []), ...(enRes.data ?? [])] as DuplicateHit[]) {
        if (!map.has(row.id)) map.set(row.id, row);
      }
      setDupes(Array.from(map.values()).slice(0, 5));
      setDupeChecking(false);
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(timer);
      setDupeChecking(false);
    };
  }, [nameKr]);

  // 판매처 자동완성 — 다른 사용자가 price_records에 남긴 place 값에서 검색
  useEffect(() => {
    const q = place.trim();
    if (q.length < 1) {
      setPlaceSuggestions([]);
      return;
    }
    const safe = q.replace(/[%_\\]/g, (m) => `\\${m}`);
    const pattern = `%${safe}%`;
    let cancelled = false;
    const timer = setTimeout(async () => {
      const { data } = await supabase
        .from("price_records")
        .select("place")
        .not("place", "is", null)
        .ilike("place", pattern)
        .limit(30);
      if (cancelled) return;
      const freq = new Map<string, number>();
      for (const row of (data ?? []) as { place: string | null }[]) {
        const v = (row.place ?? "").trim();
        if (!v) continue;
        freq.set(v, (freq.get(v) ?? 0) + 1);
      }
      const sorted = Array.from(freq.entries())
        .sort((a, b) => b[1] - a[1])
        .map(([v]) => v)
        .slice(0, 8);
      setPlaceSuggestions(sorted);
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [place]);

  function intOrNull(v: string): number | null {
    const s = v.trim();
    if (!s) return null;
    const n = Number(s);
    return Number.isFinite(n) ? Math.trunc(n) : null;
  }
  function numOrNull(v: string): number | null {
    const s = v.trim();
    if (!s) return null;
    const n = Number(s);
    return Number.isFinite(n) ? n : null;
  }

  async function submit() {
    if (!session || saving) return;
    setError(null);
    const nk = nameKr.trim();
    const n = name.trim();
    if (!nk) { setError(t("errNameKrRequired")); return; }
    if (nk.length > 200) { setError(t("errNameKrLen")); return; }
    if (n.length > 200) { setError(t("errNameLen")); return; }
    const finalName = n || nk;

    const age = intOrNull(ageYears);
    if (age !== null && (age < 0 || age > 100)) { setError(t("errAgeRange")); return; }
    const abvN = numOrNull(abv);
    if (abvN !== null && (abvN < 20 || abvN > 80)) { setError(t("errAbvRange")); return; }

    const placeTrim = place.trim();
    if (placeTrim.length > 100) { setError(t("errPlaceLen")); return; }
    const priceN = numOrNull(price);
    if (priceN !== null && (priceN <= 0 || priceN > 100_000_000)) {
      setError(t("errPriceRange"));
      return;
    }

    setSaving(true);
    const { data, error: insertError } = await supabase
      .from("bottlings")
      .insert({
        name: finalName,
        name_kr: nk,
        age_years: age,
        abv: abvN,
        cask_type: caskType,
        bottler,
        bottle_size_ml: 700,
        created_by: session.user.id,
      } as never)
      .select("id")
      .single();
    if (insertError) {
      setSaving(false);
      Alert.alert(t("alertRegisterFail"), insertError.message);
      return;
    }
    const newId = (data as unknown as { id: string } | null)?.id;
    if (newId && barcode) {
      const { error: barcodeError } = await supabase
        .from("bottling_barcodes")
        .insert({
          bottling_id: newId,
          barcode,
          source,
          created_by: session.user.id,
        } as never);
      if (barcodeError && !/duplicate|unique/i.test(barcodeError.message)) {
        // 위스키 등록은 됐으니 진행하되 유저에게 알림
        Alert.alert(t("alertBarcodeFailTitle"), t("alertBarcodeFailMsg", { msg: barcodeError.message }));
      }
    }
    if (newId && (placeTrim || priceN !== null)) {
      const { error: priceError } = await supabase
        .from("price_records")
        .insert({
          bottling_id: newId,
          user_id: session.user.id,
          price: priceN,
          currency: "KRW",
          source: "retail",
          place: placeTrim || null,
        } as never);
      if (priceError) {
        Alert.alert(t("alertPriceFailTitle"), t("alertPriceFailMsg", { msg: priceError.message }));
      }
    }
    setSaving(false);
    if (newId) router.replace(`/(tabs)/whiskies/${newId}` as never);
    else router.back();
  }

  if (!session) {
    return <View style={styles.center}><Text style={styles.muted}>{t("loginRequired")}</Text></View>;
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: "#0a0a0a" }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <Stack.Screen options={{ title: t("title") }} />
      <KeyboardAwareScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled" enableOnAndroid extraScrollHeight={80}>
        {barcode && (
          <View style={{ gap: 8 }}>
            <View style={styles.barcodeCard}>
              <Text style={styles.barcodeLabel}>{t("scannedLabel")}</Text>
              <Text style={styles.barcodeValue}>{barcode}</Text>
            </View>
            <Text style={styles.label}>{t("scannedKindLabel")}</Text>
            <View style={styles.pillWrap}>
              {SOURCE_OPTIONS.map((opt) => (
                <Pressable
                  key={opt.key}
                  onPress={() => setSource(opt.key)}
                  style={({ pressed }) => [styles.pill, source === opt.key && styles.pillActive, pressed && { opacity: 0.7 }]}
                >
                  <Text style={[styles.pillText, source === opt.key && styles.pillTextActive]}>{opt.label}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        )}
        <Text style={styles.lead}>{t("lead")}</Text>

        <View style={{ gap: 6 }}>
          <View style={styles.labelRow}>
            <Text style={styles.label}>{t("nameKrLabel")}</Text>
            {dupeChecking && <ActivityIndicator size="small" color="#737373" />}
          </View>
          <TextInput
            value={nameKr}
            onChangeText={(v) => { setNameKr(v); setDupeDismissed(false); }}
            maxLength={200}
            placeholder={t("nameKrPlaceholder")}
            placeholderTextColor="#525252" style={styles.input}
          />
          {!dupeDismissed && dupes.length > 0 && (
            <View style={styles.dupeCard}>
              <View style={styles.dupeHead}>
                <View style={styles.dupeHeadLeft}>
                  <Ionicons name="warning-outline" size={14} color="#fbbf24" />
                  <Text style={styles.dupeTitle}>{t("dupTitle")}</Text>
                </View>
                <Pressable onPress={() => setDupeDismissed(true)} hitSlop={8}>
                  <Text style={styles.dupeDismiss}>{t("dupDismiss")}</Text>
                </Pressable>
              </View>
              <Text style={styles.dupeHint}>{t("dupHint")}</Text>
              <View style={{ gap: 6 }}>
                {dupes.map((d) => (
                  <Pressable
                    key={d.id}
                    onPress={() => router.replace(`/(tabs)/whiskies/${d.id}` as never)}
                    style={({ pressed }) => [styles.dupeRow, pressed && { opacity: 0.7 }]}
                  >
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text style={styles.dupeDist} numberOfLines={1}>
                        {COUNTRY_FLAG[d.country]}{" "}
                        {d.distillery_name_kr ?? d.distillery_name}
                      </Text>
                      <Text style={styles.dupeName} numberOfLines={2}>
                        {d.name_kr ?? d.name}
                        {d.age_years !== null ? ` · ${t("ageSuffix", { n: d.age_years })}` : ""}
                      </Text>
                    </View>
                    <View style={styles.dupeMetaCol}>
                      <Text style={styles.dupeCount}>{t("dupNoteCount", { count: d.tasting_count })}</Text>
                      <Ionicons name="chevron-forward" size={14} color="#525252" />
                    </View>
                  </Pressable>
                ))}
              </View>
            </View>
          )}
        </View>

        <View style={{ gap: 6 }}>
          <Text style={styles.label}>{t("nameLabel")}</Text>
          <TextInput
            value={name} onChangeText={setName} maxLength={200}
            placeholder={t("namePlaceholder")}
            placeholderTextColor="#525252" style={styles.input}
          />
        </View>

        <View style={styles.row}>
          <View style={{ flex: 1, gap: 6 }}>
            <Text style={styles.label}>{t("ageLabel")}</Text>
            <TextInput value={ageYears} onChangeText={setAgeYears} keyboardType="number-pad" maxLength={3} placeholder={t("agePlaceholder")} placeholderTextColor="#525252" style={styles.input} />
          </View>
          <View style={{ flex: 1, gap: 6 }}>
            <Text style={styles.label}>{t("abvLabel")}</Text>
            <TextInput value={abv} onChangeText={setAbv} keyboardType="decimal-pad" maxLength={5} placeholder={t("abvPlaceholder")} placeholderTextColor="#525252" style={styles.input} />
          </View>
        </View>

        <View style={{ gap: 6 }}>
          <Text style={styles.label}>{t("caskLabel")}</Text>
          <View style={styles.pillWrap}>
            {CASKS.map((c) => (
              <Pressable key={c} onPress={() => setCaskType(c)} style={({ pressed }) => [styles.pill, caskType === c && styles.pillActive, pressed && { opacity: 0.7 }]}>
                <Text style={[styles.pillText, caskType === c && styles.pillTextActive]}>{CASK_LABEL[c]}</Text>
              </Pressable>
            ))}
          </View>
        </View>

        <View style={{ gap: 6 }}>
          <Text style={styles.label}>{t("bottlerLabel")}</Text>
          <View style={styles.pillWrap}>
            {BOTTLERS.map((b) => (
              <Pressable key={b} onPress={() => setBottler(b)} style={({ pressed }) => [styles.pill, bottler === b && styles.pillActive, pressed && { opacity: 0.7 }]}>
                <Text style={[styles.pillText, bottler === b && styles.pillTextActive]}>{BOTTLER_LABEL[b]}</Text>
              </Pressable>
            ))}
          </View>
        </View>

        <View style={{ gap: 6 }}>
          <Text style={styles.label}>{t("placeLabel")}</Text>
          <TextInput
            value={place}
            onChangeText={(v) => { setPlace(v); setShowPlaceSuggestions(true); }}
            onFocus={() => setShowPlaceSuggestions(true)}
            maxLength={100}
            placeholder={t("placePlaceholder")}
            placeholderTextColor="#525252"
            style={styles.input}
            autoCapitalize="none"
            autoCorrect={false}
          />
          {showPlaceSuggestions && placeSuggestions.filter((s) => s !== place.trim()).length > 0 && (
            <View style={styles.suggestCard}>
              <Text style={styles.suggestHint}>{t("placeSuggestHint")}</Text>
              <View style={{ gap: 4 }}>
                {placeSuggestions
                  .filter((s) => s !== place.trim())
                  .slice(0, 6)
                  .map((s) => (
                    <Pressable
                      key={s}
                      onPress={() => { setPlace(s); setShowPlaceSuggestions(false); }}
                      style={({ pressed }) => [styles.suggestRow, pressed && { opacity: 0.7 }]}
                    >
                      <Ionicons name="storefront-outline" size={13} color="#a3a3a3" />
                      <Text style={styles.suggestText} numberOfLines={1}>{s}</Text>
                    </Pressable>
                  ))}
              </View>
            </View>
          )}
        </View>

        <View style={{ gap: 6 }}>
          <Text style={styles.label}>{t("priceLabel")}</Text>
          <TextInput
            value={price}
            onChangeText={setPrice}
            keyboardType="number-pad"
            maxLength={10}
            placeholder={t("pricePlaceholder")}
            placeholderTextColor="#525252"
            style={styles.input}
          />
        </View>

        {error && <Text style={styles.error}>{error}</Text>}

        <Pressable onPress={submit} disabled={saving || !nameKr.trim()}
          style={({ pressed }) => [styles.submit, (saving || !nameKr.trim()) && { opacity: 0.5 }, pressed && { opacity: 0.85 }]}>
          <Text style={styles.submitText}>{saving ? t("submitBusy") : t("submit")}</Text>
        </Pressable>
        <Pressable onPress={() => router.back()}><Text style={styles.cancel}>{t("cancel")}</Text></Pressable>
      </KeyboardAwareScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: "#0a0a0a", padding: 24 },
  muted: { color: "#737373", textAlign: "center" },
  container: { padding: 16, gap: 14, paddingBottom: 40 },
  lead: { color: "#a3a3a3", fontSize: 12, lineHeight: 18 },
  label: { color: "#a3a3a3", fontSize: 11, textTransform: "uppercase", letterSpacing: 0.5 },
  input: {
    backgroundColor: "#171717", borderWidth: 1, borderColor: "#262626",
    color: "#fafafa", paddingHorizontal: 12, paddingVertical: 10, borderRadius: 8, fontSize: 14,
  },
  row: { flexDirection: "row", gap: 10 },
  pillWrap: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  pill: { paddingHorizontal: 10, paddingVertical: 7, borderRadius: 20, borderWidth: 1, borderColor: "#262626", backgroundColor: "#171717" },
  pillActive: { borderColor: "#fbbf24", backgroundColor: "rgba(251, 191, 36, 0.1)" },
  pillText: { color: "#a3a3a3", fontSize: 12 },
  pillTextActive: { color: "#fbbf24", fontWeight: "600" },
  error: { color: "#fca5a5", fontSize: 12 },
  submit: { backgroundColor: "#fbbf24", paddingVertical: 13, borderRadius: 8, alignItems: "center", marginTop: 8 },
  submitText: { color: "#0a0a0a", fontWeight: "700", fontSize: 15 },
  cancel: { color: "#737373", textAlign: "center", padding: 12 },
  barcodeCard: {
    backgroundColor: "rgba(251, 191, 36, 0.08)",
    borderWidth: 1, borderColor: "rgba(251, 191, 36, 0.35)",
    borderRadius: 8, padding: 12, gap: 4,
  },
  barcodeLabel: { color: "#a3a3a3", fontSize: 10, textTransform: "uppercase", letterSpacing: 0.5 },
  barcodeValue: { color: "#fbbf24", fontSize: 14, fontWeight: "600", letterSpacing: 1 },

  labelRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },

  dupeCard: {
    marginTop: 6,
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "rgba(251,191,36,0.35)",
    backgroundColor: "rgba(251,191,36,0.06)",
    gap: 8,
  },
  dupeHead: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  dupeHeadLeft: { flexDirection: "row", alignItems: "center", gap: 6 },
  dupeTitle: { color: "#fde68a", fontSize: 12, fontWeight: "700" },
  dupeDismiss: { color: "#a3a3a3", fontSize: 11 },
  dupeHint: { color: "#a3a3a3", fontSize: 11, lineHeight: 16 },
  dupeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 10,
    borderRadius: 8,
    backgroundColor: "#171717",
    borderWidth: 1,
    borderColor: "#262626",
  },
  dupeDist: { color: "#a3a3a3", fontSize: 11 },
  dupeName: { color: "#fafafa", fontSize: 13, fontWeight: "500", marginTop: 2 },
  dupeMetaCol: { alignItems: "flex-end", gap: 2 },
  dupeCount: { color: "#737373", fontSize: 10 },

  suggestCard: {
    marginTop: 4,
    padding: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#262626",
    backgroundColor: "#141414",
    gap: 6,
  },
  suggestHint: { color: "#737373", fontSize: 10 },
  suggestRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 6,
    backgroundColor: "#1c1c1c",
  },
  suggestText: { color: "#e5e5e5", fontSize: 13, flex: 1 },
});
