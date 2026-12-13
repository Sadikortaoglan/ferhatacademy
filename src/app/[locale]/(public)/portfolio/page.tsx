import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { ArrowUpRight, ImageOff, Star } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { localizePortfolioItem } from "@/lib/portfolio";
import { listPublishedPortfolio } from "@/server/portfolio";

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

  return (
    <>
      <section className="section-dark px-4 py-16 sm:py-20">
        <div className="max-w-7xl mx-auto text-center">
          <h1 className="text-4xl sm:text-5xl font-black text-[hsl(0_0%_95%)]">{t("title")}</h1>
          <p className="mt-4 text-lg text-[hsl(220_15%_65%)] max-w-xl mx-auto">{t("subtitle")}</p>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 py-12">
        {items.length === 0 ? (
          <p className="text-center text-muted-foreground py-12">{t("empty")}</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {items.map((item) => {
              const text = localizePortfolioItem(item, locale);
              return (
                <Link
                  key={item.id}
                  href={`/${locale}/portfolio/${item.slug}`}
                  className="group rounded-2xl border border-border bg-surface overflow-hidden hover:shadow-lg hover:-translate-y-0.5 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  data-testid="portfolio-card"
                >
                  <div className="relative aspect-[4/3] bg-muted overflow-hidden">
                    {item.coverImageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={item.coverImageUrl}
                        alt={text.title}
                        loading="lazy"
                        className="h-full w-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                      />
                    ) : (
                      <div className="h-full w-full flex items-center justify-center">
                        <ImageOff className="h-8 w-8 text-muted-foreground" aria-hidden />
                      </div>
                    )}
                    {item.featured && (
                      <span className="absolute top-3 left-3 inline-flex items-center gap-1 rounded-full bg-primary px-2.5 py-1 text-xs font-semibold text-primary-foreground">
                        <Star className="h-3 w-3 fill-current" aria-hidden /> {t("featured")}
                      </span>
                    )}
                  </div>
                  <div className="p-5 space-y-2">
                    {(item.category || item.year) && (
                      <p className="text-xs font-semibold uppercase tracking-wide text-primary">
                        {[item.category, item.year].filter(Boolean).join(" · ")}
                      </p>
                    )}
                    <h2 className="text-lg font-bold leading-snug flex items-start justify-between gap-2">
                      {text.title}
                      <ArrowUpRight className="h-5 w-5 shrink-0 text-muted-foreground group-hover:text-primary transition-colors" aria-hidden />
                    </h2>
                    {text.summary && <p className="text-sm text-muted-foreground line-clamp-3">{text.summary}</p>}
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </>
  );
}
