import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, Clock } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { getBlogPost, getAllBlogSlugs, categoryLabel } from "@/lib/blog/posts";
import { renderBlogBody } from "@/lib/blog/render";
import { ShareButton } from "@/components/share-button";

type Params = Promise<{ slug: string; locale: string }>;

export async function generateStaticParams() {
  return getAllBlogSlugs().map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug, locale } = await params;
  const post = getBlogPost(slug);
  const t = await getTranslations({ locale, namespace: "blog" });
  if (!post) return { title: t("notFoundTitle") };

  const url = `https://dswhiskey.com/blog/${slug}`;
  return {
    title: post.title,
    description: post.description,
    alternates: { canonical: url },
    openGraph: {
      type: "article",
      locale: "ko_KR",
      siteName: "ds.whiskey",
      title: `${post.title} | ds.whiskey`,
      description: post.description,
      url,
      publishedTime: post.date,
      tags: post.tags,
    },
    twitter: {
      card: "summary_large_image",
      title: `${post.title} | ds.whiskey`,
      description: post.description,
    },
  };
}

export default async function BlogPostPage({ params }: { params: Params }) {
  const { slug } = await params;
  const post = getBlogPost(slug);
  if (!post) notFound();
  const t = await getTranslations("blog");

  const articleLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: post.title,
    description: post.description,
    datePublished: post.date,
    author: { "@type": "Organization", name: "ds.whiskey" },
    publisher: {
      "@type": "Organization",
      name: "ds.whiskey",
      logo: { "@type": "ImageObject", url: "https://dswhiskey.com/opengraph-image" },
    },
    mainEntityOfPage: { "@type": "WebPage", "@id": `https://dswhiskey.com/blog/${slug}` },
  };

  const breadcrumbLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: t("breadcrumbHome"), item: "https://dswhiskey.com/" },
      { "@type": "ListItem", position: 2, name: t("breadcrumbBlog"), item: "https://dswhiskey.com/blog" },
      { "@type": "ListItem", position: 3, name: post.title },
    ],
  };

  return (
    <main className="mx-auto max-w-3xl px-4 py-12 sm:py-16">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(articleLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbLd) }}
      />

      <Link
        href="/blog"
        className="inline-flex items-center gap-1 text-sm text-muted-foreground transition-colors hover:text-foreground"
      >
        <ChevronLeft className="size-3.5" />
        {t("breadcrumbBlog")}
      </Link>

      <header className="mt-6 border-b border-border pb-8">
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <span className="rounded-full border border-amber-400/40 bg-amber-400/5 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider text-amber-300">
            {categoryLabel(post.category)}
          </span>
          <time>{post.date}</time>
          <span className="inline-flex items-center gap-1">
            <Clock className="size-3" />
            {t("readingMinutes", { min: post.readingMinutes })}
          </span>
        </div>
        <h1 className="mt-4 font-serif text-3xl leading-tight tracking-tight sm:text-4xl">
          {post.title}
        </h1>
        <p className="mt-4 text-base text-muted-foreground sm:text-lg">
          {post.description}
        </p>
        {post.tags.length > 0 && (
          <div className="mt-5 flex flex-wrap items-center gap-2">
            <div className="flex flex-wrap gap-1.5">
              {post.tags.map((tag) => (
                <span
                  key={tag}
                  className="rounded-full border border-border bg-background/50 px-2 py-0.5 text-[10px] text-muted-foreground"
                >
                  #{tag}
                </span>
              ))}
            </div>
            <div className="ml-auto">
              <ShareButton
                title={`${post.title} | ds.whiskey`}
                text={post.description}
                url={`/blog/${slug}`}
              />
            </div>
          </div>
        )}
      </header>

      <article className="mt-10">{renderBlogBody(post.body)}</article>

      <footer className="mt-16 border-t border-border/60 pt-8">
        <p className="text-sm text-muted-foreground">
          {t.rich("footerLine", {
            ig: (chunks) => (
              <a
                href="https://instagram.com/ds.whiskey"
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary underline underline-offset-4"
              >
                {chunks}
              </a>
            ),
            signup: (chunks) => (
              <Link href="/signup" className="text-primary underline underline-offset-4">
                {chunks}
              </Link>
            ),
          })}
        </p>
      </footer>
    </main>
  );
}
