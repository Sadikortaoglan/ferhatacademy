"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, ImageOff } from "lucide-react";
import { cn } from "@/lib/utils";

export interface PortfolioCardData {
  id: string;
  slug: string;
  title: string;
  summary: string | null;
  category: string | null;
  clientName: string | null;
  year: number | null;
  coverImageUrl: string | null;
  featured: boolean;
  metrics: { value: string; label: string }[];
}

interface Labels {
  all: string;
  viewProject: string;
  filterLabel: string;
}

interface Props {
  locale: string;
  items: PortfolioCardData[];
  categories: string[];
  labels: Labels;
}

function Cover({ item, className, sizes }: { item: PortfolioCardData; className?: string; sizes?: string }) {
  if (!item.coverImageUrl) {
    return (
      <div className={cn("flex items-center justify-center bg-muted", className)}>
        <ImageOff className="h-8 w-8 text-muted-foreground" aria-hidden />
      </div>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={item.coverImageUrl} alt="" sizes={sizes} loading="lazy" className={cn("object-cover", className)} />
  );
}

function Byline({ item }: { item: PortfolioCardData }) {
  const left = item.clientName ?? item.category;
  if (!left && !item.year) return null;
  return (
    <p className="flex items-baseline justify-between gap-4 text-sm text-muted-foreground">
      <span className="truncate">{left}</span>
      {item.year && <span className="tabular-nums shrink-0">{item.year}</span>}
    </p>
  );
}

/** The featured project: a wide two-column case-study preview with its results. */
function Spotlight({ item, locale, labels }: { item: PortfolioCardData; locale: string; labels: Labels }) {
  return (
    <Link
      href={`/${locale}/portfolio/${item.slug}`}
      className="group grid gap-8 lg:grid-cols-12 lg:items-center rounded-3xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-4"
      data-testid="portfolio-card"
    >
      <div className="lg:col-span-7 overflow-hidden rounded-3xl">
        <Cover item={item} className="aspect-[16/10] w-full transition-transform duration-700 ease-out group-hover:scale-[1.02]" />
      </div>
      <div className="lg:col-span-5 space-y-6">
        <Byline item={item} />
        <h2 className="text-3xl sm:text-4xl font-black tracking-tight leading-[1.05]">{item.title}</h2>
        {item.summary && <p className="text-base leading-7 text-muted-foreground max-w-[52ch]">{item.summary}</p>}
        {item.metrics.length > 0 && (
          <dl className="grid grid-cols-2 sm:grid-cols-3 gap-x-6 gap-y-4 border-t border-border pt-6">
            {item.metrics.slice(0, 3).map((m) => (
              <div key={m.label + m.value}>
                <dt className="sr-only">{m.label}</dt>
                <dd className="text-3xl font-black tracking-tight text-primary tabular-nums">{m.value}</dd>
                <dd className="mt-1 text-sm text-muted-foreground leading-snug">{m.label}</dd>
              </div>
            ))}
          </dl>
        )}
        <span className="inline-flex items-center gap-1.5 font-semibold text-foreground underline decoration-primary decoration-2 underline-offset-[6px]">
          {labels.viewProject}
          <ArrowUpRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" aria-hidden />
        </span>
      </div>
    </Link>
  );
}

function Card({ item, locale, wide }: { item: PortfolioCardData; locale: string; wide: boolean }) {
  const metric = item.metrics[0];
  return (
    <Link
      href={`/${locale}/portfolio/${item.slug}`}
      className="group block space-y-4 rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-4"
      data-testid="portfolio-card"
    >
      <div className="relative overflow-hidden rounded-2xl">
        <Cover
          item={item}
          className={cn(
            "w-full transition-transform duration-700 ease-out group-hover:scale-[1.03]",
            wide ? "aspect-[16/10]" : "aspect-[4/5]"
          )}
        />
        {metric && (
          <div className="absolute left-3 bottom-3 rounded-xl bg-[var(--color-dark-bg)]/85 backdrop-blur px-3.5 py-2.5 text-[var(--color-dark-foreground)]">
            <p className="text-2xl font-black tracking-tight text-primary tabular-nums leading-none">{metric.value}</p>
            <p className="mt-1 text-xs leading-tight opacity-80 max-w-[18ch]">{metric.label}</p>
          </div>
        )}
      </div>
      <div className="space-y-1.5">
        <Byline item={item} />
        <h3 className={cn("font-bold tracking-tight leading-snug group-hover:underline decoration-primary decoration-2 underline-offset-4", wide ? "text-2xl" : "text-xl")}>
          {item.title}
        </h3>
      </div>
    </Link>
  );
}

export function PortfolioExplorer({ locale, items, categories, labels }: Props) {
  const [active, setActive] = useState<string | null>(null);

  const filtered = useMemo(
    () => (active ? items.filter((i) => i.category === active) : items),
    [items, active]
  );

  // The first featured project gets the spotlight on the unfiltered view.
  const spotlight = !active ? filtered.find((i) => i.featured) ?? null : null;
  const rest = spotlight ? filtered.filter((i) => i.id !== spotlight.id) : filtered;

  return (
    <div className="space-y-14">
      {categories.length > 1 && (
        <div role="group" aria-label={labels.filterLabel} className="flex flex-wrap gap-2">
          {[null, ...categories].map((cat) => {
            const selected = active === cat;
            return (
              <button
                key={cat ?? "__all"}
                type="button"
                aria-pressed={selected}
                onClick={() => setActive(cat)}
                className={cn(
                  "rounded-full px-4 py-2 text-sm font-medium border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
                  selected
                    ? "bg-foreground text-background border-foreground"
                    : "border-border text-muted-foreground hover:text-foreground hover:border-foreground/40"
                )}
              >
                {cat ?? labels.all}
              </button>
            );
          })}
        </div>
      )}

      {/* Keyed by filter so the result set fades in once when the filter changes. */}
      <div key={active ?? "__all"} className="space-y-16 motion-safe:animate-[pf-fade_400ms_ease-out]">
        {spotlight && <Spotlight item={spotlight} locale={locale} labels={labels} />}

        {rest.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-x-6 gap-y-12">
            {rest.map((item, i) => {
              // Rhythm: a row of two wide cards, then a row of three tall ones.
              const wide = i % 5 < 2;
              return (
                <div key={item.id} className={wide ? "lg:col-span-3" : "lg:col-span-2"}>
                  <Card item={item} locale={locale} wide={wide} />
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
