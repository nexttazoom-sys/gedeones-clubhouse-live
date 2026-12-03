import { CalendarClock } from "lucide-react";

export function ComingSoonBlock({ title, text }: { title: string; text: string }) {
  return (
    <div className="rounded-[20px] border border-orange/40 border-t-4 border-t-orange bg-navy p-8 sm:p-12">
      <div className="flex flex-col items-start gap-5 sm:flex-row sm:items-center">
        <span className="grid size-14 shrink-0 place-items-center rounded-full bg-deep text-orange-light ring-1 ring-orange/30">
          <CalendarClock className="size-7" aria-hidden />
        </span>
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.25em] text-orange-light">
            Próximamente
          </p>
          <h2 className="mt-2 text-4xl sm:text-5xl">{title}</h2>
          <p className="mt-3 max-w-2xl text-base leading-relaxed text-mist">{text}</p>
        </div>
      </div>
    </div>
  );
}
