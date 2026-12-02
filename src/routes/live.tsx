import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Instagram, Youtube } from "lucide-react";
import { Button } from "@/components/ui/button";
import { TikTokIcon } from "@/components/site/icons";
import {
  HeroVideoCard,
  HeroVideoSkeleton,
  VideoGridCard,
  VideoGridSkeleton,
  VideoPlayerDialog,
} from "@/components/site/Video";
import { LIVE_CONFIG } from "@/config/live.config";
import { CONTACT } from "@/config/site";
import { useLiveVideos } from "@/hooks/use-live-videos";
import {
  LIVE_FILTER_OPTIONS,
  type LiveFeedVideo,
  type LiveFilter,
} from "@/lib/youtube-feed-parser";
import { btnPrimary, container, eyebrow } from "@/components/site/ui";
import { seo } from "@/lib/seo";

const VALID_FILTERS = new Set<LiveFilter>(["todos", "futbol", "basquet"]);

type LiveSearch = {
  v?: string;
  categoria?: LiveFilter;
};

export const Route = createFileRoute("/live")({
  validateSearch: (search: Record<string, unknown>): LiveSearch => {
    const out: LiveSearch = {};
    if (typeof search["v"] === "string" && search["v"].trim().length > 0) {
      out.v = search["v"].trim();
    }
    if (
      typeof search["categoria"] === "string" &&
      VALID_FILTERS.has(search["categoria"] as LiveFilter)
    ) {
      out.categoria = search["categoria"] as LiveFilter;
    }
    return out;
  },
  component: LivePage,
  head: () =>
    seo(
      "Gedeones LIVE | Partidos y transmisiones",
      "Todos los partidos de Club Deportivo Gedeones aquí, actualizados automáticamente desde nuestro canal oficial, sin salir del sitio.",
    ),
});

function LivePage() {
  const { v, categoria = "todos" } = Route.useSearch();
  const navigate = Route.useNavigate();
  const { featured, rest, all, isLoading } = useLiveVideos();
  const [visibleCount, setVisibleCount] = useState<number>(LIVE_CONFIG.gridInitialCount);

  const countsByCategory = useMemo(() => {
    const counts: Record<LiveFilter, number> = {
      todos: rest.length,
      futbol: 0,
      basquet: 0,
    };
    for (const item of rest) {
      if (item.category === "futbol") counts.futbol += 1;
      if (item.category === "basquet") counts.basquet += 1;
    }
    return counts;
  }, [rest]);

  const activeFilter: LiveFilter =
    categoria !== "todos" && countsByCategory[categoria] === 0 ? "todos" : categoria;

  const filteredRest = useMemo(() => {
    if (activeFilter === "todos") return rest;
    return rest.filter((item) => item.category === activeFilter);
  }, [rest, activeFilter]);

  const visibleVideos = filteredRest.slice(0, visibleCount);
  const hasMore = visibleCount < filteredRest.length;

  const activeVideo: LiveFeedVideo | null = useMemo(() => {
    if (!v) return null;
    return all.find((item) => item.id === v) ?? null;
  }, [all, v]);

  const openVideo = (video: LiveFeedVideo) => {
    navigate({
      search: (prev) => ({ ...prev, v: video.id }),
      replace: true,
    });
  };

  const closeVideo = () => {
    navigate({
      search: (prev) => {
        const next: LiveSearch = {};
        if (prev.categoria) next.categoria = prev.categoria;
        return next;
      },
      replace: true,
    });
  };

  const selectFilter = (nextFilter: LiveFilter) => {
    setVisibleCount(LIVE_CONFIG.gridInitialCount);
    navigate({
      search: (prev) => {
        const next: LiveSearch = {};
        if (prev.v) next.v = prev.v;
        if (nextFilter !== "todos") next.categoria = nextFilter;
        return next;
      },
      replace: true,
    });
  };

  return (
    <div className="pt-36 pb-20 md:pt-44 md:pb-24">
      <section className={`${container} pb-12 md:pb-16`}>
        <p className={eyebrow}>La emoción no termina en la cancha</p>
        <h1 className="mt-3 flex flex-wrap items-center gap-4 text-6xl sm:text-8xl">
          Gedeones LIVE
          <span className="live-dot size-3 rounded-full bg-live" aria-hidden />
        </h1>
        <div className="mt-5 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <p className="max-w-2xl text-base leading-relaxed text-mist sm:text-lg">
            Todos los partidos de Gedeones, aquí, sin salir del sitio.
          </p>
          <div className="flex flex-wrap items-center gap-3 text-xs font-semibold uppercase tracking-wider text-mist">
            <span className="rounded-full border border-border bg-navy px-3 py-1.5 text-foreground">
              {all.length} {all.length === 1 ? "video" : "videos"}
            </span>
            <span className="inline-flex items-center gap-2 rounded-full border border-border bg-navy/60 px-3 py-1.5">
              <span className="size-1.5 rounded-full bg-orange-light" aria-hidden />
              Actualizado automáticamente
            </span>
          </div>
        </div>

        <div className="mt-10 md:mt-12">
          {isLoading ? (
            <HeroVideoSkeleton />
          ) : featured ? (
            <HeroVideoCard video={featured} onSelect={openVideo} size="portal" />
          ) : (
            <div className="rounded-[20px] border border-border bg-navy px-6 py-16 text-center">
              <p className="font-display text-3xl font-black uppercase text-foreground sm:text-4xl">
                Muy pronto verás aquí los partidos de Gedeones
              </p>
              <p className="mt-3 text-sm text-mist">
                Apenas publiquemos un nuevo encuentro, aparecerá automáticamente en este portal.
              </p>
            </div>
          )}
        </div>
      </section>

      {(isLoading || rest.length > 0) && (
        <section className={`${container} py-16 md:py-24`}>
          <div className="border-t border-border pt-12 md:pt-16">
            <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
              <div>
                <p className={eyebrow}>Archivo del club</p>
                <h2 className="mt-2 text-4xl sm:text-6xl">Más partidos</h2>
              </div>

              <div className="flex flex-wrap gap-2" role="group" aria-label="Filtrar partidos">
                {LIVE_FILTER_OPTIONS.map((option) => {
                  const isDisabled =
                    option.value !== "todos" && countsByCategory[option.value] === 0;
                  const isActive = option.value === activeFilter;
                  return (
                    <Button
                      key={option.value}
                      type="button"
                      variant={isActive ? "default" : "outline"}
                      disabled={isDisabled}
                      aria-pressed={isActive}
                      onClick={() => selectFilter(option.value)}
                    >
                      {option.label}
                    </Button>
                  );
                })}
              </div>
            </div>

            <div className="mt-10 md:mt-14">
              {isLoading ? (
                <VideoGridSkeleton count={LIVE_CONFIG.gridInitialCount} />
              ) : (
                <div
                  key={activeFilter}
                  className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 md:gap-8"
                >
                  {visibleVideos.map((video, index) => (
                    <VideoGridCard
                      key={video.id}
                      video={video}
                      index={index}
                      onSelect={openVideo}
                    />
                  ))}
                </div>
              )}

              {!isLoading && hasMore && (
                <div className="mt-12 text-center">
                  <Button
                    type="button"
                    variant="outline"
                    size="lg"
                    onClick={() => setVisibleCount((count) => count + LIVE_CONFIG.gridStep)}
                  >
                    Ver más partidos
                  </Button>
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      <section className={`${container} pt-6 md:pt-8`}>
        <div className="flex flex-col gap-6 rounded-[20px] border border-border bg-navy p-8 sm:p-12 md:flex-row md:items-center md:justify-between">
          <div>
            <p className={eyebrow}>Comunidad Gedeones</p>
            <h2 className="mt-2 text-4xl sm:text-5xl">Sigue a Gedeones</h2>
            <p className="mt-3 max-w-xl text-sm leading-relaxed text-mist sm:text-base">
              Activa las notificaciones en nuestro canal oficial y acompaña a nuestras series en
              cada fecha.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <a
              href={LIVE_CONFIG.channelUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={btnPrimary}
            >
              <Youtube className="size-4" />
              Suscríbete al canal
            </a>
            <a
              href={CONTACT.instagramUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Instagram de Academia Gedeones"
              className="grid size-11 place-items-center rounded-full border border-border text-mist transition-colors hover:border-orange hover:text-orange-light focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring"
            >
              <Instagram className="size-5" />
            </a>
            <a
              href={CONTACT.tiktokUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="TikTok de Academia Gedeones"
              className="grid size-11 place-items-center rounded-full border border-border text-mist transition-colors hover:border-orange hover:text-orange-light focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring"
            >
              <TikTokIcon />
            </a>
          </div>
        </div>
      </section>

      <VideoPlayerDialog
        video={activeVideo}
        videos={all}
        open={Boolean(activeVideo)}
        onOpenChange={(open) => {
          if (!open) closeVideo();
        }}
        onSelectVideo={openVideo}
      />
    </div>
  );
}
