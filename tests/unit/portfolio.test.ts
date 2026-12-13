import { describe, it, expect } from "vitest";
import {
  isAllowedExternalUrl,
  localizePortfolioItem,
  parsePortfolioGallery,
  portfolioInputSchema,
  slugifyPortfolioTitle,
} from "@/lib/portfolio";

const base = { slug: "ornek-calisma", titleTr: "Örnek Çalışma" };

describe("slugifyPortfolioTitle", () => {
  it("transliterates Turkish characters", () => {
    expect(slugifyPortfolioTitle("Çiğ Köfte Markası İçin Şık Kampanya")).toBe("cig-kofte-markasi-icin-sik-kampanya");
  });

  it("collapses punctuation and trims dashes", () => {
    expect(slugifyPortfolioTitle("  --Meta Ads: %300 ROAS!!  ")).toBe("meta-ads-300-roas");
  });

  it("caps length without a trailing dash", () => {
    const slug = slugifyPortfolioTitle("a ".repeat(100));
    expect(slug.length).toBeLessThanOrEqual(80);
    expect(slug.endsWith("-")).toBe(false);
  });
});

describe("portfolioInputSchema", () => {
  it("applies defaults and nulls empty optional strings", () => {
    const out = portfolioInputSchema.parse({ ...base, titleEn: "", summaryTr: "  ", coverImageUrl: "" });
    expect(out.status).toBe("DRAFT");
    expect(out.featured).toBe(false);
    expect(out.titleEn).toBeNull();
    expect(out.summaryTr).toBeNull();
    expect(out.coverImageUrl).toBeNull();
    expect(out.tags).toEqual([]);
    expect(out.gallery).toEqual([]);
  });

  it("requires a Turkish title", () => {
    expect(portfolioInputSchema.safeParse({ slug: "x", titleTr: " " }).success).toBe(false);
  });

  it.each(["Büyük Harf", "with space", "-dash", "trailing-", "çğ"])("rejects invalid slug %s", (slug) => {
    expect(portfolioInputSchema.safeParse({ ...base, slug }).success).toBe(false);
  });

  it("rejects dangerous cover image URLs", () => {
    expect(portfolioInputSchema.safeParse({ ...base, coverImageUrl: "javascript:alert(1)" }).success).toBe(false);
    expect(portfolioInputSchema.safeParse({ ...base, coverImageUrl: "/uploads/a.webp" }).success).toBe(true);
  });

  it("rejects gallery images with dangerous URLs", () => {
    const r = portfolioInputSchema.safeParse({ ...base, gallery: [{ url: "data:image/png;base64,AAA", alt: "" }] });
    expect(r.success).toBe(false);
  });

  it("requires https for the external project link", () => {
    expect(portfolioInputSchema.safeParse({ ...base, externalUrl: "http://example.com" }).success).toBe(false);
    expect(portfolioInputSchema.safeParse({ ...base, externalUrl: "https://example.com" }).success).toBe(true);
  });

  it("dedupes and drops empty tags", () => {
    const out = portfolioInputSchema.parse({ ...base, tags: ["Meta", "", "Meta", "SEO"] });
    expect(out.tags).toEqual(["Meta", "SEO"]);
  });

  it("limits the number of tags", () => {
    const tags = Array.from({ length: 13 }, (_, i) => `t${i}`);
    expect(portfolioInputSchema.safeParse({ ...base, tags }).success).toBe(false);
  });

  it("validates the year range", () => {
    expect(portfolioInputSchema.safeParse({ ...base, year: 1800 }).success).toBe(false);
    expect(portfolioInputSchema.parse({ ...base, year: 2026 }).year).toBe(2026);
  });
});

describe("isAllowedExternalUrl", () => {
  it.each([
    ["https://ferhat.com/x", true],
    ["http://ferhat.com", false],
    ["javascript:alert(1)", false],
    ["/relative", false],
    ["not a url", false],
  ])("%s → %s", (url, expected) => {
    expect(isAllowedExternalUrl(url)).toBe(expected);
  });
});

describe("parsePortfolioGallery", () => {
  it("returns [] for non-arrays", () => {
    expect(parsePortfolioGallery(null)).toEqual([]);
    expect(parsePortfolioGallery({ url: "/a.webp" })).toEqual([]);
  });

  it("keeps valid entries and drops broken ones", () => {
    const out = parsePortfolioGallery([
      { url: "/uploads/a.webp", alt: "A" },
      { url: "javascript:x" },
      "junk",
      { url: "https://cdn.example.com/b.jpg" },
    ]);
    expect(out).toEqual([
      { url: "/uploads/a.webp", alt: "A" },
      { url: "https://cdn.example.com/b.jpg", alt: "" },
    ]);
  });
});

describe("localizePortfolioItem", () => {
  const item = {
    titleTr: "Başlık",
    titleEn: "Title",
    summaryTr: "Özet",
    summaryEn: null,
    contentTr: "İçerik",
    contentEn: "",
  };

  it("returns Turkish text for tr", () => {
    expect(localizePortfolioItem(item, "tr")).toEqual({ title: "Başlık", summary: "Özet", content: "İçerik" });
  });

  it("uses English where present and falls back to Turkish per field", () => {
    expect(localizePortfolioItem(item, "en")).toEqual({ title: "Title", summary: "Özet", content: "İçerik" });
  });
});

import { collectPortfolioCategories, localizeMetricLabel, parsePortfolioMetrics } from "@/lib/portfolio";

describe("portfolio metrics", () => {
  const base2 = { slug: "x", titleTr: "X" };

  it("accepts up to 6 metrics and nulls empty EN labels", () => {
    const out = portfolioInputSchema.parse({ ...base2, metrics: [{ value: "4.2x", labelTr: "ROAS", labelEn: "" }] });
    expect(out.metrics).toEqual([{ value: "4.2x", labelTr: "ROAS", labelEn: null }]);
    const seven = Array.from({ length: 7 }, () => ({ value: "1", labelTr: "a" }));
    expect(portfolioInputSchema.safeParse({ ...base2, metrics: seven }).success).toBe(false);
  });

  it("rejects metrics without value or Turkish label", () => {
    expect(portfolioInputSchema.safeParse({ ...base2, metrics: [{ value: "", labelTr: "a" }] }).success).toBe(false);
    expect(portfolioInputSchema.safeParse({ ...base2, metrics: [{ value: "1", labelTr: " " }] }).success).toBe(false);
  });

  it("parses stored metrics defensively", () => {
    expect(parsePortfolioMetrics("junk")).toEqual([]);
    expect(parsePortfolioMetrics([{ value: "3x", labelTr: "ROAS" }, { value: "" }, 5])).toEqual([
      { value: "3x", labelTr: "ROAS", labelEn: null },
    ]);
  });

  it("localizes metric labels with Turkish fallback", () => {
    expect(localizeMetricLabel({ value: "1", labelTr: "Satış", labelEn: "Sales" }, "en")).toBe("Sales");
    expect(localizeMetricLabel({ value: "1", labelTr: "Satış", labelEn: null }, "en")).toBe("Satış");
    expect(localizeMetricLabel({ value: "1", labelTr: "Satış", labelEn: "Sales" }, "tr")).toBe("Satış");
  });
});

describe("collectPortfolioCategories", () => {
  it("returns distinct, trimmed, non-empty categories in order", () => {
    expect(
      collectPortfolioCategories([
        { category: "Meta Ads" },
        { category: null },
        { category: " Google Ads " },
        { category: "Meta Ads" },
        { category: "" },
      ])
    ).toEqual(["Meta Ads", "Google Ads"]);
  });
});
