import { createFileRoute } from '@tanstack/react-router';
import { DisciplinePage } from '@/components/site/DisciplinePage';
import { seo } from '@/lib/seo';
export const Route = createFileRoute('/fit')({ component: Page, head:()=>seo('Gedeones Fit | Club Deportivo Gedeones','Categorías, entrenadores, horarios e inscripción de Gedeones Fit en Gedeones. Clase de prueba gratis.') });
function Page() { return <DisciplinePage slug="fit"/> }
