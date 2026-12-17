import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "help" });
  return {
    title: t("metaTitle"),
    description: t("metaDescription"),
  };
}

const CONTACT_EMAIL = "kim090488@gmail.com";

export default async function HelpPage() {
  const t = await getTranslations("help");

  const groups: { title: string; items: { q: string; a: React.ReactNode }[] }[] = [
    {
      title: t("groups.start"),
      items: [
        {
          q: t("start.q1"),
          a: t.rich("start.a1", {
            a: (chunks) => (
              <Link href="/signup" className="text-primary underline underline-offset-4">
                {chunks}
              </Link>
            ),
          }),
        },
        { q: t("start.q2"), a: t("start.a2") },
        {
          q: t("start.q3"),
          a: t.rich("start.a3", {
            a: (chunks) => (
              <Link href="/auth/forgot-password" className="text-primary underline underline-offset-4">
                {chunks}
              </Link>
            ),
          }),
        },
      ],
    },
    {
      title: t("groups.notes"),
      items: [
        {
          q: t("notes.q1"),
          a: t.rich("notes.a1", {
            strong: (chunks) => <strong>{chunks}</strong>,
          }),
        },
        { q: t("notes.q2"), a: t("notes.a2") },
        { q: t("notes.q3"), a: t("notes.a3") },
      ],
    },
    {
      title: t("groups.collection"),
      items: [
        {
          q: t("collection.q1"),
          a: (
            <ul className="mt-2 space-y-1 pl-5 list-disc marker:text-muted-foreground">
              <li>{t.rich("collection.a1Owned", { strong: (chunks) => <strong>{chunks}</strong> })}</li>
              <li>{t.rich("collection.a1Opened", { strong: (chunks) => <strong>{chunks}</strong> })}</li>
              <li>{t.rich("collection.a1Finished", { strong: (chunks) => <strong>{chunks}</strong> })}</li>
              <li>{t.rich("collection.a1Wishlist", { strong: (chunks) => <strong>{chunks}</strong> })}</li>
            </ul>
          ),
        },
        { q: t("collection.q2"), a: t("collection.a2") },
      ],
    },
    {
      title: t("groups.curator"),
      items: [
        { q: t("curator.q1"), a: t("curator.a1") },
        { q: t("curator.q2"), a: t("curator.a2") },
        { q: t("curator.q3"), a: t("curator.a3") },
      ],
    },
    {
      title: t("groups.community"),
      items: [
        {
          q: t("community.q1"),
          a: t.rich("community.a1", {
            a: (chunks) => (
              <Link href="/community" className="text-primary underline underline-offset-4">
                {chunks}
              </Link>
            ),
          }),
        },
        { q: t("community.q2"), a: t("community.a2") },
        { q: t("community.q3"), a: t("community.a3") },
      ],
    },
    {
      title: t("groups.account"),
      items: [
        {
          q: t("account.q1"),
          a: t.rich("account.a1", {
            a: (chunks) => (
              <Link href="/me/settings/password" className="text-primary underline underline-offset-4">
                {chunks}
              </Link>
            ),
          }),
        },
        {
          q: t("account.q2"),
          a: t.rich("account.a2", {
            a: (chunks) => (
              <Link href="/me/settings/delete-account" className="text-primary underline underline-offset-4">
                {chunks}
              </Link>
            ),
          }),
        },
      ],
    },
  ];

  return (
    <main className="mx-auto max-w-3xl px-4 py-12 sm:py-16">
      <header className="mb-12">
        <p className="text-xs font-medium uppercase tracking-[0.2em] text-muted-foreground">
          {t("eyebrow")}
        </p>
        <h1 className="mt-3 font-serif text-4xl tracking-tight sm:text-5xl">
          {t("heading")}
        </h1>
        <p className="mt-4 text-base text-muted-foreground">
          {t.rich("intro", {
            email: CONTACT_EMAIL,
            a: (chunks) => (
              <a href={`mailto:${CONTACT_EMAIL}`} className="text-primary underline underline-offset-4">
                {chunks}
              </a>
            ),
          })}
        </p>
      </header>

      <div className="space-y-12">
        {groups.map((group) => (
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
