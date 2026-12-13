import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { ArrowLeft, ExternalLink } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { localizePortfolioItem } from "@/lib/portfolio";
import { getPublishedPortfolioBySlug } from "@/server/portfolio";
import { Badge } from "@/components/ui/badge";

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

  const t = await getTranslations("portfolio");
  const text = localizePortfolioItem(item, locale);
  const paragraphs = (text.content ?? "").split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);

  const facts = [
    { label: t("client"), value: item.clientName },
    { label: t("category"), value: item.category },
    { label: t("year"), value: item.year?.toString() },
  ].filter((f): f is { label: string; value: string } => Boolean(f.value));

  return (
    <article>
      <section className="section-dark px-4 pt-10 pb-16 sm:pb-20">
        <div className="max-w-4xl mx-auto">
          <Link
            href={`/${locale}/portfolio`}
            className="inline-flex items-center gap-1.5 text-sm text-[hsl(220_15%_65%)] hover:text-[hsl(0_0%_95%)] transition-colors"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden /> {t("back")}
          </Link>
          <h1 className="mt-6 text-4xl sm:text-5xl font-black text-[hsl(0_0%_95%)] leading-tight">{text.title}</h1>
          {text.summary && <p className="mt-4 text-lg text-[hsl(220_15%_65%)] max-w-2xl">{text.summary}</p>}
          {item.tags.length > 0 && (
            <div className="mt-6 flex flex-wrap gap-2">
              {item.tags.map((tag) => (
                <Badge key={tag} variant="secondary">{tag}</Badge>
              ))}
            </div>
          )}
        </div>
      </section>

      <div className="max-w-4xl mx-auto px-4 py-12 space-y-10">
        {item.coverImageUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={item.coverImageUrl}
            alt={text.title}
            className="-mt-24 w-full rounded-2xl border border-border shadow-xl object-cover max-h-[560px]"
          />
        )}

        {(facts.length > 0 || item.externalUrl) && (
          <dl className="grid grid-cols-2 sm:grid-cols-4 gap-4 rounded-2xl border border-border bg-surface p-5">
            {facts.map((f) => (
              <div key={f.label}>
                <dt className="text-xs uppercase tracking-wide text-muted-foreground">{f.label}</dt>
                <dd className="mt-1 font-semibold">{f.value}</dd>
              </div>
            ))}
            {item.externalUrl && (
              <div>
                <dt className="text-xs uppercase tracking-wide text-muted-foreground">{t("link")}</dt>
                <dd className="mt-1">
                  <a
                    href={item.externalUrl}
                    target="_blank"
                    rel="noopener noreferrer nofollow"
                    className="inline-flex items-center gap-1 font-semibold text-primary hover:underline"
                  >
                    {t("visit")} <ExternalLink className="h-3.5 w-3.5" aria-hidden />
                  </a>
                </dd>
              </div>
            )}
          </dl>
        )}

        {paragraphs.length > 0 && (
          <div className="space-y-4 text-base leading-relaxed text-foreground/90">
            {paragraphs.map((p, i) => (
              <p key={i} className="whitespace-pre-line">{p}</p>
            ))}
          </div>
        )}

        {item.gallery.length > 0 && (
          <section className="space-y-4">
            <h2 className="text-xl font-bold">{t("gallery")}</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {item.gallery.map((img, i) => (
                <figure key={`${img.url}-${i}`} className="space-y-1.5">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={img.url} alt={img.alt || text.title} loading="lazy" className="w-full rounded-xl border border-border object-cover" />
                  {img.alt && <figcaption className="text-xs text-muted-foreground">{img.alt}</figcaption>}
                </figure>
              ))}
            </div>
          </section>
        )}
      </div>
    </article>
  );
}
