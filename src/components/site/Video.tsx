import { Button } from "@/components/ui/button";
import { useState } from "react";
import { Play } from "lucide-react";
import { CONTACT, type VIDEOS } from "@/config/site";

type V = (typeof VIDEOS)[number];

/** Muestra la miniatura y carga YouTube solo al hacer clic (más rápido). */
export function VideoPlayer({ video }: { video: V }) {
  const [play, setPlay] = useState(false);
  if (play && video.youtubeId)
    return (
      <iframe
        className="aspect-video w-full rounded-[20px]"
        src={`https://www.youtube-nocookie.com/embed/${video.youtubeId}?autoplay=1`}
        title={video.title}
        allow="accelerometer; autoplay; encrypted-media; picture-in-picture"
        allowFullScreen
      />
    );
  const inner = (
    <>
      <img src={video.thumb} alt="" loading="lazy" className="size-full object-cover transition-transform duration-500 group-hover:scale-105" />
      <span className="absolute inset-0 bg-photo-fade" />
      <span className="absolute left-1/2 top-1/2 grid size-20 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-orange text-deep transition-transform group-hover:scale-110"><Play className="size-8 fill-current" /></span>
      <span className="absolute bottom-5 left-5 right-5">
        <span className="inline-flex items-center gap-2 rounded-full bg-live px-3 py-1 text-[11px] font-bold uppercase text-foreground"><span className="size-1.5 rounded-full bg-foreground" />{video.rama}</span>
        <span className="mt-2 block font-display text-2xl font-black uppercase leading-none sm:text-4xl">{video.title}</span>
      </span>
    </>
  );
  const cls = "group relative block aspect-video w-full overflow-hidden rounded-[20px] text-left";
  return video.youtubeId ? (
    <Button variant="unstyled" size="unstyled" className={cls} onClick={() => setPlay(true)} aria-label={`Reproducir: ${video.title}`}>{inner}</Button>
  ) : (
    <a className={cls} href={CONTACT.youtubeUrl} target="_blank" rel="noreferrer" aria-label={`Ver en YouTube: ${video.title}`}>{inner}</a>
  );
}

export function VideoItem({ video }: { video: V }) {
  const href = video.youtubeId ? `https://www.youtube.com/watch?v=${video.youtubeId}` : CONTACT.youtubeUrl;
  return (
    <a href={href} target="_blank" rel="noreferrer" className="group grid grid-cols-[minmax(0,140px)_minmax(0,1fr)] gap-4 rounded-[20px] bg-navy p-3 hover:bg-navy/70">
      <span className="relative aspect-video overflow-hidden rounded-xl">
        <img src={video.thumb} alt="" loading="lazy" className="size-full object-cover transition-transform duration-500 group-hover:scale-105" />
        <Play className="absolute left-1/2 top-1/2 size-6 -translate-x-1/2 -translate-y-1/2 fill-foreground" />
      </span>
      <span className="min-w-0 self-center">
        <span className="text-[11px] font-bold uppercase tracking-wider text-orange-light">{video.rama}</span>
        <span className="mt-1 block font-display text-xl font-black uppercase leading-none">{video.title}</span>
        <span className="mt-1 block text-xs text-mist">{video.date}</span>
      </span>
    </a>
  );
}
