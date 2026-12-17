"use client";

import * as Sentry from "@sentry/nextjs";
import { useEffect, useState } from "react";

// global-error.tsx renders OUTSIDE the `[locale]` segment and OUTSIDE
// NextIntlClientProvider — we can't call useTranslations here. Detect the
// browser's language at runtime and show the matching copy; default to Korean
// (the primary locale for dswhiskey.com).
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

  const [isEnglish, setIsEnglish] = useState(false);
  useEffect(() => {
    if (typeof navigator !== "undefined") {
      const lang = (navigator.language || "ko").toLowerCase();
      setIsEnglish(lang.startsWith("en"));
    }
  }, []);

  const copy = isEnglish
    ? {
        lang: "en",
        title: "Something went wrong",
        description:
          "An unexpected error occurred. It has been reported automatically and we'll look into it.",
        retry: "Try again",
      }
    : {
        lang: "ko",
        title: "문제가 발생했어요",
        description: "예기치 못한 오류가 발생했습니다. 자동으로 보고되어 곧 확인할게요.",
        retry: "다시 시도",
      };

  return (
    <html lang={copy.lang}>
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#0a0a0a",
          color: "#fafafa",
          fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif",
          padding: "20px",
        }}
      >
        <div style={{ maxWidth: 420, textAlign: "center" }}>
          <h1 style={{ fontFamily: "Georgia, serif", fontSize: 28, margin: "0 0 12px 0" }}>
            {copy.title}
          </h1>
          <p style={{ color: "#a3a3a3", fontSize: 14, lineHeight: 1.6, margin: "0 0 24px 0" }}>
            {copy.description}
          </p>
          <button
            type="button"
            onClick={reset}
            style={{
              background: "#fbbf24",
              color: "#0a0a0a",
              border: "none",
              borderRadius: 8,
              padding: "10px 20px",
              fontSize: 14,
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            {copy.retry}
          </button>
        </div>
      </body>
    </html>
  );
}
