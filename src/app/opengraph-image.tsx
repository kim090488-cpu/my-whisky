import { ImageResponse } from "next/og";

export const alt = "ds.whiskey · 위스키 커뮤니티";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Image() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          alignItems: "flex-start",
          padding: "80px 100px",
          background: "linear-gradient(135deg, #0a0a0a 0%, #171717 60%, #1c1917 100%)",
          color: "#fafafa",
          fontFamily: "Georgia, serif",
        }}
      >
        <div
          style={{
            fontSize: 44,
            fontWeight: 600,
            color: "#fbbf24",
            letterSpacing: "-0.02em",
            marginBottom: 24,
          }}
        >
          ds.whiskey
        </div>
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            fontSize: 72,
            fontWeight: 700,
            lineHeight: 1.1,
            letterSpacing: "-0.03em",
            color: "#fafafa",
            maxWidth: 900,
          }}
        >
          <span>위스키 기록,</span>
          <span>취향으로 이어지다.</span>
        </div>
        <div
          style={{
            display: "flex",
            gap: 24,
            marginTop: 48,
            fontSize: 24,
            color: "#a3a3a3",
            fontFamily: "system-ui, sans-serif",
          }}
        >
          <span>테이스팅 노트</span>
          <span style={{ color: "#525252" }}>·</span>
          <span>보틀링 카탈로그</span>
          <span style={{ color: "#525252" }}>·</span>
          <span>AI 큐레이터</span>
        </div>
        <div
          style={{
            position: "absolute",
            bottom: 60,
            right: 100,
            fontSize: 20,
            color: "#525252",
            fontFamily: "system-ui, sans-serif",
          }}
        >
          dswhiskey.com
        </div>
      </div>
    ),
    { ...size },
  );
}
