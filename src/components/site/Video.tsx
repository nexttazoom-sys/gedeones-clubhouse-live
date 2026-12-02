import { useState } from "react";
import { Play, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { CONTACT, type LiveVideo } from "@/config/site";

function useVideoThumb(video: LiveVideo) {
  const [failedId, setFailedId] = useState<string | null>(null);
  const useFallback = Boolean(video.youtubeId && failedId === video.youtubeId);
  const src = video.youtubeId
    ? useFallback
      ? `https://img.youtube.com/vi/${video.youtubeId}/hqdefault.jpg`
      : `https://img.youtube.com/vi/${video.youtubeId}/maxresdefault.jpg`
    : video.thumb;
  const handleError = () => {
    if (video.youtubeId && failedId !== video.youtubeId) {
      setFailedId(video.youtubeId);
    }
  };
  return { src, handleError };
}

export type VideoPlayerDialogProps = {
  youtubeId: string | null;
  title: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

/** Modal reutilizable para reproducir partidos de Gedeones LIVE dentro del sitio. */
export function VideoPlayerDialog({
  youtubeId,
  title,
  open,
  onOpenChange,
}: VideoPlayerDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[calc(100%-2rem)] max-w-[960px] gap-4 rounded-[20px] border-border bg-ink p-4 sm:p-6 [&>button]:hidden">
        <div className="flex items-start justify-between gap-4">
          <DialogTitle className="font-display text-2xl font-black uppercase leading-tight text-foreground sm:text-3xl">
            {title}
          </DialogTitle>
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
          Reproductor incrustado de Gedeones LIVE
        </DialogDescription>
        <div className="aspect-video w-full overflow-hidden rounded-2xl bg-deep">
          {open && youtubeId && (
            <iframe
              className="size-full border-0"
              src={`https://www.youtube-nocookie.com/embed/${youtubeId}?autoplay=1&rel=0&modestbranding=1&playsinline=1`}
              title={title}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
              allowFullScreen
              referrerPolicy="strict-origin-when-cross-origin"
            />
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** Tarjeta destacada de Gedeones LIVE: reproduce en modal si tiene `youtubeId`, o abre el canal si aún no tiene video. */
export function VideoPlayer({
  video,
  onSelect,
}: {
  video: LiveVideo;
  onSelect?: (video: LiveVideo) => void;
}) {
  const { src, handleError } = useVideoThumb(video);
  const inner = (
    <>
      <img
        src={src}
        alt={`Miniatura del video: ${video.title}`}
        loading="lazy"
        onError={handleError}
        className="size-full object-cover transition-transform duration-500 group-hover:scale-105"
      />
      <span className="absolute inset-0 bg-photo-fade" />
      {video.youtubeId && (
        <span
          aria-hidden="true"
          className="absolute left-1/2 top-1/2 grid size-16 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-deep/70 text-foreground ring-1 ring-foreground/25 backdrop-blur-xs transition-transform duration-500 group-hover:scale-110 sm:size-20"
        >
          <Play className="size-7 translate-x-0.5 fill-current sm:size-8" />
        </span>
      )}
      <span className="absolute bottom-5 left-5 right-5">
        <span className="inline-flex items-center gap-2 rounded-full bg-live px-3 py-1 text-[11px] font-bold uppercase text-foreground">
          <span className="size-1.5 rounded-full bg-foreground" />
          {video.rama}
        </span>
        <span className="mt-2 block font-display text-2xl font-black uppercase leading-none sm:text-4xl">
          {video.title}
        </span>
      </span>
    </>
  );

  const cls =
    "group relative block aspect-video w-full overflow-hidden rounded-[20px] text-left focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring";

  if (video.youtubeId) {
    return (
      <button
        type="button"
        onClick={() => onSelect?.(video)}
        className={`${cls} cursor-pointer`}
        aria-label={`Reproducir video: ${video.title}`}
      >
        {inner}
      </button>
    );
  }

  return (
    <a
      className={cls}
      href={CONTACT.youtubeUrl}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`Ver en YouTube: ${video.title}`}
    >
      {inner}
    </a>
  );
}

export function VideoItem({
  video,
  onSelect,
}: {
  video: LiveVideo;
  onSelect?: (video: LiveVideo) => void;
}) {
  const { src, handleError } = useVideoThumb(video);
  const inner = (
    <>
      <span className="relative aspect-video overflow-hidden rounded-xl">
        <img
          src={src}
          alt={`Miniatura del video: ${video.title}`}
          loading="lazy"
          onError={handleError}
          className="size-full object-cover transition-transform duration-500 group-hover:scale-105"
        />
        {video.youtubeId && (
          <span
            aria-hidden="true"
            className="absolute left-1/2 top-1/2 grid size-9 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-deep/70 text-foreground ring-1 ring-foreground/25 backdrop-blur-xs transition-transform duration-500 group-hover:scale-110"
          >
            <Play className="size-4 translate-x-0.5 fill-current" />
          </span>
        )}
      </span>
      <span className="min-w-0 self-center">
        <span className="text-[11px] font-bold uppercase tracking-wider text-orange-light">
          {video.rama}
        </span>
        <span className="mt-1 block font-display text-xl font-black uppercase leading-none">
          {video.title}
        </span>
        <span className="mt-1 block text-xs text-mist">{video.date}</span>
      </span>
    </>
  );

  const cls =
    "group grid w-full grid-cols-[minmax(0,140px)_minmax(0,1fr)] gap-4 rounded-[20px] bg-navy p-3 text-left transition-colors hover:bg-navy/70 focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring";

  if (video.youtubeId) {
    return (
      <button
        type="button"
        onClick={() => onSelect?.(video)}
        className={`${cls} cursor-pointer`}
        aria-label={`Reproducir video: ${video.title}`}
      >
        {inner}
      </button>
    );
  }

  return (
    <a href={CONTACT.youtubeUrl} target="_blank" rel="noopener noreferrer" className={cls}>
      {inner}
    </a>
  );
}
