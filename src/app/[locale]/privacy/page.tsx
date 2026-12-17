import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "legal.privacy" });
  return {
    title: t("metaTitle"),
    description: t("metaDescription"),
  };
}

const LAST_UPDATED = "2026-12-09";
const CONTACT_EMAIL = "kim090488@gmail.com";

export default async function PrivacyPolicy() {
  const t = await getTranslations("legal.privacy");

  return (
    <main className="mx-auto max-w-3xl px-4 py-10 sm:py-14">
      <header className="mb-8 border-b border-border/60 pb-6">
        <h1 className="text-2xl font-semibold sm:text-3xl">{t("heading")}</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {t("lastUpdated", { date: LAST_UPDATED })}
        </p>
      </header>

      <div className="space-y-8 text-sm leading-7 text-foreground/90 sm:text-[15px]">
        <p>{t("intro")}</p>

        <Section title={t("s1Title")}>
          <List
            items={[
              t.rich("s1Item1", { b: (chunks) => <b>{chunks}</b> }),
              t.rich("s1Item2", { b: (chunks) => <b>{chunks}</b> }),
              t.rich("s1Item3", { b: (chunks) => <b>{chunks}</b> }),
              t.rich("s1Item4", { b: (chunks) => <b>{chunks}</b> }),
              t.rich("s1Item5", { b: (chunks) => <b>{chunks}</b> }),
              t.rich("s1Item6", { b: (chunks) => <b>{chunks}</b> }),
            ]}
          />
        </Section>

        <Section title={t("s2Title")}>
          <List
            items={[
              t("s2Item1"),
              t("s2Item2"),
              t("s2Item3"),
              t("s2Item4"),
              t("s2Item5"),
              t("s2Item6"),
            ]}
          />
        </Section>

        <Section title={t("s3Title")}>
          <p>{t("s3Intro")}</p>
          <div className="mt-3 overflow-hidden rounded-lg border border-border/60">
            <table className="w-full text-xs sm:text-sm">
              <thead className="bg-muted/40 text-left">
                <tr>
                  <th className="p-3 font-medium">{t("s3ColWho")}</th>
                  <th className="p-3 font-medium">{t("s3ColWhat")}</th>
                  <th className="p-3 font-medium">{t("s3ColData")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                <Row who="Supabase Inc." what={t("s3SupabaseWhat")} data={t("s3SupabaseData")} />
                <Row who="Anthropic PBC" what={t("s3AnthropicWhat")} data={t("s3AnthropicData")} />
                <Row who="Resend Inc." what={t("s3ResendWhat")} data={t("s3ResendData")} />
                <Row who="Google Firebase" what={t("s3FirebaseWhat")} data={t("s3FirebaseData")} />
                <Row who="Expo (Expo Push Service)" what={t("s3ExpoWhat")} data={t("s3ExpoData")} />
                <Row who="Vercel Inc." what={t("s3VercelWhat")} data={t("s3VercelData")} />
                <Row
                  who="Google LLC · Kakao Corp. · Apple Inc."
                  what={t("s3OAuthWhat")}
                  data={t("s3OAuthData")}
                />
              </tbody>
            </table>
          </div>
        </Section>

        <Section title={t("s4Title")}>
          <List
            items={[
              t("s4Item1"),
              t("s4Item2"),
              t("s4Item3"),
              t("s4Item4"),
            ]}
          />
        </Section>

        <Section title={t("s5Title")}>
          <List
            items={[
              t("s5Item1"),
              t.rich("s5Item2", {
                a1: (chunks) => (
                  <a href="/me/settings/delete-account" className="text-primary underline underline-offset-4">
                    {chunks}
                  </a>
                ),
                a2: (chunks) => (
                  <a href="/account/delete" className="text-primary underline underline-offset-4">
                    {chunks}
                  </a>
                ),
              }),
              t.rich("s5Item3", {
                email: CONTACT_EMAIL,
                a: (chunks) => (
                  <a href={`mailto:${CONTACT_EMAIL}`} className="text-primary underline underline-offset-4">
                    {chunks}
                  </a>
                ),
              }),
            ]}
          />
        </Section>

        <Section title={t("s6Title")}>
          <List
            items={[
              t("s6Item1"),
              t("s6Item2"),
              t("s6Item3"),
              t("s6Item4"),
            ]}
          />
        </Section>

        <Section title={t("s7Title")}>
          <p>{t("s7Body")}</p>
        </Section>

        <Section title={t("s8Title")}>
          <p>{t("s8Body")}</p>
        </Section>

        <Section title={t("s9Title")}>
          <p>
            {t.rich("s9Body", {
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

function Row({ who, what, data }: { who: string; what: string; data: string }) {
  return (
    <tr>
      <td className="p-3 align-top font-medium">{who}</td>
      <td className="p-3 align-top text-muted-foreground">{what}</td>
      <td className="p-3 align-top text-muted-foreground">{data}</td>
    </tr>
  );
}
