import type { Metadata } from "next";
import { Sparkles } from "lucide-react";

export const metadata: Metadata = {
  title: "업데이트 소식",
  description: "ds.whiskey의 최근 업데이트와 변경 사항",
};

type Entry = {
  date: string;
  title: string;
  highlights: string[];
  tag?: "major" | "minor" | "fix";
};

const ENTRIES: Entry[] = [
  {
    date: "2026-12-09",
    title: "이메일 인프라 · 커스텀 도메인 · 운영 정책 강화",
    tag: "major",
    highlights: [
      "비밀번호 찾기·변경 기능 신설 — 웹·모바일 양쪽",
      "이메일 발송 커스텀 도메인(no-reply@dswhiskey.com)으로 전환, 템플릿 한글화·디자인 리뉴얼",
      "가입 피드백 버그 수리 — 메일 확인 대기 상태를 명확히 안내",
      "About·도움말·업데이트 소식 페이지 신설",
      "공식 인스타그램 @ds.whiskey 전 페이지 하단 노출",
      "모바일 설정 메뉴에 인스타그램 진입점 추가",
      "개인정보 처리방침 ds.whiskey 리브랜딩 + 제3자 위탁 표 업데이트",
    ],
  },
  {
    date: "2026-12-08",
    title: "도메인 전환 · 보안 · 관리자 UI · 비용 통제",
    tag: "major",
    highlights: [
      "dswhiskey.com 도메인 확보 및 전환",
      "관리자 페이지 전면 보완 — 보틀링·테이스팅·댓글·가격 전용 관리 뷰",
      "보안 강화 — 화면 캡처 방지, 루트/탈옥 탐지, 관리자 액션 RPC 중앙화",
      "AI 큐레이터 사용량 서킷브레이커 — 전역·개인 일일 한도",
      "앱 버전 체크 + 강제 업데이트 유도",
      "오늘의 접속자 수(DAU) 대시보드 추가",
      "노트·모먼트 폼에 태그 자동완성",
    ],
  },
  {
    date: "2026-12-05",
    title: "모바일 감사 + UX 수정 번들",
    tag: "minor",
    highlights: [
      "탭 전환 시 쿨다운 가드 추가 — 불필요한 재로딩 제거",
      "팔로우 추천 성능 개선 — N+1 쿼리 제거",
      "관리자 액션 감사 로깅 활성화",
    ],
  },
  {
    date: "2026-09-29",
    title: "Play Store 릴리스 준비 + 보안 v3",
    tag: "major",
    highlights: [
      "모바일 홈 노트 작성 CTA + AI 큐레이터·내 모먼트 카드",
      "프로필 편집 · 문의/건의 시스템 신설",
      "레이트 리밋 확대 (테이스팅·댓글·커뮤니티·게시글 전반)",
      "한글 중복 보틀링 등록 시 debounce 경고",
    ],
  },
  {
    date: "2026-07-25",
    title: "모바일 대규모 확장 + 실기기 검증",
    tag: "major",
    highlights: [
      "소셜 로그인(Google·Kakao) 모바일 지원",
      "인스타 스타일 피드 · 바코드 스캔 강화",
      "AI 큐레이터(Claude 기반) 신설",
      "커뮤니티 게시판 · 뱃지 시스템 · 유저 차단",
      "태그 시스템 · 보틀링 편집 이력 · 모먼트(posts)",
    ],
  },
  {
    date: "2026-06-29",
    title: "평점/리뷰 기능 고도화",
    tag: "major",
    highlights: [
      "리스트 UX 통일 · 향미 레이더 · 히스토그램 시각화",
      "카탈로그 필터 · 프로필 취향 요약",
      "홈 카드 · 로그인 개인화 섹션 · 이번 달 통계 위젯",
    ],
  },
];

const TAG_LABEL: Record<NonNullable<Entry["tag"]>, { label: string; cls: string }> = {
  major: { label: "MAJOR", cls: "border-amber-400/40 bg-amber-400/10 text-amber-300" },
  minor: { label: "MINOR", cls: "border-border bg-card/60 text-muted-foreground" },
  fix:   { label: "FIX",   cls: "border-border bg-card/60 text-muted-foreground" },
};

export default function ChangelogPage() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-12 sm:py-16">
      <header className="mb-12">
        <p className="text-xs font-medium uppercase tracking-[0.2em] text-muted-foreground">
          업데이트 소식
        </p>
        <h1 className="mt-3 font-serif text-4xl tracking-tight sm:text-5xl">
          새로워진 것들
        </h1>
        <p className="mt-4 text-base text-muted-foreground">
          한 번에 많이 바뀌면 이 페이지에 남겨둘게요. 작은 수정은 생략될 수 있어요.
        </p>
      </header>

      <div className="space-y-10">
        {ENTRIES.map((entry) => (
          <article key={entry.date} className="rounded-xl border border-border bg-card/30 p-6 sm:p-7">
            <header className="flex flex-wrap items-center gap-3 border-b border-border/60 pb-4">
              <time className="font-mono text-xs text-muted-foreground">{entry.date}</time>
              {entry.tag && (
                <span className={`rounded-full border px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider ${TAG_LABEL[entry.tag].cls}`}>
                  {TAG_LABEL[entry.tag].label}
                </span>
              )}
              <h2 className="w-full font-serif text-xl tracking-tight text-foreground sm:w-auto sm:flex-1">
                {entry.title}
              </h2>
            </header>
            <ul className="mt-4 space-y-2 text-sm leading-7 text-muted-foreground">
              {entry.highlights.map((h, i) => (
                <li key={i} className="flex items-start gap-2">
                  <Sparkles className="mt-1.5 size-3 shrink-0 text-amber-400/60" />
                  <span>{h}</span>
                </li>
              ))}
            </ul>
          </article>
        ))}
      </div>
    </main>
  );
}
