import { createFileRoute } from '@tanstack/react-router';
import { DisciplinePage } from '@/components/site/DisciplinePage';
import { seo } from '@/lib/seo';
export const Route = createFileRoute('/basquet-femenino')({ component: Page, head:()=>seo('Básquet Femenino | Club Deportivo Gedeones','Categorías, entrenadores, horarios e inscripción de Básquet Femenino en Gedeones. Clase de prueba gratis.') });
function Page() { return <DisciplinePage slug="basquet-femenino"/> }
