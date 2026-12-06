import { IconPlus } from "./Icons";

// Acordeón de preguntas con <details>: funciona sin JavaScript, con teclado y lector de pantalla.
export default function Faq({ items }: { items: { q: string; a: string }[] }) {
  return (
    <div className="divide-y divide-brand-gold/20 rounded-2xl border border-brand-gold/25">
      {items.map((f, i) => (
        <details key={f.q} className="group" open={i === 0}>
          <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 text-lg font-medium hover:text-brand-goldLight [&::-webkit-details-marker]:hidden">
            {f.q}
            <IconPlus className="h-5 w-5 shrink-0 text-brand-gold transition-transform duration-200 group-open:rotate-45" />
          </summary>
          <p className="px-5 pb-5 leading-relaxed text-brand-ivory/85">{f.a}</p>
        </details>
      ))}
    </div>
  );
}
