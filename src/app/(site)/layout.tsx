import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import BottomNav from "@/components/BottomNav";

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    // En celular se deja espacio abajo para la barra de navegación inferior.
    <div className="pb-[calc(4rem+env(safe-area-inset-bottom))] md:pb-0">
      <SiteHeader />
      <main>{children}</main>
      <SiteFooter />
      <BottomNav />
    </div>
  );
}
