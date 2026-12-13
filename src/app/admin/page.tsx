import Link from "next/link";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export const metadata = { title: "관리 · my-whisky" };

function getKstTodayStartIso(): string {
  // KST 오늘 자정 00:00 (= UTC 전날 15:00) 을 ISO 문자열로
  const kst = new Date(Date.now() + 9 * 60 * 60 * 1000);
  const y = kst.getUTCFullYear();
  const m = kst.getUTCMonth();
  const d = kst.getUTCDate();
  return new Date(Date.UTC(y, m, d) - 9 * 60 * 60 * 1000).toISOString();
}

export default async function AdminDashboardPage() {
  const supabase = await createClient();

  const nowIso = new Date().toISOString();
  const since24h = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const since7d = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
  const since10min = new Date(Date.now() - 10 * 60 * 1000).toISOString();
  const kstTodayStart = getKstTodayStartIso();

  // 전체 데이터 카운트 + 긴급·24h·7d 카운트 한 번에
  const [
    profilesC, distilleriesC, bottlingsC, tastingsC, commentsC, likesC, pricesC,
    openReportsC, openFeedbackC, suspendedC, hiddenTastingsC, hiddenCommentsC,
    today24ProfilesC, today24TastingsC, today24CommentsC, today24ReportsC, today24FeedbackC,
    new7dProfilesC, new7dTastingsC,
  ] = await Promise.all([
    supabase.from("profiles").select("*", { count: "exact", head: true }),
    supabase.from("distilleries").select("*", { count: "exact", head: true }),
    supabase.from("bottlings").select("*", { count: "exact", head: true }),
    supabase.from("tastings").select("*", { count: "exact", head: true }),
    supabase.from("tasting_comments").select("*", { count: "exact", head: true }),
    supabase.from("tasting_likes").select("*", { count: "exact", head: true }),
    supabase.from("price_records").select("*", { count: "exact", head: true }),
    supabase.from("reports").select("*", { count: "exact", head: true }).in("status", ["open", "in_progress"]),
    supabase.from("feedback").select("*", { count: "exact", head: true }).in("status", ["open", "in_progress"]),
    supabase.from("profiles").select("*", { count: "exact", head: true }).gt("suspended_until", nowIso),
    supabase.from("tastings").select("*", { count: "exact", head: true }).not("hidden_at", "is", null),
    supabase.from("tasting_comments").select("*", { count: "exact", head: true }).not("hidden_at", "is", null),
    supabase.from("profiles").select("*", { count: "exact", head: true }).gt("created_at", since24h),
    supabase.from("tastings").select("*", { count: "exact", head: true }).gt("created_at", since24h),
    supabase.from("tasting_comments").select("*", { count: "exact", head: true }).gt("created_at", since24h),
    supabase.from("reports").select("*", { count: "exact", head: true }).gt("created_at", since24h),
    supabase.from("feedback").select("*", { count: "exact", head: true }).gt("created_at", since24h),
    supabase.from("profiles").select("*", { count: "exact", head: true }).gt("created_at", since7d),
    supabase.from("tastings").select("*", { count: "exact", head: true }).gt("created_at", since7d),
  ]);

  // 접속자 집계 — profiles.last_seen_at (middleware 10분 TTL UPDATE)
  // 지금(라이브): 10분 창. middleware TTL 과 일치.
  // 오늘(KST): KST 자정 이후 접속한 유니크 유저 수 (DAU).
  // 24h 롤링: 지난 24시간 (하루 전 지금 ~ 지금)
  const [liveNowRes, dauTodayKstRes, dau24hRes] = await Promise.all([
    supabase
      .from("profiles")
      .select("*", { count: "exact", head: true })
      .gt("last_seen_at", since10min),
    supabase
      .from("profiles")
      .select("*", { count: "exact", head: true })
      .gt("last_seen_at", kstTodayStart),
    supabase
      .from("profiles")
      .select("*", { count: "exact", head: true })
      .gt("last_seen_at", since24h),
  ]);
  const liveNow = liveNowRes.count ?? 0;
  const dauTodayKst = dauTodayKstRes.count ?? 0;
  const dau24h = dau24hRes.count ?? 0;

  const openReports = openReportsC.count ?? 0;
  const openFeedback = openFeedbackC.count ?? 0;
  const urgentTotal = openReports + openFeedback;

  // ─── AI 큐레이터 서킷브레이커 상태 ───
  const dayAgoIso = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const { count: curatorCount24h } = await supabase
    .from("curator_usage")
    .select("*", { count: "exact", head: true })
    .gt("created_at", dayAgoIso);
  const curatorDailyLimit = Number(process.env.CURATOR_DAILY_GLOBAL ?? 500);
  const curatorUsed = curatorCount24h ?? 0;
  const curatorUsagePct = Math.round((curatorUsed / curatorDailyLimit) * 100);

  // 최근 admin 액션 10개
  const { data: actions } = await supabase
    .from("admin_actions")
    .select("id, admin_id, action, target_table, target_id, reason, created_at")
    .order("created_at", { ascending: false })
    .limit(10);
  const adminIds = Array.from(new Set((actions ?? []).map((a) => a.admin_id)));
  const adminsById = new Map<string, { username: string; display_name: string | null }>();
  if (adminIds.length > 0) {
    const { data: admins } = await supabase
      .from("profiles")
      .select("id, username, display_name")
      .in("id", adminIds);
    for (const a of admins ?? []) adminsById.set(a.id, a);
  }

  return (
    <main className="mx-auto max-w-5xl px-4 py-8">
      <h1 className="text-2xl font-semibold">대시보드</h1>
      <p className="mt-1 text-sm text-neutral-500">
        {new Date().toLocaleString("ko-KR", { dateStyle: "medium", timeStyle: "short" })} 기준
      </p>

      {/* ─── 긴급 큐 ─── */}
      <section className="mt-6">
        {urgentTotal > 0 ? (
          <div className="rounded-xl border border-red-900/50 bg-gradient-to-r from-red-950/40 to-amber-950/30 p-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="text-xs font-semibold uppercase tracking-wider text-red-300">
                  처리 대기
                </div>
                <div className="mt-1 text-3xl font-semibold text-red-200">
                  {urgentTotal}건
                </div>
                <div className="mt-1 text-xs text-neutral-400">
                  신고 {openReports} · 문의 {openFeedback}
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                {openReports > 0 && (
                  <Link
                    href="/admin/reports?status=open"
                    className="rounded-md border border-red-700/50 bg-red-900/30 px-3 py-1.5 text-xs text-red-200 hover:border-red-500"
                  >
                    신고 {openReports}건 →
                  </Link>
                )}
                {openFeedback > 0 && (
                  <Link
                    href="/admin/feedback?status=open"
                    className="rounded-md border border-amber-700/50 bg-amber-900/30 px-3 py-1.5 text-xs text-amber-200 hover:border-amber-500"
                  >
                    문의 {openFeedback}건 →
                  </Link>
                )}
              </div>
            </div>
          </div>
        ) : (
          <div className="rounded-xl border border-emerald-900/40 bg-emerald-950/20 p-5">
            <div className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
              처리 대기
            </div>
            <div className="mt-1 text-sm text-emerald-200">모두 처리됨 — 신고·문의 없음</div>
          </div>
        )}
      </section>

      {/* ─── 접속 현황 ─── */}
      <section className="mt-6">
        <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-neutral-500">
          접속 현황
        </h2>
        <div className="grid grid-cols-3 gap-3">
          <div className="rounded-lg border border-emerald-900/40 bg-emerald-950/15 p-4">
            <div className="flex items-center gap-1.5 text-xs uppercase tracking-wide text-emerald-400">
              <span className="inline-block size-1.5 animate-pulse rounded-full bg-emerald-400" />
              지금 접속
            </div>
            <div className="mt-1 text-2xl font-semibold tabular-nums text-emerald-200">
              {liveNow.toLocaleString()}
            </div>
            <div className="mt-0.5 text-[10px] text-neutral-500">최근 10분 활동</div>
          </div>
          <div className="rounded-lg border border-amber-900/40 bg-amber-950/15 p-4">
            <div className="text-xs uppercase tracking-wide text-amber-400">오늘 접속</div>
            <div className="mt-1 text-2xl font-semibold tabular-nums text-amber-200">
              {dauTodayKst.toLocaleString()}
            </div>
            <div className="mt-0.5 text-[10px] text-neutral-500">KST 00:00 ~ 지금</div>
          </div>
          <div className="rounded-lg border border-neutral-800 bg-neutral-900/40 p-4">
            <div className="text-xs uppercase tracking-wide text-neutral-500">24h 접속</div>
            <div className="mt-1 text-2xl font-semibold tabular-nums">
              {dau24h.toLocaleString()}
            </div>
            <div className="mt-0.5 text-[10px] text-neutral-500">지난 24시간 롤링</div>
          </div>
        </div>
      </section>

      {/* ─── 빠른 액션 바 ─── */}
      <section className="mt-6">
        <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-neutral-500">빠른 접근</h2>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
          <QuickLink href="/admin/users" label="사용자" />
          <QuickLink href="/admin/users?suspended=1" label="정지 사용자" />
          <QuickLink href="/admin/tastings?hidden=1" label="숨김 노트" />
          <QuickLink href="/admin/comments?hidden=1" label="숨김 댓글" />
          <QuickLink href="/admin/prices" label="시세 제보" />
          <QuickLink href="/admin/distilleries" label="증류소" />
        </div>
      </section>

      {/* ─── 24h 활동 ─── */}
      <section className="mt-8">
        <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-neutral-500">오늘 24시간 활동</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          <Stat label="신규 유저" value={today24ProfilesC.count ?? 0} accent />
          <Stat label="신규 노트" value={today24TastingsC.count ?? 0} accent />
          <Stat label="신규 댓글" value={today24CommentsC.count ?? 0} />
          <Stat label="신규 신고" value={today24ReportsC.count ?? 0} danger={(today24ReportsC.count ?? 0) > 0} />
          <Stat label="신규 문의" value={today24FeedbackC.count ?? 0} warn={(today24FeedbackC.count ?? 0) > 0} />
        </div>
      </section>

      {/* ─── AI 큐레이터 사용량 ─── */}
      <section className="mt-6">
        <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-neutral-500">
          AI 큐레이터 (24시간)
        </h2>
        <div className="rounded-lg border border-neutral-800 bg-neutral-900/40 p-4">
          <div className="flex items-baseline justify-between gap-3">
            <div>
              <div className="text-xs uppercase tracking-wide text-neutral-500">전역 호출</div>
              <div className="mt-1 flex items-baseline gap-2">
                <span className={
                  "text-2xl font-semibold tabular-nums " +
                  (curatorUsagePct >= 90 ? "text-red-300" : curatorUsagePct >= 70 ? "text-amber-300" : "text-neutral-100")
                }>
                  {curatorUsed.toLocaleString()}
                </span>
                <span className="text-sm text-neutral-500">/ {curatorDailyLimit.toLocaleString()}</span>
                <span className="text-xs text-neutral-500">({curatorUsagePct}%)</span>
              </div>
            </div>
            <div className="text-right text-[10px] text-neutral-600">
              env: CURATOR_DAILY_GLOBAL<br />
              유저당: CURATOR_DAILY_USER
            </div>
          </div>
          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-neutral-900">
            <div
              className={
                "h-full transition-all " +
                (curatorUsagePct >= 90 ? "bg-red-500/80" : curatorUsagePct >= 70 ? "bg-amber-400/80" : "bg-emerald-500/70")
              }
              style={{ width: `${Math.min(100, curatorUsagePct)}%` }}
            />
          </div>
          {curatorUsagePct >= 90 && (
            <p className="mt-2 text-[11px] text-red-300/80">
              전역 한도 임박 — 유저에게 "내일 다시 이용" 응답 가능성
            </p>
          )}
        </div>
      </section>

      {/* ─── 최근 7일 ─── */}
      <section className="mt-6">
        <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-neutral-500">최근 7일</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Stat label="신규 가입" value={new7dProfilesC.count ?? 0} />
          <Stat label="신규 노트" value={new7dTastingsC.count ?? 0} />
          <Stat label="정지 중" value={suspendedC.count ?? 0} danger={(suspendedC.count ?? 0) > 0} />
          <Stat label="숨김 처리" value={(hiddenTastingsC.count ?? 0) + (hiddenCommentsC.count ?? 0)} />
        </div>
      </section>

      {/* ─── 전체 데이터 ─── */}
      <section className="mt-8">
        <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-neutral-500">전체 데이터</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          <StatLink href="/admin/users" label="사용자" value={profilesC.count ?? 0} />
          <StatLink href="/admin/distilleries" label="증류소" value={distilleriesC.count ?? 0} />
          <StatLink href="/admin/bottlings" label="보틀링" value={bottlingsC.count ?? 0} />
          <StatLink href="/admin/tastings" label="테이스팅" value={tastingsC.count ?? 0} />
          <StatLink href="/admin/comments" label="댓글" value={commentsC.count ?? 0} />
          <Stat label="좋아요" value={likesC.count ?? 0} />
          <StatLink href="/admin/prices" label="시세 제보" value={pricesC.count ?? 0} />
        </div>
      </section>

      {/* ─── 최근 관리 액션 ─── */}
      <section className="mt-10">
        <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-neutral-500">
          최근 관리 액션
        </h2>
        {!actions || actions.length === 0 ? (
          <p className="rounded-md border border-neutral-800 bg-neutral-900/40 p-4 text-sm text-neutral-500">
            아직 기록된 액션이 없어요.
          </p>
        ) : (
          <ul className="space-y-1 text-xs">
            {actions.map((a) => {
              const admin = adminsById.get(a.admin_id);
              return (
                <li key={a.id} className="rounded-md border border-neutral-900 bg-neutral-950 px-3 py-2 text-neutral-400">
                  <span className="text-neutral-600">{new Date(a.created_at).toLocaleString("ko-KR")}</span>
                  {" · "}
                  <span className="text-amber-300">{admin?.display_name ?? admin?.username ?? "?"}</span>
                  {" → "}
                  <span className="text-neutral-200">{a.action}</span>
                  {a.target_id && ` · ${a.target_table}:${a.target_id.slice(0, 8)}`}
                  {a.reason && <span className="ml-1 text-neutral-500">({a.reason})</span>}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </main>
  );
}

function Stat({
  label, value, accent, warn, danger,
}: { label: string; value: number; accent?: boolean; warn?: boolean; danger?: boolean }) {
  const toneClass =
    danger ? "border-red-900/50 bg-red-950/20"
    : warn ? "border-amber-900/50 bg-amber-950/20"
    : "border-neutral-800 bg-neutral-900/40";
  const valueColor =
    danger ? "text-red-300"
    : warn ? "text-amber-300"
    : accent ? "text-amber-300"
    : "text-neutral-100";
  return (
    <div className={"rounded-lg border p-4 " + toneClass}>
      <div className="text-xs uppercase tracking-wide text-neutral-500">{label}</div>
      <div className={"mt-1 text-2xl font-semibold " + valueColor}>
        {value.toLocaleString()}
      </div>
    </div>
  );
}

function StatLink({ href, label, value }: { href: string; label: string; value: number }) {
  return (
    <Link
      href={href}
      className="rounded-lg border border-neutral-800 bg-neutral-900/40 p-4 transition hover:border-amber-500/60 hover:bg-neutral-900"
    >
      <div className="text-xs uppercase tracking-wide text-neutral-500">{label}</div>
      <div className="mt-1 text-2xl font-semibold">{value.toLocaleString()}</div>
    </Link>
  );
}

function QuickLink({ href, label }: { href: string; label: string }) {
  return (
    <Link
      href={href}
      className="rounded-md border border-neutral-800 bg-neutral-950 px-3 py-2.5 text-center text-xs font-medium text-neutral-300 transition hover:border-amber-500/60 hover:bg-neutral-900 hover:text-amber-200"
    >
      {label}
    </Link>
  );
}
