import { createFileRoute } from '@tanstack/react-router';
import { EnrollForm } from '@/components/site/forms';
import { container, eyebrow } from '@/components/site/ui';
import { seo } from '@/lib/seo';
export const Route = createFileRoute('/inscripcion')({component:Page,head:()=>seo('Inscripción y clase gratis | Gedeones','Inscríbete en Fútbol, Básquet Femenino o Gedeones Fit. Agenda una clase de prueba gratis para tu familia.')});
function Page(){return <section className={`${container} max-w-4xl pt-44 pb-20`}><p className={eyebrow}>Temporada 2027 · Inscripciones abiertas</p><h1 className="mt-4 text-6xl sm:text-7xl">Tu próximo equipo<br/><span className="text-orange-light">está aquí.</span></h1><p className="mt-5 mb-10 text-mist">Agenda tu clase de prueba gratis. Nos vemos en la cancha.</p><EnrollForm/></section>}
