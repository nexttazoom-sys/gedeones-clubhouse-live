import { useState } from "react";
import { Play } from "lucide-react";
import { CONTACT, type LiveVideo } from "@/config/site";

function getVideoHref(video: LiveVideo) {
  if (video.videoUrl) return video.videoUrl;
  if (video.youtubeId) return `https://www.youtube.com/watch?v=${video.youtubeId}`;
  return CONTACT.youtubeUrl;
}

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

/** Tarjeta destacada de Gedeones LIVE: abre el video en YouTube o el canal del club. */
export function VideoPlayer({ video }: { video: LiveVideo }) {
  const { src, handleError } = useVideoThumb(video);
  const href = getVideoHref(video);

  return (
    <a
      className="group relative block aspect-video w-full overflow-hidden rounded-[20px] text-left focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring"
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`Ver en YouTube: ${video.title}`}
    >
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
    </a>
  );
}

export function VideoItem({ video }: { video: LiveVideo }) {
  const { src, handleError } = useVideoThumb(video);
  const href = getVideoHref(video);

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="group grid grid-cols-[minmax(0,140px)_minmax(0,1fr)] gap-4 rounded-[20px] bg-navy p-3 transition-colors hover:bg-navy/70 focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring"
    >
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
    </a>
  );
}
