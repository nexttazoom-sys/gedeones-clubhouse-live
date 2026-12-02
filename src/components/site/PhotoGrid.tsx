import { Button } from "@/components/ui/button";
import { useState } from "react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";

type Photo = { img: string; label: string };
const spans = ["md:col-span-2 md:row-span-2", "", "", "md:row-span-2", "md:col-span-2", ""];

export function PhotoGrid({ photos, bento = true }: { photos: Photo[]; bento?: boolean }) {
  const [idx, setIdx] = useState<number | null>(null);
  const cur = idx === null ? undefined : photos[idx];
  const go = (d: number) => setIdx((i) => (i === null ? i : (i + d + photos.length) % photos.length));
  return (
    <>
      <div className={`grid grid-cols-2 gap-3 md:grid-cols-4 ${bento ? "auto-rows-[160px] md:auto-rows-[220px]" : "auto-rows-[180px] md:auto-rows-[240px]"}`}>
        {photos.map((p, i) => (
          <Button variant="unstyled" size="unstyled" key={p.img + i} onClick={() => setIdx(i)} className={`group relative overflow-hidden rounded-[20px] text-left ${bento ? (spans[i % spans.length] ?? "") : ""}`} aria-label={`Ver foto: ${p.label}`}>
            <img src={p.img} alt={p.label} loading="lazy" className="size-full object-cover transition-transform duration-500 group-hover:scale-105" />
            <span className="absolute inset-0 bg-photo-fade opacity-80" />
            <span className="absolute bottom-3 left-3 right-3 w-fit max-w-[calc(100%-24px)] rounded-full bg-orange px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-deep">{p.label}</span>
          </Button>
        ))}
      </div>
      <Dialog open={idx !== null} onOpenChange={(o) => !o && setIdx(null)}>
        <DialogContent className="max-w-5xl border-none bg-ink p-2 [&>button]:hidden">
          <DialogTitle className="sr-only">{cur?.label ?? "Foto"}</DialogTitle>
          {cur && (
            <div className="relative">
              <img src={cur.img.replace(/w=\d+/, "w=1800")} alt={cur.label} className="max-h-[80vh] w-full rounded-2xl object-contain" />
              <span className="absolute bottom-4 left-4 rounded-full bg-orange px-3 py-1 text-xs font-bold uppercase text-deep">{cur.label}</span>
              <Button variant="unstyled" size="unstyled" onClick={() => go(-1)} aria-label="Anterior" className="absolute left-2 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-full bg-deep/80"><ChevronLeft /></Button>
              <Button variant="unstyled" size="unstyled" onClick={() => go(1)} aria-label="Siguiente" className="absolute right-2 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-full bg-deep/80"><ChevronRight /></Button>
              <Button variant="unstyled" size="unstyled" onClick={() => setIdx(null)} aria-label="Cerrar" className="absolute right-2 top-2 grid size-11 place-items-center rounded-full bg-deep/80"><X /></Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
