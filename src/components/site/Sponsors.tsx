import { Award } from "lucide-react";

export function SponsorLogo({ name, big = false }: { name: string; big?: boolean }) {
  return (
    <div className={`group flex items-center justify-center gap-2 rounded-[20px] border border-deep/10 bg-secondary px-4 grayscale transition hover:grayscale-0 ${big ? "h-32" : "h-24"}`}>
      <Award className={`${big ? "size-9" : "size-6"} text-orange opacity-60 transition group-hover:opacity-100`} />
      <span className={`font-display font-black uppercase text-deep/60 transition group-hover:text-deep ${big ? "text-2xl" : "text-lg"}`}>{name}</span>
    </div>
  );
}
