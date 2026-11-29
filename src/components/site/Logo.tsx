import logo from "@/assets/gedeones-logo.png.asset.json";

export const LOGO_URL = logo.url;

export function Logo({ className = "h-12 w-auto", priority = false }: { className?: string; priority?: boolean }) {
  return (
    <img
      src={logo.url}
      alt="Academia Gedeones"
      width={555}
      height={487}
      className={className}
      {...(priority ? { fetchPriority: "high" as const } : { loading: "lazy" as const })}
    />
  );
}
