import type { PortfolioItem, PrismaClient } from "@prisma/client";
import {
  portfolioInputSchema,
  parsePortfolioGallery,
  parsePortfolioMetrics,
  type PortfolioData,
} from "@/lib/portfolio";

// All functions take the Prisma client explicitly so they run unchanged against
// the app DB (server actions) and the Testcontainers DB (integration tests).
type Db = PrismaClient;

export const PORTFOLIO_TAG = "portfolio";

export class PortfolioError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PortfolioError";
  }
}

function toRow(data: PortfolioData) {
  return { ...data, gallery: data.gallery as object[], metrics: data.metrics as object[] };
}

async function assertSlugFree(db: Db, slug: string, exceptId?: string) {
  const existing = await db.portfolioItem.findUnique({ where: { slug }, select: { id: true } });
  if (existing && existing.id !== exceptId) {
    throw new PortfolioError("Bu slug başka bir portfolyo çalışmasında kullanılıyor");
  }
}

export async function createPortfolioItem(db: Db, input: unknown): Promise<PortfolioItem> {
  const data = portfolioInputSchema.parse(input);
  await assertSlugFree(db, data.slug);

  // New items go to the end of the list.
  const last = await db.portfolioItem.aggregate({ _max: { position: true } });
  const position = (last._max.position ?? -1) + 1;

  return db.portfolioItem.create({
    data: {
      ...toRow(data),
      position,
      publishedAt: data.status === "PUBLISHED" ? new Date() : null,
    },
  });
}

export async function updatePortfolioItem(db: Db, id: string, input: unknown): Promise<PortfolioItem> {
  const data = portfolioInputSchema.parse(input);
  const current = await db.portfolioItem.findUnique({ where: { id } });
  if (!current) throw new PortfolioError("Portfolyo çalışması bulunamadı");
  await assertSlugFree(db, data.slug, id);

  // publishedAt marks the first publication and survives later edits/unpublishing.
  const publishedAt =
    data.status === "PUBLISHED" && !current.publishedAt ? new Date() : current.publishedAt;

  return db.portfolioItem.update({ where: { id }, data: { ...toRow(data), publishedAt } });
}

export async function setPortfolioStatus(db: Db, id: string, status: "DRAFT" | "PUBLISHED") {
  const current = await db.portfolioItem.findUnique({ where: { id } });
  if (!current) throw new PortfolioError("Portfolyo çalışması bulunamadı");
  return db.portfolioItem.update({
    where: { id },
    data: {
      status,
      publishedAt: status === "PUBLISHED" && !current.publishedAt ? new Date() : current.publishedAt,
    },
  });
}

export async function deletePortfolioItem(db: Db, id: string) {
  const current = await db.portfolioItem.findUnique({ where: { id }, select: { id: true } });
  if (!current) throw new PortfolioError("Portfolyo çalışması bulunamadı");
  await db.portfolioItem.delete({ where: { id } });
}

/** Rewrites positions to match `orderedIds`. The list must contain every item exactly once. */
export async function reorderPortfolioItems(db: Db, orderedIds: string[]) {
  const all = await db.portfolioItem.findMany({ select: { id: true } });
  const known = new Set(all.map((i) => i.id));
  const unique = new Set(orderedIds);
  if (
    unique.size !== orderedIds.length ||
    orderedIds.length !== known.size ||
    orderedIds.some((id) => !known.has(id))
  ) {
    throw new PortfolioError("Sıralama listesi geçersiz");
  }
  await db.$transaction(
    orderedIds.map((id, position) => db.portfolioItem.update({ where: { id }, data: { position } }))
  );
}

export async function listAdminPortfolio(db: Db) {
  return db.portfolioItem.findMany({ orderBy: [{ position: "asc" }, { createdAt: "asc" }] });
}

/** Public list: published only, featured first, then admin-defined order. */
export async function listPublishedPortfolio(db: Db) {
  const items = await db.portfolioItem.findMany({
    where: { status: "PUBLISHED" },
    orderBy: [{ featured: "desc" }, { position: "asc" }, { createdAt: "asc" }],
  });
  return items.map(hydrate);
}

function hydrate(item: PortfolioItem) {
  return {
    ...item,
    gallery: parsePortfolioGallery(item.gallery),
    metrics: parsePortfolioMetrics(item.metrics),
  };
}

export type PublicPortfolioItem = ReturnType<typeof hydrate>;

export async function getPublishedPortfolioBySlug(db: Db, slug: string) {
  const item = await db.portfolioItem.findUnique({ where: { slug } });
  if (!item || item.status !== "PUBLISHED") return null;
  return hydrate(item);
}

/** Previous/next published items around `slug`, in public list order (wraps around). */
export async function getAdjacentPublishedPortfolio(db: Db, slug: string) {
  const items = await db.portfolioItem.findMany({
    where: { status: "PUBLISHED" },
    orderBy: [{ featured: "desc" }, { position: "asc" }, { createdAt: "asc" }],
    select: { slug: true, titleTr: true, titleEn: true, coverImageUrl: true },
  });
  const index = items.findIndex((i) => i.slug === slug);
  if (index === -1 || items.length < 2) return { prev: null, next: null };
  return {
    prev: items[(index - 1 + items.length) % items.length],
    next: items[(index + 1) % items.length],
  };
}
