import type { Metadata } from "next";
import Link from "next/link";
import { Sparkles, Users, Camera, NotebookPen } from "lucide-react";

export const metadata: Metadata = {
  title: "소개",
  description: "ds.whiskey는 위스키를 좋아하는 사람들이 테이스팅 노트를 쌓고, 취향을 공유하는 커뮤니티입니다.",
};

export default function AboutPage() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-12 sm:py-16">
      <header className="mb-12">
        <p className="text-xs font-medium uppercase tracking-[0.2em] text-muted-foreground">
          ds.whiskey 소개
        </p>
        <h1 className="mt-3 font-serif text-4xl tracking-tight sm:text-5xl">
          위스키를 기록하고,<br />취향을 나눕니다.
        </h1>
        <p className="mt-6 text-base leading-7 text-muted-foreground">
          ds.whiskey는 위스키를 좋아하는 한 사람의 취미에서 시작됐습니다. 보틀을 열 때마다 메모가 흩어졌고,
          좋은 노트를 공유할 데가 마땅치 않았습니다. 그래서 만들었습니다 — 테이스팅 노트를 체계적으로 쌓고,
          비슷한 취향의 사람을 발견하며, 다음 보틀을 고르는 데 도움이 되는 공간.
        </p>
      </header>

      <section className="grid gap-5 sm:grid-cols-2">
        <Card
          icon={<NotebookPen className="size-5" />}
          title="테이스팅 노트"
          body="향·맛·피니시를 7가지 축으로 기록. 사진·점수·개인 평가까지 한 번에."
        />
        <Card
          icon={<Users className="size-5" />}
          title="팔로우 + 피드"
          body="취향이 비슷한 유저를 발견하고, 그들의 새 노트를 피드로 받습니다."
        />
        <Card
          icon={<Sparkles className="size-5" />}
          title="AI 큐레이터"
          body="당신의 취향 프로필을 바탕으로 다음에 마실 만한 보틀을 추천해요."
        />
        <Card
          icon={<Camera className="size-5" />}
          title="컬렉션 관리"
          body="소유·오픈·소진·위시리스트. 바코드 스캔으로 빠르게 추가하세요."
        />
      </section>

      <section className="mt-14 rounded-xl border border-border bg-card/40 p-7">
        <h2 className="font-serif text-xl tracking-tight">위키형 보틀링 카탈로그</h2>
        <p className="mt-3 text-sm leading-7 text-muted-foreground">
          카탈로그는 사용자가 함께 채워가는 위키 구조예요. 신규 보틀링을 등록하거나 기존 항목을 보완하면
          편집 이력이 남고, 커뮤니티가 신뢰할 수 있는 정보가 유지됩니다.
        </p>
      </section>

      <section className="mt-10 border-t border-border/60 pt-8">
        <h2 className="font-serif text-xl tracking-tight">운영</h2>
        <dl className="mt-4 grid gap-4 text-sm sm:grid-cols-[120px_1fr]">
          <dt className="text-muted-foreground">운영자</dt>
          <dd>개인 사이드 프로젝트 · 현재 비영리로 운영 중</dd>

          <dt className="text-muted-foreground">도메인</dt>
          <dd>
            <a href="https://dswhiskey.com" className="text-primary underline underline-offset-4">
              dswhiskey.com
            </a>
          </dd>

          <dt className="text-muted-foreground">공식 인스타그램</dt>
          <dd>
            <a
              href="https://instagram.com/ds.whiskey"
              target="_blank"
              rel="noopener noreferrer"
              className="text-primary underline underline-offset-4"
            >
              @ds.whiskey
            </a>
          </dd>

          <dt className="text-muted-foreground">문의</dt>
          <dd>
            <a href="mailto:kim090488@gmail.com" className="text-primary underline underline-offset-4">
              kim090488@gmail.com
            </a>
          </dd>

          <dt className="text-muted-foreground">연령 안내</dt>
          <dd>주류 관련 콘텐츠를 다루므로 만 19세 이상만 이용할 수 있어요.</dd>
        </dl>
      </section>

      <section className="mt-10 flex flex-wrap gap-3 text-sm">
        <Link
          href="/help"
          className="rounded-md border border-border bg-card/40 px-4 py-2 transition-colors hover:border-foreground/30 hover:bg-card"
        >
          자주 묻는 질문
        </Link>
        <Link
          href="/changelog"
          className="rounded-md border border-border bg-card/40 px-4 py-2 transition-colors hover:border-foreground/30 hover:bg-card"
        >
          업데이트 소식
        </Link>
        <Link
          href="/privacy"
          className="rounded-md border border-border bg-card/40 px-4 py-2 transition-colors hover:border-foreground/30 hover:bg-card"
        >
          개인정보 처리방침
        </Link>
      </section>
    </main>
  );
}

function Card({ icon, title, body }: { icon: React.ReactNode; title: string; body: string }) {
  return (
    <div className="rounded-xl border border-border bg-card/40 p-6">
      <div className="flex items-center gap-2 text-amber-300">
        {icon}
        <h3 className="font-serif text-lg tracking-tight text-foreground">{title}</h3>
      </div>
      <p className="mt-2 text-sm leading-6 text-muted-foreground">{body}</p>
    </div>
  );
}
