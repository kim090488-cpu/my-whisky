import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "legal.terms" });
  return {
    title: t("metaTitle"),
    description: t("metaDescription"),
  };
}

const EFFECTIVE_DATE = "2026-12-09";
const CONTACT_EMAIL = "kim090488@gmail.com";

export default async function Terms() {
  const t = await getTranslations("legal.terms");

  return (
    <main className="mx-auto max-w-3xl px-4 py-10 sm:py-14">
      <header className="mb-8 border-b border-border/60 pb-6">
        <h1 className="text-2xl font-semibold sm:text-3xl">{t("heading")}</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {t("effectiveDate", { date: EFFECTIVE_DATE })}
        </p>
      </header>

      <div className="space-y-8 text-sm leading-7 text-foreground/90 sm:text-[15px]">
        <Section title={t("s1Title")}>
          <p>{t("s1Body")}</p>
        </Section>

        <Section title={t("s2Title")}>
          <List
            items={[
              t.rich("s2Item1", { b: (chunks) => <b>{chunks}</b> }),
              t.rich("s2Item2", { b: (chunks) => <b>{chunks}</b> }),
              t.rich("s2Item3", { b: (chunks) => <b>{chunks}</b> }),
            ]}
          />
        </Section>

        <Section title={t("s3Title")}>
          <List items={[t("s3Item1"), t("s3Item2"), t("s3Item3")]} />
        </Section>

        <Section title={t("s4Title")}>
          <List items={[t("s4Item1"), t("s4Item2"), t("s4Item3")]} />
        </Section>

        <Section title={t("s5Title")}>
          <List items={[t("s5Item1"), t("s5Item2"), t("s5Item3")]} />
        </Section>

        <Section title={t("s6Title")}>
          <p>{t("s6Intro")}</p>
          <List
            items={[
              t("s6Item1"),
              t("s6Item2"),
              t("s6Item3"),
              t("s6Item4"),
              t("s6Item5"),
              t("s6Item6"),
              t("s6Item7"),
              t("s6Item8"),
            ]}
          />
        </Section>

        <Section title={t("s7Title")}>
          <List items={[t("s7Item1"), t("s7Item2"), t("s7Item3"), t("s7Item4")]} />
        </Section>

        <Section title={t("s8Title")}>
          <List items={[t("s8Item1"), t("s8Item2"), t("s8Item3")]} />
        </Section>

        <Section title={t("s9Title")}>
          <List items={[t("s9Item1"), t("s9Item2")]} />
        </Section>

        <Section title={t("s10Title")}>
          <List items={[t("s10Item1"), t("s10Item2"), t("s10Item3"), t("s10Item4")]} />
        </Section>

        <Section title={t("s11Title")}>
          <p>{t("s11Body")}</p>
        </Section>

        <Section title={t("s12Title")}>
          <p>
            {t.rich("s12Body", {
              email: CONTACT_EMAIL,
              a: (chunks) => (
                <a href={`mailto:${CONTACT_EMAIL}`} className="text-primary underline underline-offset-4">
                  {chunks}
                </a>
              ),
            })}
          </p>
        </Section>
      </div>
    </main>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-3">
      <h2 className="text-lg font-semibold">{title}</h2>
      {children}
    </section>
  );
}

function List({ items }: { items: React.ReactNode[] }) {
  return (
    <ul className="list-disc space-y-2 pl-5 marker:text-muted-foreground">
      {items.map((item, i) => (
        <li key={i}>{item}</li>
      ))}
    </ul>
  );
}
