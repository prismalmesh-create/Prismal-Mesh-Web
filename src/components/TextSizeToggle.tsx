"use client";

import { useEffect, useState } from "react";

const KEY = "prismal-texto";

// Botón "Aa" para agrandar la letra de todo el sitio. Se recuerda en este navegador.
// La clase se aplica antes de pintar la página con el script de src/app/layout.tsx.
export default function TextSizeToggle({ className = "" }: { className?: string }) {
  const [big, setBig] = useState(false);

  useEffect(() => {
    setBig(document.documentElement.classList.contains("texto-grande"));
  }, []);

  const toggle = () => {
    const next = !big;
    setBig(next);
    document.documentElement.classList.toggle("texto-grande", next);
    try {
      if (next) localStorage.setItem(KEY, "1");
      else localStorage.removeItem(KEY);
    } catch {
      /* sin almacenamiento: solo dura esta visita */
    }
  };

  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={big}
      aria-label={big ? "Usar letra normal" : "Agrandar la letra"}
      title={big ? "Letra normal" : "Letra más grande"}
      className={`flex h-11 min-w-11 items-center justify-center rounded-full border px-2 font-display transition-colors ${
        big ? "border-brand-gold bg-brand-gold text-brand-black" : "border-brand-gold/40 text-brand-ivory hover:border-brand-goldLight"
      } ${className}`}
    >
      <span className="text-sm leading-none">A</span>
      <span className="text-lg leading-none">A</span>
    </button>
  );
}
