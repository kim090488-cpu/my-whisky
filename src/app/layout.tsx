import type { Metadata } from "next";
import { Geist, Fraunces } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import { getLocale } from "next-intl/server";
import "./globals.css";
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
  applicationName: "ds.whiskey",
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

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const locale = await getLocale();
  return (
    <html lang={locale} className={cn("font-sans", geist.variable, fraunces.variable)}>
      <body className="flex min-h-screen flex-col">
        {children}
        <Analytics />
      </body>
    </html>
  );
}
