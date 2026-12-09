"use client";

import * as Sentry from "@sentry/nextjs";
import { useEffect } from "react";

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

  return (
    <html lang="ko">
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
            문제가 발생했어요
          </h1>
          <p style={{ color: "#a3a3a3", fontSize: 14, lineHeight: 1.6, margin: "0 0 24px 0" }}>
            예기치 못한 오류가 발생했습니다. 자동으로 보고되어 곧 확인할게요.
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
            다시 시도
          </button>
        </div>
      </body>
    </html>
  );
}
