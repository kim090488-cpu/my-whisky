import { useEffect, useState } from "react";
import {
  View, Text, Pressable, StyleSheet, Linking, SafeAreaView, StatusBar,
} from "react-native";
import { checkAppVersion, type VersionStatus } from "@/lib/app-version-check";

/**
 * 앱 시작 시 서버 min_supported/latest 조회:
 *   - hard block → children 숨기고 전체 화면 "업데이트 필요" (닫기 불가)
 *   - soft 알림 → children 위에 작은 하단 배너 (X로 닫기 가능)
 *   - ok / 체크 실패 → children 그대로
 */
export function AppVersionGate({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = useState<VersionStatus | null>(null);
  const [softDismissed, setSoftDismissed] = useState(false);

  useEffect(() => {
    void checkAppVersion().then(setStatus);
  }, []);

  // 아직 체크 중이거나 ok면 그냥 통과
  if (!status || status.kind === "ok") return <>{children}</>;

  if (status.kind === "hard") {
    return (
      <SafeAreaView style={styles.hardRoot}>
        <StatusBar barStyle="light-content" />
        <View style={styles.hardBox}>
          <Text style={styles.hardTitle}>업데이트가 필요해요</Text>
          <Text style={styles.hardSubtitle}>
            현재 버전(v{status.current})은 더 이상 지원되지 않아요.{"\n"}
            원활한 이용을 위해 최신 버전으로 업데이트해 주세요.
          </Text>
          <Text style={styles.hardMeta}>최소 지원 버전 v{status.minSupported}</Text>
          <Pressable
            style={({ pressed }) => [styles.hardBtn, pressed && { opacity: 0.85 }]}
            onPress={() => {
              void Linking.openURL(status.storeUrl).catch(() => {});
            }}
          >
            <Text style={styles.hardBtnText}>지금 업데이트하기</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  // soft 알림 — children은 그대로 보여주고 하단에 작은 배너
  return (
    <>
      {children}
      {!softDismissed && (
        <View style={styles.softBanner}>
          <View style={{ flex: 1 }}>
            <Text style={styles.softTitle}>새 버전 v{status.latest} 출시</Text>
            <Text style={styles.softSub}>지금 업데이트하면 최신 기능을 사용할 수 있어요.</Text>
          </View>
          <Pressable
            onPress={() => {
              void Linking.openURL(status.storeUrl).catch(() => {});
            }}
            style={({ pressed }) => [styles.softBtn, pressed && { opacity: 0.85 }]}
          >
            <Text style={styles.softBtnText}>업데이트</Text>
          </Pressable>
          <Pressable
            onPress={() => setSoftDismissed(true)}
            style={styles.softClose}
            hitSlop={12}
          >
            <Text style={styles.softCloseText}>✕</Text>
          </Pressable>
        </View>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  // Hard block
  hardRoot: { flex: 1, backgroundColor: "#0a0a0a" },
  hardBox: { flex: 1, justifyContent: "center", padding: 32, gap: 14 },
  hardTitle: { fontSize: 24, fontWeight: "700", color: "#fafafa", textAlign: "center" },
  hardSubtitle: { fontSize: 14, color: "#a3a3a3", textAlign: "center", lineHeight: 22 },
  hardMeta: { fontSize: 11, color: "#525252", textAlign: "center", marginTop: 8 },
  hardBtn: {
    marginTop: 20,
    paddingVertical: 14,
    borderRadius: 10,
    alignItems: "center",
    backgroundColor: "#fbbf24",
  },
  hardBtnText: { color: "#0a0a0a", fontSize: 15, fontWeight: "700" },

  // Soft banner
  softBanner: {
    position: "absolute",
    bottom: 90, // 탭바 위
    left: 12,
    right: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "rgba(251,191,36,0.35)",
    backgroundColor: "rgba(10,10,10,0.95)",
    shadowColor: "#000",
    shadowOpacity: 0.3,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
  softTitle: { color: "#fde68a", fontSize: 13, fontWeight: "600" },
  softSub: { color: "#a3a3a3", fontSize: 11, marginTop: 1 },
  softBtn: {
    paddingHorizontal: 12, paddingVertical: 7,
    borderRadius: 7,
    backgroundColor: "#fbbf24",
  },
  softBtnText: { color: "#0a0a0a", fontSize: 12, fontWeight: "700" },
  softClose: { padding: 4 },
  softCloseText: { color: "#737373", fontSize: 14 },
});
