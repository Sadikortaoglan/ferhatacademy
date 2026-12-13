import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { ArrowLeft, ArrowRight, CalendarClock, ExternalLink } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { localizeMetricLabel, localizePortfolioItem } from "@/lib/portfolio";
import { getAdjacentPublishedPortfolio, getPublishedPortfolioBySlug } from "@/server/portfolio";
import { PortfolioGallery } from "@/features/portfolio/components/portfolio-gallery";
import { cn } from "@/lib/utils";

type Params = Promise<{ locale: string; slug: string }>;

export async function generateMetadata({ params }: { params: Params }) {
  const { locale, slug } = await params;
  const item = await getPublishedPortfolioBySlug(prisma, slug);
  if (!item) return {};
  const text = localizePortfolioItem(item, locale);
  return {
    title: `${text.title} — Ferhat Academy`,
    description: text.summary ?? undefined,
    openGraph: item.coverImageUrl ? { images: [item.coverImageUrl] } : undefined,
  };
}

export default async function PortfolioDetailPage({ params }: { params: Params }) {
  const { locale, slug } = await params;
  const item = await getPublishedPortfolioBySlug(prisma, slug);
  if (!item) notFound();

  const [t, adjacent] = await Promise.all([
    getTranslations("portfolio"),
    getAdjacentPublishedPortfolio(prisma, slug),
  ]);
  const text = localizePortfolioItem(item, locale);
  const paragraphs = (text.content ?? "").split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);
  const metrics = item.metrics.map((m) => ({ value: m.value, label: localizeMetricLabel(m, locale) }));

  const facts = [
    { label: t("client"), value: item.clientName },
    { label: t("category"), value: item.category },
    { label: t("year"), value: item.year?.toString() },
  ].filter((f): f is { label: string; value: string } => Boolean(f.value));

  const hasCover = Boolean(item.coverImageUrl);
  const neighbours = [
    adjacent.prev && { dir: "prev" as const, item: adjacent.prev },
    adjacent.next && adjacent.next.slug !== adjacent.prev?.slug && { dir: "next" as const, item: adjacent.next },
  ].filter(Boolean) as { dir: "prev" | "next"; item: NonNullable<typeof adjacent.next> }[];

  return (
    <article>
      {/* Hero: the cover fills the viewport width with the title set over it. */}
      <header
        className={cn(
          "relative isolate overflow-hidden text-[var(--color-dark-foreground)] bg-[var(--color-dark-bg)]",
          hasCover ? "min-h-[min(78vh,760px)] flex items-end" : ""
        )}
      >
        {hasCover && (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={item.coverImageUrl!} alt="" className="absolute inset-0 -z-20 h-full w-full object-cover" />
            <div className="absolute inset-0 -z-10 bg-gradient-to-t from-[var(--color-dark-bg)] via-[var(--color-dark-bg)]/60 to-[var(--color-dark-bg)]/10" />
            <div className="absolute inset-x-0 top-0 h-40 -z-10 bg-gradient-to-b from-[var(--color-dark-bg)]/70 to-transparent" />
          </>
        )}
        <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-12 sm:pb-16">
          <Link
            href={`/${locale}/portfolio`}
            className="inline-flex items-center gap-1.5 rounded-full bg-[var(--color-dark-bg)]/60 backdrop-blur px-3.5 py-1.5 text-sm hover:bg-[var(--color-dark-bg)]/80 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden /> {t("back")}
          </Link>
          <div className={cn("max-w-4xl", hasCover ? "mt-24 sm:mt-40" : "mt-10")}>
            {(item.clientName || item.year) && (
              <p className="text-base opacity-80">
                {[item.clientName, item.year].filter(Boolean).join(", ")}
              </p>
            )}
            <h1 className="mt-3 text-5xl sm:text-6xl lg:text-7xl font-black tracking-[-0.035em] leading-[0.95]">
              {text.title}
            </h1>
            {text.summary && <p className="mt-6 text-lg sm:text-xl leading-8 opacity-85 max-w-[56ch]">{text.summary}</p>}
          </div>
        </div>
      </header>

      {/* Results: the project's numbers, set large — the page's focal point. */}
      {metrics.length > 0 && (
        <section aria-label={t("results")} className="section-dark border-t border-[var(--color-dark-border)]">
          <dl
            className={cn(
              "max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 grid gap-y-10 gap-x-8 grid-cols-2",
              metrics.length >= 3 ? "lg:grid-cols-3" : "",
              metrics.length === 4 ? "lg:grid-cols-4" : ""
            )}
          >
            {metrics.map((m) => (
              <div key={m.label + m.value} className="flex flex-col-reverse">
                <dt className="mt-2 text-sm sm:text-base text-[hsl(220_15%_65%)] leading-snug max-w-[24ch]">{m.label}</dt>
                <dd className="text-5xl sm:text-6xl lg:text-7xl font-black tracking-[-0.04em] text-primary tabular-nums leading-none">
                  {m.value}
                </dd>
              </div>
            ))}
          </dl>
        </section>
      )}

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20 grid gap-12 lg:grid-cols-12">
        <div className="lg:col-span-8 space-y-14">
          {paragraphs.length > 0 && (
            <section className="space-y-5">
              <h2 className="text-2xl font-black tracking-tight">{t("about")}</h2>
              <div className="space-y-5 text-lg leading-8 text-foreground/85 max-w-[68ch]">
                {paragraphs.map((p, i) => (
                  <p key={i} className="whitespace-pre-line">{p}</p>
                ))}
              </div>
            </section>
          )}

          {item.gallery.length > 0 && (
            <section className="space-y-5">
              <h2 className="text-2xl font-black tracking-tight">{t("gallery")}</h2>
              <PortfolioGallery
                images={item.gallery}
                fallbackAlt={text.title}
                labels={{ open: t("openImage"), close: t("close"), prev: t("prevImage"), next: t("nextImage") }}
              />
            </section>
          )}
        </div>

        <aside className="lg:col-span-4">
          <div className="lg:sticky lg:top-24 space-y-8">
            {facts.length > 0 && (
              <dl className="divide-y divide-border border-y border-border">
                {facts.map((f) => (
                  <div key={f.label} className="flex items-baseline justify-between gap-4 py-3.5">
                    <dt className="text-sm text-muted-foreground">{f.label}</dt>
                    <dd className="font-semibold text-right">{f.value}</dd>
                  </div>
                ))}
              </dl>
            )}

            {item.tags.length > 0 && (
              <ul aria-label={t("tags")} className="flex flex-wrap gap-2">
                {item.tags.map((tag) => (
                  <li key={tag} className="rounded-full border border-border px-3 py-1 text-sm text-muted-foreground">
                    {tag}
                  </li>
                ))}
              </ul>
            )}

            {item.externalUrl && (
              <a
                href={item.externalUrl}
                target="_blank"
                rel="noopener noreferrer nofollow"
                className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-surface px-5 py-4 font-semibold hover:border-foreground/40 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                {t("visit")}
                <ExternalLink className="h-4 w-4 text-primary" aria-hidden />
              </a>
            )}

            <div className="rounded-2xl section-dark p-6 space-y-4">
              <p className="text-lg font-bold leading-snug">{t("ctaTitle")}</p>
              <p className="text-sm leading-6 text-[hsl(220_15%_65%)]">{t("ctaText")}</p>
              <Link
                href={`/${locale}/randevu`}
                className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--color-dark-bg)]"
              >
                <CalendarClock className="h-4 w-4" aria-hidden />
                {t("bookCall")}
              </Link>
            </div>
          </div>
        </aside>
      </div>

      {neighbours.length > 0 && (
        <nav aria-label={t("back")} className="border-t border-border bg-[var(--color-dark-bg)]">
          <div className={cn("grid", neighbours.length === 2 ? "sm:grid-cols-2" : "")}>
            {neighbours.map(({ dir, item: n }) => {
              const nText = localizePortfolioItem({ ...n, summaryTr: null, summaryEn: null, contentTr: null, contentEn: null }, locale);
              return (
                <Link
                  key={dir}
                  href={`/${locale}/portfolio/${n.slug}`}
                  className={cn(
                    "group relative isolate overflow-hidden px-4 sm:px-6 lg:px-12 py-12 sm:py-16 text-[var(--color-dark-foreground)] bg-[var(--color-dark-bg)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary",
                    dir === "next" ? "sm:text-right" : ""
                  )}
                >
                  {n.coverImageUrl && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={n.coverImageUrl} alt="" loading="lazy" className="absolute inset-0 -z-10 h-full w-full object-cover opacity-30 transition-opacity duration-500 group-hover:opacity-45" />
                  )}
                  <p className={cn("inline-flex items-center gap-1.5 text-sm opacity-75", dir === "next" ? "sm:flex-row-reverse" : "")}>
                    {dir === "prev" ? <ArrowLeft className="h-4 w-4" aria-hidden /> : <ArrowRight className="h-4 w-4" aria-hidden />}
                    {dir === "prev" ? t("prev") : t("next")}
                  </p>
                  <p className="mt-2 text-2xl sm:text-3xl font-black tracking-tight">{nText.title}</p>
                </Link>
              );
            })}
          </div>
        </nav>
      )}
    </article>
  );
}
