import { z } from "zod";
import { isAllowedImageUrl } from "@/lib/url-validation";

// ─── Limits ───────────────────────────────────────────────────────────────────

export const PORTFOLIO_LIMITS = {
  title: 160,
  summary: 400,
  content: 20000,
  clientName: 120,
  category: 80,
  tag: 40,
  tags: 12,
  gallery: 30,
  galleryAlt: 200,
  metrics: 6,
  metricValue: 24,
  metricLabel: 60,
} as const;

export const PORTFOLIO_SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

// ─── Helpers ──────────────────────────────────────────────────────────────────

const TR_CHAR_MAP: Record<string, string> = {
  ç: "c", ğ: "g", ı: "i", İ: "i", ö: "o", ş: "s", ü: "u",
  Ç: "c", Ğ: "g", Ö: "o", Ş: "s", Ü: "u",
};

/** Turns a (Turkish) title into a URL-safe slug: "Çiğ Köfte Markası" → "cig-kofte-markasi". */
export function slugifyPortfolioTitle(input: string): string {
  return input
    .replace(/[çğıİöşüÇĞÖŞÜ]/g, (ch) => TR_CHAR_MAP[ch] ?? ch)
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80)
    .replace(/-+$/g, "");
}

/** External project links must be absolute https URLs. */
export function isAllowedExternalUrl(url: string): boolean {
  try {
    return new URL(url.trim()).protocol === "https:";
  } catch {
    return false;
  }
}

// Empty strings from forms become null so optional columns stay clean.
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .nullable()
    .transform((v) => (v ? v : null));

// ─── Schema ───────────────────────────────────────────────────────────────────

export const portfolioGalleryImageSchema = z.object({
  url: z.string().trim().refine(isAllowedImageUrl, "Geçersiz görsel adresi"),
  alt: z.string().trim().max(PORTFOLIO_LIMITS.galleryAlt).default(""),
});

/** A headline result such as { value: "4.2x", labelTr: "ROAS" }. */
export const portfolioMetricSchema = z.object({
  value: z.string().trim().min(1, "Sonuç değeri boş olamaz").max(PORTFOLIO_LIMITS.metricValue),
  labelTr: z.string().trim().min(1, "Sonuç açıklaması (TR) boş olamaz").max(PORTFOLIO_LIMITS.metricLabel),
  labelEn: z
    .string()
    .trim()
    .max(PORTFOLIO_LIMITS.metricLabel)
    .optional()
    .nullable()
    .transform((v) => (v ? v : null)),
});

export const portfolioInputSchema = z.object({
  slug: z
    .string()
    .trim()
    .min(1, "Slug zorunlu")
    .max(80)
    .regex(PORTFOLIO_SLUG_REGEX, "Slug sadece küçük harf, rakam ve tire içerebilir"),
  status: z.enum(["DRAFT", "PUBLISHED"]).default("DRAFT"),
  featured: z.boolean().default(false),
  titleTr: z.string().trim().min(1, "Başlık (TR) zorunlu").max(PORTFOLIO_LIMITS.title),
  titleEn: optionalText(PORTFOLIO_LIMITS.title),
  summaryTr: optionalText(PORTFOLIO_LIMITS.summary),
  summaryEn: optionalText(PORTFOLIO_LIMITS.summary),
  contentTr: optionalText(PORTFOLIO_LIMITS.content),
  contentEn: optionalText(PORTFOLIO_LIMITS.content),
  clientName: optionalText(PORTFOLIO_LIMITS.clientName),
  category: optionalText(PORTFOLIO_LIMITS.category),
  year: z.number().int().min(1900).max(2100).optional().nullable().transform((v) => v ?? null),
  coverImageUrl: z
    .string()
    .trim()
    .optional()
    .nullable()
    .transform((v) => (v ? v : null))
    .refine((v) => v === null || isAllowedImageUrl(v), "Geçersiz kapak görseli adresi"),
  externalUrl: z
    .string()
    .trim()
    .optional()
    .nullable()
    .transform((v) => (v ? v : null))
    .refine((v) => v === null || isAllowedExternalUrl(v), "Proje linki https:// ile başlamalı"),
  tags: z
    .array(z.string().trim().max(PORTFOLIO_LIMITS.tag))
    .max(PORTFOLIO_LIMITS.tags)
    .default([])
    .transform((tags) => Array.from(new Set(tags.filter(Boolean)))),
  gallery: z.array(portfolioGalleryImageSchema).max(PORTFOLIO_LIMITS.gallery).default([]),
  metrics: z.array(portfolioMetricSchema).max(PORTFOLIO_LIMITS.metrics, "En fazla 6 sonuç eklenebilir").default([]),
});

export type PortfolioInput = z.input<typeof portfolioInputSchema>;
export type PortfolioData = z.output<typeof portfolioInputSchema>;
export type PortfolioGalleryImage = z.output<typeof portfolioGalleryImageSchema>;
export type PortfolioMetric = z.output<typeof portfolioMetricSchema>;

/** Parses the JSON gallery column defensively — bad rows are dropped, never thrown. */
export function parsePortfolioGallery(value: unknown): PortfolioGalleryImage[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((entry) => {
    const parsed = portfolioGalleryImageSchema.safeParse(entry);
    return parsed.success ? [parsed.data] : [];
  });
}

/** Parses the JSON metrics column defensively — bad rows are dropped, never thrown. */
export function parsePortfolioMetrics(value: unknown): PortfolioMetric[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((entry) => {
    const parsed = portfolioMetricSchema.safeParse(entry);
    return parsed.success ? [parsed.data] : [];
  });
}

/** Metric label in the requested locale, falling back to Turkish. */
export function localizeMetricLabel(metric: PortfolioMetric, locale: string): string {
  return (locale === "en" && metric.labelEn) || metric.labelTr;
}

/** Distinct categories in display order — used for the public filter. */
export function collectPortfolioCategories(items: { category: string | null }[]): string[] {
  const seen = new Set<string>();
  for (const item of items) {
    const c = item.category?.trim();
    if (c && !seen.has(c)) seen.add(c);
  }
  return Array.from(seen);
}

// ─── Localization ─────────────────────────────────────────────────────────────

type LocalizableItem = {
  titleTr: string;
  titleEn: string | null;
  summaryTr: string | null;
  summaryEn: string | null;
  contentTr: string | null;
  contentEn: string | null;
};

/** Picks the locale's text, falling back to Turkish (the source language) field by field. */
export function localizePortfolioItem(item: LocalizableItem, locale: string) {
  const en = locale === "en";
  return {
    title: (en && item.titleEn) || item.titleTr,
    summary: (en && item.summaryEn) || item.summaryTr,
    content: (en && item.contentEn) || item.contentTr,
  };
}
