import { createFileRoute } from "@tanstack/react-router";
import { DisciplinePage } from "@/components/site/DisciplinePage";
import { FacebookAlbumsSection } from "@/components/site/FacebookAlbumsSection";
import { PHOTOS } from "@/config/site";
import { isValidNumericAlbumId } from "@/lib/facebook-albums-parser";
import { seo } from "@/lib/seo";

// Pon en true cuando estén listos los nombres de los entrenadores.
const SHOW_COACHES_SECTION = false;

type FutbolSearch = {
  album?: string;
};

const FUTBOL_STATIC_PHOTOS = PHOTOS.filter(
  (p) => p.rama === "Fútbol" || p.rama === "Arqueros",
).map((p) => ({
  img: p.img,
  label: p.label,
}));

export const Route = createFileRoute("/futbol")({
  validateSearch: (s: Record<string, unknown>): FutbolSearch => {
    const raw = s["album"];
    if (isValidNumericAlbumId(raw)) {
      return { album: raw.trim() };
    }
    return {};
  },
  component: Page,
  head: () =>
    seo(
      "Fútbol formativo | Club Deportivo Gedeones",
      "Categorías, entrenadores, horarios e inscripción de Fútbol formativo en Gedeones. Clase de prueba gratis.",
    ),
});

function Page() {
  const { album } = Route.useSearch();
  const navigate = Route.useNavigate();

  const handleSelectAlbum = (albumId: string | undefined) => {
    void navigate({
      search: albumId ? { album: albumId } : {},
      replace: true,
    });
  };

  return (
    <DisciplinePage
      slug="futbol"
      showCoaches={SHOW_COACHES_SECTION}
      gallerySlot={
        <FacebookAlbumsSection
          staticPhotos={FUTBOL_STATIC_PHOTOS}
          selectedAlbumId={album}
          onSelectAlbum={handleSelectAlbum}
        />
      }
    />
  );
}
