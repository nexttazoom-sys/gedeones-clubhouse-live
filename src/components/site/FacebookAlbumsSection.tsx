import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Images,
  Loader2,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { PhotoGrid, type PhotoGridItem } from "@/components/site/PhotoGrid";
import { btnOutline, btnPrimary, container } from "@/components/site/ui";
import { FACEBOOK_CONFIG, isValidSociableKitUrl } from "@/config/facebook.config";
import {
  useFacebookAlbumPhotos,
  useFacebookAlbums,
} from "@/hooks/use-facebook-albums";
import { usePinnedItem } from "@/hooks/use-pinned-item";
import {
  formatAlbumDateEsCL,
  isRecentAlbum,
  type FacebookAlbum,
} from "@/lib/facebook-albums-parser";

type FacebookAlbumsSectionProps = {
  staticPhotos: PhotoGridItem[];
  selectedAlbumId?: string | undefined;
  onSelectAlbum: (albumId: string | undefined) => void;
};

function AlbumCover({ album }: { album: FacebookAlbum }) {
  const [broken, setBroken] = useState(false);

  if (!album.cover || broken) {
    return (
      <div
        className="flex aspect-[4/3] w-full items-center justify-center bg-deep text-mist"
        aria-hidden
      >
        <Images className="size-10 opacity-60" />
      </div>
    );
  }

  return (
    <div className="aspect-[4/3] w-full overflow-hidden bg-deep">
      <img
        src={album.cover}
        alt={`Portada del álbum ${album.name}`}
        loading="lazy"
        referrerPolicy="no-referrer"
        onError={() => setBroken(true)}
        className="size-full object-cover transition-transform duration-500 group-hover:scale-105 motion-reduce:transition-none motion-reduce:group-hover:scale-100"
      />
    </div>
  );
}

function AlbumViewerModal({
  album,
  onClose,
}: {
  album: FacebookAlbum | null;
  onClose: () => void;
}) {
  const { photos, isLoading, isFetchingNextPage, hasNextPage, fetchNextPage, isError } =
    useFacebookAlbumPhotos(album?.id ?? null);

  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);
  const touchStartX = useRef<number | null>(null);

  useEffect(() => {
    setLightboxIdx(null);
  }, [album?.id]);

  const go = useCallback(
    (delta: number) => {
      if (photos.length === 0) return;
      setLightboxIdx((i) => (i === null ? i : (i + delta + photos.length) % photos.length));
    },
    [photos.length],
  );

  useEffect(() => {
    if (lightboxIdx === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        go(-1);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        go(1);
      } else if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        setLightboxIdx(null);
      }
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [lightboxIdx, go]);

  const activePhoto = lightboxIdx === null ? undefined : photos[lightboxIdx];

  return (
    <Dialog open={Boolean(album)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90vh] w-[calc(100%-1.5rem)] max-w-5xl overflow-y-auto rounded-[20px] border-border bg-ink p-5 sm:p-7 [&>button]:hidden">
        {album && (
          <>
            <div className="flex items-start justify-between gap-4 border-b border-border pb-4">
              <div className="min-w-0">
                <DialogTitle className="font-display text-3xl font-black uppercase leading-tight text-foreground sm:text-4xl">
                  {album.name}
                </DialogTitle>
                <DialogDescription className="mt-1 text-sm text-mist">
                  {formatAlbumDateEsCL(album.createdTime)} ·{" "}
                  {album.count === 1 ? "1 foto" : `${album.count} fotos`}
                </DialogDescription>
              </div>
              <Button
                type="button"
                variant="unstyled"
                size="unstyled"
                onClick={onClose}
                aria-label="Cerrar visor del álbum"
                className="grid size-11 shrink-0 place-items-center rounded-full border border-border bg-deep text-foreground hover:border-orange focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring"
              >
                <X className="size-5" />
              </Button>
            </div>

            {activePhoto ? (
              <div
                className="mt-4"
                onTouchStart={(e) => {
                  touchStartX.current = e.touches[0]?.clientX ?? null;
                }}
                onTouchEnd={(e) => {
                  const startX = touchStartX.current;
                  const endX = e.changedTouches[0]?.clientX ?? null;
                  touchStartX.current = null;
                  if (startX === null || endX === null) return;
                  const delta = endX - startX;
                  if (Math.abs(delta) > 40) go(delta > 0 ? -1 : 1);
                }}
              >
                <div className="mb-3 flex items-center justify-between gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setLightboxIdx(null)}
                  >
                    <ArrowLeft className="size-4" aria-hidden />
                    Volver a las miniaturas
                  </Button>
                  <span className="text-xs font-semibold uppercase tracking-wider text-mist">
                    {(lightboxIdx ?? 0) + 1} / {photos.length}
                  </span>
                </div>

                <div className="relative overflow-hidden rounded-2xl bg-deep">
                  <img
                    src={activePhoto.full}
                    alt={activePhoto.caption || `Foto ${(lightboxIdx ?? 0) + 1} de ${album.name}`}
                    referrerPolicy="no-referrer"
                    className="max-h-[68vh] w-full object-contain"
                  />
                  {photos.length > 1 && (
                    <>
                      <Button
                        type="button"
                        variant="unstyled"
                        size="unstyled"
                        onClick={() => go(-1)}
                        aria-label="Foto anterior"
                        className="absolute left-2 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-full bg-deep/85 text-foreground focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring"
                      >
                        <ChevronLeft />
                      </Button>
                      <Button
                        type="button"
                        variant="unstyled"
                        size="unstyled"
                        onClick={() => go(1)}
                        aria-label="Foto siguiente"
                        className="absolute right-2 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-full bg-deep/85 text-foreground focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring"
                      >
                        <ChevronRight />
                      </Button>
                    </>
                  )}
                </div>
                {activePhoto.caption && (
                  <p className="mt-3 text-sm text-mist">{activePhoto.caption}</p>
                )}
              </div>
            ) : isLoading ? (
              <div
                className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4"
                aria-label="Cargando fotos del álbum"
              >
                {Array.from({ length: 8 }).map((_, i) => (
                  <Skeleton key={i} className="aspect-[4/3] w-full rounded-xl bg-navy" />
                ))}
              </div>
            ) : isError || photos.length === 0 ? (
              <div className="mt-5 rounded-2xl border border-border bg-navy p-8 text-center">
                <p className="text-base font-semibold text-foreground">
                  Puedes revisar todas las fotos directamente en Facebook.
                </p>
                <a
                  href={album.link}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`${btnPrimary} mt-5`}
                >
                  Ver este álbum en Facebook
                  <ExternalLink className="size-4" aria-hidden />
                </a>
              </div>
            ) : (
              <>
                <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
                  {photos.map((photo, index) => (
                    <Button
                      key={photo.id}
                      type="button"
                      variant="unstyled"
                      size="unstyled"
                      onClick={() => setLightboxIdx(index)}
                      aria-label={`Ampliar foto ${index + 1} del álbum ${album.name}`}
                      className="group aspect-[4/3] overflow-hidden rounded-xl bg-navy focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring"
                    >
                      <img
                        src={photo.thumb}
                        alt={photo.caption || `Foto ${index + 1} de ${album.name}`}
                        loading="lazy"
                        referrerPolicy="no-referrer"
                        className="size-full object-cover transition-transform duration-300 group-hover:scale-105 motion-reduce:transition-none motion-reduce:group-hover:scale-100"
                      />
                    </Button>
                  ))}
                </div>

                {hasNextPage && (
                  <div className="mt-6 flex justify-center">
                    <Button
                      type="button"
                      variant="outline"
                      disabled={isFetchingNextPage}
                      onClick={() => void fetchNextPage()}
                    >
                      {isFetchingNextPage ? (
                        <>
                          <Loader2 className="size-4 animate-spin" aria-hidden />
                          Cargando más…
                        </>
                      ) : (
                        "Cargar más"
                      )}
                    </Button>
                  </div>
                )}
              </>
            )}

            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
              <a
                href={album.link}
                target="_blank"
                rel="noopener noreferrer"
                className={btnOutline}
              >
                Ver este álbum en Facebook
                <ExternalLink className="size-4" aria-hidden />
              </a>
              <Button type="button" variant="ghost" onClick={onClose}>
                Cerrar
              </Button>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

export function FacebookAlbumsSection({
  staticPhotos,
  selectedAlbumId,
  onSelectAlbum,
  embedUrlOverride,
}: FacebookAlbumsSectionProps & { embedUrlOverride?: string }) {
  const configuredEmbedUrl =
    embedUrlOverride !== undefined
      ? embedUrlOverride
      : FACEBOOK_CONFIG.provider === "sociablekit"
        ? FACEBOOK_CONFIG.sociablekitEmbedUrl
        : "";
  const hasSociableKit = Boolean(configuredEmbedUrl && isValidSociableKitUrl(configuredEmbedUrl));

  const { albums, isLoading, isFallback } = useFacebookAlbums(!hasSociableKit);
  const lastTriggerRef = useRef<HTMLButtonElement | null>(null);
  const activeAlbum = usePinnedItem(
    hasSociableKit || isFallback ? undefined : selectedAlbumId,
    albums,
  );

  if (hasSociableKit) {
    return (
      <section className={`${container} pb-20`}>
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <h2 className="text-5xl sm:text-6xl">Galería</h2>
          <Link
            to="/galeria"
            className="text-sm font-bold uppercase text-orange-light hover:underline"
          >
            Ver más fotos del club →
          </Link>
        </div>

        <div className="overflow-hidden rounded-[20px] border border-border bg-navy">
          <iframe
            src={configuredEmbedUrl}
            title="Álbumes de fotos de Facebook del Club Deportivo Gedeones"
            loading="lazy"
            referrerPolicy="no-referrer"
            className="h-[680px] w-full border-0 sm:h-[820px] lg:h-[900px]"
          />
        </div>

        <div className="mt-10 flex flex-wrap items-center gap-5">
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
      </section>
    );
  }

  const handleCloseModal = () => {
    onSelectAlbum(undefined);
    requestAnimationFrame(() => {
      lastTriggerRef.current?.focus();
    });
  };

  if (isLoading) {
    return (
      <section className={`${container} pb-20`}>
        <div className="mb-8 flex items-end justify-between gap-4">
          <h2 className="text-5xl sm:text-6xl">Galería</h2>
        </div>
        <div
          className="grid grid-cols-2 gap-6 md:gap-8 lg:grid-cols-4"
          aria-label="Cargando álbumes de Facebook"
        >
          {Array.from({ length: FACEBOOK_CONFIG.albumsCount }).map((_, i) => (
            <div key={i} className="overflow-hidden rounded-[20px] bg-navy">
              <Skeleton className="aspect-[4/3] w-full rounded-none bg-deep" />
              <div className="space-y-2 p-4">
                <Skeleton className="h-5 w-4/5 bg-deep" />
                <Skeleton className="h-4 w-1/2 bg-deep" />
              </div>
            </div>
          ))}
        </div>
      </section>
    );
  }

  if (isFallback) {
    return (
      <section className={`${container} pb-20`}>
        <div className="mb-8 flex items-end justify-between gap-4">
          <h2 className="text-5xl sm:text-6xl">Galería</h2>
          <Link
            to="/galeria"
            className="text-sm font-bold uppercase text-orange-light hover:underline"
          >
            Ver todo →
          </Link>
        </div>
        <PhotoGrid photos={staticPhotos} bento={false} />
        <div className="mt-8 flex flex-wrap items-center gap-4">
          <a
            href={FACEBOOK_CONFIG.albumsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={btnOutline}
          >
            Ver álbumes en Facebook
            <ExternalLink className="size-4" aria-hidden />
          </a>
        </div>
      </section>
    );
  }

  return (
    <section className={`${container} pb-20`}>
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <h2 className="text-5xl sm:text-6xl">Galería</h2>
        <Link
          to="/galeria"
          className="text-sm font-bold uppercase text-orange-light hover:underline"
        >
          Ver más fotos del club →
        </Link>
      </div>

      <div className="grid grid-cols-2 gap-4 sm:gap-6 md:gap-8 lg:grid-cols-4">
        {albums.map((album) => {
          const isNew = isRecentAlbum(album.createdTime);
          return (
            <button
              key={album.id}
              type="button"
              onClick={(e) => {
                lastTriggerRef.current = e.currentTarget;
                onSelectAlbum(album.id);
              }}
              aria-label={`Abrir álbum ${album.name}, ${album.count} fotos`}
              className="group flex flex-col overflow-hidden rounded-[20px] border border-border bg-navy text-left transition-transform duration-300 hover:-translate-y-1 hover:border-orange/60 focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring motion-reduce:transition-none motion-reduce:hover:translate-y-0"
            >
              <div className="relative w-full">
                <AlbumCover album={album} />
                {isNew && (
                  <span className="absolute left-3 top-3 rounded-full bg-orange px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-deep">
                    Nuevo
                  </span>
                )}
              </div>
              <div className="flex flex-1 flex-col justify-between p-4">
                <h3 className="line-clamp-2 font-display text-xl font-black uppercase leading-snug text-foreground sm:text-2xl">
                  {album.name}
                </h3>
                <div className="mt-3 space-y-0.5 text-xs text-mist">
                  <p className="font-semibold text-orange-light">
                    {album.count === 1 ? "1 foto" : `${album.count} fotos`}
                  </p>
                  <p>{formatAlbumDateEsCL(album.createdTime)}</p>
                </div>
              </div>
            </button>
          );
        })}
      </div>

      <div className="mt-10 flex flex-wrap items-center gap-5">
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

      <AlbumViewerModal album={activeAlbum} onClose={handleCloseModal} />
    </section>
  );
}
