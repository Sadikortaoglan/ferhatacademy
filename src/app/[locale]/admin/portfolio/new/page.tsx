import { requireAdmin } from "@/server/auth";
import { ActionLink } from "@/components/shared/admin-actions";
import { PortfolioForm } from "@/features/admin/components/portfolio-form";

export default async function NewPortfolioItemPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  await requireAdmin(locale);

  return (
    <div className="max-w-5xl space-y-6">
      <ActionLink href={`/${locale}/admin/portfolio`} variant="secondary" icon="back" label="Portfolyo" />
      <h1 className="text-2xl font-black">Yeni Portfolyo Çalışması</h1>
      <PortfolioForm locale={locale} />
    </div>
  );
}
