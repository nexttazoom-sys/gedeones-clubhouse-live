export const LOGO_URL = "/images/gedeones-logo.png";

export function Logo({
  className = "h-12 w-auto",
  priority = false,
}: {
  className?: string;
  priority?: boolean;
}) {
  return (
    <img
      src={LOGO_URL}
      alt="Academia Gedeones"
      width={555}
      height={487}
      className={className}
      {...(priority ? { fetchPriority: "high" as const } : { loading: "lazy" as const })}
    />
  );
}
