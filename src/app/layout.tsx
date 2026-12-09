import type { Metadata } from "next";
import { Geist, Fraunces } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import "./globals.css";
import { TopNav } from "@/components/top-nav";
import { SiteFooter } from "@/components/site-footer";
import { AgeNotice } from "@/components/age-notice";
import { cn } from "@/lib/utils";

const geist = Geist({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

const fraunces = Fraunces({
  subsets: ["latin"],
  variable: "--font-fraunces",
  display: "swap",
  axes: ["opsz", "SOFT"],
});

export const metadata: Metadata = {
  metadataBase: new URL("https://dswhiskey.com"),
  title: {
    default: "ds.whiskey · 위스키 커뮤니티",
    template: "%s · ds.whiskey",
  },
  description: "위스키 커뮤니티 — 보틀링 카탈로그, 테이스팅 노트, 컬렉션, 랭킹, AI 큐레이터",
  applicationName: "ds.whiskey",
  keywords: ["위스키", "whisky", "테이스팅 노트", "위스키 컬렉션", "싱글 몰트", "증류소"],
  openGraph: {
    type: "website",
    locale: "ko_KR",
    siteName: "ds.whiskey",
    title: "ds.whiskey · 위스키 커뮤니티",
    description: "보틀링 카탈로그와 테이스팅 노트, 취향 기반 AI 큐레이터",
    images: ["/opengraph-image"],
  },
  twitter: {
    card: "summary_large_image",
    title: "ds.whiskey · 위스키 커뮤니티",
    description: "보틀링 카탈로그와 테이스팅 노트, 취향 기반 AI 큐레이터",
    images: ["/opengraph-image"],
  },
  robots: {
    index: true,
    follow: true,
  },
  verification: {
    google: "UNkle7a4Yed_DDkUWPEZbsFLvyZhgJMBUN9JmpfGkrM",
    other: {
      "naver-site-verification": "64e830846c65943d52ba80db049a3d754c40a874",
    },
  },
  formatDetection: {
    email: false,
    telephone: false,
    address: false,
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko" className={cn("font-sans", geist.variable, fraunces.variable)}>
      <body className="flex min-h-screen flex-col">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@type": "WebSite",
              name: "ds.whiskey",
              alternateName: "ds.whiskey · 위스키 커뮤니티",
              url: "https://dswhiskey.com",
              inLanguage: "ko-KR",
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
        <Analytics />
      </body>
    </html>
  );
}
