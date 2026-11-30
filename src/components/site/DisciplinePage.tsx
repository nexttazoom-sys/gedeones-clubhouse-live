import { Link } from "@tanstack/react-router";
import { CalendarDays, MapPin } from "lucide-react";
import { DISCIPLINES, PHOTOS, type Discipline } from "@/config/site";
import { PageHero } from "./PageHero";
import { Reveal } from "./Reveal";
import { PhotoGrid } from "./PhotoGrid";
import { EnrollForm, DISCIPLINAS } from "./forms";
import { btnPrimary, container, eyebrow } from "./ui";

export function DisciplinePage({ slug }: { slug: Discipline["slug"] }) {
  const d = DISCIPLINES.find((x) => x.slug === slug);
  if (!d) return null;
  const photos = PHOTOS.filter((p) => d.rama.includes(p.rama));
  const formDisc = DISCIPLINAS[DISCIPLINES.indexOf(d)] ?? "Fútbol";
  return (
    <>
      <PageHero img={d.img} kicker={d.isNew ? "Nuevo · Temporada 2027" : "Temporada 2027"} title={d.name}>
        <p className="mt-5 max-w-xl text-lg text-mist">{d.tagline}</p>
        <a href="#inscripcion" className={`${btnPrimary} mt-8`}>Agenda tu clase gratis</a>
      </PageHero>

      <section className={`${container} grid gap-10 py-20 md:grid-cols-2`}>
        <Reveal>
          <p className={eyebrow}>El programa</p>
          <h2 className="mt-3 text-5xl sm:text-6xl">{d.desc}</h2>
        </Reveal>
        <Reveal delay={100}>
          <p className="text-lg text-mist">{d.long}</p>
          <div className="mt-6 space-y-3 text-mist">
            <p className="flex gap-3"><CalendarDays className="size-5 text-orange-light" />{d.days}</p>
            <p className="flex gap-3"><MapPin className="size-5 text-orange-light" />{d.place}</p>
          </div>
        </Reveal>
      </section>

      <section className="bg-navy py-20">
        <div className={container}>
          <h2 className="text-5xl sm:text-6xl">Categorías y niveles</h2>
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {d.levels.map((l, i) => (
              <Reveal key={l.name} delay={i * 80} className="rounded-[20px] border-t-4 border-orange bg-deep p-6">
                <h3 className="text-3xl">{l.name}</h3>
                <p className="mt-2 text-sm text-mist">{l.detail}</p>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section className={`${container} py-20`}>
        <h2 className="text-5xl sm:text-6xl">Horarios</h2>
        <div className="mt-8 overflow-x-auto rounded-[20px] bg-navy">
          <table className="w-full min-w-[480px] text-left">
            <thead className="bg-orange text-deep">
              <tr><th className="p-4 text-xs font-bold uppercase tracking-wider">Grupo</th><th className="p-4 text-xs font-bold uppercase tracking-wider">Días</th><th className="p-4 text-xs font-bold uppercase tracking-wider">Horario</th></tr>
            </thead>
            <tbody>
              {d.schedule.map((s) => (
                <tr key={s.group} className="border-t border-border"><td className="p-4 font-semibold">{s.group}</td><td className="p-4 text-mist">{s.day}</td><td className="p-4 text-mist">{s.time}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className={`${container} pb-20`}>
        <h2 className="text-5xl sm:text-6xl">Entrenadores</h2>
        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {d.coaches.map((c, i) => (
            <Reveal key={i} delay={i * 80} className="group overflow-hidden rounded-[20px] bg-navy">
              <div className="aspect-[4/3] overflow-hidden"><img src={c.img} alt={c.name} loading="lazy" className="size-full object-cover transition-transform duration-500 group-hover:scale-105" /></div>
              <div className="p-5"><h3 className="text-2xl">{c.name}</h3><p className="text-sm text-orange-light">{c.role}</p></div>
            </Reveal>
          ))}
        </div>
      </section>

      <section className={`${container} pb-20`}>
        <div className="mb-8 flex items-end justify-between gap-4">
          <h2 className="text-5xl sm:text-6xl">Galería</h2>
          <Link to="/galeria" className="text-sm font-bold uppercase text-orange-light hover:underline">Ver todo →</Link>
        </div>
        <PhotoGrid photos={photos} bento={false} />
      </section>

      <section id="inscripcion" className="scroll-mt-32 bg-navy/40 py-20">
        <div className={`${container} max-w-4xl`}>
          <p className={eyebrow}>Clase de prueba gratis</p>
          <h2 className="mt-3 mb-8 text-5xl sm:text-6xl">Inscríbete en {d.short}</h2>
          <EnrollForm defaultDisciplina={formDisc} />
        </div>
      </section>
    </>
  );
}
