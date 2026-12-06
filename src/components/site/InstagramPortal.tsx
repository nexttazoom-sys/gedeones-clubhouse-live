import { useEffect, useMemo, useRef, useState, type TouchEvent } from "react";
import { Link } from "@tanstack/react-router";
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Clapperboard,
  ExternalLink,
  Instagram,
  Layers,
  Play,
  Volume2,
  VolumeX,
  X,
  Youtube,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { Reveal } from "@/components/site/Reveal";
import { TikTokIcon, WhatsAppIcon } from "@/components/site/icons";
import { btnOutline, btnPrimary, container, eyebrow } from "@/components/site/ui";
import { PHOTOS } from "@/config/site";
import { SOCIAL_CONFIG } from "@/config/social.config";
import { useInstagramFeed } from "@/hooks/use-instagram-feed";
import { usePinnedItem } from "@/hooks/use-pinned-item";
import { getInstagramFreshMedia } from "@/lib/instagram-feed.functions";
import {
  INSTAGRAM_FILTER_OPTIONS,
  buildInstagramEmbedUrl,
  buildPostAlt,
  buildPostAriaLabel,
  formatRelativePostDate,
  isRecentPost,
  tokenizeCaption,
  type InstagramPortalFilter,
} from "@/lib/instagram-feed-parser";
import type {
  InstagramFreshMediaResponse,
  InstagramPost,
  InstagramProfile,
} from "@/types/social";

export type FreshMediaFetcher = (input: {
  id: string;
  force?: boolean;
}) => Promise<InstagramFreshMediaResponse>;

const defaultFreshMediaFetcher: FreshMediaFetcher = ({ id, force }) =>
  getInstagramFreshMedia({ data: { id, force } });

function CaptionText({ caption, className }: { caption: string; className?: string }) {
  const parts = useMemo(() => tokenizeCaption(caption), [caption]);
  if (parts.length === 0) return null;
  return (
    <span className={className}>
      {parts.map((part, i) =>
        part.highlight ? (
          <span key={i} className="font-semibold text-orange-light">
            {part.text}
          </span>
        ) : (
          <span key={i}>{part.text}</span>
        ),
      )}
    </span>
  );
}

export function InstagramProfileChip({ profile }: { profile: InstagramProfile | null }) {
  const [avatarBroken, setAvatarBroken] = useState(false);
  const handle = profile?.username ?? SOCIAL_CONFIG.instagramHandle;

  return (
    <a
      href={SOCIAL_CONFIG.instagramUrl}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex min-h-11 items-center gap-3 rounded-full border border-border bg-navy px-4 py-2 text-xs transition-colors hover:border-orange focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring"
    >
      {profile?.profilePictureUrl && !avatarBroken ? (
        <img
          src={profile.profilePictureUrl}
          alt={`Avatar de @${handle}`}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setAvatarBroken(true)}
          className="size-7 rounded-full object-cover ring-1 ring-orange/50"
        />
      ) : (
        <span className="grid size-7 place-items-center rounded-full bg-deep text-orange-light">
          <Instagram className="size-4" aria-hidden />
        </span>
      )}
      <span className="font-bold text-foreground">@{handle}</span>
    </a>
  );
}

export function InstagramPostCard({
  post,
  index,
  featured = false,
  className = "",
  onSelect,
}: {
  post: InstagramPost;
  index: number;
  featured?: boolean;
  className?: string;
  onSelect: (post: InstagramPost) => void;
}) {
  const [hidden, setHidden] = useState(false);
  if (hidden) return null;

  const isNew = isRecentPost(post.timestamp, SOCIAL_CONFIG.newBadgeDays);
  const relativeDate = formatRelativePostDate(post.timestamp);
  const slideCount = post.slides?.length ?? 0;

  return (
    <button
      type="button"
      onClick={() => onSelect(post)}
      aria-label={buildPostAriaLabel(post)}
      style={{ animationDelay: `${Math.min(index, 8) * 50}ms` }}
      className={`live-card-enter group relative block aspect-[4/5] w-full cursor-pointer overflow-hidden rounded-[20px] border border-border bg-navy text-left transition-all duration-300 hover:border-orange/60 focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring ${
        featured ? "lg:aspect-auto lg:h-full" : ""
      } ${className}`}
    >
      <img
        src={post.thumbnail}
        alt={buildPostAlt(post)}
        loading="lazy"
        referrerPolicy="no-referrer"
        onError={() => setHidden(true)}
        className="size-full object-cover transition-transform duration-500 group-hover:scale-105"
      />

      <span className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2">
        <span>
          {isNew && (
            <span className="rounded-full bg-orange px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-deep">
              Nuevo
            </span>
          )}
        </span>
        {post.kind !== "image" && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-deep/80 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-foreground backdrop-blur-xs">
            {post.kind === "reel" ? (
              <Clapperboard className="size-3.5 text-orange-light" aria-hidden />
            ) : (
              <>
                <Layers className="size-3.5 text-orange-light" aria-hidden />
                {slideCount > 1 && <span>1/{slideCount}</span>}
              </>
            )}
          </span>
        )}
      </span>

      {post.kind === "reel" && (
        <span
          aria-hidden="true"
          className={`absolute left-1/2 top-1/2 grid -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-deep/70 text-foreground ring-1 ring-foreground/25 backdrop-blur-xs transition-transform duration-500 group-hover:scale-110 ${
            featured ? "size-16 sm:size-20" : "size-12"
          }`}
        >
          <Play
            className={`translate-x-0.5 fill-current ${featured ? "size-7 sm:size-8" : "size-5"}`}
          />
        </span>
      )}

      <span className="absolute inset-x-0 bottom-0 bg-photo-fade p-4 pt-12 transition-opacity duration-300 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-visible:opacity-100">
        {post.caption && (
          <span className="block text-xs leading-snug text-foreground line-clamp-2 sm:text-sm sm:line-clamp-3">
            <CaptionText caption={post.caption} />
          </span>
        )}
        {relativeDate && (
          <span className="mt-1.5 block text-[11px] font-medium text-mist">{relativeDate}</span>
        )}
      </span>
    </button>
  );
}

export function InstagramFeaturedCard({
  post,
  onSelect,
}: {
  post: InstagramPost;
  onSelect: (post: InstagramPost) => void;
}) {
  const [imgBroken, setImgBroken] = useState(false);
  const isNew = isRecentPost(post.timestamp, SOCIAL_CONFIG.newBadgeDays);
  const relativeDate = formatRelativePostDate(post.timestamp);
  const slideCount = post.slides?.length ?? 0;
  const kindLabel =
    post.kind === "reel" ? "Reel" : post.kind === "carousel" ? "Carrusel" : "Publicación";

  return (
    <article className="grid overflow-hidden rounded-[20px] border border-border bg-navy md:grid-cols-[minmax(0,380px)_minmax(0,1fr)] lg:grid-cols-[minmax(0,440px)_minmax(0,1fr)]">
      <button
        type="button"
        onClick={() => onSelect(post)}
        aria-label={buildPostAriaLabel(post)}
        className="group relative block aspect-[4/5] w-full cursor-pointer overflow-hidden bg-deep text-left focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring"
      >
        {!imgBroken ? (
          <img
            src={post.thumbnail}
            alt={buildPostAlt(post)}
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={() => setImgBroken(true)}
            className="size-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
        ) : (
          <span className="flex size-full items-center justify-center text-mist">
            <Instagram className="size-12 text-orange-light" aria-hidden />
          </span>
        )}
        <span className="absolute inset-0 bg-photo-fade opacity-50" />
        {post.kind === "reel" && (
          <span
            aria-hidden="true"
            className="live-play-ring absolute left-1/2 top-1/2 grid size-20 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-deep/75 text-foreground ring-1 ring-foreground/30 backdrop-blur-xs transition-transform duration-500 group-hover:scale-110"
          >
            <Play className="size-9 translate-x-0.5 fill-current" />
          </span>
        )}
        {post.kind === "carousel" && slideCount > 1 && (
          <span className="absolute top-4 right-4 inline-flex items-center gap-1.5 rounded-full bg-deep/85 px-3 py-1 text-xs font-bold text-foreground backdrop-blur-xs">
            <Layers className="size-4 text-orange-light" aria-hidden />
            1/{slideCount}
          </span>
        )}
      </button>

      <div className="flex flex-col justify-between gap-6 p-6 sm:p-10">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-orange px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-deep">
              Última publicación
            </span>
            {isNew && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-live px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-foreground">
                <span className="live-dot size-1.5 rounded-full bg-foreground" aria-hidden />
                Nuevo
              </span>
            )}
            <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-deep px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-orange-light">
              {post.kind === "reel" ? (
                <Clapperboard className="size-3.5" aria-hidden />
              ) : (
                <Layers className="size-3.5" aria-hidden />
              )}
              {kindLabel}
            </span>
          </div>

          {relativeDate && (
            <p className="mt-4 text-xs font-semibold uppercase tracking-wider text-mist">
              {relativeDate}
            </p>
          )}

          <p className="mt-4 text-base leading-relaxed text-foreground line-clamp-6 sm:text-lg">
            {post.caption ? (
              <CaptionText caption={post.caption} />
            ) : (
              "Revive el último momento compartido por Academia Gedeones en Instagram."
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-2">
          <Button
            type="button"
            variant="default"
            size="lg"
            onClick={() => onSelect(post)}
            className="gap-2"
          >
            {post.kind === "reel" ? (
              <Play className="size-4 fill-current" aria-hidden />
            ) : (
              <Layers className="size-4" aria-hidden />
            )}
            Ver aquí
          </Button>
          <a
            href={SOCIAL_CONFIG.instagramUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={btnOutline}
          >
            <Instagram className="size-4" aria-hidden />
            Síguenos en Instagram
          </a>
        </div>
      </div>
    </article>
  );
}

type ReelPlaybackStage = "loading" | "video" | "embed" | "fallback";

const VIDEO_REFERRER_ATTR = { referrerPolicy: "no-referrer" } as Record<string, string>;

function ReelPlayer({
  post,
  fetchFreshMedia = defaultFreshMediaFetcher,
}: {
  post: InstagramPost;
  fetchFreshMedia?: FreshMediaFetcher | undefined;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const retriedRef = useRef(false);
  const [muted, setMuted] = useState(false);
  const [videoUrl, setVideoUrl] = useState<string | undefined>(post.videoUrl);
  const [thumbnail, setThumbnail] = useState<string>(post.thumbnail);
  const [permalink, setPermalink] = useState<string>(post.permalink);
  const [videoAttempt, setVideoAttempt] = useState(0);
  const [stage, setStage] = useState<ReelPlaybackStage>(post.videoUrl ? "video" : "loading");

  const embedUrl = useMemo(() => buildInstagramEmbedUrl(permalink), [permalink]);

  // Intento 1: al abrir el reel, solicita enlace fresco al servidor (caché máx. 2 min)
  useEffect(() => {
    let cancelled = false;
    retriedRef.current = false;
    setMuted(false);
    setVideoUrl(post.videoUrl);
    setThumbnail(post.thumbnail);
    setPermalink(post.permalink);
    setVideoAttempt(0);
    setStage(post.videoUrl ? "video" : "loading");

    void fetchFreshMedia({ id: post.id })
      .then((fresh) => {
        if (cancelled) return;
        const resolvedPermalink = fresh.permalink || post.permalink;
        const resolvedThumb = fresh.thumbnail || post.thumbnail;
        if (fresh.permalink) setPermalink(resolvedPermalink);
        if (fresh.thumbnail) setThumbnail(resolvedThumb);

        if (fresh.found && fresh.videoUrl) {
          setVideoUrl(fresh.videoUrl);
          setStage("video");
          return;
        }

        if (!post.videoUrl) {
          setStage(buildInstagramEmbedUrl(resolvedPermalink) ? "embed" : "fallback");
        }
      })
      .catch(() => {
        if (cancelled) return;
        if (!post.videoUrl) {
          setStage(buildInstagramEmbedUrl(post.permalink) ? "embed" : "fallback");
        }
      });

    return () => {
      cancelled = true;
    };
    // Solo reinicia cuando cambia de publicación, no si cambia la referencia tras un refresco.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [post.id]);

  useEffect(() => {
    const el = videoRef.current;
    if (!el || stage !== "video" || !videoUrl) return;
    el.muted = false;
    const playPromise = el.play();
    if (playPromise && typeof playPromise.catch === "function") {
      playPromise.catch(() => {
        el.muted = true;
        setMuted(true);
        void el.play().catch(() => {
          // El usuario puede iniciar manualmente con controles nativos.
        });
      });
    }
  }, [post.id, stage, videoUrl, videoAttempt]);

  // Intento 2 (reintento único forzado) -> Intento 3 (embed oficial) -> Intento 4 (último recurso)
  const handleVideoError = () => {
    if (!retriedRef.current) {
      retriedRef.current = true;
      void fetchFreshMedia({ id: post.id, force: true })
        .then((fresh) => {
          const resolvedPermalink = fresh.permalink || permalink;
          if (fresh.permalink) setPermalink(resolvedPermalink);
          if (fresh.thumbnail) setThumbnail(fresh.thumbnail);

          if (fresh.found && fresh.videoUrl) {
            setVideoUrl(fresh.videoUrl);
            setVideoAttempt((n) => n + 1);
            setStage("video");
            return;
          }
          setStage(buildInstagramEmbedUrl(resolvedPermalink) ? "embed" : "fallback");
        })
        .catch(() => {
          setStage(embedUrl ? "embed" : "fallback");
        });
      return;
    }

    setStage(embedUrl ? "embed" : "fallback");
  };

  if (stage === "loading") {
    return (
      <div className="relative aspect-[4/5] max-h-[60svh] w-full overflow-hidden rounded-2xl bg-deep">
        <img
          src={thumbnail}
          alt={buildPostAlt(post)}
          referrerPolicy="no-referrer"
          className="size-full object-cover opacity-50"
        />
        <div className="absolute inset-0 flex items-center justify-center">
          <span
            aria-label="Cargando video"
            className="size-10 animate-spin rounded-full border-2 border-foreground/25 border-t-orange"
          />
        </div>
      </div>
    );
  }

  if (stage === "embed" && embedUrl) {
    return (
      <div className="relative aspect-[4/5] max-h-[60svh] w-full overflow-hidden rounded-2xl bg-deep">
        <iframe
          key={`embed-${post.id}`}
          src={embedUrl}
          title={buildPostAlt(post)}
          loading="lazy"
          referrerPolicy="no-referrer"
          allow="autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share; fullscreen"
          allowFullScreen
          onError={() => setStage("fallback")}
          className="size-full border-0 bg-deep"
        />
      </div>
    );
  }

  if (stage === "fallback" || !videoUrl) {
    return (
      <div className="relative aspect-[4/5] max-h-[60svh] w-full overflow-hidden rounded-2xl bg-deep">
        <img
          src={thumbnail}
          alt={buildPostAlt(post)}
          referrerPolicy="no-referrer"
          className="size-full object-cover opacity-45"
        />
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 p-6 text-center">
          <p className="font-display text-2xl font-black uppercase text-foreground">
            No pudimos reproducir este video aquí.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <a
              href={permalink}
              target="_blank"
              rel="noopener noreferrer"
              className={btnPrimary}
            >
              <ExternalLink className="size-4" aria-hidden />
              Ver en Instagram
            </a>
            <a
              href={SOCIAL_CONFIG.instagramUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={btnOutline}
            >
              <Instagram className="size-4" aria-hidden />
              Síguenos en Instagram
            </a>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="relative aspect-[4/5] max-h-[60svh] w-full overflow-hidden rounded-2xl bg-deep">
      <video
        ref={videoRef}
        key={`${post.id}-${videoAttempt}`}
        src={videoUrl}
        poster={thumbnail}
        {...VIDEO_REFERRER_ATTR}
        controls
        playsInline
        autoPlay
        loop
        muted={muted}
        onError={handleVideoError}
        className="size-full object-contain bg-deep"
      />
      <Button
        type="button"
        variant="unstyled"
        size="unstyled"
        onClick={() => {
          const next = !muted;
          setMuted(next);
          if (videoRef.current) videoRef.current.muted = next;
        }}
        aria-label={muted ? "Activar sonido" : "Silenciar video"}
        className="absolute top-3 right-3 grid size-10 cursor-pointer place-items-center rounded-full bg-deep/80 text-foreground backdrop-blur-xs transition-colors hover:bg-navy focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring"
      >
        {muted ? <VolumeX className="size-4" /> : <Volume2 className="size-4" />}
      </Button>
    </div>
  );
}

function CarouselPlayer({
  post,
  fetchFreshMedia = defaultFreshMediaFetcher,
}: {
  post: InstagramPost;
  fetchFreshMedia?: FreshMediaFetcher | undefined;
}) {
  const initialSlides = useMemo(
    () =>
      post.slides?.length ? post.slides : [{ type: "image" as const, url: post.thumbnail }],
    [post.slides, post.thumbnail],
  );
  const [slides, setSlides] = useState(initialSlides);
  const [slideIndex, setSlideIndex] = useState(0);
  const [failedSlides, setFailedSlides] = useState<Record<number, boolean>>({});
  const [slideAttempt, setSlideAttempt] = useState<Record<number, number>>({});
  const retriedSlidesRef = useRef<Record<number, boolean>>({});
  const touchStartX = useRef<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    setSlides(initialSlides);
    setSlideIndex(0);
    setFailedSlides({});
    setSlideAttempt({});
    retriedSlidesRef.current = {};

    void fetchFreshMedia({ id: post.id })
      .then((fresh) => {
        if (cancelled) return;
        if (fresh.found && fresh.slides?.length) {
          setSlides(fresh.slides);
        }
      })
      .catch(() => {
        // Conserva las diapositivas iniciales del feed si falla el refresco
      });

    return () => {
      cancelled = true;
    };
    // Solo reinicia cuando cambia de publicación.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [post.id]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "ArrowLeft") {
        setSlideIndex((i) => (i > 0 ? i - 1 : i));
      } else if (event.key === "ArrowRight") {
        setSlideIndex((i) => (i < slides.length - 1 ? i + 1 : i));
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [slides.length]);

  const current = slides[slideIndex] ?? slides[0];
  const isFailed = Boolean(failedSlides[slideIndex]);

  const handleSlideError = (idx: number) => {
    if (!retriedSlidesRef.current[idx]) {
      retriedSlidesRef.current[idx] = true;
      void fetchFreshMedia({ id: post.id, force: true })
        .then((fresh) => {
          if (fresh.found && fresh.slides?.[idx]?.url) {
            setSlides(fresh.slides);
            setSlideAttempt((prev) => ({ ...prev, [idx]: (prev[idx] ?? 0) + 1 }));
            return;
          }
          setFailedSlides((prev) => ({ ...prev, [idx]: true }));
        })
        .catch(() => {
          setFailedSlides((prev) => ({ ...prev, [idx]: true }));
        });
      return;
    }
    setFailedSlides((prev) => ({ ...prev, [idx]: true }));
  };

  const handleTouchStart = (e: TouchEvent) => {
    touchStartX.current = e.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e: TouchEvent) => {
    const startX = touchStartX.current;
    const endX = e.changedTouches[0]?.clientX ?? null;
    touchStartX.current = null;
    if (startX === null || endX === null) return;
    const delta = endX - startX;
    if (delta > 40 && slideIndex > 0) setSlideIndex((i) => i - 1);
    if (delta < -40 && slideIndex < slides.length - 1) setSlideIndex((i) => i + 1);
  };

  return (
    <div
      className="relative aspect-[4/5] max-h-[60svh] w-full overflow-hidden rounded-2xl bg-deep select-none"
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      {current && !isFailed ? (
        current.type === "video" ? (
          <video
            key={`${post.id}-${slideIndex}-${slideAttempt[slideIndex] ?? 0}`}
            src={current.url}
            poster={current.thumbnail ?? post.thumbnail}
            {...VIDEO_REFERRER_ATTR}
            controls
            playsInline
            autoPlay
            loop
            onError={() => handleSlideError(slideIndex)}
            className="size-full object-contain bg-deep"
          />
        ) : (
          <img
            key={`${post.id}-${slideIndex}-${slideAttempt[slideIndex] ?? 0}`}
            src={current.url}
            alt={`${buildPostAlt(post)} (${slideIndex + 1} de ${slides.length})`}
            referrerPolicy="no-referrer"
            onError={() => handleSlideError(slideIndex)}
            className="size-full object-contain bg-deep"
          />
        )
      ) : (
        <div className="relative flex size-full flex-col items-center justify-center gap-4 p-6 text-center">
          <img
            src={current?.thumbnail ?? post.thumbnail}
            alt={buildPostAlt(post)}
            referrerPolicy="no-referrer"
            className="absolute inset-0 size-full object-cover opacity-35"
          />
          <p className="relative font-display text-2xl font-black uppercase text-foreground">
            No pudimos reproducir este video aquí.
          </p>
          <a
            href={post.permalink}
            target="_blank"
            rel="noopener noreferrer"
            className={`relative ${btnPrimary}`}
          >
            <ExternalLink className="size-4" aria-hidden />
            Ver en Instagram
          </a>
        </div>
      )}

      {slides.length > 1 && (
        <>
          <span className="absolute top-3 left-3 rounded-full bg-deep/80 px-2.5 py-1 text-[11px] font-bold text-foreground backdrop-blur-xs">
            {slideIndex + 1}/{slides.length}
          </span>
          {slideIndex > 0 && (
            <Button
              type="button"
              variant="unstyled"
              size="unstyled"
              onClick={() => setSlideIndex((i) => i - 1)}
              aria-label="Diapositiva anterior"
              className="absolute left-2 top-1/2 grid size-10 -translate-y-1/2 cursor-pointer place-items-center rounded-full bg-deep/80 text-foreground backdrop-blur-xs hover:bg-navy focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring"
            >
              <ChevronLeft className="size-5" />
            </Button>
          )}
          {slideIndex < slides.length - 1 && (
            <Button
              type="button"
              variant="unstyled"
              size="unstyled"
              onClick={() => setSlideIndex((i) => i + 1)}
              aria-label="Siguiente diapositiva"
              className="absolute right-2 top-1/2 grid size-10 -translate-y-1/2 cursor-pointer place-items-center rounded-full bg-deep/80 text-foreground backdrop-blur-xs hover:bg-navy focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring"
            >
              <ChevronRight className="size-5" />
            </Button>
          )}
          <div className="absolute inset-x-0 bottom-3 flex justify-center gap-1.5">
            {slides.map((_, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setSlideIndex(idx)}
                aria-label={`Ir a diapositiva ${idx + 1}`}
                className={`h-2 cursor-pointer rounded-full transition-all focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring ${
                  idx === slideIndex ? "w-5 bg-orange" : "w-2 bg-foreground/50 hover:bg-foreground"
                }`}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
}

export function InstagramViewerDialog({
  post,
  posts = [],
  open,
  onOpenChange,
  onSelectPost,
  fetchFreshMedia,
}: {
  post: InstagramPost | null;
  posts?: InstagramPost[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSelectPost?: (post: InstagramPost) => void;
  fetchFreshMedia?: FreshMediaFetcher | undefined;
}) {
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    setExpanded(false);
  }, [post?.id]);

  const currentIndex = post ? posts.findIndex((p) => p.id === post.id) : -1;
  const prevPost = currentIndex > 0 ? (posts[currentIndex - 1] ?? null) : null;
  const nextPost =
    currentIndex >= 0 && currentIndex < posts.length - 1
      ? (posts[currentIndex + 1] ?? null)
      : null;

  const relativeDate = post ? formatRelativePostDate(post.timestamp) : null;
  const longCaption = Boolean(post && post.caption.length > 150);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90svh] w-[calc(100%-2rem)] max-w-[540px] gap-4 overflow-y-auto rounded-[20px] border-border bg-ink p-4 sm:p-6 [&>button]:hidden">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="grid size-9 place-items-center rounded-full bg-deep text-orange-light">
              <Instagram className="size-4" aria-hidden />
            </span>
            <div>
              <DialogTitle className="font-sans text-sm font-bold text-foreground">
                @{SOCIAL_CONFIG.instagramHandle}
              </DialogTitle>
              {relativeDate && <p className="text-xs text-mist">{relativeDate}</p>}
            </div>
          </div>

          <div className="flex items-center gap-2">
            {posts.length > 1 && onSelectPost && (
              <>
                <Button
                  type="button"
                  variant="unstyled"
                  size="unstyled"
                  disabled={!prevPost}
                  onClick={() => prevPost && onSelectPost(prevPost)}
                  aria-label="Publicación anterior"
                  className="grid size-10 cursor-pointer place-items-center rounded-full bg-deep text-foreground transition-colors hover:bg-navy disabled:opacity-40 focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring"
                >
                  <ChevronLeft className="size-4" />
                </Button>
                <Button
                  type="button"
                  variant="unstyled"
                  size="unstyled"
                  disabled={!nextPost}
                  onClick={() => nextPost && onSelectPost(nextPost)}
                  aria-label="Siguiente publicación"
                  className="grid size-10 cursor-pointer place-items-center rounded-full bg-deep text-foreground transition-colors hover:bg-navy disabled:opacity-40 focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring"
                >
                  <ChevronRight className="size-4" />
                </Button>
              </>
            )}
            <DialogClose asChild>
              <Button
                type="button"
                variant="unstyled"
                size="unstyled"
                aria-label="Cerrar visor"
                className="grid size-10 cursor-pointer place-items-center rounded-full bg-deep text-foreground transition-colors hover:bg-navy focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring"
              >
                <X className="size-5" />
              </Button>
            </DialogClose>
          </div>
        </div>

        <DialogDescription className="sr-only">
          Visor de publicaciones de Instagram del Club Deportivo Gedeones
        </DialogDescription>

        {open && post && (
          <>
            {post.kind === "reel" ? (
              <ReelPlayer post={post} fetchFreshMedia={fetchFreshMedia} />
            ) : post.kind === "carousel" ? (
              <CarouselPlayer post={post} fetchFreshMedia={fetchFreshMedia} />
            ) : (
              <div className="aspect-[4/5] max-h-[60svh] w-full overflow-hidden rounded-2xl bg-deep">
                <img
                  src={post.thumbnail}
                  alt={buildPostAlt(post)}
                  referrerPolicy="no-referrer"
                  className="size-full object-contain bg-deep"
                />
              </div>
            )}

            {post.caption && (
              <div className="text-sm leading-relaxed text-foreground">
                <p className={expanded ? "" : "line-clamp-3"}>
                  <CaptionText caption={post.caption} />
                </p>
                {longCaption && (
                  <button
                    type="button"
                    onClick={() => setExpanded((v) => !v)}
                    className="mt-1 cursor-pointer text-xs font-bold uppercase tracking-wider text-orange-light hover:underline focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {expanded ? "Ver menos" : "Ver más"}
                  </button>
                )}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
              <a
                href={SOCIAL_CONFIG.instagramUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={btnPrimary}
              >
                <Instagram className="size-4" aria-hidden />
                Síguenos en Instagram
              </a>
              <a
                href={post.permalink}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 items-center gap-1.5 text-xs font-semibold text-mist transition-colors hover:text-orange-light focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring"
              >
                Ver publicación original
                <ExternalLink className="size-3.5" aria-hidden />
              </a>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

export function FollowBlock({ profile }: { profile: InstagramProfile | null }) {
  const [avatarBroken, setAvatarBroken] = useState(false);

  return (
    <div className="mt-12 rounded-[20px] border border-border bg-navy p-8 sm:p-12 md:mt-16">
      <div className="flex flex-col gap-8 lg:flex-row lg:items-center lg:justify-between">
        <div className="max-w-xl">
          <p className={eyebrow}>Comunidad en redes</p>
          <h3 className="mt-2 text-4xl sm:text-5xl">Síguenos y no te pierdas nada</h3>
          <p className="mt-3 text-sm leading-relaxed text-mist sm:text-base">
            Cada semana subimos reels y momentos de entrenamientos, partidos y del club.
          </p>
        </div>

        <div className="flex flex-col items-start gap-4 lg:items-end">
          <div className="flex flex-wrap items-center gap-3">
            {profile?.profilePictureUrl && !avatarBroken && (
              <img
                src={profile.profilePictureUrl}
                alt={`Perfil de @${SOCIAL_CONFIG.instagramHandle}`}
                loading="lazy"
                referrerPolicy="no-referrer"
                onError={() => setAvatarBroken(true)}
                className="size-12 rounded-full object-cover ring-2 ring-orange"
              />
            )}
            <a
              href={SOCIAL_CONFIG.instagramUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={`${btnPrimary} social-cta-glow px-7 py-3.5 text-sm`}
            >
              <Instagram className="size-5" aria-hidden />
              <span>Seguir @{SOCIAL_CONFIG.instagramHandle} en Instagram</span>
            </a>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <a
              href={SOCIAL_CONFIG.tiktokUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center gap-2 rounded-full border border-border bg-deep px-4 py-2 text-xs font-bold uppercase tracking-wider text-mist transition-colors hover:border-orange hover:text-orange-light focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring"
            >
              <TikTokIcon className="size-4" />
              TikTok
            </a>
            <a
              href={SOCIAL_CONFIG.youtubeUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center gap-2 rounded-full border border-border bg-deep px-4 py-2 text-xs font-bold uppercase tracking-wider text-mist transition-colors hover:border-orange hover:text-orange-light focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring"
            >
              <Youtube className="size-4" aria-hidden />
              YouTube
            </a>
            <a
              href={SOCIAL_CONFIG.whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center gap-2 rounded-full border border-border bg-deep px-4 py-2 text-xs font-bold uppercase tracking-wider text-mist transition-colors hover:border-orange hover:text-orange-light focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring"
            >
              <WhatsAppIcon className="size-4" />
              Escríbenos
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}

function HomeMomentosSkeleton() {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 md:gap-6">
      <Skeleton className="aspect-[4/5] w-full rounded-[20px] bg-navy sm:col-span-2 lg:col-span-2 lg:row-span-2 lg:aspect-auto lg:min-h-[540px]" />
      {Array.from({ length: 8 }).map((_, i) => (
        <Skeleton key={i} className="aspect-[4/5] w-full rounded-[20px] bg-navy" />
      ))}
    </div>
  );
}

function FallbackStaticMosaic() {
  const photos = PHOTOS.slice(0, 5);
  const [activeSlide, setActiveSlide] = useState(0);

  return (
    <>
      <div
        className="flex snap-x snap-mandatory gap-4 overflow-x-auto pb-2 sm:hidden"
        onScroll={(e) => {
          const el = e.currentTarget;
          const cardWidth = el.clientWidth * 0.75 + 16;
          if (cardWidth > 0) {
            setActiveSlide(Math.min(photos.length - 1, Math.round(el.scrollLeft / cardWidth)));
          }
        }}
      >
        {photos.map((photo, index) => (
          <Link
            key={photo.img + index}
            to="/galeria"
            className="group relative aspect-[4/5] w-[75vw] shrink-0 snap-center overflow-hidden rounded-[20px] border border-border bg-navy focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring"
          >
            <img
              src={photo.img}
              alt={photo.label}
              loading="lazy"
              className="size-full object-cover transition-transform duration-500 group-hover:scale-105"
            />
            <span className="absolute inset-0 bg-photo-fade opacity-80" />
            <span className="absolute bottom-3 left-3 rounded-full bg-orange px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-deep">
              {photo.label}
            </span>
          </Link>
        ))}
      </div>
      <div className="mt-3 flex justify-center gap-1.5 sm:hidden" aria-hidden>
        {photos.map((_, idx) => (
          <span
            key={idx}
            className={`h-1.5 rounded-full transition-all ${
              idx === activeSlide ? "w-5 bg-orange" : "w-1.5 bg-border"
            }`}
          />
        ))}
      </div>

      <div className="hidden gap-4 sm:grid sm:grid-cols-2 lg:grid-cols-4 md:gap-6">
        {photos.map((photo, index) => (
          <Link
            key={photo.img + index}
            to="/galeria"
            style={{ animationDelay: `${index * 50}ms` }}
            className={`live-card-enter group relative overflow-hidden rounded-[20px] border border-border bg-navy focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring ${
              index === 0
                ? "aspect-[4/5] sm:col-span-2 lg:col-span-2 lg:row-span-2 lg:aspect-auto lg:h-full"
                : "aspect-[4/5]"
            }`}
          >
            <img
              src={photo.img}
              alt={photo.label}
              loading="lazy"
              className="size-full object-cover transition-transform duration-500 group-hover:scale-105"
            />
            <span className="absolute inset-0 bg-photo-fade opacity-80" />
            <span className="absolute bottom-4 left-4 rounded-full bg-orange px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-deep">
              {photo.label}
            </span>
          </Link>
        ))}
      </div>
    </>
  );
}

/** Sección dinámica "Momentos de la semana" en la Home (/). */
export function HomeMomentosSection({
  momentoId,
  onOpenMomento,
  onCloseMomento,
}: {
  momentoId?: string | undefined;
  onOpenMomento: (id: string) => void;
  onCloseMomento: () => void;
}) {
  const { posts, profile, isLoading, isFallback } = useInstagramFeed({
    limit: SOCIAL_CONFIG.maxItems,
  });
  const [mobileSlide, setMobileSlide] = useState(0);

  const activePost = usePinnedItem(momentoId, posts);

  return (
    <section className={`${container} py-16 md:py-24`}>
      <Reveal>
        <p className={eyebrow}>Así se vive Gedeones</p>
        <div className="mt-3 mb-10 flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <h2 className="text-5xl sm:text-6xl">
            Momentos de
            <br />
            la semana
          </h2>
          <div className="flex flex-wrap items-center gap-4">
            <InstagramProfileChip profile={profile} />
            <Link
              to="/galeria"
              className="inline-flex min-h-11 items-center gap-2 text-xs font-bold uppercase tracking-wider text-orange-light hover:underline focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring"
            >
              Ver galería completa <ArrowRight className="size-4" />
            </Link>
          </div>
        </div>
      </Reveal>

      {isLoading ? (
        <HomeMomentosSkeleton />
      ) : isFallback ? (
        <FallbackStaticMosaic />
      ) : (
        <>
          <div
            className="flex snap-x snap-mandatory gap-4 overflow-x-auto pb-2 sm:hidden"
            onScroll={(e) => {
              const el = e.currentTarget;
              const cardWidth = el.clientWidth * 0.75 + 16;
              if (cardWidth > 0) {
                setMobileSlide(Math.min(posts.length - 1, Math.round(el.scrollLeft / cardWidth)));
              }
            }}
          >
            {posts.map((post, index) => (
              <div key={post.id} className="w-[75vw] shrink-0 snap-center">
                <InstagramPostCard
                  post={post}
                  index={index}
                  onSelect={(item) => onOpenMomento(item.id)}
                />
              </div>
            ))}
          </div>
          {posts.length > 1 && (
            <div className="mt-3 flex justify-center gap-1.5 sm:hidden" aria-hidden>
              {posts.map((post, idx) => (
                <span
                  key={post.id}
                  className={`h-1.5 rounded-full transition-all ${
                    idx === mobileSlide ? "w-5 bg-orange" : "w-1.5 bg-border"
                  }`}
                />
              ))}
            </div>
          )}

          <div
            className={`hidden gap-4 sm:grid md:gap-6 ${
              posts.length === 1
                ? "sm:grid-cols-1 lg:max-w-xl"
                : "sm:grid-cols-2 lg:grid-cols-4"
            }`}
          >
            {posts.map((post, index) => (
              <InstagramPostCard
                key={post.id}
                post={post}
                index={index}
                featured={index === 0 && posts.length > 1}
                className={
                  index === 0 && posts.length > 1
                    ? "sm:col-span-2 lg:col-span-2 lg:row-span-2"
                    : ""
                }
                onSelect={(item) => onOpenMomento(item.id)}
              />
            ))}
          </div>
        </>
      )}

      <FollowBlock profile={profile} />

      <InstagramViewerDialog
        post={activePost}
        posts={posts}
        open={Boolean(activePost)}
        onOpenChange={(open) => {
          if (!open) onCloseMomento();
        }}
        onSelectPost={(item) => onOpenMomento(item.id)}
      />
    </section>
  );
}

function GalleryPortalSkeleton() {
  return (
    <div className="space-y-12">
      <div className="grid overflow-hidden rounded-[20px] border border-border bg-navy md:grid-cols-[minmax(0,380px)_minmax(0,1fr)]">
        <Skeleton className="aspect-[4/5] w-full rounded-none bg-deep/60" />
        <div className="space-y-4 p-8">
          <Skeleton className="h-6 w-40 rounded-full bg-deep/60" />
          <Skeleton className="h-5 w-full bg-deep/60" />
          <Skeleton className="h-5 w-5/6 bg-deep/60" />
          <Skeleton className="h-5 w-2/3 bg-deep/60" />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 md:gap-6">
        {Array.from({ length: SOCIAL_CONFIG.galleryInitialCount }).map((_, i) => (
          <Skeleton key={i} className="aspect-[4/5] w-full rounded-[20px] bg-navy" />
        ))}
      </div>
    </div>
  );
}

/** Portal de Instagram en la parte superior de /galeria (encima de "Fotos del club"). */
export function GalleryInstagramPortal({
  momentoId,
  onOpenMomento,
  onCloseMomento,
}: {
  momentoId?: string | undefined;
  onOpenMomento: (id: string) => void;
  onCloseMomento: () => void;
}) {
  const { posts, profile, isLoading, isFallback } = useInstagramFeed({
    limit: SOCIAL_CONFIG.galleryMaxItems,
  });
  const [filter, setFilter] = useState<InstagramPortalFilter>("all");
  const [visibleCount, setVisibleCount] = useState<number>(SOCIAL_CONFIG.galleryInitialCount);

  const counts = useMemo(() => {
    const out: Record<InstagramPortalFilter, number> = {
      all: posts.length,
      reel: 0,
      carousel: 0,
    };
    for (const post of posts) {
      if (post.kind === "reel") out.reel += 1;
      if (post.kind === "carousel") out.carousel += 1;
    }
    return out;
  }, [posts]);

  const activeFilter: InstagramPortalFilter =
    filter !== "all" && counts[filter] === 0 ? "all" : filter;

  const filteredPosts = useMemo(() => {
    if (activeFilter === "all") return posts;
    return posts.filter((post) => post.kind === activeFilter);
  }, [posts, activeFilter]);

  const featured = filteredPosts[0] ?? null;
  const gridPosts = filteredPosts.slice(1);
  const visibleGridPosts = gridPosts.slice(0, visibleCount);
  const hasMore = visibleCount < gridPosts.length;

  const combinedPosts = useMemo(
    () => (filteredPosts.length === posts.length ? filteredPosts : [...filteredPosts, ...posts]),
    [filteredPosts, posts],
  );
  const activePost = usePinnedItem(momentoId, combinedPosts);

  return (
    <section className={`${container} pt-36 pb-16 md:pt-44 md:pb-24`}>
      <p className={eyebrow}>Nuestra familia, en acción</p>
      <div className="mt-3 flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-6xl sm:text-8xl">Galería</h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-mist sm:text-lg">
            Lo último de @{SOCIAL_CONFIG.instagramHandle}, en vivo desde Instagram.
          </p>
        </div>
        <InstagramProfileChip profile={profile} />
      </div>

      <div className="mt-10 md:mt-14">
        {isLoading ? (
          <GalleryPortalSkeleton />
        ) : isFallback || !featured ? (
          <div className="rounded-[20px] border border-border bg-navy px-6 py-14 text-center sm:px-12 sm:py-16">
            <span className="mx-auto grid size-14 place-items-center rounded-full bg-deep text-orange-light">
              <Instagram className="size-7" aria-hidden />
            </span>
            <h2 className="mt-5 text-4xl sm:text-5xl">
              Muy pronto verás aquí lo último de nuestro Instagram
            </h2>
            <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-mist sm:text-base">
              Mientras activamos el feed en vivo, acompáñanos directo en @
              {SOCIAL_CONFIG.instagramHandle} para ver todos los reels, partidos y momentos del club.
            </p>
            <div className="mt-7">
              <a
                href={SOCIAL_CONFIG.instagramUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={`${btnPrimary} social-cta-glow`}
              >
                <Instagram className="size-5" aria-hidden />
                Seguir @{SOCIAL_CONFIG.instagramHandle} en Instagram
              </a>
            </div>
          </div>
        ) : (
          <>
            <div className="mb-8 flex flex-wrap gap-2" role="group" aria-label="Filtrar publicaciones de Instagram">
              {INSTAGRAM_FILTER_OPTIONS.map((opt) => {
                const disabled = opt.value !== "all" && counts[opt.value] === 0;
                const active = opt.value === activeFilter;
                return (
                  <Button
                    key={opt.value}
                    type="button"
                    variant={active ? "default" : "outline"}
                    disabled={disabled}
                    aria-pressed={active}
                    onClick={() => {
                      setFilter(opt.value);
                      setVisibleCount(SOCIAL_CONFIG.galleryInitialCount);
                    }}
                  >
                    {opt.label}
                  </Button>
                );
              })}
            </div>

            <InstagramFeaturedCard
              post={featured}
              onSelect={(item) => onOpenMomento(item.id)}
            />

            {gridPosts.length > 0 && (
              <div className="mt-16 border-t border-border pt-12 md:mt-20 md:pt-16">
                <div className="mb-8">
                  <p className={eyebrow}>En redes</p>
                  <h2 className="mt-2 text-4xl sm:text-5xl">Más publicaciones</h2>
                </div>

                <div
                  key={activeFilter}
                  className="grid grid-cols-2 gap-4 md:grid-cols-3 md:gap-6"
                >
                  {visibleGridPosts.map((post, index) => (
                    <InstagramPostCard
                      key={post.id}
                      post={post}
                      index={index}
                      onSelect={(item) => onOpenMomento(item.id)}
                    />
                  ))}
                </div>

                {hasMore && (
                  <div className="mt-10 text-center">
                    <Button
                      type="button"
                      variant="outline"
                      size="lg"
                      onClick={() => setVisibleCount((c) => c + SOCIAL_CONFIG.galleryStep)}
                    >
                      Ver más publicaciones
                    </Button>
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>

      <FollowBlock profile={profile} />

      <InstagramViewerDialog
        post={activePost}
        posts={filteredPosts}
        open={Boolean(activePost)}
        onOpenChange={(open) => {
          if (!open) onCloseMomento();
        }}
        onSelectPost={(item) => onOpenMomento(item.id)}
      />
    </section>
  );
}
