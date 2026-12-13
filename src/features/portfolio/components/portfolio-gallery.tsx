"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { cn } from "@/lib/utils";

interface Props {
  images: { url: string; alt: string }[];
  fallbackAlt: string;
  labels: { open: string; close: string; prev: string; next: string };
}

/** Gallery grid with a full-screen viewer (keyboard arrows, Esc, swipe). */
export function PortfolioGallery({ images, fallbackAlt, labels }: Props) {
  const [index, setIndex] = useState<number | null>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const openerRef = useRef<HTMLElement | null>(null);
  const touchX = useRef<number | null>(null);
  const count = images.length;

  const close = useCallback(() => {
    setIndex(null);
    openerRef.current?.focus();
  }, []);
  const step = useCallback((dir: -1 | 1) => {
    setIndex((i) => (i === null ? i : (i + dir + count) % count));
  }, [count]);

  useEffect(() => {
    if (index === null) return;
    closeRef.current?.focus();
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
      else if (e.key === "ArrowLeft") step(-1);
      else if (e.key === "ArrowRight") step(1);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [index, close, step]);

  if (count === 0) return null;
  const current = index !== null ? images[index] : null;

  return (
    <>
      <div className="columns-1 sm:columns-2 gap-4 [&>*]:mb-4">
        {images.map((img, i) => (
          <button
            key={`${img.url}-${i}`}
            type="button"
            onClick={(e) => {
              openerRef.current = e.currentTarget;
              setIndex(i);
            }}
            className="group block w-full break-inside-avoid overflow-hidden rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-4"
            aria-label={`${labels.open}: ${img.alt || fallbackAlt} (${i + 1}/${count})`}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={img.url}
              alt=""
              loading="lazy"
              className="w-full transition-transform duration-700 ease-out group-hover:scale-[1.02]"
            />
          </button>
        ))}
      </div>

      {current && index !== null && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={current.alt || fallbackAlt}
          className="fixed inset-0 z-[60] flex flex-col bg-[var(--color-dark-bg)] text-[var(--color-dark-foreground)] motion-safe:animate-[pf-fade_200ms_ease-out]"
          onClick={close}
          onTouchStart={(e) => (touchX.current = e.touches[0]?.clientX ?? null)}
          onTouchEnd={(e) => {
            if (touchX.current === null) return;
            const dx = (e.changedTouches[0]?.clientX ?? touchX.current) - touchX.current;
            touchX.current = null;
            if (Math.abs(dx) > 50) step(dx > 0 ? -1 : 1);
          }}
        >
          <div className="flex items-center justify-between px-4 sm:px-6 h-16 shrink-0" onClick={(e) => e.stopPropagation()}>
            <p className="text-sm tabular-nums opacity-70" aria-live="polite">
              {index + 1} / {count}
            </p>
            <button
              ref={closeRef}
              type="button"
              onClick={close}
              className="rounded-full p-2 hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              aria-label={labels.close}
            >
              <X className="h-6 w-6" />
            </button>
          </div>

          <figure className="flex-1 min-h-0 flex flex-col items-center justify-center gap-3 px-4 sm:px-20 pb-6">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={current.url}
              alt={current.alt || fallbackAlt}
              className="max-h-full max-w-full object-contain rounded-lg"
              onClick={(e) => e.stopPropagation()}
            />
            {current.alt && <figcaption className="text-sm opacity-70 text-center">{current.alt}</figcaption>}
          </figure>

          {count > 1 &&
            ([-1, 1] as const).map((dir) => (
              <button
                key={dir}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  step(dir);
                }}
                className={cn(
                  "hidden sm:flex absolute top-1/2 -translate-y-1/2 rounded-full p-3 bg-white/10 hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
                  dir === -1 ? "left-4" : "right-4"
                )}
                aria-label={dir === -1 ? labels.prev : labels.next}
              >
                {dir === -1 ? <ChevronLeft className="h-6 w-6" /> : <ChevronRight className="h-6 w-6" />}
              </button>
            ))}
        </div>
      )}
    </>
  );
}
