"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Art } from "./ProductGrid";

const arrow =
  "absolute top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-brand-black/70 text-brand-ivory backdrop-blur transition-colors hover:bg-brand-gold hover:text-brand-black";

function Chevron({ dir }: { dir: "left" | "right" }) {
  return (
    <svg viewBox="0 0 20 20" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={dir === "left" ? "M12 4 6 10l6 6" : "M8 4l6 6-6 6"} />
    </svg>
  );
}

export default function Gallery({ images, name, seed }: { images: string[]; name: string; seed: number }) {
  const [i, setI] = useState(0);
  const [zoom, setZoom] = useState(false);
  const touchX = useRef<number | null>(null);
  const n = images.length;
  const key = images.join("|");

  const go = useCallback((d: number) => setI((c) => (c + d + n) % n), [n]);

  useEffect(() => setI(0), [key]);

  useEffect(() => {
    if (!zoom) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setZoom(false);
      if (e.key === "ArrowRight") go(1);
      if (e.key === "ArrowLeft") go(-1);
    };
    const onBack = (e: Event) => {
      e.preventDefault();
      setZoom(false);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("prismal:back", onBack);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("prismal:back", onBack);
      document.body.style.overflow = prev;
    };
  }, [zoom, go]);

  if (n === 0) {
    return (
      <div className="overflow-hidden rounded-xl border border-brand-gold/25">
        <Art seed={seed} />
      </div>
    );
  }

  const swipe = (x: number) => {
    if (touchX.current === null || n < 2) return;
    const dx = x - touchX.current;
    if (Math.abs(dx) > 40) go(dx < 0 ? 1 : -1);
    touchX.current = null;
  };

  return (
    <div>
      <div
        className="relative"
        onTouchStart={(e) => (touchX.current = e.touches[0].clientX)}
        onTouchEnd={(e) => swipe(e.changedTouches[0].clientX)}
      >
        <button
          type="button"
          onClick={() => setZoom(true)}
          aria-label={`Ampliar foto de ${name}`}
          className="group block w-full cursor-zoom-in overflow-hidden rounded-xl border border-brand-gold/25 bg-gradient-to-b from-white to-[#efece4]"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={images[i]}
            alt={i === 0 ? name : `${name}, foto ${i + 1}`}
            className="aspect-square w-full object-contain p-6 transition duration-500 motion-safe:group-hover:scale-105"
          />
        </button>
        {n > 1 && (
          <>
            <button type="button" aria-label="Foto anterior" onClick={() => go(-1)} className={`${arrow} left-3`}>
              <Chevron dir="left" />
            </button>
            <button type="button" aria-label="Foto siguiente" onClick={() => go(1)} className={`${arrow} right-3`}>
              <Chevron dir="right" />
            </button>
            <span className="absolute bottom-3 right-3 rounded-full bg-brand-black/75 px-3 py-1 text-xs text-brand-ivory backdrop-blur">
              {i + 1} / {n}
            </span>
          </>
        )}
      </div>

      {n > 1 && (
        <div className="mt-3 flex gap-3 overflow-x-auto pb-1">
          {images.map((src, k) => (
            <button
              key={src}
              type="button"
              onClick={() => setI(k)}
              aria-label={`Ver foto ${k + 1}`}
              aria-current={k === i}
              className={`h-16 w-16 shrink-0 overflow-hidden rounded-lg border-2 bg-white transition ${
                k === i ? "border-brand-gold" : "border-transparent opacity-60 hover:opacity-100"
              }`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={src} alt="" loading="lazy" className="h-full w-full object-contain p-1" />
            </button>
          ))}
        </div>
      )}

      {zoom && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/90 p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`Fotos de ${name}`}
          onClick={() => setZoom(false)}
          onTouchStart={(e) => (touchX.current = e.touches[0].clientX)}
          onTouchEnd={(e) => swipe(e.changedTouches[0].clientX)}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={images[i]}
            alt={i === 0 ? name : `${name}, foto ${i + 1}`}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[90vh] max-w-full rounded-lg bg-white object-contain"
          />
          <button type="button" aria-label="Cerrar" onClick={() => setZoom(false)} className="absolute right-4 top-4 rounded-full bg-brand-ivory px-4 py-2 text-sm text-brand-black">
            Cerrar
          </button>
          {n > 1 && (
            <>
              <button type="button" aria-label="Foto anterior" onClick={(e) => (e.stopPropagation(), go(-1))} className={`${arrow} left-4`}>
                <Chevron dir="left" />
              </button>
              <button type="button" aria-label="Foto siguiente" onClick={(e) => (e.stopPropagation(), go(1))} className={`${arrow} right-4`}>
                <Chevron dir="right" />
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
