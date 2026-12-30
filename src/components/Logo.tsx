// Logotipo oficial de Prismal Mesh. Los archivos están en /public:
//   logo-mark.png            solo la marca (dorado, fondo transparente)
//   logo-full.png            marca + nombre, para fondos OSCUROS
//   logo-full-for-light.png  marca + nombre, para fondos CLAROS
// Los originales sin modificar están en /assets-brand (fuera de /public para no desplegarlos).

export default function Logo({ className = "h-9 w-9" }: { className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src="/logo-mark.png" alt="" aria-hidden="true" width={236} height={256} className={`object-contain ${className}`} />;
}

export function LogoFull({ tone = "dark", className = "h-40 w-auto" }: { tone?: "dark" | "light"; className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={tone === "dark" ? "/logo-full.png" : "/logo-full-for-light.png"}
      alt="Prismal Mesh"
      width={473}
      height={480}
      className={className}
    />
  );
}
