import Link from "next/link";
import { getTranslations } from "next-intl/server";

function InstagramIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
      <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
    </svg>
  );
}

export async function SiteFooter() {
  const t = await getTranslations("footer");
  return (
    <footer className="mt-16 border-t border-border/60 bg-background/40">
      <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-6 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-5">
          <span className="font-serif text-sm tracking-tight text-foreground/90">
            ds.whiskey
          </span>
          <span>© {new Date().getFullYear()} ds.whiskey</span>
        </div>

        <nav className="flex flex-wrap items-center gap-4">
          <a
            href="https://instagram.com/ds.whiskey"
            target="_blank"
            rel="noopener noreferrer"
            aria-label={t("instagramLabel")}
            className="group inline-flex items-center gap-1.5 rounded-full border border-border bg-card/40 px-3 py-1 transition-colors hover:border-amber-400/50 hover:bg-amber-400/5 hover:text-amber-200"
          >
            <InstagramIcon className="size-3.5 transition-colors group-hover:text-amber-300" />
            <span>@ds.whiskey</span>
          </a>
          <Link href="/about" className="hover:text-foreground">{t("about")}</Link>
          <Link href="/blog" className="hover:text-foreground">{t("blog")}</Link>
          <Link href="/help" className="hover:text-foreground">{t("help")}</Link>
          <Link href="/changelog" className="hover:text-foreground">{t("changelog")}</Link>
          <Link href="/privacy" className="hover:text-foreground">{t("privacy")}</Link>
          <Link href="/terms" className="hover:text-foreground">{t("terms")}</Link>
          <a href="mailto:kim090488@gmail.com" className="hover:text-foreground">{t("contact")}</a>
        </nav>
      </div>
    </footer>
  );
}
