import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "legal.accountDelete" });
  return {
    title: t("metaTitle"),
    description: t("metaDescription"),
  };
}

const CONTACT_EMAIL = "kim090488@gmail.com";
const LAST_UPDATED = "2026-08-07";

export default async function AccountDeletePage() {
  const t = await getTranslations("legal.accountDelete");

  return (
    <main className="mx-auto max-w-3xl px-4 py-10 sm:py-14">
      <header className="mb-8 border-b border-border/60 pb-6">
        <h1 className="text-2xl font-semibold sm:text-3xl">{t("heading")}</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {t("lastUpdated", { date: LAST_UPDATED })}
        </p>
      </header>

      <div className="space-y-8 text-sm leading-7 text-foreground/90 sm:text-[15px]">
        <section className="rounded-lg border border-border/60 bg-card/40 p-4">
          <p>
            <b>{t("appLabel")}</b>: {t("appValue")}
          </p>
          <p className="mt-1">
            <b>{t("developerLabel")}</b>: {t("developerValue")}
          </p>
          <p className="mt-1">
            <b>{t("contactLabel")}</b>:{" "}
            <a
              href={`mailto:${CONTACT_EMAIL}`}
              className="text-primary underline underline-offset-4"
            >
              {CONTACT_EMAIL}
            </a>
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-lg font-semibold">{t("method1Title")}</h2>
          <ol className="list-decimal space-y-2 pl-5 marker:text-muted-foreground">
            <li>{t.rich("method1Step1", { b: (chunks) => <b>{chunks}</b> })}</li>
            <li>{t.rich("method1Step2", { b: (chunks) => <b>{chunks}</b> })}</li>
            <li>{t.rich("method1Step3", { b: (chunks) => <b>{chunks}</b> })}</li>
            <li>{t.rich("method1Step4", { b: (chunks) => <b>{chunks}</b> })}</li>
          </ol>
          <p className="text-xs text-muted-foreground">
            {t.rich("method1Note", {
              a: (chunks) => (
                <Link
                  href="/me/settings/delete-account"
                  className="text-primary underline underline-offset-4"
                >
                  {chunks}
                </Link>
              ),
            })}
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-lg font-semibold">{t("method2Title")}</h2>
          <p>{t.rich("method2Intro", { b: (chunks) => <b>{chunks}</b> })}</p>
          <ul className="list-disc space-y-1 pl-5 marker:text-muted-foreground">
            <li>
              {t.rich("method2Email", {
                email: CONTACT_EMAIL,
                a: (chunks) => (
                  <a
                    href={`mailto:${CONTACT_EMAIL}?subject=my-whisky%20account%20deletion%20request`}
                    className="text-primary underline underline-offset-4"
                  >
                    {chunks}
                  </a>
                ),
              })}
            </li>
            <li>
              {t.rich("method2Subject", {
                code: (chunks) => <code>{chunks}</code>,
              })}
            </li>
            <li>{t("method2Body")}</li>
          </ul>
        </section>

        <section className="space-y-3">
          <h2 className="text-lg font-semibold">{t("deletedTitle")}</h2>
          <ul className="list-disc space-y-1.5 pl-5 marker:text-muted-foreground">
            <li>{t("deleted1")}</li>
            <li>{t("deleted2")}</li>
            <li>{t("deleted3")}</li>
            <li>{t("deleted4")}</li>
            <li>{t("deleted5")}</li>
            <li>{t("deleted6")}</li>
            <li>{t("deleted7")}</li>
            <li>{t("deleted8")}</li>
          </ul>
        </section>

        <section className="space-y-3">
          <h2 className="text-lg font-semibold">{t("retainedTitle")}</h2>
          <ul className="list-disc space-y-1.5 pl-5 marker:text-muted-foreground">
            <li>{t("retained1")}</li>
            <li>{t.rich("retained2", { b: (chunks) => <b>{chunks}</b> })}</li>
          </ul>
        </section>

        <section className="space-y-3">
          <h2 className="text-lg font-semibold">{t("notesTitle")}</h2>
          <ul className="list-disc space-y-1.5 pl-5 marker:text-muted-foreground">
            <li>{t.rich("notes1", { b: (chunks) => <b>{chunks}</b> })}</li>
            <li>{t.rich("notes2", { b: (chunks) => <b>{chunks}</b> })}</li>
            <li>
              {t.rich("notes3", {
                a: (chunks) => (
                  <Link href="/privacy" className="text-primary underline underline-offset-4">
                    {chunks}
                  </Link>
                ),
              })}
            </li>
          </ul>
        </section>
      </div>
    </main>
  );
}
