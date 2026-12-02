import { useState } from "react";
import { ChevronLeft, ChevronRight, Eye, Flame, Play, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { LIVE_CONFIG } from "@/config/live.config";
import {
  LIVE_CATEGORY_LABELS,
  formatLiveDate,
  formatRelativeLiveDate,
  formatViews,
  isRecentVideo,
  type LiveFeedVideo,
} from "@/lib/youtube-feed-parser";

function useYouTubeThumb(videoId: string) {
  const [failedId, setFailedId] = useState<string | null>(null);
  const useFallback = failedId === videoId;
  const src = useFallback
    ? `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`
    : `https://i.ytimg.com/vi/${videoId}/maxresdefault.jpg`;

  const handleError = () => {
    if (failedId !== videoId) {
      setFailedId(videoId);
    }
  };

  return { src, handleError };
}

function VideoThumbImage({
  video,
  className,
}: {
  video: LiveFeedVideo;
  className?: string;
}) {
  const { src, handleError } = useYouTubeThumb(video.id);
  return (
    <img
      src={src}
      alt={`Miniatura del video: ${video.title}`}
      loading="lazy"
      onError={handleError}
      className={className}
    />
  );
}

/** Tarjeta principal (hero 16:9 destacado, más grande que el resto) con el video más visto del canal. */
export function HeroVideoCard({
  video,
  onSelect,
  size = "home",
}: {
  video: LiveFeedVideo;
  onSelect: (video: LiveFeedVideo) => void;
  size?: "home" | "portal";
}) {
  const isNew = isRecentVideo(video.publishedAt, LIVE_CONFIG.newBadgeDays);
  const fullDate = formatLiveDate(video.publishedAt);
  const viewsLabel = formatViews(video.views);
  const categoryLabel =
    video.category === "general" ? null : LIVE_CATEGORY_LABELS[video.category];

  return (
    <button
      type="button"
      onClick={() => onSelect(video)}
      aria-label={`Reproducir: ${video.title}`}
      className={`group relative block aspect-video w-full cursor-pointer overflow-hidden rounded-[20px] border-2 border-orange/45 bg-navy text-left shadow-2xl transition-colors hover:border-orange focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring ${
        size === "portal" ? "min-h-[260px] sm:min-h-[400px] lg:min-h-[520px]" : "min-h-[240px] sm:min-h-[360px]"
      }`}
    >
      <VideoThumbImage
        video={video}
        className="size-full object-cover transition-transform duration-500 group-hover:scale-105"
      />
      <span className="absolute inset-0 bg-photo-fade" />

      <span className="absolute top-4 left-4 right-4 flex flex-wrap items-center justify-between gap-2 sm:top-6 sm:left-6 sm:right-6">
        <span className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-orange px-3.5 py-1 text-[11px] font-bold uppercase tracking-wider text-deep">
            <Flame className="size-3.5 fill-current" aria-hidden />
            Destacado · Más visto
          </span>
          {isNew && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-live px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-foreground">
              <span className="live-dot size-1.5 rounded-full bg-foreground" aria-hidden />
              Nuevo
            </span>
          )}
          {categoryLabel && (
            <span className="rounded-full border border-border bg-deep/80 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-orange-light backdrop-blur-xs">
              {categoryLabel}
            </span>
          )}
        </span>
        {video.duration && (
          <span className="rounded-full bg-deep/85 px-2.5 py-1 text-[11px] font-semibold tabular-nums text-foreground backdrop-blur-xs">
            {video.duration}
          </span>
        )}
      </span>

      <span
        aria-hidden="true"
        className="live-play-ring absolute left-1/2 top-1/2 grid size-18 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-deep/75 text-foreground ring-1 ring-foreground/30 backdrop-blur-xs transition-transform duration-500 group-hover:scale-110 sm:size-24"
      >
        <Play className="size-8 translate-x-0.5 fill-current sm:size-10" />
      </span>

      <span className="absolute bottom-4 left-4 right-4 sm:bottom-7 sm:left-7 sm:right-7">
        <span className="block font-display text-2xl font-black uppercase leading-[0.98] text-foreground line-clamp-2 sm:text-4xl lg:text-5xl">
          {video.title}
        </span>
        {(viewsLabel || fullDate) && (
          <span className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-medium text-mist sm:text-sm">
            {viewsLabel && (
              <span className="inline-flex items-center gap-1.5 font-semibold text-orange-light">
                <Eye className="size-4" aria-hidden />
                {viewsLabel}
              </span>
            )}
            {fullDate && <span>{fullDate}</span>}
          </span>
        )}
      </span>
    </button>
  );
}

/** Tarjeta de grilla para partidos anteriores en /live. */
export function VideoGridCard({
  video,
  index,
  onSelect,
}: {
  video: LiveFeedVideo;
  index: number;
  onSelect: (video: LiveFeedVideo) => void;
}) {
  const isNew = isRecentVideo(video.publishedAt, LIVE_CONFIG.newBadgeDays);
  const relativeDate = formatRelativeLiveDate(video.publishedAt);
  const viewsLabel = formatViews(video.views);
  const categoryLabel = LIVE_CATEGORY_LABELS[video.category];

  return (
    <button
      type="button"
      onClick={() => onSelect(video)}
      aria-label={`Reproducir: ${video.title}`}
      style={{ animationDelay: `${Math.min(index, 8) * 55}ms` }}
      className="live-card-enter group flex h-full w-full cursor-pointer flex-col overflow-hidden rounded-[20px] border border-border bg-navy text-left transition-all duration-300 hover:-translate-y-1 hover:border-orange/50 hover:shadow-xl focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring"
    >
      <span className="relative block aspect-video w-full overflow-hidden bg-deep">
        <VideoThumbImage
          video={video}
          className="size-full object-cover transition-transform duration-500 group-hover:scale-105"
        />
        <span className="absolute inset-0 bg-photo-fade opacity-65" />
        {isNew && (
          <span className="absolute top-3 left-3 rounded-full bg-orange px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-deep">
            Nuevo
          </span>
        )}
        <span
          aria-hidden="true"
          className="absolute left-1/2 top-1/2 grid size-12 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-deep/75 text-foreground ring-1 ring-foreground/25 backdrop-blur-xs transition-transform duration-500 group-hover:scale-110"
        >
          <Play className="size-5 translate-x-0.5 fill-current" />
        </span>
        {video.duration && (
          <span className="absolute right-3 bottom-3 rounded-full bg-deep/85 px-2.5 py-0.5 text-[11px] font-semibold tabular-nums text-foreground backdrop-blur-xs">
            {video.duration}
          </span>
        )}
      </span>

      <span className="flex flex-1 flex-col p-5">
        <span className="flex flex-wrap items-center justify-between gap-2">
          <span className="rounded-full bg-deep/80 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-orange-light">
            {categoryLabel}
          </span>
          {relativeDate && (
            <span className="text-xs text-mist">{relativeDate}</span>
          )}
        </span>
        <span className="mt-3 block font-display text-xl font-black uppercase leading-tight text-foreground transition-colors group-hover:text-orange-light line-clamp-2 sm:text-2xl">
          {video.title}
        </span>
        {viewsLabel && (
          <span className="mt-auto pt-3 inline-flex items-center gap-1.5 text-xs text-mist">
            <Eye className="size-3.5 text-orange-light" aria-hidden />
            {viewsLabel}
          </span>
        )}
      </span>
    </button>
  );
}

/** Tarjeta compacta para la columna de recientes en la Home (/). */
export function CompactVideoCard({
  video,
  onSelect,
}: {
  video: LiveFeedVideo;
  onSelect: (video: LiveFeedVideo) => void;
}) {
  const isNew = isRecentVideo(video.publishedAt, LIVE_CONFIG.newBadgeDays);
  const relativeDate = formatRelativeLiveDate(video.publishedAt);
  const viewsLabel = formatViews(video.views);
  const categoryLabel = LIVE_CATEGORY_LABELS[video.category];

  return (
    <button
      type="button"
      onClick={() => onSelect(video)}
      aria-label={`Reproducir: ${video.title}`}
      className="group grid w-full cursor-pointer grid-cols-[minmax(0,144px)_minmax(0,1fr)] gap-4 rounded-[20px] border border-border bg-navy p-3 text-left transition-all duration-300 hover:-translate-y-0.5 hover:border-orange/50 hover:bg-navy/80 focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring"
    >
      <span className="relative aspect-video overflow-hidden rounded-xl bg-deep">
        <VideoThumbImage
          video={video}
          className="size-full object-cover transition-transform duration-500 group-hover:scale-105"
        />
        {isNew && (
          <span className="absolute top-1.5 left-1.5 rounded-full bg-orange px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-deep">
            Nuevo
          </span>
        )}
        <span
          aria-hidden="true"
          className="absolute left-1/2 top-1/2 grid size-9 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-deep/75 text-foreground ring-1 ring-foreground/25 backdrop-blur-xs transition-transform duration-500 group-hover:scale-110"
        >
          <Play className="size-4 translate-x-0.5 fill-current" />
        </span>
        {video.duration && (
          <span className="absolute right-1.5 bottom-1.5 rounded bg-deep/85 px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-foreground">
            {video.duration}
          </span>
        )}
      </span>
      <span className="min-w-0 self-center">
        <span className="text-[11px] font-bold uppercase tracking-wider text-orange-light">
          {categoryLabel}
        </span>
        <span className="mt-1 block font-display text-lg font-black uppercase leading-tight text-foreground transition-colors group-hover:text-orange-light line-clamp-2 sm:text-xl">
          {video.title}
        </span>
        {(relativeDate || viewsLabel) && (
          <span className="mt-1 flex flex-wrap items-center gap-x-2 text-xs text-mist">
            {relativeDate && <span>{relativeDate}</span>}
            {relativeDate && viewsLabel && <span aria-hidden>·</span>}
            {viewsLabel && <span>{viewsLabel}</span>}
          </span>
        )}
      </span>
    </button>
  );
}

export function HeroVideoSkeleton() {
  return (
    <div className="aspect-video w-full overflow-hidden rounded-[20px] border border-border bg-navy">
      <Skeleton className="size-full rounded-none bg-deep/60" />
    </div>
  );
}

export function VideoGridSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 md:gap-8">
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="flex flex-col overflow-hidden rounded-[20px] border border-border bg-navy"
        >
          <Skeleton className="aspect-video w-full rounded-none bg-deep/60" />
          <div className="space-y-3 p-5">
            <div className="flex justify-between gap-2">
              <Skeleton className="h-4 w-20 rounded-full bg-deep/60" />
              <Skeleton className="h-4 w-16 rounded-full bg-deep/60" />
            </div>
            <Skeleton className="h-6 w-full bg-deep/60" />
            <Skeleton className="h-6 w-3/4 bg-deep/60" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function CompactVideoSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div className="space-y-4">
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="grid grid-cols-[minmax(0,144px)_minmax(0,1fr)] gap-4 rounded-[20px] border border-border bg-navy p-3"
        >
          <Skeleton className="aspect-video w-full rounded-xl bg-deep/60" />
          <div className="space-y-2 self-center">
            <Skeleton className="h-3 w-16 bg-deep/60" />
            <Skeleton className="h-5 w-full bg-deep/60" />
            <Skeleton className="h-3 w-20 bg-deep/60" />
          </div>
        </div>
      ))}
    </div>
  );
}

export type VideoPlayerDialogProps = {
  video: LiveFeedVideo | null;
  videos?: LiveFeedVideo[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSelectVideo?: (video: LiveFeedVideo) => void;
};

/** Modal reutilizable de Gedeones LIVE con reproducción incrustada y cola de siguientes partidos. */
export function VideoPlayerDialog({
  video,
  videos = [],
  open,
  onOpenChange,
  onSelectVideo,
}: VideoPlayerDialogProps) {
  const currentIndex = video ? videos.findIndex((item) => item.id === video.id) : -1;
  const prevVideo = currentIndex > 0 ? (videos[currentIndex - 1] ?? null) : null;
  const nextVideo =
    currentIndex >= 0 && currentIndex < videos.length - 1
      ? (videos[currentIndex + 1] ?? null)
      : null;

  const upNext: LiveFeedVideo[] = (() => {
    if (!video || videos.length <= 1) return [];
    const ordered =
      currentIndex >= 0
        ? [...videos.slice(currentIndex + 1), ...videos.slice(0, currentIndex)]
        : videos.filter((item) => item.id !== video.id);
    return ordered.slice(0, 4);
  })();

  const fullDate = video ? formatLiveDate(video.publishedAt) : null;
  const categoryLabel =
    video && video.category !== "general" ? LIVE_CATEGORY_LABELS[video.category] : null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92svh] w-[calc(100%-2rem)] max-w-[960px] gap-5 overflow-y-auto rounded-[20px] border-border bg-ink p-4 sm:p-6 [&>button]:hidden">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            {(categoryLabel || fullDate) && (
              <div className="mb-2 flex flex-wrap items-center gap-2 text-xs text-mist">
                {categoryLabel && (
                  <span className="rounded-full bg-deep px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-orange-light">
                    {categoryLabel}
                  </span>
                )}
                {fullDate && <span>{fullDate}</span>}
              </div>
            )}
            <DialogTitle className="font-display text-2xl font-black uppercase leading-tight text-foreground sm:text-3xl">
              {video?.title ?? ""}
            </DialogTitle>
          </div>
          <DialogClose asChild>
            <Button
              variant="unstyled"
              size="unstyled"
              type="button"
              aria-label="Cerrar reproductor"
              className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-full bg-deep text-foreground transition-colors hover:bg-navy focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring"
            >
              <X className="size-5" />
            </Button>
          </DialogClose>
        </div>

        <DialogDescription className="sr-only">
          Reproductor de video incrustado de Gedeones LIVE
        </DialogDescription>

        <div className="aspect-video w-full overflow-hidden rounded-2xl bg-deep">
          {open && video && (
            video.embeddable === false ? (
              <div className="flex size-full flex-col items-center justify-center p-6 text-center">
                <p className="font-display text-2xl font-black uppercase text-foreground">
                  Este video no se puede reproducir aquí
                </p>
                <p className="mt-2 max-w-md text-sm text-mist">
                  El propietario deshabilitó la reproducción incrustada para este partido.
                </p>
              </div>
            ) : (
              <iframe
                key={video.id}
                className="size-full border-0"
                src={`https://www.youtube-nocookie.com/embed/${video.id}?autoplay=1&rel=0&modestbranding=1&playsinline=1`}
                title={video.title}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                allowFullScreen
                referrerPolicy="strict-origin-when-cross-origin"
              />
            )
          )}
        </div>

        {open && video && upNext.length > 0 && onSelectVideo && (
          <div className="border-t border-border pt-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-orange-light">
                Siguientes partidos
              </p>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={!prevVideo}
                  onClick={() => prevVideo && onSelectVideo(prevVideo)}
                  aria-label="Partido anterior"
                >
                  <ChevronLeft className="size-4" />
                  Anterior
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={!nextVideo}
                  onClick={() => nextVideo && onSelectVideo(nextVideo)}
                  aria-label="Siguiente partido"
                >
                  Siguiente
                  <ChevronRight className="size-4" />
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {upNext.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectVideo(item)}
                  aria-label={`Reproducir: ${item.title}`}
                  className="group flex cursor-pointer flex-col overflow-hidden rounded-xl border border-border bg-navy text-left transition-colors hover:border-orange/60 focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring"
                >
                  <span className="relative block aspect-video w-full overflow-hidden bg-deep">
                    <VideoThumbImage
                      video={item}
                      className="size-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                    <span
                      aria-hidden="true"
                      className="absolute left-1/2 top-1/2 grid size-8 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-deep/75 text-foreground transition-transform duration-300 group-hover:scale-110"
                    >
                      <Play className="size-3.5 translate-x-0.5 fill-current" />
                    </span>
                  </span>
                  <span className="p-2.5">
                    <span className="block font-display text-sm font-black uppercase leading-tight text-foreground group-hover:text-orange-light line-clamp-2">
                      {item.title}
                    </span>
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
