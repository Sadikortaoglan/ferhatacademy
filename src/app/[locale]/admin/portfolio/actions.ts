"use server";

import { revalidatePath } from "next/cache";
import { ZodError } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/server/auth";
import { createAuditLog } from "@/server/audit";
import {
  PortfolioError,
  createPortfolioItem,
  deletePortfolioItem,
  reorderPortfolioItems,
  setPortfolioStatus,
  updatePortfolioItem,
} from "@/server/portfolio";

export type PortfolioActionResult<T = undefined> =
  | { ok: true; data?: T }
  | { ok: false; error: string };

// Errors thrown from server actions are masked in production, so known
// validation/business errors are returned as messages instead.
function toError(err: unknown): { ok: false; error: string } {
  if (err instanceof PortfolioError) return { ok: false, error: err.message };
  if (err instanceof ZodError) return { ok: false, error: err.issues[0]?.message ?? "Geçersiz veri" };
  console.error("[portfolio] action failed:", err);
  return { ok: false, error: "Bir hata oluştu" };
}

function revalidatePortfolio(slug?: string) {
  revalidatePath("/[locale]/admin/portfolio", "page");
  revalidatePath("/[locale]/portfolio", "page");
  if (slug) revalidatePath(`/[locale]/portfolio/${slug}`, "page");
}

export async function createPortfolioAction(
  locale: string,
  input: unknown
): Promise<PortfolioActionResult<{ id: string }>> {
  const admin = await requireAdmin(locale);
  try {
    const item = await createPortfolioItem(prisma, input);
    await createAuditLog({ action: "PORTFOLIO_CREATED", actorId: admin.id, targetId: item.id, targetType: "PortfolioItem" });
    revalidatePortfolio(item.slug);
    return { ok: true, data: { id: item.id } };
  } catch (err) {
    return toError(err);
  }
}

export async function updatePortfolioAction(
  locale: string,
  id: string,
  input: unknown
): Promise<PortfolioActionResult> {
  const admin = await requireAdmin(locale);
  try {
    const before = await prisma.portfolioItem.findUnique({ where: { id }, select: { slug: true } });
    const item = await updatePortfolioItem(prisma, id, input);
    await createAuditLog({ action: "PORTFOLIO_UPDATED", actorId: admin.id, targetId: item.id, targetType: "PortfolioItem" });
    if (before && before.slug !== item.slug) revalidatePortfolio(before.slug);
    revalidatePortfolio(item.slug);
    return { ok: true };
  } catch (err) {
    return toError(err);
  }
}

export async function setPortfolioStatusAction(
  locale: string,
  id: string,
  status: "DRAFT" | "PUBLISHED"
): Promise<PortfolioActionResult> {
  const admin = await requireAdmin(locale);
  try {
    const item = await setPortfolioStatus(prisma, id, status);
    await createAuditLog({
      action: "PORTFOLIO_UPDATED",
      actorId: admin.id,
      targetId: item.id,
      targetType: "PortfolioItem",
      metadata: { status },
    });
    revalidatePortfolio(item.slug);
    return { ok: true };
  } catch (err) {
    return toError(err);
  }
}

export async function deletePortfolioAction(locale: string, id: string): Promise<PortfolioActionResult> {
  const admin = await requireAdmin(locale);
  try {
    const before = await prisma.portfolioItem.findUnique({ where: { id }, select: { slug: true } });
    await deletePortfolioItem(prisma, id);
    await createAuditLog({ action: "PORTFOLIO_DELETED", actorId: admin.id, targetId: id, targetType: "PortfolioItem" });
    revalidatePortfolio(before?.slug);
    return { ok: true };
  } catch (err) {
    return toError(err);
  }
}

export async function reorderPortfolioAction(locale: string, orderedIds: string[]): Promise<PortfolioActionResult> {
  await requireAdmin(locale);
  try {
    await reorderPortfolioItems(prisma, orderedIds);
    revalidatePortfolio();
    return { ok: true };
  } catch (err) {
    return toError(err);
  }
}
