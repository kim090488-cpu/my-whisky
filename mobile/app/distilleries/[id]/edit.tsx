import { useEffect, useState } from "react";
import {
  View, Text, TextInput, Pressable, StyleSheet,
  KeyboardAvoidingView, Platform, Alert, ActivityIndicator,
} from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-aware-scroll-view";
import { useLocalSearchParams, useRouter, Stack } from "expo-router";
import { supabase } from "@/lib/supabase";
import { useSession } from "@/lib/auth-context";
import { COUNTRY_FLAG, COUNTRY_LABEL } from "@/lib/format";
import { isValidUuid } from "@/lib/params";
import { useTranslation } from "@/lib/i18n-context";
import type { WhiskyCountry, DistilleryStatus } from "@/types/database";

const COUNTRIES: WhiskyCountry[] = [
  "scotland", "ireland", "usa", "canada", "japan", "india",
  "taiwan", "australia", "france", "sweden", "germany", "south_korea", "other",
];

const THIS_YEAR = new Date().getFullYear();

export default function EditDistillery() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { session } = useSession();
  const { t } = useTranslation("mobileDistillery.edit");
  const { t: tn } = useTranslation("mobileDistillery.new");
  const STATUSES: { v: DistilleryStatus; l: string }[] = [
    { v: "active", l: t("statusActive") },
    { v: "silent", l: t("statusSilent") },
    { v: "closed", l: t("statusClosed") },
    { v: "demolished", l: t("statusDemolished") },
    { v: "planned", l: t("statusPlanned") },
  ];

  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [name, setName] = useState("");
  const [nameKr, setNameKr] = useState("");
  const [country, setCountry] = useState<WhiskyCountry>("scotland");
  const [region, setRegion] = useState("");
  const [status, setStatus] = useState<DistilleryStatus>("active");
  const [foundedYear, setFoundedYear] = useState("");
  const [closedYear, setClosedYear] = useState("");
  const [website, setWebsite] = useState("");
  const [description, setDescription] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id || !isValidUuid(id)) {
      setNotFound(true);
      setLoading(false);
      return;
    }
    (async () => {
      const { data } = await supabase
        .from("distilleries")
        .select("name, name_kr, country, region, status, founded_year, closed_year, website, description")
        .eq("id", id)
        .maybeSingle();
      if (!data) {
        setNotFound(true);
      } else {
        const d = data as unknown as {
          name: string;
          name_kr: string | null;
          country: WhiskyCountry;
          region: string | null;
          status: DistilleryStatus;
          founded_year: number | null;
          closed_year: number | null;
          website: string | null;
          description: string | null;
        };
        setName(d.name);
        setNameKr(d.name_kr ?? "");
        setCountry(d.country);
        setRegion(d.region ?? "");
        setStatus(d.status);
        setFoundedYear(d.founded_year?.toString() ?? "");
        setClosedYear(d.closed_year?.toString() ?? "");
        setWebsite(d.website ?? "");
        setDescription(d.description ?? "");
      }
      setLoading(false);
    })();
  }, [id]);

  function intOrNull(v: string): number | null {
    const s = v.trim();
    if (!s) return null;
    const n = Number(s);
    return Number.isFinite(n) ? Math.trunc(n) : null;
  }

  async function submit() {
    if (!session || saving || !id) return;
    setError(null);
    const n = name.trim();
    const nk = nameKr.trim();
    if (!n) { setError(tn("errNameRequired")); return; }
    if (n.length > 100) { setError(tn("errNameLen")); return; }
    if (nk.length > 100) { setError(tn("errNameKrLen")); return; }

    const founded = intOrNull(foundedYear);
    if (founded !== null && (founded < 1500 || founded > THIS_YEAR + 1)) {
      setError(t("errFoundedRange", { max: THIS_YEAR + 1 }));
      return;
    }
    const closed = intOrNull(closedYear);
    if (closed !== null && (closed < 1500 || closed > THIS_YEAR + 1)) {
      setError(t("errClosedRange", { max: THIS_YEAR + 1 }));
      return;
    }

    const web = website.trim();
    if (web) {
      try {
        const u = new URL(web);
        if (u.protocol !== "http:" && u.protocol !== "https:") {
          setError(tn("errWebsiteProtocol"));
          return;
        }
      } catch {
        setError(tn("errWebsiteFormat"));
        return;
      }
    }

    const desc = description.trim();
    if (desc.length > 2000) { setError(tn("errDescLen")); return; }

    setSaving(true);
    const { error: updateError } = await supabase
      .from("distilleries")
      .update({
        name: n,
        name_kr: nk || null,
        country,
        region: region.trim() || null,
        status,
        founded_year: founded,
        closed_year: closed,
        website: web || null,
        description: desc || null,
      } as never)
      .eq("id", id);
    setSaving(false);
    if (updateError) {
      if (/duplicate|unique/i.test(updateError.message)) {
        Alert.alert(t("alertDupTitle"), t("alertDupMsg"));
      } else {
        Alert.alert(t("alertFail"), updateError.message);
      }
      return;
    }
    router.replace(`/distilleries/${id}` as never);
  }

  if (!session) {
    return <View style={styles.center}><Text style={styles.muted}>{t("loginRequired")}</Text></View>;
  }
  if (loading) {
    return (
      <>
        <Stack.Screen options={{ title: "" }} />
        <View style={styles.center}><ActivityIndicator color="#fbbf24" /></View>
      </>
    );
  }
  if (notFound) {
    return (
      <>
        <Stack.Screen options={{ title: "" }} />
        <View style={styles.center}><Text style={styles.muted}>{t("notFound")}</Text></View>
      </>
    );
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: "#0a0a0a" }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <Stack.Screen options={{ title: t("title") }} />
      <KeyboardAwareScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled" enableOnAndroid extraScrollHeight={80}>
        <Text style={styles.lead}>{t("lead")}</Text>

        <View style={{ gap: 6 }}>
          <Text style={styles.label}>{t("nameLabel")}</Text>
          <TextInput
            value={name}
            onChangeText={setName}
            maxLength={100}
            placeholder={t("namePlaceholder")}
            placeholderTextColor="#525252"
            style={styles.input}
            autoCapitalize="words"
            autoCorrect={false}
          />
        </View>

        <View style={{ gap: 6 }}>
          <Text style={styles.label}>{t("nameKrLabel")}</Text>
          <TextInput
            value={nameKr}
            onChangeText={setNameKr}
            maxLength={100}
            placeholder={t("nameKrPlaceholder")}
            placeholderTextColor="#525252"
            style={styles.input}
          />
        </View>

        <View style={{ gap: 6 }}>
          <Text style={styles.label}>{t("countryLabel")}</Text>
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
          <Text style={styles.label}>{t("regionLabel")}</Text>
          <TextInput
            value={region}
            onChangeText={setRegion}
            maxLength={50}
            placeholder={t("regionPlaceholder")}
            placeholderTextColor="#525252"
            style={styles.input}
          />
        </View>

        <View style={{ gap: 6 }}>
          <Text style={styles.label}>{t("statusLabel")}</Text>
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
            <Text style={styles.label}>{t("foundedLabel")}</Text>
            <TextInput
              value={foundedYear}
              onChangeText={setFoundedYear}
              keyboardType="number-pad"
              maxLength={4}
              placeholder={t("foundedPlaceholder")}
              placeholderTextColor="#525252"
              style={styles.input}
            />
          </View>
          <View style={{ flex: 1, gap: 6 }}>
            <Text style={styles.label}>{t("closedLabel")}</Text>
            <TextInput
              value={closedYear}
              onChangeText={setClosedYear}
              keyboardType="number-pad"
              maxLength={4}
              placeholder={t("closedPlaceholder")}
              placeholderTextColor="#525252"
              style={styles.input}
            />
          </View>
        </View>

        <View style={{ gap: 6 }}>
          <Text style={styles.label}>{t("websiteLabel")}</Text>
          <TextInput
            value={website}
            onChangeText={setWebsite}
            keyboardType="url"
            autoCapitalize="none"
            autoCorrect={false}
            placeholder={t("websitePlaceholder")}
            placeholderTextColor="#525252"
            style={styles.input}
          />
        </View>

        <View style={{ gap: 6 }}>
          <Text style={styles.label}>{t("descLabel")}</Text>
          <TextInput
            value={description}
            onChangeText={setDescription}
            maxLength={2000}
            multiline
            numberOfLines={5}
            placeholder={t("descPlaceholder")}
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
});
