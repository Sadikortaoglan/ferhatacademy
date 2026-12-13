import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { CalendarClock } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { collectPortfolioCategories, localizeMetricLabel, localizePortfolioItem } from "@/lib/portfolio";
import { listPublishedPortfolio } from "@/server/portfolio";
import { PortfolioExplorer, type PortfolioCardData } from "@/features/portfolio/components/portfolio-explorer";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "portfolio" });
  return { title: `${t("title")} — Ferhat Academy`, description: t("subtitle") };
}

export default async function PortfolioPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const t = await getTranslations("portfolio");
  const items = await listPublishedPortfolio(prisma);

  const cards: PortfolioCardData[] = items.map((item) => {
    const text = localizePortfolioItem(item, locale);
    return {
      id: item.id,
      slug: item.slug,
      title: text.title,
      summary: text.summary,
      category: item.category,
      clientName: item.clientName,
      year: item.year,
      coverImageUrl: item.coverImageUrl,
      featured: item.featured,
      metrics: item.metrics.map((m) => ({ value: m.value, label: localizeMetricLabel(m, locale) })),
    };
  });

  return (
    <>
      <section className="section-dark pt-16 pb-14 sm:pt-24 sm:pb-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid gap-8 lg:grid-cols-12 lg:items-end">
          <h1 className="lg:col-span-7 text-6xl sm:text-7xl lg:text-8xl font-black tracking-[-0.04em] leading-[0.9] text-[var(--color-dark-foreground)]">
            {t("title")}
          </h1>
          <div className="lg:col-span-5 space-y-3">
            <p className="text-lg leading-8 text-[hsl(220_15%_70%)] max-w-[46ch]">{t("subtitle")}</p>
            {cards.length > 0 && (
              <p className="text-sm text-[hsl(220_15%_55%)] tabular-nums">{t("projectCount", { count: cards.length })}</p>
            )}
          </div>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20">
        {cards.length === 0 ? (
          <div className="rounded-3xl border border-border bg-surface px-6 py-16 sm:py-20 text-center">
            <h2 className="text-2xl sm:text-3xl font-black tracking-tight">{t("emptyTitle")}</h2>
            <p className="mt-3 text-muted-foreground max-w-[46ch] mx-auto">{t("emptyText")}</p>
            <Link
              href={`/${locale}/randevu`}
              className="mt-8 inline-flex items-center gap-2 rounded-full bg-primary px-6 py-3 font-semibold text-primary-foreground hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
            >
              <CalendarClock className="h-4 w-4" aria-hidden />
              {t("bookCall")}
            </Link>
          </div>
        ) : (
          <PortfolioExplorer
            locale={locale}
            items={cards}
            categories={collectPortfolioCategories(cards)}
            labels={{ all: t("all"), viewProject: t("viewProject"), filterLabel: t("filterLabel") }}
          />
        )}
      </div>
    </>
  );
}
