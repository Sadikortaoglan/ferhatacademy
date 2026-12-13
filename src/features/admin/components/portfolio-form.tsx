"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Upload, X, ExternalLink, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PORTFOLIO_LIMITS, slugifyPortfolioTitle, type PortfolioGalleryImage } from "@/lib/portfolio";
import { createPortfolioAction, updatePortfolioAction } from "@/app/[locale]/admin/portfolio/actions";

export interface PortfolioFormValues {
  slug: string;
  status: "DRAFT" | "PUBLISHED";
  featured: boolean;
  titleTr: string;
  titleEn: string;
  summaryTr: string;
  summaryEn: string;
  contentTr: string;
  contentEn: string;
  clientName: string;
  category: string;
  year: string;
  coverImageUrl: string;
  externalUrl: string;
  tags: string;
  gallery: PortfolioGalleryImage[];
  metrics: PortfolioFormMetric[];
}

export interface PortfolioFormMetric {
  value: string;
  labelTr: string;
  labelEn: string;
}

export const EMPTY_PORTFOLIO_FORM: PortfolioFormValues = {
  slug: "",
  status: "DRAFT",
  featured: false,
  titleTr: "",
  titleEn: "",
  summaryTr: "",
  summaryEn: "",
  contentTr: "",
  contentEn: "",
  clientName: "",
  category: "",
  year: "",
  coverImageUrl: "",
  externalUrl: "",
  tags: "",
  gallery: [],
  metrics: [],
};

const textareaClass =
  "w-full rounded-md border border-input bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

async function uploadImage(file: File): Promise<string> {
  const fd = new FormData();
  fd.append("file", file);
  const res = await fetch("/api/upload", { method: "POST", body: fd });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error ?? "Yükleme başarısız");
  return data.url as string;
}

function Section({ title, description, children }: { title: string; description?: string; children: React.ReactNode }) {
  return (
    <section className="border border-border rounded-xl p-5 bg-surface space-y-4">
      <div>
        <h2 className="font-bold">{title}</h2>
        {description && <p className="text-xs text-muted-foreground mt-0.5">{description}</p>}
      </div>
      {children}
    </section>
  );
}

interface Props {
  locale: string;
  itemId?: string;
  initial?: PortfolioFormValues;
}

export function PortfolioForm({ locale, itemId, initial = EMPTY_PORTFOLIO_FORM }: Props) {
  const router = useRouter();
  const isEdit = Boolean(itemId);
  const [values, setValues] = useState<PortfolioFormValues>(initial);
  // In create mode the slug follows the title until the admin edits it by hand.
  const [slugTouched, setSlugTouched] = useState(isEdit);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [uploading, setUploading] = useState<"cover" | "gallery" | null>(null);
  const [isPending, startTransition] = useTransition();
  const coverRef = useRef<HTMLInputElement>(null);
  const galleryRef = useRef<HTMLInputElement>(null);

  const set = <K extends keyof PortfolioFormValues>(key: K, value: PortfolioFormValues[K]) => {
    setSaved(false);
    setValues((prev) => ({ ...prev, [key]: value }));
  };

  const onTitleTrChange = (title: string) => {
    setSaved(false);
    setValues((prev) => ({
      ...prev,
      titleTr: title,
      slug: slugTouched ? prev.slug : slugifyPortfolioTitle(title),
    }));
  };

  const onCoverFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading("cover");
    setError("");
    try {
      set("coverImageUrl", await uploadImage(file));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Yükleme başarısız");
    } finally {
      setUploading(null);
      if (coverRef.current) coverRef.current.value = "";
    }
  };

  const onGalleryFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;
    setUploading("gallery");
    setError("");
    try {
      for (const file of files) {
        const url = await uploadImage(file);
        setValues((prev) => ({
          ...prev,
          gallery: [...prev.gallery, { url, alt: file.name.replace(/\.[^.]+$/, "") }],
        }));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Yükleme başarısız");
    } finally {
      setUploading(null);
      if (galleryRef.current) galleryRef.current.value = "";
    }
  };

  const updateGallery = (index: number, patch: Partial<PortfolioGalleryImage>) =>
    set("gallery", values.gallery.map((img, i) => (i === index ? { ...img, ...patch } : img)));

  const moveGallery = (index: number, dir: -1 | 1) => {
    const next = [...values.gallery];
    const target = index + dir;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    set("gallery", next);
  };

  const updateMetric = (index: number, patch: Partial<PortfolioFormMetric>) =>
    set("metrics", values.metrics.map((m, i) => (i === index ? { ...m, ...patch } : m)));

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSaved(false);

    const yearNum = values.year.trim() ? Number(values.year) : null;
    if (yearNum !== null && !Number.isInteger(yearNum)) {
      setError("Yıl geçerli bir sayı olmalı");
      return;
    }

    const payload = {
      ...values,
      year: yearNum,
      tags: values.tags.split(",").map((t) => t.trim()).filter(Boolean),
    };

    startTransition(async () => {
      const result = isEdit
        ? await updatePortfolioAction(locale, itemId!, payload)
        : await createPortfolioAction(locale, payload);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      if (!isEdit && result.data) {
        router.push(`/${locale}/admin/portfolio/${(result.data as { id: string }).id}`);
        return;
      }
      setSaved(true);
      router.refresh();
    });
  };

  return (
    <form onSubmit={submit} className="space-y-5" noValidate>
      <Section title="Genel" description="Çalışmanın adı, adresi ve yayın durumu.">
        <div className="space-y-2">
          <Label htmlFor="pf-titleTr">Başlık (TR) *</Label>
          <Input
            id="pf-titleTr"
            value={values.titleTr}
            onChange={(e) => onTitleTrChange(e.target.value)}
            maxLength={PORTFOLIO_LIMITS.title}
            required
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="pf-titleEn">Başlık (EN)</Label>
          <Input
            id="pf-titleEn"
            value={values.titleEn}
            onChange={(e) => set("titleEn", e.target.value)}
            maxLength={PORTFOLIO_LIMITS.title}
            placeholder="Boş bırakılırsa Türkçe başlık gösterilir"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="pf-slug">Slug (URL) *</Label>
          <div className="flex items-center gap-2">
            <span className="text-sm text-muted-foreground shrink-0">/portfolio/</span>
            <Input
              id="pf-slug"
              value={values.slug}
              onChange={(e) => {
                setSlugTouched(true);
                set("slug", e.target.value.toLowerCase());
              }}
              placeholder="ornek-calisma"
              required
            />
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="pf-status">Durum</Label>
            <select
              id="pf-status"
              value={values.status}
              onChange={(e) => set("status", e.target.value as PortfolioFormValues["status"])}
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm h-10"
            >
              <option value="DRAFT">Taslak (sitede görünmez)</option>
              <option value="PUBLISHED">Yayında</option>
            </select>
          </div>
          <label className="flex items-center gap-2 text-sm sm:pt-8 cursor-pointer">
            <input
              type="checkbox"
              checked={values.featured}
              onChange={(e) => set("featured", e.target.checked)}
              className="h-4 w-4 accent-primary"
            />
            Öne çıkan çalışma (listede en üstte gösterilir)
          </label>
        </div>
      </Section>

      <Section title="Proje Bilgileri">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="space-y-2">
            <Label htmlFor="pf-client">Müşteri / Marka</Label>
            <Input id="pf-client" value={values.clientName} onChange={(e) => set("clientName", e.target.value)} maxLength={PORTFOLIO_LIMITS.clientName} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="pf-category">Kategori</Label>
            <Input id="pf-category" value={values.category} onChange={(e) => set("category", e.target.value)} maxLength={PORTFOLIO_LIMITS.category} placeholder="ör. Sosyal Medya" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="pf-year">Yıl</Label>
            <Input id="pf-year" type="number" inputMode="numeric" value={values.year} onChange={(e) => set("year", e.target.value)} placeholder="2026" />
          </div>
        </div>
        <div className="space-y-2">
          <Label htmlFor="pf-tags">Etiketler</Label>
          <Input id="pf-tags" value={values.tags} onChange={(e) => set("tags", e.target.value)} placeholder="Meta Ads, E-ticaret, Strateji (virgülle ayır)" />
        </div>
        <div className="space-y-2">
          <Label htmlFor="pf-external">Proje Linki</Label>
          <Input id="pf-external" type="url" value={values.externalUrl} onChange={(e) => set("externalUrl", e.target.value)} placeholder="https://..." />
        </div>
      </Section>

      <Section
        title="Sonuçlar"
        description="Projenin öne çıkan rakamları. Sitede büyük puntoyla gösterilir; ilk sonuç kartın üzerinde de görünür."
      >
        {values.metrics.length === 0 && (
          <p className="text-sm text-muted-foreground">Henüz sonuç eklenmedi. Örnek: 4.2x · ROAS, +%180 · Online satış.</p>
        )}
        <div className="space-y-3">
          {values.metrics.map((m, i) => (
            <div key={i} className="grid grid-cols-1 sm:grid-cols-[8rem_1fr_1fr_auto] gap-2 items-end" data-testid="portfolio-metric-row">
              <div className="space-y-1">
                <Label htmlFor={`pf-metric-value-${i}`} className="text-xs">Değer</Label>
                <Input id={`pf-metric-value-${i}`} value={m.value} onChange={(e) => updateMetric(i, { value: e.target.value })} maxLength={PORTFOLIO_LIMITS.metricValue} placeholder="4.2x" />
              </div>
              <div className="space-y-1">
                <Label htmlFor={`pf-metric-tr-${i}`} className="text-xs">Açıklama (TR)</Label>
                <Input id={`pf-metric-tr-${i}`} value={m.labelTr} onChange={(e) => updateMetric(i, { labelTr: e.target.value })} maxLength={PORTFOLIO_LIMITS.metricLabel} placeholder="Reklam harcama getirisi" />
              </div>
              <div className="space-y-1">
                <Label htmlFor={`pf-metric-en-${i}`} className="text-xs">Açıklama (EN)</Label>
                <Input id={`pf-metric-en-${i}`} value={m.labelEn} onChange={(e) => updateMetric(i, { labelEn: e.target.value })} maxLength={PORTFOLIO_LIMITS.metricLabel} placeholder="Return on ad spend" />
              </div>
              <Button type="button" variant="outline" size="icon" onClick={() => set("metrics", values.metrics.filter((_, j) => j !== i))} aria-label={`${i + 1}. sonucu kaldır`}>
                <X className="h-4 w-4" />
              </Button>
            </div>
          ))}
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={values.metrics.length >= PORTFOLIO_LIMITS.metrics}
          onClick={() => set("metrics", [...values.metrics, { value: "", labelTr: "", labelEn: "" }])}
        >
          <Plus className="h-4 w-4 mr-1.5" /> Sonuç Ekle
        </Button>
      </Section>

      <Section title="İçerik" description="Kısa özet listede, detaylı anlatım çalışma sayfasında görünür. Paragrafları boş satırla ayır.">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="pf-summaryTr">Kısa Özet (TR)</Label>
            <textarea id="pf-summaryTr" rows={3} value={values.summaryTr} onChange={(e) => set("summaryTr", e.target.value)} maxLength={PORTFOLIO_LIMITS.summary} className={textareaClass} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="pf-summaryEn">Kısa Özet (EN)</Label>
            <textarea id="pf-summaryEn" rows={3} value={values.summaryEn} onChange={(e) => set("summaryEn", e.target.value)} maxLength={PORTFOLIO_LIMITS.summary} className={textareaClass} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="pf-contentTr">Detaylı Anlatım (TR)</Label>
            <textarea id="pf-contentTr" rows={10} value={values.contentTr} onChange={(e) => set("contentTr", e.target.value)} maxLength={PORTFOLIO_LIMITS.content} className={textareaClass} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="pf-contentEn">Detaylı Anlatım (EN)</Label>
            <textarea id="pf-contentEn" rows={10} value={values.contentEn} onChange={(e) => set("contentEn", e.target.value)} maxLength={PORTFOLIO_LIMITS.content} className={textareaClass} />
          </div>
        </div>
      </Section>

      <Section title="Görseller">
        <div className="space-y-2">
          <Label htmlFor="pf-cover">Kapak Görseli</Label>
          <div className="flex gap-2">
            <Input id="pf-cover" value={values.coverImageUrl} onChange={(e) => set("coverImageUrl", e.target.value)} placeholder="https://... veya yükle" className="flex-1" />
            <input ref={coverRef} type="file" accept="image/*" className="hidden" onChange={onCoverFile} data-testid="portfolio-cover-file" />
            <Button type="button" variant="outline" onClick={() => coverRef.current?.click()} disabled={uploading !== null} aria-label="Kapak görseli yükle">
              {uploading === "cover" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
            </Button>
          </div>
          {values.coverImageUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={values.coverImageUrl} alt="Kapak önizleme" className="h-32 w-56 object-cover rounded-lg border border-border" />
          )}
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label>Galeri ({values.gallery.length}/{PORTFOLIO_LIMITS.gallery})</Label>
            <input ref={galleryRef} type="file" accept="image/*" multiple className="hidden" onChange={onGalleryFiles} />
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => galleryRef.current?.click()}
              disabled={uploading !== null || values.gallery.length >= PORTFOLIO_LIMITS.gallery}
            >
              {uploading === "gallery" ? <Loader2 className="h-4 w-4 animate-spin mr-1.5" /> : <Upload className="h-4 w-4 mr-1.5" />}
              Görsel Ekle
            </Button>
          </div>
          {values.gallery.length === 0 ? (
            <p className="text-sm text-muted-foreground">Henüz galeri görseli yok.</p>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
              {values.gallery.map((img, i) => (
                <div key={`${img.url}-${i}`} className="space-y-1.5">
                  <div className="relative">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={img.url} alt={img.alt} className="w-full aspect-[4/3] object-cover rounded-lg border border-border" />
                    <button
                      type="button"
                      onClick={() => set("gallery", values.gallery.filter((_, j) => j !== i))}
                      className="absolute top-1.5 right-1.5 rounded-full bg-black/60 text-white p-1 hover:bg-black/80"
                      aria-label="Görseli kaldır"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <Input value={img.alt} onChange={(e) => updateGallery(i, { alt: e.target.value })} placeholder="Açıklama" className="h-8 text-xs" />
                  <div className="flex gap-1">
                    <Button type="button" variant="outline" size="sm" className="h-7 flex-1 text-xs" disabled={i === 0} onClick={() => moveGallery(i, -1)} aria-label="Sola taşı">←</Button>
                    <Button type="button" variant="outline" size="sm" className="h-7 flex-1 text-xs" disabled={i === values.gallery.length - 1} onClick={() => moveGallery(i, 1)} aria-label="Sağa taşı">→</Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </Section>

      <div className="flex flex-wrap items-center gap-3 sticky bottom-0 bg-background/90 backdrop-blur py-3 border-t border-border">
        <Button type="submit" disabled={isPending || uploading !== null}>
          {isPending ? "Kaydediliyor..." : isEdit ? "Kaydet" : "Çalışmayı Oluştur"}
        </Button>
        {isEdit && values.status === "PUBLISHED" && (
          <a
            href={`/${locale}/portfolio/${initial.slug}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
          >
            <ExternalLink className="h-4 w-4" /> Sitede gör
          </a>
        )}
        {saved && <span role="status" className="text-sm text-success">Kaydedildi</span>}
        {error && <span role="alert" className="text-sm text-danger">{error}</span>}
      </div>
    </form>
  );
}
