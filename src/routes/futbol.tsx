import { createFileRoute } from '@tanstack/react-router';
import { DisciplinePage } from '@/components/site/DisciplinePage';
import { seo } from '@/lib/seo';
export const Route = createFileRoute('/futbol')({ component: Page, head:()=>seo('Fútbol formativo | Club Deportivo Gedeones','Categorías, entrenadores, horarios e inscripción de Fútbol formativo en Gedeones. Clase de prueba gratis.') });
function Page() { return <DisciplinePage slug="futbol"/> }
