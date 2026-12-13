import { describe, it, expect } from "vitest";
import type { PrismaClient } from "@prisma/client";
import { testPrisma } from "../helpers/prisma";
import {
  PortfolioError,
  createPortfolioItem,
  deletePortfolioItem,
  getAdjacentPublishedPortfolio,
  getPublishedPortfolioBySlug,
  listAdminPortfolio,
  listPublishedPortfolio,
  reorderPortfolioItems,
  setPortfolioStatus,
  updatePortfolioItem,
} from "@/server/portfolio";

const db = testPrisma as unknown as PrismaClient;

function input(overrides: Record<string, unknown> = {}) {
  const n = Math.random().toString(36).slice(2, 8);
  return { slug: `calisma-${n}`, titleTr: `Çalışma ${n}`, ...overrides };
}

describe("Portfolio — create", () => {
  it("creates a draft with normalized fields and appends positions", async () => {
    const a = await createPortfolioItem(db, input({ tags: ["Meta", "Meta"], gallery: [{ url: "/uploads/a.webp" }] }));
    const b = await createPortfolioItem(db, input());

    expect(a.status).toBe("DRAFT");
    expect(a.publishedAt).toBeNull();
    expect(a.tags).toEqual(["Meta"]);
    expect(a.gallery).toEqual([{ url: "/uploads/a.webp", alt: "" }]);
    expect(a.position).toBe(0);
    expect(b.position).toBe(1);
  });

  it("sets publishedAt when created as published", async () => {
    const item = await createPortfolioItem(db, input({ status: "PUBLISHED" }));
    expect(item.publishedAt).toBeInstanceOf(Date);
  });

  it("rejects a duplicate slug with a friendly error", async () => {
    await createPortfolioItem(db, input({ slug: "ayni-slug" }));
    await expect(createPortfolioItem(db, input({ slug: "ayni-slug" }))).rejects.toBeInstanceOf(PortfolioError);
  });

  it("rejects invalid input without writing", async () => {
    await expect(createPortfolioItem(db, { slug: "Bad Slug", titleTr: "x" })).rejects.toThrow();
    expect(await testPrisma.portfolioItem.count()).toBe(0);
  });
});

describe("Portfolio — update & status", () => {
  it("updates fields and allows keeping the same slug", async () => {
    const item = await createPortfolioItem(db, input({ slug: "kendi-slug" }));
    const updated = await updatePortfolioItem(db, item.id, input({ slug: "kendi-slug", titleTr: "Yeni Başlık", year: 2025 }));
    expect(updated.titleTr).toBe("Yeni Başlık");
    expect(updated.year).toBe(2025);
  });

  it("rejects taking another item's slug", async () => {
    await createPortfolioItem(db, input({ slug: "dolu" }));
    const other = await createPortfolioItem(db, input());
    await expect(updatePortfolioItem(db, other.id, input({ slug: "dolu" }))).rejects.toBeInstanceOf(PortfolioError);
  });

  it("keeps the first publishedAt across unpublish/republish", async () => {
    const item = await createPortfolioItem(db, input());
    const published = await setPortfolioStatus(db, item.id, "PUBLISHED");
    const firstPublishedAt = published.publishedAt;
    expect(firstPublishedAt).toBeInstanceOf(Date);

    await setPortfolioStatus(db, item.id, "DRAFT");
    const again = await setPortfolioStatus(db, item.id, "PUBLISHED");
    expect(again.publishedAt?.getTime()).toBe(firstPublishedAt?.getTime());
  });

  it("throws for a missing item", async () => {
    await expect(updatePortfolioItem(db, "missing", input())).rejects.toBeInstanceOf(PortfolioError);
    await expect(setPortfolioStatus(db, "missing", "PUBLISHED")).rejects.toBeInstanceOf(PortfolioError);
    await expect(deletePortfolioItem(db, "missing")).rejects.toBeInstanceOf(PortfolioError);
  });
});

describe("Portfolio — public visibility", () => {
  it("lists only published items, featured first then by position", async () => {
    const draft = await createPortfolioItem(db, input({ slug: "taslak" }));
    const first = await createPortfolioItem(db, input({ slug: "birinci", status: "PUBLISHED" }));
    const featured = await createPortfolioItem(db, input({ slug: "one-cikan", status: "PUBLISHED", featured: true }));

    const list = await listPublishedPortfolio(db);
    expect(list.map((i) => i.slug)).toEqual(["one-cikan", "birinci"]);
    expect(list.some((i) => i.id === draft.id)).toBe(false);
    expect(first.id).toBeTruthy();
    expect(featured.id).toBeTruthy();
  });

  it("detail lookup hides drafts and unknown slugs", async () => {
    await createPortfolioItem(db, input({ slug: "gizli" }));
    await createPortfolioItem(db, input({ slug: "acik", status: "PUBLISHED" }));

    expect(await getPublishedPortfolioBySlug(db, "gizli")).toBeNull();
    expect(await getPublishedPortfolioBySlug(db, "yok")).toBeNull();
    expect((await getPublishedPortfolioBySlug(db, "acik"))?.slug).toBe("acik");
  });

  it("drops corrupted gallery entries when reading", async () => {
    const item = await createPortfolioItem(db, input({ slug: "galeri", status: "PUBLISHED" }));
    await testPrisma.portfolioItem.update({
      where: { id: item.id },
      data: { gallery: [{ url: "/uploads/ok.webp", alt: "ok" }, { url: "javascript:x" }, 42] },
    });
    const read = await getPublishedPortfolioBySlug(db, "galeri");
    expect(read?.gallery).toEqual([{ url: "/uploads/ok.webp", alt: "ok" }]);
  });
});

describe("Portfolio — reorder & delete", () => {
  it("reorders all items", async () => {
    const a = await createPortfolioItem(db, input());
    const b = await createPortfolioItem(db, input());
    const c = await createPortfolioItem(db, input());

    await reorderPortfolioItems(db, [c.id, a.id, b.id]);
    const list = await listAdminPortfolio(db);
    expect(list.map((i) => i.id)).toEqual([c.id, a.id, b.id]);
  });

  it("rejects partial, duplicated or unknown id lists", async () => {
    const a = await createPortfolioItem(db, input());
    const b = await createPortfolioItem(db, input());

    await expect(reorderPortfolioItems(db, [a.id])).rejects.toBeInstanceOf(PortfolioError);
    await expect(reorderPortfolioItems(db, [a.id, a.id])).rejects.toBeInstanceOf(PortfolioError);
    await expect(reorderPortfolioItems(db, [a.id, "foreign"])).rejects.toBeInstanceOf(PortfolioError);

    const list = await listAdminPortfolio(db);
    expect(list.map((i) => i.id)).toEqual([a.id, b.id]);
  });

  it("deletes an item", async () => {
    const item = await createPortfolioItem(db, input());
    await deletePortfolioItem(db, item.id);
    expect(await testPrisma.portfolioItem.findUnique({ where: { id: item.id } })).toBeNull();
  });
});

describe("Portfolio — metrics & neighbours", () => {
  it("stores metrics and returns them parsed on the public read", async () => {
    await createPortfolioItem(db, input({
      slug: "sonuclu",
      status: "PUBLISHED",
      metrics: [{ value: "4.2x", labelTr: "ROAS", labelEn: "ROAS" }, { value: "+%180", labelTr: "Satış" }],
    }));
    const item = await getPublishedPortfolioBySlug(db, "sonuclu");
    expect(item?.metrics).toEqual([
      { value: "4.2x", labelTr: "ROAS", labelEn: "ROAS" },
      { value: "+%180", labelTr: "Satış", labelEn: null },
    ]);
  });

  it("returns wrapping prev/next among published items only", async () => {
    await createPortfolioItem(db, input({ slug: "a", status: "PUBLISHED" }));
    await createPortfolioItem(db, input({ slug: "gizli-taslak" }));
    await createPortfolioItem(db, input({ slug: "b", status: "PUBLISHED" }));
    await createPortfolioItem(db, input({ slug: "c", status: "PUBLISHED" }));

    const mid = await getAdjacentPublishedPortfolio(db, "b");
    expect(mid.prev?.slug).toBe("a");
    expect(mid.next?.slug).toBe("c");

    const first = await getAdjacentPublishedPortfolio(db, "a");
    expect(first.prev?.slug).toBe("c");
    expect(first.next?.slug).toBe("b");

    expect(await getAdjacentPublishedPortfolio(db, "gizli-taslak")).toEqual({ prev: null, next: null });
  });

  it("has no neighbours when only one item is published", async () => {
    await createPortfolioItem(db, input({ slug: "tek", status: "PUBLISHED" }));
    expect(await getAdjacentPublishedPortfolio(db, "tek")).toEqual({ prev: null, next: null });
  });
});
