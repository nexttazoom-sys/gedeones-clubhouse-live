import { Button } from "@/components/ui/button";
import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";

export type PhotoGridItem = {
  id?: string;
  img: string;
  label: string;
  alt?: string;
};

const spans = ["md:col-span-2 md:row-span-2", "", "", "md:row-span-2", "md:col-span-2", ""];

export function PhotoGrid({
  photos,
  bento = true,
}: {
  photos: PhotoGridItem[];
  bento?: boolean;
}) {
  const [idx, setIdx] = useState<number | null>(null);
  const touchStartX = useRef<number | null>(null);
  const cur = idx === null ? undefined : photos[idx];

  const go = useCallback(
    (d: number) => {
      if (photos.length === 0) return;
      setIdx((i) => (i === null ? i : (i + d + photos.length) % photos.length));
    },
    [photos.length],
  );

  useEffect(() => {
    if (idx === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        go(-1);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        go(1);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [idx, go]);

  return (
    <>
      <div
        className={`grid grid-cols-2 gap-3 md:grid-cols-4 ${
          bento
            ? "auto-rows-[160px] md:auto-rows-[220px]"
            : "auto-rows-[180px] md:auto-rows-[240px]"
        }`}
      >
        {photos.map((p, i) => {
          const altText = p.alt?.trim() || p.label || "Foto del Club Deportivo Gedeones";
          return (
            <Button
              variant="unstyled"
              size="unstyled"
              key={p.id ?? `${p.img}-${i}`}
              onClick={() => setIdx(i)}
              className={`group relative overflow-hidden rounded-[20px] text-left focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring ${
                bento ? (spans[i % spans.length] ?? "") : ""
              }`}
              aria-label={`Ver foto: ${p.label || altText}`}
            >
              <img
                src={p.img}
                alt={altText}
                loading="lazy"
                className="size-full object-cover transition-transform duration-500 group-hover:scale-105 motion-reduce:transition-none motion-reduce:group-hover:scale-100"
              />
              <span className="absolute inset-0 bg-photo-fade opacity-80" aria-hidden />
              {p.label && (
                <span className="absolute bottom-3 left-3 right-3 w-fit max-w-[calc(100%-24px)] rounded-full bg-orange px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-deep">
                  {p.label}
                </span>
              )}
            </Button>
          );
        })}
      </div>

      <Dialog open={idx !== null} onOpenChange={(o) => !o && setIdx(null)}>
        <DialogContent className="max-w-5xl border-none bg-ink p-2 [&>button]:hidden">
          <DialogTitle className="sr-only">{cur?.label || cur?.alt || "Foto"}</DialogTitle>
          {cur && (
            <div
              className="relative"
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
              <img
                src={cur.img.replace(/w=\d+/, "w=1800")}
                alt={cur.alt?.trim() || cur.label || "Foto del Club Deportivo Gedeones"}
                className="max-h-[80vh] w-full rounded-2xl object-contain"
              />
              {cur.label && (
                <span className="absolute bottom-4 left-4 rounded-full bg-orange px-3 py-1 text-xs font-bold uppercase text-deep">
                  {cur.label}
                </span>
              )}
              {photos.length > 1 && (
                <>
                  <Button
                    variant="unstyled"
                    size="unstyled"
                    onClick={() => go(-1)}
                    aria-label="Foto anterior"
                    className="absolute left-2 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-full bg-deep/80 focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring"
                  >
                    <ChevronLeft />
                  </Button>
                  <Button
                    variant="unstyled"
                    size="unstyled"
                    onClick={() => go(1)}
                    aria-label="Foto siguiente"
                    className="absolute right-2 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-full bg-deep/80 focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring"
                  >
                    <ChevronRight />
                  </Button>
                </>
              )}
              <Button
                variant="unstyled"
                size="unstyled"
                onClick={() => setIdx(null)}
                aria-label="Cerrar visor"
                className="absolute right-2 top-2 grid size-11 place-items-center rounded-full bg-deep/80 focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring"
              >
                <X />
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
