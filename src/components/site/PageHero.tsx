import type { ReactNode } from "react";
import { container, eyebrow } from "./ui";

export function PageHero({ img, kicker, title, children }: { img: string; kicker: string; title: ReactNode; children?: ReactNode }) {
  return (
    <section className="relative flex min-h-[70vh] items-end overflow-hidden pt-32">
      <img src={img} alt="" fetchPriority="high" className="absolute inset-0 size-full object-cover" />
      <div className="absolute inset-0 bg-photo-fade" />
      <div className="absolute inset-0 bg-deep/30" />
      <div className={`${container} relative pb-14`}>
        <p className={eyebrow}>{kicker}</p>
        <h1 className="mt-4 max-w-4xl text-6xl sm:text-8xl">{title}</h1>
        {children}
      </div>
    </section>
  );
}
