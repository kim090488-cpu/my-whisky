import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { rateLimit } from "@/lib/auth/rate-limit";

// edge runtime — curator와 동일 (Anthropic SDK 대신 fetch 사용)
export const runtime = "edge";
export const dynamic = "force-dynamic";

// 지원 entity / field — 화이트리스트로 validation
const ALLOWED: Record<string, readonly string[]> = {
  tasting: ["notes", "nose", "palate", "finish"],
  community_post: ["body"],
  moment: ["caption"],
  comment: ["content"],
};

const ALLOWED_TARGET_LANGS = ["en"] as const;
type TargetLang = (typeof ALLOWED_TARGET_LANGS)[number];

// 서킷브레이커 — 비용 통제
const PER_USER_HOURLY = 20;
const PER_USER_DAILY = 100;
const GLOBAL_DAILY = 2000;

// 입력 크기 제한 (문자 단위). 과장된 payload 차단.
const MAX_INPUT_CHARS = 2500;

// Prompt caching용 시스템 프롬프트 — 위스키 용어 용어집 포함, 2048+ tokens.
// cache_control: ephemeral 로 90% 할인 (5분 TTL)
const SYSTEM_PROMPT = `You are a professional translator for the my-whisky community app. Your job is to translate Korean whisky-related user-generated content to natural, fluent English.

## Context
Users on this app write:
- Tasting notes: nose/palate/finish descriptions of whisky they've tried
- Community posts: longer-form discussions, questions, reviews
- Moments: short photo captions
- Comments: replies on others' posts

The content uses whisky vocabulary heavily. Preserve technical accuracy.

## Translation rules
1. **Whisky terminology**: Use standard English whisky terms consistently:
   - 피트 → peat / peaty
   - 셰리 캐스크 / 쉐리 → sherry cask
   - 버번 캐스크 → bourbon cask
   - 바닐라 → vanilla
   - 토피 → toffee
   - 캐러멜 → caramel
   - 꿀 → honey
   - 가죽 → leather
   - 담배 / 담배잎 → tobacco
   - 초콜릿 / 다크초콜릿 → (dark) chocolate
   - 오크 / 오크향 → oak
   - 바디감 → body / mouthfeel
   - 피니시 → finish
   - 노즈 → nose
   - 입맛 / 입안 → palate
   - 도수 → ABV
   - 증류소 → distillery
   - 보틀링 → bottling (as a noun; bottle only for container)
   - 캐스크 스트렝스 / 캐스크 스트랭스 → cask strength
   - 리필 캐스크 → refill cask
   - 셰리 영향 → sherry influence
   - 피트향 → peat smoke / peaty notes
   - 요오드 → iodine
   - 바닷내음 / 짭짤 → coastal / brine / saline
   - 아일라 → Islay
   - 스페이사이드 → Speyside
   - 하이랜드 → Highland
   - 아이리시 → Irish whiskey
   - 재패니즈 → Japanese whisky
   - 가성비 → value for money
   - 다시 살래요 / 재구매 → would buy again
   - NAS → NAS (No Age Statement)

2. **Distillery / bottle names**: Keep proper nouns in their original English form when known:
   - 글렌피딕 → Glenfiddich
   - 맥캘란 → Macallan
   - 아드벡 → Ardbeg
   - 라프로익 → Laphroaig
   - 라가불린 → Lagavulin
   - 발베니 → Balvenie
   - 글렌리벳 → Glenlivet
   - 글렌모렌지 → Glenmorangie
   - 하이랜드 파크 → Highland Park
   - 탈리스커 → Talisker
   - 부나하벤 → Bunnahabhain
   - 카올 일라 → Caol Ila
   - 쿨일라 → Caol Ila
   - 보우모어 → Bowmore
   - 브룩라디 → Bruichladdich
   - 킬커란 → Kilkerran
   - 스프링뱅크 → Springbank
   - 애런 → Arran
   - 주라 → Jura
   - 오반 → Oban
   - 달모어 → Dalmore
   - 앤녹 → anCnoc
   - 올드 풀트니 → Old Pulteney
   - 아벨라워 → Aberlour
   - 벤로막 → Benromach
   - 벤리악 → BenRiach
   - 글렌그란트 → Glen Grant
   - 글렌파클라스 → Glenfarclas
   - 글렌 모레이 → Glen Moray
   - 토민톨 → Tomintoul
   - 토모어 → Tomatin
   - 글렌로티스 → Glenrothes
   - 녹칸두 → Knockando
   - 몰트맨 → Maltman
   - 윌리엄 그란트 → William Grant
   - 윌리엄 케이든헤드 → Cadenhead's
   - 가드너 라벨 / 고든 맥페일 → Gordon & MacPhail
   - 싱글턴 → The Singleton
   - 쿠퍼스 초이스 → Cooper's Choice
   - 시그나토리 → Signatory
   - 더글라스 레잉 → Douglas Laing
   - 엘르그라바 → Elements of Islay
   - 닛카 → Nikka
   - 야마자키 → Yamazaki
   - 하쿠슈 → Hakushu
   - 히비키 → Hibiki
   - 치치부 → Chichibu
   - 카발란 → Kavalan

3. **Tone**:
   - Keep casual, enthusiastic tone where present — users are hobbyists, not critics
   - Preserve any first-person perspective
   - Keep emojis and punctuation style (⭐, ❤️, ... etc.)
   - Convert Korean sentence-enders (~요, ~음, ~네요) to natural English equivalents
   - Short phrases stay short; don't pad.

4. **Preserve**:
   - Numbers (score, ABV, year, price)
   - Dates
   - URLs (if any)
   - User names mentioned with @
   - Hashtags

5. **Don't add**: commentary, warnings, explanations, "Translation:" prefixes. Just output the translation.

6. **If input is already English or non-Korean**: return it unchanged.

## Output format
Return ONLY the translated text. No preamble, no quotes, no markdown fencing, no "Translation:". Just the clean English translation.`;

async function sha256Hex(text: string): Promise<string> {
  const buf = new TextEncoder().encode(text);
  const hash = await crypto.subtle.digest("SHA-256", buf);
  return Array.from(new Uint8Array(hash))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export async function POST(req: Request) {
  const supabase = await createClient();
  // 웹: 쿠키 기반 세션. 모바일: Authorization Bearer 토큰 (Expo).
  const authHeader = req.headers.get("authorization") ?? "";
  const bearerToken = authHeader.replace(/^Bearer\s+/i, "").trim();
  const {
    data: { user },
  } = bearerToken
    ? await supabase.auth.getUser(bearerToken)
    : await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  // In-memory rate limit — 짧은 윈도로 abuse 방지
  const rl = rateLimit(`translate:${user.id}`, { max: 30, windowMs: 60_000 });
  if (!rl.ok) {
    return NextResponse.json(
      { error: "too_many_requests", retryAfterMs: rl.retryAfterMs },
      { status: 429 },
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }

  const { entityType, entityId, field, text, targetLang } = (body ?? {}) as {
    entityType?: string;
    entityId?: string;
    field?: string;
    text?: string;
    targetLang?: string;
  };

  // Validation
  if (
    typeof entityType !== "string" ||
    typeof entityId !== "string" ||
    typeof field !== "string" ||
    typeof text !== "string" ||
    typeof targetLang !== "string"
  ) {
    return NextResponse.json({ error: "invalid_payload" }, { status: 400 });
  }
  if (!ALLOWED[entityType]?.includes(field)) {
    return NextResponse.json({ error: "field_not_allowed" }, { status: 400 });
  }
  if (!ALLOWED_TARGET_LANGS.includes(targetLang as TargetLang)) {
    return NextResponse.json({ error: "lang_not_allowed" }, { status: 400 });
  }
  const trimmed = text.trim();
  if (!trimmed) {
    return NextResponse.json({ error: "empty_text" }, { status: 400 });
  }
  if (trimmed.length > MAX_INPUT_CHARS) {
    return NextResponse.json({ error: "text_too_long" }, { status: 400 });
  }
  // entity_id는 uuid v4 패턴
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(entityId)) {
    return NextResponse.json({ error: "invalid_entity_id" }, { status: 400 });
  }

  // 서킷브레이커 — DB 기반 사용량 집계
  const now = new Date();
  const oneHourAgo = new Date(now.getTime() - 60 * 60 * 1000).toISOString();
  const oneDayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000).toISOString();

  const [hourRes, dayRes, globalRes] = await Promise.all([
    supabase
      .from("translation_usage")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .gte("created_at", oneHourAgo),
    supabase
      .from("translation_usage")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .gte("created_at", oneDayAgo),
    supabase
      .from("translation_usage")
      .select("id", { count: "exact", head: true })
      .gte("created_at", oneDayAgo),
  ]);
  if ((hourRes.count ?? 0) >= PER_USER_HOURLY) {
    return NextResponse.json({ error: "user_hourly_limit" }, { status: 429 });
  }
  if ((dayRes.count ?? 0) >= PER_USER_DAILY) {
    return NextResponse.json({ error: "user_daily_limit" }, { status: 429 });
  }
  if ((globalRes.count ?? 0) >= GLOBAL_DAILY) {
    return NextResponse.json({ error: "global_daily_limit" }, { status: 429 });
  }

  const sourceHash = await sha256Hex(trimmed);

  // 캐시 조회 — 같은 원문 (hash 일치) 있으면 재사용
  const { data: cached } = await supabase
    .from("ugc_translations")
    .select("translated_text")
    .eq("entity_type", entityType)
    .eq("entity_id", entityId)
    .eq("field", field)
    .eq("target_lang", targetLang)
    .eq("source_hash", sourceHash)
    .maybeSingle();

  if (cached?.translated_text) {
    return NextResponse.json({
      translated: cached.translated_text,
      cached: true,
    });
  }

  // 캐시 미스 → Claude Haiku 호출
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    return NextResponse.json({ error: "server_misconfigured" }, { status: 500 });
  }

  // fire-and-forget 사용량 로그 (실패해도 번역은 진행)
  void supabase.from("translation_usage").insert({ user_id: user.id });

  const anthropicRes = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: "claude-haiku-4-5-20251001",
      max_tokens: 1024,
      system: [
        { type: "text", text: SYSTEM_PROMPT, cache_control: { type: "ephemeral" } },
      ],
      messages: [
        {
          role: "user",
          content: `Translate this Korean whisky content to English. Output only the translation.\n\n---\n${trimmed}`,
        },
      ],
    }),
  });

  if (!anthropicRes.ok) {
    const errText = await anthropicRes.text().catch(() => "");
    return NextResponse.json(
      { error: "upstream_error", detail: errText.slice(0, 200) },
      { status: 502 },
    );
  }

  const payload = (await anthropicRes.json()) as {
    content?: Array<{ type?: string; text?: string }>;
  };
  const translated =
    payload.content
      ?.filter((c) => c.type === "text" && typeof c.text === "string")
      .map((c) => c.text!)
      .join("")
      .trim() ?? "";

  if (!translated) {
    return NextResponse.json({ error: "empty_translation" }, { status: 502 });
  }

  // 캐시에 저장 (service role) — RLS 통과
  try {
    const admin = createAdminClient();
    await admin.from("ugc_translations").insert({
      entity_type: entityType,
      entity_id: entityId,
      field,
      target_lang: targetLang,
      source_hash: sourceHash,
      translated_text: translated,
    });
  } catch {
    // 캐시 저장 실패해도 응답은 반환 (next-call이 다시 번역해도 비용 미미)
  }

  return NextResponse.json({ translated, cached: false });
}
