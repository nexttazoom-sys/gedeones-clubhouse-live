import { Link } from "@tanstack/react-router";
import { Instagram, Youtube, MapPin, Phone } from "lucide-react";
import { CONTACT } from "@/config/site";
import { Logo } from "./Logo";
import { TikTokIcon, WhatsAppIcon } from "./icons";
import { container } from "./ui";

const link = "text-sm text-mist hover:text-orange-light";

export function Footer() {
  const social = [
    { href: CONTACT.instagramUrl, label: "Instagram", icon: <Instagram className="size-5" /> },
    { href: CONTACT.tiktokUrl, label: "TikTok", icon: <TikTokIcon /> },
    { href: CONTACT.youtubeUrl, label: "YouTube", icon: <Youtube className="size-5" /> },
    { href: CONTACT.whatsappUrl, label: "WhatsApp", icon: <WhatsAppIcon /> },
  ];
  return (
    <footer className="bg-ink pt-16 pb-24">
      <div className={`${container} grid gap-12 md:grid-cols-[1.4fr_1fr_1fr_1.3fr]`}>
        <div>
          <Logo className="h-28 w-auto" />
          <p className="mt-5 font-display text-2xl font-black uppercase">Un club, toda la familia en movimiento</p>
          <div className="mt-6 flex gap-3">
            {social.map((s) => (
              <a key={s.label} href={s.href} target="_blank" rel="noreferrer" aria-label={s.label} className="grid size-11 place-items-center rounded-full border border-border text-mist hover:border-orange hover:text-orange-light">
                {s.icon}
              </a>
            ))}
          </div>
        </div>
        <div>
          <h3 className="text-xl text-orange-light">Disciplinas</h3>
          <ul className="mt-4 space-y-3">
            <li><Link to="/futbol" className={link}>Fútbol</Link></li>
            <li><Link to="/basquet-femenino" className={link}>Básquet Femenino</Link></li>
            <li><Link to="/fit" className={link}>Gedeones Fit</Link></li>
            <li><Link to="/inscripcion" className={link}>Clase de prueba gratis</Link></li>
          </ul>
        </div>
        <div>
          <h3 className="text-xl text-orange-light">Club</h3>
          <ul className="mt-4 space-y-3">
            <li><Link to="/galeria" className={link}>Galería</Link></li>
            <li><Link to="/live" className={link}>Gedeones LIVE</Link></li>
            <li><Link to="/tienda" className={link}>Tienda</Link></li>
            <li><Link to="/patrocinadores" className={link}>Patrocinadores</Link></li>
          </ul>
        </div>
        <div>
          <h3 className="text-xl text-orange-light">Contacto</h3>
          <ul className="mt-4 space-y-3 text-sm text-mist">
            <li className="flex gap-2"><MapPin className="size-4 shrink-0 text-orange-light" />{CONTACT.address}</li>
            <li><a href={CONTACT.whatsappUrl} target="_blank" rel="noreferrer" className={`${link} flex gap-2`}><Phone className="size-4 text-orange-light" />{CONTACT.whatsapp}</a></li>
            <li><a href={CONTACT.instagramUrl} target="_blank" rel="noreferrer" className={`${link} flex gap-2`}><Instagram className="size-4 text-orange-light" />{CONTACT.instagram}</a></li>
          </ul>
        </div>
      </div>
      <div className={`${container} mt-14 flex flex-col gap-3 border-t border-border pt-6 text-xs text-mist sm:flex-row sm:justify-between`}>
        <p>© 2027 Club Deportivo Gedeones. Todos los derechos reservados.</p>
        <div className="flex gap-5">
          <Link to="/privacidad" className="hover:text-orange-light">Política de privacidad</Link>
          <Link to="/proteccion-infancia" className="hover:text-orange-light">Protección de la infancia</Link>
        </div>
      </div>
    </footer>
  );
}
