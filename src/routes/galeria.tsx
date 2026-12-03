import { createFileRoute } from "@tanstack/react-router";
import { GalleryInstagramPortal } from "@/components/site/InstagramPortal";
import { PhotoGrid } from "@/components/site/PhotoGrid";
import { Button } from "@/components/ui/button";
import { PHOTOS } from "@/config/site";
import { container, eyebrow } from "@/components/site/ui";
import { seo } from "@/lib/seo";

type GaleriaSearch = {
  rama?: string;
  momento?: string;
};

const PHOTO_FILTERS = [
  "Todas",
  "Fútbol",
  "Básquet Femenino",
  "Gedeones Fit",
  "Arqueros",
  "Sábado familiar",
];

export const Route = createFileRoute("/galeria")({
  validateSearch: (s: Record<string, unknown>): GaleriaSearch => {
    const out: GaleriaSearch = {};
    if (typeof s["rama"] === "string" && s["rama"].trim()) out.rama = s["rama"].trim();
    if (typeof s["momento"] === "string" && s["momento"].trim()) out.momento = s["momento"].trim();
    return out;
  },
  component: Page,
  head: () =>
    seo(
      "Galería | Gedeones",
      "Reels, carruseles de @academiagedeones y fotos de entrenamientos, partidos y sábados en familia del Club Deportivo Gedeones.",
    ),
});

function Page() {
  const { rama = "Todas", momento } = Route.useSearch();
  const navigate = Route.useNavigate();

  const openMomento = (id: string) => {
    navigate({
      search: (prev) => ({ ...prev, momento: id }),
      replace: true,
    });
  };

  const closeMomento = () => {
    navigate({
      search: (prev) => {
        const next: GaleriaSearch = {};
        if (prev.rama) next.rama = prev.rama;
        return next;
      },
      replace: true,
    });
  };

  const selectRama = (nextRama: string) => {
    navigate({
      search: (prev) => {
        const next: GaleriaSearch = {};
        if (prev.momento) next.momento = prev.momento;
        if (nextRama !== "Todas") next.rama = nextRama;
        return next;
      },
      replace: true,
    });
  };

  return (
    <>
      <GalleryInstagramPortal
        momentoId={momento}
        onOpenMomento={openMomento}
        onCloseMomento={closeMomento}
      />

      <section className={`${container} pb-20 md:pb-24`}>
        <div className="border-t border-border pt-16 md:pt-20">
          <p className={eyebrow}>Archivo fotográfico</p>
          <h2 className="mt-2 text-5xl sm:text-6xl">Fotos del club</h2>
          <div className="my-8 flex flex-wrap gap-2">
            {PHOTO_FILTERS.map((f) => (
              <Button
                key={f}
                variant={f === rama ? "default" : "outline"}
                onClick={() => selectRama(f)}
              >
                {f}
              </Button>
            ))}
          </div>
          <PhotoGrid
            photos={PHOTOS.filter((p) => rama === "Todas" || p.rama === rama)}
            bento={false}
          />
        </div>
      </section>
    </>
  );
}
