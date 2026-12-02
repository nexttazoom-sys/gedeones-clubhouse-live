import { Button } from "@/components/ui/button";
import { Link } from "@tanstack/react-router";
import { Menu, X, ArrowRight } from "lucide-react";
import { useEffect, useState } from "react";
import { Logo } from "./Logo";
import { btnPrimary, container } from "./ui";
import { useCart } from "@/lib/cart";
import { useLiveVideos } from "@/hooks/use-live-videos";

const NAV = [
  { to: "/futbol", label: "Fútbol" },
  { to: "/basquet-femenino", label: "Básquet Femenino" },
  { to: "/fit", label: "Gedeones Fit" },
  { to: "/galeria", label: "Galería" },
  { to: "/live", label: "Gedeones LIVE", live: true },
  { to: "/tienda", label: "Tienda" },
  { to: "/patrocinadores", label: "Patrocinadores" },
] as const;

export function Header() {
  const [solid, setSolid] = useState(false);
  const [open, setOpen] = useState(false);
  const { count } = useCart();
  const { hasNewVideo } = useLiveVideos();
  useEffect(() => {
    const on = () => setSolid(window.scrollY > 40);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
  }, [open]);

  return (
    <div className="fixed inset-x-0 top-0 z-40">
      <Link to="/inscripcion" className="block bg-orange px-4 py-2 text-center text-[11px] font-bold uppercase tracking-widest text-deep hover:bg-orange-light sm:text-xs">
        Nuevo: Básquet Femenino y Gedeones Fit · Clase de prueba gratis →
      </Link>
      <header className={`transition-colors duration-300 ${solid || open ? "bg-deep/95 shadow-lg backdrop-blur-md" : "bg-linear-to-b from-deep/80 to-transparent"}`}>
        <div className={`${container} flex h-18 items-center justify-between gap-4 py-2`}>
          <Link to="/" className="flex shrink-0 items-center gap-3" onClick={() => setOpen(false)}>
            <Logo className="h-12 w-auto" priority />
            <span className="leading-none">
              <span className="block font-display text-2xl font-black uppercase">Gedeones</span>
              <span className="block text-[10px] font-semibold uppercase tracking-[0.3em] text-orange-light">Club Deportivo</span>
            </span>
          </Link>
          <nav className="hidden items-center gap-3 xl:flex" aria-label="Principal">
            {NAV.map((n) => (
              <Link key={n.to} to={n.to} className="flex items-center gap-2 whitespace-nowrap text-[12px] font-semibold uppercase tracking-wide text-mist hover:text-orange-light" activeProps={{ className: "text-orange-light" }}>
                {"live" in n && <span className="live-dot size-2 rounded-full bg-live" aria-hidden />}
                {n.label}
                {"live" in n && hasNewVideo && (
                  <span className="rounded-full bg-orange px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-deep">
                    Nuevo
                  </span>
                )}
              </Link>
            ))}
            {count > 0 && (
              <Link to="/carrito" className="text-[13px] font-semibold uppercase text-orange-light">Carrito ({count})</Link>
            )}
          </nav>
          <div className="flex shrink-0 items-center gap-2">
            <div className="hidden shrink-0 sm:block"><Link to="/inscripcion" className={btnPrimary}>Inscríbete</Link></div>
            <Button variant="unstyled" size="unstyled" className="grid size-11 place-items-center rounded-full border border-border xl:hidden" onClick={() => setOpen(!open)} aria-label={open ? "Cerrar menú" : "Abrir menú"} aria-expanded={open}>
              {open ? <X className="size-5" /> : <Menu className="size-5" />}
            </Button>
          </div>
        </div>
      </header>
      {open && (
        <div className="fixed inset-x-0 bottom-0 top-[120px] sm:top-[104px] overflow-y-auto bg-deep xl:hidden">
          <nav className={`${container} flex flex-col py-6`} aria-label="Móvil">
            {NAV.map((n) => (
              <Link key={n.to} to={n.to} onClick={() => setOpen(false)} className="flex items-center justify-between border-b border-border py-4 font-display text-4xl font-black uppercase hover:text-orange-light">
                <span className="flex items-center gap-3">
                  {"live" in n && <span className="live-dot size-3 rounded-full bg-live" aria-hidden />}
                  {n.label}
                  {"live" in n && hasNewVideo && (
                    <span className="rounded-full bg-orange px-2.5 py-0.5 font-sans text-xs font-bold uppercase tracking-wider text-deep">
                      Nuevo
                    </span>
                  )}
                </span>
                <ArrowRight className="size-6 text-orange-light" />
              </Link>
            ))}
            {count > 0 && (
              <Link to="/carrito" onClick={() => setOpen(false)} className="border-b border-border py-4 font-display text-4xl font-black uppercase text-orange-light">Carrito ({count})</Link>
            )}
            <Link to="/inscripcion" onClick={() => setOpen(false)} className={`${btnPrimary} mt-8`}>Inscríbete</Link>
          </nav>
        </div>
      )}
    </div>
  );
}
