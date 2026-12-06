import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { ExternalLink } from "lucide-react";
import { GalleryInstagramPortal } from "@/components/site/InstagramPortal";
import { PhotoGrid } from "@/components/site/PhotoGrid";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { btnPrimary, container, eyebrow } from "@/components/site/ui";
import { FACEBOOK_CONFIG, isValidSociableKitUrl } from "@/config/facebook.config";
import { usePublishedGalleryPhotos } from "@/hooks/use-gallery-photos";
import {
  GALLERY_FILTER_OPTIONS,
  GALLERY_PAGE_SIZE,
  filterGalleryPhotos,
  filterToRamaQuery,
  ramaQueryToFilter,
} from "@/lib/gallery";
import { seo } from "@/lib/seo";
import type { GalleryFilterValue } from "@/types/gallery";

type GaleriaSearch = {
  rama?: string;
  momento?: string;
};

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
  const { rama, momento } = Route.useSearch();
  const navigate = Route.useNavigate();
  const activeFilter = ramaQueryToFilter(rama);
  const [visibleCount, setVisibleCount] = useState(GALLERY_PAGE_SIZE);

  const sociablekitUrl =
    FACEBOOK_CONFIG.provider === "sociablekit" ? FACEBOOK_CONFIG.sociablekitEmbedUrl : "";
  const useSociableKit = Boolean(sociablekitUrl && isValidSociableKitUrl(sociablekitUrl));

  const { data, isLoading, isError, refetch } = usePublishedGalleryPhotos(!useSociableKit);
  const allPhotos = useMemo(() => data?.photos ?? [], [data?.photos]);

  const countsByFilter = useMemo(() => {
    const counts: Record<GalleryFilterValue, number> = {
      todas: allPhotos.length,
      futbol: 0,
      basquet: 0,
      fit: 0,
      arqueros: 0,
      "sabado-familiar": 0,
    };
    for (const photo of allPhotos) {
      if (photo.category !== "general") {
        counts[photo.category] = (counts[photo.category] ?? 0) + 1;
      }
    }
    return counts;
  }, [allPhotos]);

  const effectiveFilter: GalleryFilterValue =
    activeFilter !== "todas" && countsByFilter[activeFilter] === 0 && !isLoading
      ? "todas"
      : activeFilter;

  const filteredPhotos = useMemo(
    () => filterGalleryPhotos(allPhotos, effectiveFilter),
    [allPhotos, effectiveFilter],
  );

  const visiblePhotos = useMemo(
    () =>
      filteredPhotos.slice(0, visibleCount).map((p) => ({
        id: p.id,
        img: p.src,
        label: p.label,
        alt: p.alt,
      })),
    [filteredPhotos, visibleCount],
  );

  const hasMore = visibleCount < filteredPhotos.length;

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

  const selectFilter = (nextFilter: GalleryFilterValue) => {
    setVisibleCount(GALLERY_PAGE_SIZE);
    const nextRama = filterToRamaQuery(nextFilter);
    navigate({
      search: (prev) => {
        const next: GaleriaSearch = {};
        if (prev.momento) next.momento = prev.momento;
        if (nextRama) next.rama = nextRama;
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

          {useSociableKit ? (
            <>
              <div className="mt-8 overflow-hidden rounded-[20px] border border-border bg-navy">
                <iframe
                  src={sociablekitUrl}
                  title="Fotos del Club Deportivo Gedeones en Facebook"
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  className="h-[680px] w-full border-0 sm:h-[820px] lg:h-[900px]"
                />
              </div>
              <div className="mt-8 flex flex-wrap items-center gap-5">
                <a
                  href={FACEBOOK_CONFIG.albumsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={btnPrimary}
                >
                  Ver todos los álbumes en Facebook
                  <ExternalLink className="size-4" aria-hidden />
                </a>
                <a
                  href={FACEBOOK_CONFIG.pageUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-11 items-center gap-2 text-xs font-bold uppercase tracking-wider text-mist transition-colors hover:text-orange-light focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring"
                >
                  Síguenos en Facebook
                  <ExternalLink className="size-3.5" aria-hidden />
                </a>
              </div>
            </>
          ) : (
            <>
              <div
                className="my-8 flex flex-wrap gap-2"
                role="group"
                aria-label="Filtrar fotos por categoría"
              >
                {GALLERY_FILTER_OPTIONS.map((opt) => {
                  const count = countsByFilter[opt.value];
                  const isDisabled = !isLoading && opt.value !== "todas" && count === 0;
                  return (
                    <Button
                      key={opt.value}
                      type="button"
                      variant={opt.value === effectiveFilter ? "default" : "outline"}
                      disabled={isDisabled}
                      onClick={() => selectFilter(opt.value)}
                    >
                      {opt.label}
                    </Button>
                  );
                })}
              </div>

              {isLoading ? (
                <div
                  className="grid grid-cols-2 gap-3 auto-rows-[180px] md:grid-cols-4 md:auto-rows-[240px]"
                  aria-label="Cargando fotos del club"
                >
                  {Array.from({ length: 8 }).map((_, i) => (
                    <Skeleton key={i} className="size-full rounded-[20px] bg-navy" />
                  ))}
                </div>
              ) : isError ? (
                <div className="rounded-[20px] border border-border bg-navy p-8 text-center">
                  <p className="text-base font-semibold text-foreground">
                    No pudimos cargar las fotos del club en este momento.
                  </p>
                  <p className="mt-1 text-sm text-mist">
                    Revisa tu conexión e inténtalo nuevamente.
                  </p>
                  <Button
                    type="button"
                    variant="outline"
                    className="mt-5"
                    onClick={() => void refetch()}
                  >
                    Reintentar
                  </Button>
                </div>
              ) : filteredPhotos.length === 0 ? (
                <div className="rounded-[20px] border border-border bg-navy p-10 text-center">
                  <p className="text-lg font-semibold text-foreground">
                    Aún no hay fotos publicadas en esta categoría.
                  </p>
                  <p className="mt-2 text-sm text-mist">
                    Pronto subiremos nuevos momentos de nuestros entrenamientos y partidos.
                  </p>
                </div>
              ) : (
                <>
                  <PhotoGrid photos={visiblePhotos} bento={false} />
                  {hasMore && (
                    <div className="mt-10 flex justify-center">
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => setVisibleCount((c) => c + GALLERY_PAGE_SIZE)}
                      >
                        Ver más fotos ({filteredPhotos.length - visibleCount} restantes)
                      </Button>
                    </div>
                  )}
                </>
              )}
            </>
          )}
        </div>
      </section>
    </>
  );
}
