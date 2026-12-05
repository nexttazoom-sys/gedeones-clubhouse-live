import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { CalendarDays, MapPin } from "lucide-react";
import { DISCIPLINES, PHOTOS, type Discipline } from "@/config/site";
import {
  HORARIOS_FUTBOL,
  HORARIOS_FUTBOL_LUGAR,
  HORARIOS_FUTBOL_NOTA,
} from "@/data/horarios-futbol";
import { ComingSoonBlock } from "./ComingSoonBlock";
import { PageHero } from "./PageHero";
import { Reveal } from "./Reveal";
import { PhotoGrid } from "./PhotoGrid";
import { EnrollForm, DISCIPLINAS } from "./forms";
import { btnPrimary, container, eyebrow } from "./ui";

type DisciplinePageProps = {
  slug: Discipline["slug"];
  showCoaches?: boolean;
  showGallery?: boolean;
  gallerySlot?: ReactNode;
};

export function DisciplinePage({
  slug,
  showCoaches = true,
  showGallery = true,
  gallerySlot,
}: DisciplinePageProps) {
  const d = DISCIPLINES.find((x) => x.slug === slug);
  if (!d) return null;

  const isComingSoon = slug === "basquet-femenino" || slug === "fit";
  const photos = showGallery ? PHOTOS.filter((p) => d.rama.includes(p.rama)) : [];
  const formDisc = DISCIPLINAS[DISCIPLINES.indexOf(d)] ?? "Fútbol";

  const heroKicker = isComingSoon ? "Próximamente · Lanzamiento 2027" : "Temporada 2027";
  const heroCta = isComingSoon ? "Quiero que me avisen" : "Agenda tu clase gratis";
  const programDays = isComingSoon ? "Lanzamiento 2027" : d.days;
  const programPlace =
    slug === "basquet-femenino"
      ? "Cancha en preparación"
      : slug === "fit"
        ? "Espacio en preparación"
        : d.place;

  const formEyebrow =
    slug === "basquet-femenino"
      ? "Sé parte de la primera generación"
      : slug === "fit"
        ? "Sé parte del lanzamiento"
        : "Clase de prueba gratis";
  const formTitle = isComingSoon
    ? "Déjanos tus datos y te avisamos"
    : `Inscríbete en ${d.short}`;

  return (
    <>
      <PageHero img={d.img} kicker={heroKicker} title={d.name}>
        <p className="mt-5 max-w-xl text-lg text-mist">{d.tagline}</p>
        <a href="#inscripcion" className={`${btnPrimary} mt-8`}>
          {heroCta}
        </a>
      </PageHero>

      <section className={`${container} grid gap-10 py-20 md:grid-cols-2`}>
        <Reveal>
          <p className={eyebrow}>El programa</p>
          <h2 className="mt-3 text-5xl sm:text-6xl">{d.desc}</h2>
        </Reveal>
        <Reveal delay={100}>
          <p className="text-lg text-mist">{d.long}</p>
          <div className="mt-6 space-y-3 text-mist">
            <p className="flex gap-3">
              <CalendarDays className="size-5 text-orange-light" aria-hidden />
              {programDays}
            </p>
            <p className="flex gap-3">
              <MapPin className="size-5 text-orange-light" aria-hidden />
              {programPlace}
            </p>
          </div>
        </Reveal>
      </section>

      <section className="bg-navy py-20">
        <div className={container}>
          <h2 className="text-5xl sm:text-6xl">Categorías y niveles</h2>
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {d.levels.map((l, i) => (
              <Reveal
                key={l.name}
                delay={i * 80}
                className="rounded-[20px] border-t-4 border-orange bg-deep p-6"
              >
                <h3 className="text-3xl">{l.name}</h3>
                <p className="mt-2 text-sm text-mist">{l.detail}</p>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {slug === "futbol" ? (
        <section id="horarios" className={`${container} scroll-mt-32 py-20`}>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className={eyebrow}>Entrenamientos semanales</p>
              <h2 className="mt-2 text-5xl sm:text-6xl">Horarios de Fútbol</h2>
            </div>
            <p className="inline-flex items-center gap-2 rounded-full border border-border bg-navy px-4 py-2 text-xs font-semibold uppercase tracking-wider text-mist">
              <MapPin className="size-4 text-orange-light" aria-hidden />
              {HORARIOS_FUTBOL_LUGAR}
            </p>
          </div>

          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {HORARIOS_FUTBOL.map((dia) => (
              <div
                key={dia.day}
                className="flex flex-col rounded-[20px] border border-border border-t-4 border-t-orange bg-navy p-6 sm:p-8"
              >
                <h3 className="text-3xl sm:text-4xl">{dia.day}</h3>
                <dl className="mt-6 divide-y divide-border">
                  {dia.slots.map((slot) => (
                    <div
                      key={`${dia.day}-${slot.category}`}
                      className="flex items-baseline justify-between gap-4 py-4 first:pt-0 last:pb-0"
                    >
                      <dt className="text-sm font-medium text-mist">{slot.category}</dt>
                      <dd className="shrink-0">
                        <time
                          dateTime={slot.time}
                          className="font-display text-2xl font-black text-orange-light sm:text-3xl"
                        >
                          {slot.label}
                        </time>
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>
            ))}
          </div>

          <p className="mt-6 text-sm text-mist">{HORARIOS_FUTBOL_NOTA}</p>
        </section>
      ) : (
        <section id="horarios" className={`${container} scroll-mt-32 py-20`}>
          <ComingSoonBlock
            title="Pronto a comenzar"
            text="Estamos preparando la cancha y los horarios. Muy pronto te daremos toda la información. Lanzamiento: 2027."
          />
        </section>
      )}

      {showCoaches && (
        <section className={`${container} pb-20`}>
          <h2 className="text-5xl sm:text-6xl">Entrenadores</h2>
          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {d.coaches.map((c, i) => (
              <Reveal key={i} delay={i * 80} className="group overflow-hidden rounded-[20px] bg-navy">
                <div className="aspect-[4/3] overflow-hidden">
                  <img
                    src={c.img}
                    alt={c.name}
                    loading="lazy"
                    className="size-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                </div>
                <div className="p-5">
                  <h3 className="text-2xl">{c.name}</h3>
                  <p className="text-sm text-orange-light">{c.role}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </section>
      )}

      {showGallery &&
        (gallerySlot ?? (
          <section className={`${container} pb-20`}>
            <div className="mb-8 flex items-end justify-between gap-4">
              <h2 className="text-5xl sm:text-6xl">Galería</h2>
              <Link
                to="/galeria"
                className="text-sm font-bold uppercase text-orange-light hover:underline"
              >
                Ver todo →
              </Link>
            </div>
            <PhotoGrid photos={photos} bento={false} />
          </section>
        ))}

      <section id="inscripcion" className="scroll-mt-32 bg-navy/40 py-20">
        <div className={`${container} max-w-4xl`}>
          <p className={eyebrow}>{formEyebrow}</p>
          <h2 className="mt-3 text-5xl sm:text-6xl">{formTitle}</h2>
          {isComingSoon && (
            <p className="mt-3 text-base text-mist">
              Serás de los primeros en saber cuándo comenzamos
            </p>
          )}
          <div className="mt-8">
            <EnrollForm key={slug} defaultDisciplina={formDisc} />
          </div>
        </div>
      </section>
    </>
  );
}
