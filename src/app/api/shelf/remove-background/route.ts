import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { rateLimit } from "@/lib/auth/rate-limit";

// Node runtime — Replicate 응답 바이너리 패스스루 안전하게 처리 (edge도 가능하지만 Node가 호환성 ↑)
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// 851-labs/background-remover (BRIA 2.0 기반). 모델명은 env로 교체 가능.
// 비용: 장당 약 $0.001~0.003 수준 (2026-12 기준, 모델 평균 처리시간 x per-sec 요금)
// 커뮤니티 모델 → /v1/predictions 는 version hash 필수.
// GET /v1/models/{owner}/{name} 로 latest_version.id 조회해 module-level 캐시 (warm 인스턴스 재사용).
const MODEL = process.env.REPLICATE_BG_MODEL ?? "851-labs/background-remover";

let cachedVersion: { model: string; id: string } | null = null;
async function getLatestVersionId(token: string): Promise<string> {
  if (cachedVersion?.model === MODEL) return cachedVersion.id;
  const res = await fetch(`https://api.replicate.com/v1/models/${MODEL}`, {
    headers: { Authorization: `Token ${token}` },
  });
  if (!res.ok) {
    const err = await res.text().catch(() => "");
    throw new Error(`model lookup ${res.status}: ${err.slice(0, 200)}`);
  }
  const data = (await res.json()) as { latest_version?: { id?: string } };
  const id = data.latest_version?.id;
  if (!id) throw new Error("no latest_version in model info");
  cachedVersion = { model: MODEL, id };
  return id;
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const auth = request.headers.get("authorization") ?? "";
  const token = auth.replace(/^Bearer\s+/i, "").trim();
  const {
    data: { user },
  } = token
    ? await supabase.auth.getUser(token)
    : await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "로그인이 필요합니다." }, { status: 401 });
  }

  // 메모리 rate limit — 분당 10건
  const limit = rateLimit(`shelf-bg:${user.id}`, { max: 10, windowMs: 60_000 });
  if (!limit.ok) {
    return NextResponse.json(
      { error: `너무 빠른 요청이에요. ${Math.ceil(limit.retryAfterMs / 1000)}초 후 다시 시도해주세요.` },
      { status: 429 },
    );
  }

  const replicateToken = process.env.REPLICATE_API_TOKEN;
  if (!replicateToken) {
    return NextResponse.json({ error: "server misconfigured" }, { status: 500 });
  }

  let body: { image?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "bad json" }, { status: 400 });
  }
  const dataUri = typeof body.image === "string" ? body.image : "";
  if (!dataUri.startsWith("data:image/")) {
    return NextResponse.json(
      { error: "image(base64 data URI) required" },
      { status: 400 },
    );
  }
  // 모바일에서 2048px·JPEG85로 리사이즈한 상태 가정 → 보통 300~900KB. base64는 ~1.37× 팽창.
  // 안전하게 6MB(base64 문자열 기준) 상한.
  if (dataUri.length > 6_000_000) {
    return NextResponse.json({ error: "image too large (max ~4MB)" }, { status: 413 });
  }

  let versionId: string;
  try {
    versionId = await getLatestVersionId(replicateToken);
  } catch (e) {
    return NextResponse.json(
      { error: String(e instanceof Error ? e.message : e).slice(0, 200) },
      { status: 502 },
    );
  }

  // Prefer: wait 로 동기화 — 모델 처리에 보통 2~10초. Vercel 함수 timeout(60s)에 여유 둠.
  const predictRes = await fetch(
    "https://api.replicate.com/v1/predictions",
    {
      method: "POST",
      headers: {
        Authorization: `Token ${replicateToken}`,
        "Content-Type": "application/json",
        Prefer: "wait=55",
      },
      body: JSON.stringify({
        version: versionId,
        input: { image: dataUri, format: "png" },
      }),
    },
  );

  if (!predictRes.ok) {
    const err = await predictRes.text().catch(() => "");
    return NextResponse.json(
      { error: `replicate ${predictRes.status}: ${err.slice(0, 200)}` },
      { status: 502 },
    );
  }

  const prediction = (await predictRes.json()) as {
    id: string;
    status: string;
    output?: string | string[] | null;
    error?: string | null;
  };

  if (prediction.status !== "succeeded") {
    return NextResponse.json(
      { error: `replicate ${prediction.status}: ${prediction.error ?? ""}` },
      { status: 502 },
    );
  }

  const outputUrl = Array.isArray(prediction.output)
    ? prediction.output[0]
    : prediction.output;
  if (!outputUrl || typeof outputUrl !== "string") {
    return NextResponse.json({ error: "no output" }, { status: 502 });
  }

  // Replicate CDN에서 결과 PNG 가져와 클라이언트에 바이너리로 패스스루
  const imgRes = await fetch(outputUrl);
  if (!imgRes.ok || !imgRes.body) {
    return NextResponse.json({ error: "fetch output failed" }, { status: 502 });
  }

  return new Response(imgRes.body, {
    headers: {
      "Content-Type": imgRes.headers.get("content-type") ?? "image/png",
      "Cache-Control": "private, no-store",
    },
  });
}
