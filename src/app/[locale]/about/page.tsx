import type { Metadata } from "next";
import Link from "next/link";
import { Sparkles, Users, Camera, NotebookPen } from "lucide-react";
import { getTranslations } from "next-intl/server";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "about" });
  return {
    title: t("metaTitle"),
    description: t("metaDescription"),
  };
}

export default async function AboutPage() {
  const t = await getTranslations("about");
  return (
    <main className="mx-auto max-w-3xl px-4 py-12 sm:py-16">
      <header className="mb-12">
        <p className="text-xs font-medium uppercase tracking-[0.2em] text-muted-foreground">
          {t("eyebrow")}
        </p>
        <h1 className="mt-3 font-serif text-4xl tracking-tight sm:text-5xl">
          {t.rich("heading", { br: () => <br /> })}
        </h1>
        <p className="mt-6 text-base leading-7 text-muted-foreground">
          {t("intro")}
        </p>
      </header>

      <section className="grid gap-5 sm:grid-cols-2">
        <Card
          icon={<NotebookPen className="size-5" />}
          title={t("cards.notesTitle")}
          body={t("cards.notesBody")}
        />
        <Card
          icon={<Users className="size-5" />}
          title={t("cards.followTitle")}
          body={t("cards.followBody")}
        />
        <Card
          icon={<Sparkles className="size-5" />}
          title={t("cards.curatorTitle")}
          body={t("cards.curatorBody")}
        />
        <Card
          icon={<Camera className="size-5" />}
          title={t("cards.collectionTitle")}
          body={t("cards.collectionBody")}
        />
      </section>

      <section className="mt-14 rounded-xl border border-border bg-card/40 p-7">
        <h2 className="font-serif text-xl tracking-tight">{t("wikiTitle")}</h2>
        <p className="mt-3 text-sm leading-7 text-muted-foreground">
          {t("wikiBody")}
        </p>
      </section>

      <section className="mt-10 border-t border-border/60 pt-8">
        <h2 className="font-serif text-xl tracking-tight">{t("operation")}</h2>
        <dl className="mt-4 grid gap-4 text-sm sm:grid-cols-[120px_1fr]">
          <dt className="text-muted-foreground">{t("operator")}</dt>
          <dd>{t("operatorValue")}</dd>

          <dt className="text-muted-foreground">{t("domain")}</dt>
          <dd>
            <a href="https://dswhiskey.com" className="text-primary underline underline-offset-4">
              dswhiskey.com
            </a>
          </dd>

          <dt className="text-muted-foreground">{t("instagram")}</dt>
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

          <dt className="text-muted-foreground">{t("contact")}</dt>
          <dd>
            <a href="mailto:kim090488@gmail.com" className="text-primary underline underline-offset-4">
              kim090488@gmail.com
            </a>
          </dd>

          <dt className="text-muted-foreground">{t("ageLabel")}</dt>
          <dd>{t("ageValue")}</dd>
        </dl>
      </section>

      <section className="mt-10 flex flex-wrap gap-3 text-sm">
        <Link
          href="/help"
          className="rounded-md border border-border bg-card/40 px-4 py-2 transition-colors hover:border-foreground/30 hover:bg-card"
        >
          {t("linkHelp")}
        </Link>
        <Link
          href="/changelog"
          className="rounded-md border border-border bg-card/40 px-4 py-2 transition-colors hover:border-foreground/30 hover:bg-card"
        >
          {t("linkChangelog")}
        </Link>
        <Link
          href="/privacy"
          className="rounded-md border border-border bg-card/40 px-4 py-2 transition-colors hover:border-foreground/30 hover:bg-card"
        >
          {t("linkPrivacy")}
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
