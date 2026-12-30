"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function FolioInner() {
  const params = useSearchParams();
  const ref = params.get("external_reference") ?? "";
  if (!UUID.test(ref)) return null;
  const folio = ref.slice(0, 6).toUpperCase();
  return (
    <div className="mt-6 inline-flex flex-col rounded-xl border border-brand-gold/40 bg-brand-gold/10 px-5 py-3">
      <span className="text-xs uppercase tracking-[0.2em] text-brand-goldLight">Tu folio de pedido</span>
      <span className="mt-1 font-display text-3xl tracking-wider text-brand-ivory">#{folio}</span>
      <span className="mt-1 text-xs text-brand-ivory/75">Guarda este número para recoger tu pedido.</span>
    </div>
  );
}

export default function OrderFolio() {
  return (
    <Suspense fallback={null}>
      <FolioInner />
    </Suspense>
  );
}
