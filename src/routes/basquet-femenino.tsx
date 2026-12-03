import { createFileRoute } from '@tanstack/react-router';
import { DisciplinePage } from '@/components/site/DisciplinePage';
import { seo } from '@/lib/seo';

// Pon en true cuando estén listos los nombres de entrenadores / las fotos reales.
const SHOW_COACHES_SECTION = false;
const SHOW_GALLERY_SECTION = false;

export const Route = createFileRoute('/basquet-femenino')({ component: Page, head:()=>seo('Básquet Femenino | Club Deportivo Gedeones','Categorías, entrenadores, horarios e inscripción de Básquet Femenino en Gedeones. Clase de prueba gratis.') });
function Page() {
  return (
    <DisciplinePage
      slug="basquet-femenino"
      showCoaches={SHOW_COACHES_SECTION}
      showGallery={SHOW_GALLERY_SECTION}
    />
  );
}
