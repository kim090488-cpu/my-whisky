import { useEffect, useState } from "react";
import {
  View, Text, TextInput, Pressable, StyleSheet,
  KeyboardAvoidingView, Platform, Alert, ActivityIndicator,
} from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-aware-scroll-view";
import { useRouter, Stack } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { supabase } from "@/lib/supabase";
import { useSession } from "@/lib/auth-context";
import { COUNTRY_FLAG, COUNTRY_LABEL } from "@/lib/format";
import type { WhiskyCountry, DistilleryStatus } from "@/types/database";

type DuplicateHit = {
  id: string;
  name: string;
  name_kr: string | null;
  country: WhiskyCountry;
  region: string | null;
  founded_year: number | null;
};

const COUNTRIES: WhiskyCountry[] = [
  "scotland", "ireland", "usa", "canada", "japan", "india",
  "taiwan", "australia", "france", "sweden", "germany", "south_korea", "other",
];

const STATUSES: { v: DistilleryStatus; l: string }[] = [
  { v: "active", l: "가동 중" },
  { v: "silent", l: "침묵" },
  { v: "closed", l: "폐쇄" },
  { v: "demolished", l: "철거" },
  { v: "planned", l: "예정" },
];

const THIS_YEAR = new Date().getFullYear();

export default function NewDistillery() {
  const router = useRouter();
  const { session } = useSession();

  const [name, setName] = useState("");
  const [nameKr, setNameKr] = useState("");
  const [country, setCountry] = useState<WhiskyCountry>("scotland");
  const [region, setRegion] = useState("");
  const [status, setStatus] = useState<DistilleryStatus>("active");
  const [foundedYear, setFoundedYear] = useState("");
  const [website, setWebsite] = useState("");
  const [description, setDescription] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [dupes, setDupes] = useState<DuplicateHit[]>([]);
  const [dupeChecking, setDupeChecking] = useState(false);
  const [dupeDismissed, setDupeDismissed] = useState(false);

  // 영문 이름 + 국가 조합 중복 체크 (unique 제약 보호)
  useEffect(() => {
    const q = name.trim();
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
      const { data } = await supabase
        .from("distilleries")
        .select("id, name, name_kr, country, region, founded_year")
        .eq("country", country)
        .ilike("name", pattern)
        .limit(5);
      if (cancelled) return;
      setDupes((data ?? []) as DuplicateHit[]);
      setDupeChecking(false);
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(timer);
      setDupeChecking(false);
    };
  }, [name, country]);

  function intOrNull(v: string): number | null {
    const s = v.trim();
    if (!s) return null;
    const n = Number(s);
    return Number.isFinite(n) ? Math.trunc(n) : null;
  }

  async function submit() {
    if (!session || saving) return;
    setError(null);
    const n = name.trim();
    const nk = nameKr.trim();
    if (!n) { setError("영문 이름은 필수예요."); return; }
    if (n.length > 100) { setError("영문 이름 100자 이내"); return; }
    if (nk.length > 100) { setError("한글 이름 100자 이내"); return; }

    const founded = intOrNull(foundedYear);
    if (founded !== null && (founded < 1500 || founded > THIS_YEAR + 1)) {
      setError(`설립 연도 1500~${THIS_YEAR + 1}`);
      return;
    }

    const web = website.trim();
    if (web) {
      try {
        const u = new URL(web);
        if (u.protocol !== "http:" && u.protocol !== "https:") {
          setError("웹사이트는 http/https 만 가능");
          return;
        }
      } catch {
        setError("웹사이트 URL 형식이 잘못됐어요");
        return;
      }
    }

    const desc = description.trim();
    if (desc.length > 2000) { setError("소개는 2000자 이내"); return; }

    setSaving(true);
    const { data, error: insertError } = await supabase
      .from("distilleries")
      .insert({
        name: n,
        name_kr: nk || null,
        country,
        region: region.trim() || null,
        status,
        founded_year: founded,
        website: web || null,
        description: desc || null,
        created_by: session.user.id,
      } as never)
      .select("id")
      .single();
    setSaving(false);
    if (insertError) {
      if (/duplicate|unique/i.test(insertError.message)) {
        Alert.alert("중복", "같은 국가에 동일 이름의 증류소가 이미 있어요.");
      } else {
        Alert.alert("등록 실패", insertError.message);
      }
      return;
    }
    const newId = (data as unknown as { id: string } | null)?.id;
    if (newId) router.replace(`/distilleries/${newId}` as never);
    else router.back();
  }

  if (!session) {
    return <View style={styles.center}><Text style={styles.muted}>로그인 후 이용 가능합니다.</Text></View>;
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: "#0a0a0a" }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <Stack.Screen options={{ title: "새 증류소 등록" }} />
      <KeyboardAwareScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled" enableOnAndroid extraScrollHeight={80}>
        <Text style={styles.lead}>최소 영문 이름 + 국가만 입력하면 됩니다. 나머지는 나중에 수정 가능.</Text>

        <View style={{ gap: 6 }}>
          <View style={styles.labelRow}>
            <Text style={styles.label}>영문 이름 *</Text>
            {dupeChecking && <ActivityIndicator size="small" color="#737373" />}
          </View>
          <TextInput
            value={name}
            onChangeText={(v) => { setName(v); setDupeDismissed(false); }}
            maxLength={100}
            placeholder="예: Glenfiddich"
            placeholderTextColor="#525252"
            style={styles.input}
            autoCapitalize="words"
            autoCorrect={false}
          />
          {!dupeDismissed && dupes.length > 0 && (
            <View style={styles.dupeCard}>
              <View style={styles.dupeHead}>
                <View style={styles.dupeHeadLeft}>
                  <Ionicons name="warning-outline" size={14} color="#fbbf24" />
                  <Text style={styles.dupeTitle}>이미 등록된 증류소가 있어요</Text>
                </View>
                <Pressable onPress={() => setDupeDismissed(true)} hitSlop={8}>
                  <Text style={styles.dupeDismiss}>무시</Text>
                </Pressable>
              </View>
              <Text style={styles.dupeHint}>중복 등록을 피해주세요. 탭하면 상세로 이동해요.</Text>
              <View style={{ gap: 6 }}>
                {dupes.map((d) => (
                  <Pressable
                    key={d.id}
                    onPress={() => router.replace(`/distilleries/${d.id}` as never)}
                    style={({ pressed }) => [styles.dupeRow, pressed && { opacity: 0.7 }]}
                  >
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text style={styles.dupeDist} numberOfLines={1}>
                        {COUNTRY_FLAG[d.country]} {COUNTRY_LABEL[d.country]}
                        {d.region ? ` · ${d.region}` : ""}
                      </Text>
                      <Text style={styles.dupeName} numberOfLines={2}>
                        {d.name_kr ?? d.name}
                        {d.founded_year ? ` · ${d.founded_year}` : ""}
                      </Text>
                    </View>
                    <Ionicons name="chevron-forward" size={14} color="#525252" />
                  </Pressable>
                ))}
              </View>
            </View>
          )}
        </View>

        <View style={{ gap: 6 }}>
          <Text style={styles.label}>한글 이름</Text>
          <TextInput
            value={nameKr}
            onChangeText={setNameKr}
            maxLength={100}
            placeholder="예: 글렌피딕"
            placeholderTextColor="#525252"
            style={styles.input}
          />
        </View>

        <View style={{ gap: 6 }}>
          <Text style={styles.label}>국가 *</Text>
          <View style={styles.pillWrap}>
            {COUNTRIES.map((c) => (
              <Pressable
                key={c}
                onPress={() => setCountry(c)}
                style={({ pressed }) => [styles.pill, country === c && styles.pillActive, pressed && { opacity: 0.7 }]}
              >
                <Text style={[styles.pillText, country === c && styles.pillTextActive]}>
                  {COUNTRY_FLAG[c]} {COUNTRY_LABEL[c]}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>

        <View style={{ gap: 6 }}>
          <Text style={styles.label}>지역</Text>
          <TextInput
            value={region}
            onChangeText={setRegion}
            maxLength={50}
            placeholder="예: Speyside, Islay, Kentucky"
            placeholderTextColor="#525252"
            style={styles.input}
          />
        </View>

        <View style={{ gap: 6 }}>
          <Text style={styles.label}>상태</Text>
          <View style={styles.pillWrap}>
            {STATUSES.map((s) => (
              <Pressable
                key={s.v}
                onPress={() => setStatus(s.v)}
                style={({ pressed }) => [styles.pill, status === s.v && styles.pillActive, pressed && { opacity: 0.7 }]}
              >
                <Text style={[styles.pillText, status === s.v && styles.pillTextActive]}>{s.l}</Text>
              </Pressable>
            ))}
          </View>
        </View>

        <View style={styles.row}>
          <View style={{ flex: 1, gap: 6 }}>
            <Text style={styles.label}>설립 연도</Text>
            <TextInput
              value={foundedYear}
              onChangeText={setFoundedYear}
              keyboardType="number-pad"
              maxLength={4}
              placeholder="예: 1887"
              placeholderTextColor="#525252"
              style={styles.input}
            />
          </View>
        </View>

        <View style={{ gap: 6 }}>
          <Text style={styles.label}>웹사이트</Text>
          <TextInput
            value={website}
            onChangeText={setWebsite}
            keyboardType="url"
            autoCapitalize="none"
            autoCorrect={false}
            placeholder="https://..."
            placeholderTextColor="#525252"
            style={styles.input}
          />
        </View>

        <View style={{ gap: 6 }}>
          <Text style={styles.label}>소개</Text>
          <TextInput
            value={description}
            onChangeText={setDescription}
            maxLength={2000}
            multiline
            numberOfLines={5}
            placeholder="2000자 이내 (선택)"
            placeholderTextColor="#525252"
            style={[styles.input, { minHeight: 100, textAlignVertical: "top" }]}
          />
        </View>

        {error && <Text style={styles.error}>{error}</Text>}

        <Pressable
          onPress={submit}
          disabled={saving || !name.trim()}
          style={({ pressed }) => [styles.submit, (saving || !name.trim()) && { opacity: 0.5 }, pressed && { opacity: 0.85 }]}
        >
          <Text style={styles.submitText}>{saving ? "등록 중…" : "등록"}</Text>
        </Pressable>
        <Pressable onPress={() => router.back()}><Text style={styles.cancel}>취소</Text></Pressable>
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
  labelRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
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

  dupeCard: {
    marginTop: 6,
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "rgba(251,191,36,0.35)",
    backgroundColor: "rgba(251,191,36,0.06)",
    gap: 8,
  },
  dupeHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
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
});
