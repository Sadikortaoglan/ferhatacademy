import Link from "next/link";
import { requireAdmin } from "@/server/auth";
import { prisma } from "@/lib/prisma";
import { listAdminPortfolio } from "@/server/portfolio";
import { Button } from "@/components/ui/button";
import { PortfolioList } from "@/features/admin/components/portfolio-list";

export default async function AdminPortfolioPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  await requireAdmin(locale);

  const items = await listAdminPortfolio(prisma);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black">Portfolyo</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Çalışmalarını ekle, sırala ve yayınla. Yayındaki çalışmalar{" "}
            <Link href={`/${locale}/portfolio`} target="_blank" className="underline hover:text-foreground">
              /portfolio
            </Link>{" "}
            sayfasında görünür.
          </p>
        </div>
        <Link href={`/${locale}/admin/portfolio/new`}>
          <Button>+ Yeni Çalışma</Button>
        </Link>
      </div>
      <PortfolioList
        locale={locale}
        items={items.map((i) => ({
          id: i.id,
          slug: i.slug,
          titleTr: i.titleTr,
          category: i.category,
          status: i.status,
          featured: i.featured,
          coverImageUrl: i.coverImageUrl,
        }))}
      />
    </div>
  );
}
