import { useState } from "react";
import {
  View, Text, TextInput, Pressable, StyleSheet, Platform,
  KeyboardAvoidingView,
} from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-aware-scroll-view";
import { useRouter, Stack } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { supabase } from "@/lib/supabase";

export default function ForgotPasswordScreen() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);

  async function submit() {
    setError(null);
    const e = email.trim().toLowerCase();
    if (!e) {
      setError("이메일을 입력해주세요.");
      return;
    }
    setPending(true);
    // 템플릿이 TokenHash 방식이라 redirectTo는 사용되지 않음. 메일 링크는
    // dswhiskey.com/auth/confirm?type=recovery → 웹에서 새 비밀번호 설정
    const { error: resetErr } = await supabase.auth.resetPasswordForEmail(e);
    setPending(false);
    // enumeration 방지: 가입 여부 상관없이 성공 메시지
    if (resetErr && !/user not found|not found/i.test(resetErr.message)) {
      setError(resetErr.message);
      return;
    }
    setSentTo(e);
  }

  if (sentTo) {
    return (
      <View style={styles.container}>
        <Stack.Screen options={{ title: "비밀번호 찾기" }} />
        <View style={styles.sentCard}>
          <Ionicons name="mail-outline" size={32} color="#fbbf24" />
          <Text style={styles.sentTitle}>재설정 메일을 보냈어요</Text>
          <Text style={styles.sentBody}>
            <Text style={styles.sentEmail}>{sentTo}</Text>로 보낸 메일의{"\n"}
            재설정 링크를 눌러주세요.
          </Text>
          <Text style={styles.sentHint}>
            메일이 안 보이면 스팸함도 확인해주세요.{"\n"}
            링크는 브라우저에서 열려 새 비밀번호를 설정해요.
          </Text>
          <Pressable onPress={() => router.back()} style={styles.backBtn}>
            <Text style={styles.backBtnText}>로그인으로 돌아가기</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: "#0a0a0a" }}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <Stack.Screen options={{ title: "비밀번호 찾기" }} />
      <KeyboardAwareScrollView
        contentContainerStyle={styles.form}
        keyboardShouldPersistTaps="handled"
        enableOnAndroid
        extraScrollHeight={80}
      >
        <Text style={styles.title}>비밀번호 찾기</Text>
        <Text style={styles.subtitle}>
          가입 이메일로 재설정 링크를 보내드려요.
        </Text>

        <View style={{ gap: 6, marginTop: 24 }}>
          <Text style={styles.label}>이메일</Text>
          <TextInput
            value={email}
            onChangeText={setEmail}
            placeholder="you@example.com"
            placeholderTextColor="#525252"
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            style={styles.input}
          />
        </View>

        {error && <Text style={styles.error}>{error}</Text>}

        <Pressable
          onPress={submit}
          disabled={pending || !email}
          style={({ pressed }) => [
            styles.submit,
            (pending || !email) && { opacity: 0.5 },
            pressed && { opacity: 0.85 },
          ]}
        >
          <Text style={styles.submitText}>{pending ? "전송 중…" : "재설정 메일 받기"}</Text>
        </Pressable>

        <Pressable onPress={() => router.back()} disabled={pending}>
          <Text style={styles.cancel}>취소</Text>
        </Pressable>
      </KeyboardAwareScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#0a0a0a", padding: 20 },
  form: { padding: 20, paddingTop: 40, gap: 12 },
  title: { color: "#fafafa", fontSize: 24, fontWeight: "700" },
  subtitle: { color: "#a3a3a3", fontSize: 14, marginTop: 4 },
  label: {
    color: "#a3a3a3", fontSize: 11, textTransform: "uppercase",
    letterSpacing: 0.5, fontWeight: "600",
  },
  input: {
    backgroundColor: "#171717",
    borderWidth: 1, borderColor: "#262626",
    color: "#fafafa",
    paddingHorizontal: 14, paddingVertical: 12,
    borderRadius: 8, fontSize: 15,
  },
  error: { color: "#fca5a5", fontSize: 13, marginTop: 4 },
  submit: {
    backgroundColor: "#fbbf24",
    paddingVertical: 13, borderRadius: 8,
    alignItems: "center", marginTop: 12,
  },
  submitText: { color: "#0a0a0a", fontWeight: "700", fontSize: 15 },
  cancel: { color: "#737373", textAlign: "center", padding: 12 },

  sentCard: {
    marginTop: 60,
    padding: 24, borderRadius: 12,
    borderWidth: 1, borderColor: "#262626",
    backgroundColor: "#141414",
    alignItems: "center", gap: 10,
  },
  sentTitle: { color: "#fafafa", fontSize: 18, fontWeight: "700", marginTop: 4 },
  sentBody: { color: "#d4d4d4", fontSize: 14, textAlign: "center", lineHeight: 20 },
  sentEmail: { color: "#fbbf24", fontWeight: "600" },
  sentHint: { color: "#737373", fontSize: 12, textAlign: "center", lineHeight: 18, marginTop: 8 },
  backBtn: { marginTop: 20, paddingVertical: 10, paddingHorizontal: 20 },
  backBtnText: { color: "#fbbf24", fontSize: 14 },
});
