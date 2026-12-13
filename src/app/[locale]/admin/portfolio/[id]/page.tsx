import { notFound } from "next/navigation";
import { requireAdmin } from "@/server/auth";
import { prisma } from "@/lib/prisma";
import { parsePortfolioGallery, parsePortfolioMetrics } from "@/lib/portfolio";
import { ActionLink } from "@/components/shared/admin-actions";
import { PortfolioForm } from "@/features/admin/components/portfolio-form";

export default async function EditPortfolioItemPage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, id } = await params;
  await requireAdmin(locale);

  const item = await prisma.portfolioItem.findUnique({ where: { id } });
  if (!item) notFound();

  return (
    <div className="max-w-5xl space-y-6">
      <ActionLink href={`/${locale}/admin/portfolio`} variant="secondary" icon="back" label="Portfolyo" />
      <h1 className="text-2xl font-black">{item.titleTr}</h1>
      <PortfolioForm
        key={item.updatedAt.toISOString()}
        locale={locale}
        itemId={item.id}
        initial={{
          slug: item.slug,
          status: item.status,
          featured: item.featured,
          titleTr: item.titleTr,
          titleEn: item.titleEn ?? "",
          summaryTr: item.summaryTr ?? "",
          summaryEn: item.summaryEn ?? "",
          contentTr: item.contentTr ?? "",
          contentEn: item.contentEn ?? "",
          clientName: item.clientName ?? "",
          category: item.category ?? "",
          year: item.year?.toString() ?? "",
          coverImageUrl: item.coverImageUrl ?? "",
          externalUrl: item.externalUrl ?? "",
          tags: item.tags.join(", "),
          gallery: parsePortfolioGallery(item.gallery),
          metrics: parsePortfolioMetrics(item.metrics).map((m) => ({ ...m, labelEn: m.labelEn ?? "" })),
        }}
      />
    </div>
  );
}
