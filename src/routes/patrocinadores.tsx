import { createFileRoute } from "@tanstack/react-router";
import { Shirt, Globe, Trophy, Instagram } from "lucide-react";
import { SponsorForm } from "@/components/site/forms";
import { SponsorLogo } from "@/components/site/Sponsors";
import { SPONSORS_GOLD, SPONSORS_COLLAB } from "@/config/site";
import { container, eyebrow } from "@/components/site/ui";
import { seo } from "@/lib/seo";

const SPONSOR_BENEFITS = [
  { Icon: Shirt, title: "Camisetas", text: "Tu logo acompañando a nuestros equipos." },
  { Icon: Globe, title: "Sitio web", text: "Presencia en la web oficial del club." },
  { Icon: Instagram, title: "Redes sociales", text: "Tu marca junto a nuestra comunidad." },
  { Icon: Trophy, title: "Torneos", text: "Visibilidad en encuentros y competencias." },
];

export const Route = createFileRoute("/patrocinadores")({
  component: Page,
  head: () =>
    seo(
      "Patrocina a Gedeones | Club Deportivo",
      "Apoya el deporte familiar: tu marca en camisetas, web, redes sociales y torneos de Gedeones.",
    ),
});

function Page() {
  return (
    <>
      <section className={`${container} pt-44 pb-20`}>
        <p className={eyebrow}>Hagamos equipo</p>
        <h1 className="mt-3 max-w-4xl text-6xl sm:text-8xl">
          Tu marca.
          <br />
          Nuestro futuro.
        </h1>
        <p className="mt-6 max-w-xl text-mist">
          Apoya la formación deportiva de niños, niñas y familias. Crecemos juntos, dentro y fuera
          de la cancha.
        </p>
        <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {SPONSOR_BENEFITS.map((b) => (
            <div key={b.title} className="border-t border-orange pt-5">
              <b.Icon className="mb-4 size-8 text-orange-light" aria-hidden />
              <h2 className="text-3xl">{b.title}</h2>
              <p className="mt-2 text-sm text-mist">{b.text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="bg-secondary py-16 text-deep">
        <div className={container}>
          <h2 className="mb-8 text-5xl">Nuestros aliados</h2>
          <div className="grid gap-4 sm:grid-cols-3">
            {SPONSORS_GOLD.map((s) => (
              <SponsorLogo key={s} name={s} big />
            ))}
          </div>
          <div className="mt-4 grid grid-cols-2 gap-4 lg:grid-cols-6">
            {SPONSORS_COLLAB.map((s) => (
              <SponsorLogo key={s} name={s} />
            ))}
          </div>
        </div>
      </section>

      <section id="contacto" className={`${container} max-w-4xl scroll-mt-32 py-20`}>
        <h2 className="mb-8 text-5xl">Quiero ser patrocinador</h2>
        <SponsorForm />
      </section>
    </>
  );
}
