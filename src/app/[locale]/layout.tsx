import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import { TopNav } from "@/components/top-nav";
import { SiteFooter } from "@/components/site-footer";
import { AgeNotice } from "@/components/age-notice";
import { routing } from "@/i18n/routing";

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "meta" });
  return {
    title: {
      default: t("rootTitle"),
      template: `%s · ds.whiskey`,
    },
    description: t("description"),
    keywords: t("keywords").split(","),
    openGraph: {
      type: "website",
      locale: locale === "ko" ? "ko_KR" : locale === "ja" ? "ja_JP" : "en_US",
      siteName: "ds.whiskey",
      title: t("rootTitle"),
      description: t("ogDescription"),
      images: ["/opengraph-image"],
    },
    twitter: {
      card: "summary_large_image",
      title: t("rootTitle"),
      description: t("ogDescription"),
      images: ["/opengraph-image"],
    },
    alternates: {
      canonical: locale === "ko" ? "/" : `/${locale}`,
      languages: {
        ko: "/",
        en: "/en",
        ja: "/ja",
        "x-default": "/",
      },
    },
  };
}

export default async function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  const t = await getTranslations({ locale, namespace: "meta" });

  return (
    <NextIntlClientProvider>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "WebSite",
            name: "ds.whiskey",
            alternateName: t("rootTitle"),
            url: "https://dswhiskey.com",
            inLanguage:
              locale === "ko" ? "ko-KR" : locale === "ja" ? "ja-JP" : "en-US",
            potentialAction: {
              "@type": "SearchAction",
              target: {
                "@type": "EntryPoint",
                urlTemplate: "https://dswhiskey.com/whiskies?q={search_term_string}",
              },
              "query-input": "required name=search_term_string",
            },
          }),
        }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "Organization",
            name: "ds.whiskey",
            url: "https://dswhiskey.com",
            logo: "https://dswhiskey.com/opengraph-image",
            sameAs: ["https://instagram.com/ds.whiskey"],
          }),
        }}
      />
      <AgeNotice />
      <TopNav />
      <div className="flex-1">{children}</div>
      <SiteFooter />
    </NextIntlClientProvider>
  );
}
