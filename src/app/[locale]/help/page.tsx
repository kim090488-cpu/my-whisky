import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "도움말 · 자주 묻는 질문",
  description: "ds.whiskey 사용법과 자주 묻는 질문 — 가입, 테이스팅 노트, AI 큐레이터, 커뮤니티, 탈퇴",
};

type FaqGroup = {
  title: string;
  items: { q: string; a: React.ReactNode }[];
};

const GROUPS: FaqGroup[] = [
  {
    title: "시작하기",
    items: [
      {
        q: "가입은 어떻게 하나요?",
        a: (
          <>
            우측 상단 <Link href="/signup" className="text-primary underline underline-offset-4">가입하기</Link>를 누르고
            이메일·비밀번호 또는 Google·카카오 계정으로 가입할 수 있어요. 가입 시 이메일 인증 메일을 보내드려요.
          </>
        ),
      },
      {
        q: "만 19세 미만인데 쓸 수 있나요?",
        a: "주류 관련 콘텐츠를 다루므로 만 19세 미만은 이용할 수 없어요. 가입 시 만 19세 이상임을 확인합니다.",
      },
      {
        q: "비밀번호를 잊어버렸어요.",
        a: (
          <>
            로그인 페이지의 <Link href="/auth/forgot-password" className="text-primary underline underline-offset-4">비밀번호를 잊으셨나요?</Link>를 눌러
            가입 이메일을 입력하면 재설정 링크가 발송됩니다.
          </>
        ),
      },
    ],
  },
  {
    title: "테이스팅 노트",
    items: [
      {
        q: "테이스팅 노트는 어떻게 작성하나요?",
        a: (
          <>
            위스키 상세 페이지에서 <strong>&ldquo;노트 작성&rdquo;</strong> 버튼을 누르면 7가지 향미 축(피트·과일·꽃향·달콤·오크·스파이시·크리미)에
            1~10점을 매기고, 자유 코멘트·사진·개인 평가(다시 살지·가성비·추천 대상)를 기록할 수 있어요.
          </>
        ),
      },
      {
        q: "노트 공개 범위를 조절할 수 있나요?",
        a: "작성 시 공개(모두에게 보임)·팔로워·비공개(나만 보기) 중 선택할 수 있어요. 언제든 수정 가능합니다.",
      },
      {
        q: "같은 보틀링에 노트를 여러 번 쓸 수 있나요?",
        a: "같은 보틀링에도 여러 노트를 쓸 수 있어요. 시간이 지나 맛이 달라지는 것도 기록으로 남길 수 있어요.",
      },
    ],
  },
  {
    title: "컬렉션",
    items: [
      {
        q: "컬렉션 상태 4가지는 뭘 의미하나요?",
        a: (
          <ul className="mt-2 space-y-1 pl-5 list-disc marker:text-muted-foreground">
            <li><strong>소유</strong> — 가지고 있지만 아직 열지 않은 보틀</li>
            <li><strong>오픈</strong> — 현재 마시고 있는 보틀</li>
            <li><strong>소진</strong> — 다 마신 보틀</li>
            <li><strong>위시리스트</strong> — 언젠가 사고 싶은 보틀</li>
          </ul>
        ),
      },
      {
        q: "바코드 스캔은 어떻게 쓰나요?",
        a: "모바일 앱에서 컬렉션 → 스캔 버튼을 누르면 카메라로 보틀의 바코드를 인식해요. 이미 등록된 보틀링이면 바로 추가되고, 미등록이면 새 보틀링 등록 폼으로 연결돼요.",
      },
    ],
  },
  {
    title: "AI 큐레이터",
    items: [
      {
        q: "AI 큐레이터는 어떻게 추천하나요?",
        a: "작성한 테이스팅 노트에서 선호 풍미와 평균 점수를 추출해 취향 프로필을 만들고, 마신 적 없는 보틀링 중에서 매칭도가 높은 걸 추천해요. Claude AI 기반이고 자유롭게 대화도 할 수 있어요.",
      },
      {
        q: "하루에 몇 번 쓸 수 있나요?",
        a: "운영 비용 관리를 위해 유저당 하루 한도가 있어요. /curator 페이지 상단에서 오늘 남은 횟수를 확인할 수 있어요.",
      },
      {
        q: "대화 내용은 저장되나요?",
        a: "서버에 대화 히스토리가 저장돼서 다음에 이어볼 수 있어요. 개인 취향 정보는 Claude API에 전송되지만 익명 통계값(선호 풍미 수치 등)으로만 요약돼서 전달됩니다.",
      },
    ],
  },
  {
    title: "커뮤니티",
    items: [
      {
        q: "커뮤니티 게시판은 어디서 쓰나요?",
        a: (
          <>
            상단 메뉴 <Link href="/community" className="text-primary underline underline-offset-4">커뮤니티</Link>에서
            질문·추천·팁·잡담 4개 카테고리로 글을 쓸 수 있어요. 좋아요·댓글·태그로 발견을 돕습니다.
          </>
        ),
      },
      {
        q: "싫은 유저를 차단할 수 있나요?",
        a: "프로필에 들어가 &ldquo;차단&rdquo; 버튼으로 차단할 수 있어요. 차단하면 양방향 팔로우가 자동 해제되고 피드·리스트에서 숨겨집니다.",
      },
      {
        q: "부적절한 게시물은 어떻게 신고하나요?",
        a: "각 게시물·노트·댓글에 신고 버튼이 있어요. 스팸·악성·허위정보·저작권 등 사유를 선택해 보내면 관리자가 검토합니다.",
      },
    ],
  },
  {
    title: "계정 관리",
    items: [
      {
        q: "비밀번호를 바꾸고 싶어요.",
        a: (
          <>
            로그인 상태에서 <Link href="/me/settings/password" className="text-primary underline underline-offset-4">내 프로필 → 비밀번호 변경</Link>으로 이동해 새 비밀번호를 설정할 수 있어요.
          </>
        ),
      },
      {
        q: "탈퇴하면 데이터는 어떻게 되나요?",
        a: (
          <>
            <Link href="/me/settings/delete-account" className="text-primary underline underline-offset-4">계정 삭제</Link>를 누르면 프로필·노트·컬렉션·댓글·좋아요·큐레이터 대화 등
            개인 데이터가 즉시 삭제돼요. 카탈로그 기여 이력은 익명화되어 남아 다른 유저의 참조를 보장합니다.
          </>
        ),
      },
    ],
  },
];

export default function HelpPage() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-12 sm:py-16">
      <header className="mb-12">
        <p className="text-xs font-medium uppercase tracking-[0.2em] text-muted-foreground">
          도움말
        </p>
        <h1 className="mt-3 font-serif text-4xl tracking-tight sm:text-5xl">
          자주 묻는 질문
        </h1>
        <p className="mt-4 text-base text-muted-foreground">
          원하는 답이 없으면 <a href="mailto:kim090488@gmail.com" className="text-primary underline underline-offset-4">kim090488@gmail.com</a>으로 문의해주세요.
        </p>
      </header>

      <div className="space-y-12">
        {GROUPS.map((group) => (
          <section key={group.title}>
            <h2 className="mb-5 font-serif text-xl tracking-tight text-foreground">{group.title}</h2>
            <div className="space-y-5">
              {group.items.map((item) => (
                <details
                  key={item.q}
                  className="group rounded-xl border border-border bg-card/40 p-5 open:bg-card/60"
                >
                  <summary className="flex cursor-pointer items-start justify-between gap-4 text-sm font-medium text-foreground">
                    <span>{item.q}</span>
                    <span className="mt-0.5 shrink-0 text-xs text-muted-foreground transition-transform group-open:rotate-180">▾</span>
                  </summary>
                  <div className="mt-3 text-sm leading-7 text-muted-foreground">{item.a}</div>
                </details>
              ))}
            </div>
          </section>
        ))}
      </div>
    </main>
  );
}
