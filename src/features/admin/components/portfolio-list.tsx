"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowUp, Star, ImageOff } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { ActionButton, ActionLink } from "@/components/shared/admin-actions";
import {
  deletePortfolioAction,
  reorderPortfolioAction,
  setPortfolioStatusAction,
} from "@/app/[locale]/admin/portfolio/actions";

export interface PortfolioListItem {
  id: string;
  slug: string;
  titleTr: string;
  category: string | null;
  status: "DRAFT" | "PUBLISHED";
  featured: boolean;
  coverImageUrl: string | null;
}

export function PortfolioList({ locale, items: initialItems }: { locale: string; items: PortfolioListItem[] }) {
  const router = useRouter();
  const [items, setItems] = useState(initialItems);
  const [confirmDelete, setConfirmDelete] = useState<PortfolioListItem | null>(null);
  const [error, setError] = useState("");
  const [isPending, startTransition] = useTransition();

  // Keep local order in sync when the server sends a fresh list.
  const [prevInitial, setPrevInitial] = useState(initialItems);
  if (prevInitial !== initialItems) {
    setPrevInitial(initialItems);
    setItems(initialItems);
  }

  const run = (fn: () => Promise<{ ok: boolean; error?: string }>) => {
    setError("");
    startTransition(async () => {
      const result = await fn();
      if (!result.ok) setError(result.error ?? "Bir hata oluştu");
      router.refresh();
    });
  };

  const move = (index: number, dir: -1 | 1) => {
    const target = index + dir;
    if (target < 0 || target >= items.length) return;
    const next = [...items];
    [next[index], next[target]] = [next[target], next[index]];
    setItems(next);
    run(() => reorderPortfolioAction(locale, next.map((i) => i.id)));
  };

  if (items.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-border p-10 text-center text-muted-foreground">
        Henüz portfolyo çalışması yok. İlk çalışmanı ekleyerek başla.
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      <div className="rounded-xl border border-border overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-muted">
            <tr>
              <th className="text-left px-4 py-3 font-semibold w-20">Sıra</th>
              <th className="text-left px-4 py-3 font-semibold">Çalışma</th>
              <th className="text-left px-4 py-3 font-semibold">Kategori</th>
              <th className="text-left px-4 py-3 font-semibold">Durum</th>
              <th className="text-left px-4 py-3 font-semibold">İşlem</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {items.map((item, i) => (
              <tr key={item.id} className="hover:bg-muted/30" data-testid="portfolio-row">
                <td className="px-4 py-3">
                  <div className="flex gap-1">
                    <button type="button" onClick={() => move(i, -1)} disabled={i === 0 || isPending} className="p-1 rounded hover:bg-muted disabled:opacity-30" aria-label={`${item.titleTr} yukarı taşı`}>
                      <ArrowUp className="h-4 w-4" />
                    </button>
                    <button type="button" onClick={() => move(i, 1)} disabled={i === items.length - 1 || isPending} className="p-1 rounded hover:bg-muted disabled:opacity-30" aria-label={`${item.titleTr} aşağı taşı`}>
                      <ArrowDown className="h-4 w-4" />
                    </button>
                  </div>
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-3">
                    {item.coverImageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={item.coverImageUrl} alt="" className="h-10 w-14 object-cover rounded border border-border shrink-0" />
                    ) : (
                      <div className="h-10 w-14 rounded border border-border bg-muted flex items-center justify-center shrink-0">
                        <ImageOff className="h-4 w-4 text-muted-foreground" />
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="font-medium truncate flex items-center gap-1.5">
                        {item.featured && <Star className="h-3.5 w-3.5 fill-primary text-primary shrink-0" aria-label="Öne çıkan" />}
                        {item.titleTr}
                      </p>
                      <p className="text-xs text-muted-foreground truncate">/portfolio/{item.slug}</p>
                    </div>
                  </div>
                </td>
                <td className="px-4 py-3 text-muted-foreground">{item.category ?? "—"}</td>
                <td className="px-4 py-3">
                  <Badge variant={item.status === "PUBLISHED" ? "success" : "secondary"}>
                    {item.status === "PUBLISHED" ? "Yayında" : "Taslak"}
                  </Badge>
                </td>
                <td className="px-4 py-3">
                  <div className="flex flex-wrap gap-2">
                    <ActionLink href={`/${locale}/admin/portfolio/${item.id}`} variant="edit" icon="edit" label="Düzenle" />
                    {item.status === "PUBLISHED" ? (
                      <ActionButton
                        variant="secondary"
                        icon="deactivate"
                        label="Yayından Kaldır"
                        disabled={isPending}
                        onClick={() => run(() => setPortfolioStatusAction(locale, item.id, "DRAFT"))}
                      />
                    ) : (
                      <ActionButton
                        variant="success"
                        icon="activate"
                        label="Yayınla"
                        disabled={isPending}
                        onClick={() => run(() => setPortfolioStatusAction(locale, item.id, "PUBLISHED"))}
                      />
                    )}
                    <ActionButton variant="danger" icon="delete" label="Sil" disabled={isPending} onClick={() => setConfirmDelete(item)} />
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {confirmDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center" role="dialog" aria-modal="true" aria-labelledby="pf-delete-title">
          <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={() => setConfirmDelete(null)} />
          <div className="relative bg-surface border border-border rounded-2xl shadow-xl p-6 w-full max-w-sm mx-4 space-y-4">
            <h3 id="pf-delete-title" className="font-semibold text-base">Çalışmayı sil</h3>
            <p className="text-sm text-muted-foreground">
              <strong className="text-foreground">{confirmDelete.titleTr}</strong> kalıcı olarak silinecek. Bu işlem geri alınamaz.
            </p>
            <div className="flex gap-3 justify-end">
              <button type="button" onClick={() => setConfirmDelete(null)} className="px-4 py-2 rounded-lg text-sm border border-border hover:bg-muted transition-colors">
                Vazgeç
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = confirmDelete;
                  setConfirmDelete(null);
                  run(() => deletePortfolioAction(locale, target.id));
                }}
                className="px-4 py-2 rounded-lg text-sm font-medium bg-red-600 text-white hover:bg-red-700 transition-colors"
              >
                Evet, sil
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
