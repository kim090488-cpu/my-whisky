import { useEffect, useState } from "react";
import {
  View, Text, Pressable, StyleSheet, ActivityIndicator, ScrollView,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSession } from "@/lib/auth-context";
import { supabase } from "@/lib/supabase";
import { useTranslation } from "@/lib/i18n-context";

type Settings = {
  notify_like: boolean;
  notify_comment: boolean;
  notify_follow: boolean;
};

const DEFAULT_SETTINGS: Settings = {
  notify_like: true,
  notify_comment: true,
  notify_follow: true,
};

export default function NotificationSettingsScreen() {
  const { session, loading: sessionLoading } = useSession();
  const { t } = useTranslation("mobileNotificationSettings");
  const [initial, setInitial] = useState<Settings>(DEFAULT_SETTINGS);
  const [state, setState] = useState<Settings>(DEFAULT_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  const items: {
    key: keyof Settings;
    labelKey: string;
    descKey: string;
    icon: keyof typeof Ionicons.glyphMap;
    color: string;
  }[] = [
    { key: "notify_like",    labelKey: "likeLabel",    descKey: "likeDesc",    icon: "heart",       color: "#f43f5e" },
    { key: "notify_comment", labelKey: "commentLabel", descKey: "commentDesc", icon: "chatbubble",  color: "#0ea5e9" },
    { key: "notify_follow",  labelKey: "followLabel",  descKey: "followDesc",  icon: "person-add",  color: "#10b981" },
  ];

  useEffect(() => {
    if (sessionLoading) return;
    if (!session) {
      setLoading(false);
      return;
    }
    (async () => {
      const { data } = await supabase
        .from("profiles")
        .select("notify_like, notify_comment, notify_follow")
        .eq("id", session.user.id)
        .maybeSingle();
      if (data) {
        const s: Settings = {
          notify_like:    (data as Settings).notify_like    ?? true,
          notify_comment: (data as Settings).notify_comment ?? true,
          notify_follow:  (data as Settings).notify_follow  ?? true,
        };
        setInitial(s);
        setState(s);
      }
      setLoading(false);
    })();
  }, [session, sessionLoading]);

  function toggle(key: keyof Settings) {
    setStatusMsg(null);
    setState((s) => ({ ...s, [key]: !s[key] }));
  }

  async function save() {
    if (!session) return;
    setSaving(true);
    setStatusMsg(null);
    const { error } = await supabase
      .from("profiles")
      .update({
        notify_like: state.notify_like,
        notify_comment: state.notify_comment,
        notify_follow: state.notify_follow,
      })
      .eq("id", session.user.id);
    if (error) {
      setStatusMsg({ kind: "err", text: error.message });
    } else {
      setStatusMsg({ kind: "ok", text: t("saved") });
      setInitial(state);
    }
    setSaving(false);
  }

  if (sessionLoading || loading) {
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

  const dirty =
    state.notify_like !== initial.notify_like ||
    state.notify_comment !== initial.notify_comment ||
    state.notify_follow !== initial.notify_follow;

  return (
    <ScrollView style={{ backgroundColor: "#0a0a0a" }} contentContainerStyle={{ padding: 16, gap: 12 }}>
      <Text style={styles.desc}>
        {t("desc")}
      </Text>

      <View style={styles.card}>
        {items.map((it, i) => {
          const on = state[it.key];
          return (
            <View key={it.key} style={[styles.row, i > 0 && styles.rowBorder]}>
              <View style={[styles.iconBadge, { backgroundColor: it.color }]}>
                <Ionicons name={it.icon} color="#fff" size={14} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.rowLabel}>{t(it.labelKey)}</Text>
                <Text style={styles.rowDesc}>{t(it.descKey)}</Text>
              </View>
              <Pressable
                onPress={() => toggle(it.key)}
                style={[styles.toggle, on && styles.toggleOn]}
              >
                <View style={[styles.knob, on && styles.knobOn]} />
              </Pressable>
            </View>
          );
        })}
      </View>

      {statusMsg && (
        <Text style={statusMsg.kind === "ok" ? styles.msgOk : styles.msgErr}>{statusMsg.text}</Text>
      )}

      <Pressable
        onPress={save}
        disabled={saving || !dirty}
        style={({ pressed }) => [
          styles.saveBtn,
          (!dirty || saving) && styles.saveBtnDisabled,
          pressed && dirty && { opacity: 0.85 },
        ]}
      >
        <Text style={styles.saveBtnText}>{saving ? t("saving") : t("save")}</Text>
      </Pressable>

      <Text style={styles.hint}>
        {t("footerNote")}
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#0a0a0a",
    padding: 24,
  },
  muted: { color: "#a3a3a3", fontSize: 14 },
  desc: { color: "#a3a3a3", fontSize: 13, lineHeight: 18 },
  card: {
    backgroundColor: "#171717",
    borderWidth: 1,
    borderColor: "#262626",
    borderRadius: 12,
    overflow: "hidden",
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 14,
    backgroundColor: "#171717",
  },
  rowBorder: { borderTopWidth: 1, borderTopColor: "#262626" },
  iconBadge: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  rowLabel: { color: "#fafafa", fontSize: 14, fontWeight: "500" },
  rowDesc: { color: "#a3a3a3", fontSize: 11, marginTop: 2 },
  toggle: {
    width: 44,
    height: 24,
    borderRadius: 12,
    backgroundColor: "#404040",
    padding: 2,
    justifyContent: "center",
  },
  toggleOn: { backgroundColor: "#fbbf24" },
  knob: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: "#fafafa",
    alignSelf: "flex-start",
  },
  knobOn: { alignSelf: "flex-end" },
  msgOk: { color: "#6ee7b7", fontSize: 13 },
  msgErr: { color: "#fda4af", fontSize: 13 },
  saveBtn: {
    backgroundColor: "#fbbf24",
    borderRadius: 8,
    paddingVertical: 12,
    alignItems: "center",
  },
  saveBtnDisabled: { opacity: 0.4 },
  saveBtnText: { color: "#0a0a0a", fontSize: 14, fontWeight: "600" },
  hint: { color: "#525252", fontSize: 11, textAlign: "center" },
});
