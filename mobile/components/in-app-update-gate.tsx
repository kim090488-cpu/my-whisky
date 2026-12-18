import { useEffect, useState } from "react";
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";
import * as Sentry from "@sentry/react-native";
import * as ExpoInAppUpdates from "expo-in-app-updates";
import { useTranslation } from "@/lib/i18n-context";

/**
 * Android production 빌드에서 Google Play의 Flexible In-App Update를 띄운다.
 *   - 앱 시작 시 checkForUpdate → 업데이트 있으면 Play 네이티브 오버레이 노출
 *   - 유저가 수락하면 백그라운드 다운로드 (앱 계속 사용 가능)
 *   - 다운로드 완료 시 하단 배너로 "지금 재시작하여 적용" 제시
 */
export function InAppUpdateGate({ children }: { children: React.ReactNode }) {
  const { t } = useTranslation("mobileComponents.inAppUpdate");
  const [downloaded, setDownloaded] = useState(false);

  useEffect(() => {
    if (Platform.OS !== "android" || __DEV__) return;

    const removeListener = ExpoInAppUpdates.addUpdateListener("updateDownloaded", () => {
      setDownloaded(true);
    });

    (async () => {
      try {
        const info = await ExpoInAppUpdates.checkForUpdate();
        if (!info.updateAvailable) return;
        if (info.readyToInstall) {
          setDownloaded(true);
          return;
        }
        await ExpoInAppUpdates.startUpdate(false, { autoComplete: false });
      } catch (e) {
        Sentry.captureException(e, { tags: { source: "in-app-update" } });
      }
    })();

    return removeListener;
  }, []);

  const install = async () => {
    try {
      await ExpoInAppUpdates.completeUpdate();
    } catch (e) {
      Sentry.captureException(e, { tags: { source: "in-app-update-complete" } });
    }
  };

  return (
    <>
      {children}
      {downloaded && (
        <View style={styles.banner}>
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>{t("readyTitle")}</Text>
            <Text style={styles.sub}>{t("readySub")}</Text>
          </View>
          <Pressable
            onPress={install}
            style={({ pressed }) => [styles.btn, pressed && { opacity: 0.85 }]}
          >
            <Text style={styles.btnText}>{t("installCta")}</Text>
          </Pressable>
          <Pressable
            onPress={() => setDownloaded(false)}
            style={styles.close}
            hitSlop={12}
          >
            <Text style={styles.closeText}>✕</Text>
          </Pressable>
        </View>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  banner: {
    position: "absolute",
    bottom: 90,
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
  title: { color: "#fde68a", fontSize: 13, fontWeight: "600" },
  sub: { color: "#a3a3a3", fontSize: 11, marginTop: 1 },
  btn: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 7,
    backgroundColor: "#fbbf24",
  },
  btnText: { color: "#0a0a0a", fontSize: 12, fontWeight: "700" },
  close: { padding: 4 },
  closeText: { color: "#737373", fontSize: 14 },
});
