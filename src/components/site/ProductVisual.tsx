import type { StoreProduct } from "@/types/store";
import { LOGO_URL } from "./Logo";

/** Ilustración de referencia de indumentaria cuando el producto aún no tiene fotos subidas. */
export function ProductVisual({
  product,
  className = "",
}: {
  product: Pick<StoreProduct, "slug" | "name" | "category" | "brand_label">;
  className?: string;
}) {
  const tank = product.category === "basquet";
  const pack = product.slug === "pack-poleron-botella";
  const shorts = product.slug === "short-futbol";
  const cap = product.slug === "jockey";
  const subtitle = (
    product.brand_label ||
    (tank ? "EDICIÓN FUNDADORAS" : product.category === "fit" ? "ENTRENA EN FAMILIA" : "CLUB DEPORTIVO")
  ).toUpperCase();

  return (
    <svg
      viewBox="0 0 400 400"
      role="img"
      aria-label={product.name}
      className={`product-visual ${className}`}
    >
      <rect width="400" height="400" fill="var(--product-background)" />
      <ellipse cx="200" cy="340" rx="115" ry="13" fill="var(--product-shadow)" />
      {cap ? (
        <>
          <path d="M90 227C85 105 285 93 303 224L90 227Z" fill="var(--deep)" />
          <path d="M88 224C115 222 310 220 333 250C341 275 223 289 105 248Z" fill="var(--orange)" />
          <image href={LOGO_URL} x="162" y="154" width="65" height="60" />
        </>
      ) : shorts ? (
        <>
          <path d="M107 91H293L305 302L209 313L200 211L191 313L95 302Z" fill="var(--navy)" />
          <path d="M107 91H293V109H107Z" fill="var(--orange)" />
          <image href={LOGO_URL} x="239" y="141" width="43" height="39" />
        </>
      ) : (
        <>
          {pack && (
            <path
              d="M140 116C135 32 265 32 260 116L225 129H175Z"
              fill="var(--deep)"
              stroke="var(--orange)"
              strokeWidth="4"
            />
          )}
          <path
            d={
              tank
                ? "M145 76L173 82Q200 112 227 82L255 76L272 151L261 310H139L128 151Z"
                : "M142 87L174 78Q200 107 226 78L258 87L320 148L283 184L262 163L267 316H133L138 163L117 184L80 148Z"
            }
            fill={product.category === "fit" ? "var(--orange)" : "var(--navy)"}
            stroke="var(--deep)"
            strokeWidth="3"
          />
          <path
            d="M174 78Q200 113 226 78"
            fill="none"
            stroke={product.category === "fit" ? "var(--deep)" : "var(--orange)"}
            strokeWidth="8"
          />
          {!tank && (
            <>
              <path d="M80 148L117 184L124 176L86 141Z" fill="var(--orange)" />
              <path d="M320 148L283 184L276 176L314 141Z" fill="var(--orange)" />
            </>
          )}
          <image href={LOGO_URL} x="216" y="126" width="39" height="35" />
          <text
            x="200"
            y="203"
            textAnchor="middle"
            fill={product.category === "fit" ? "var(--deep)" : "var(--foreground)"}
            fontFamily="var(--font-display)"
            fontWeight="900"
            fontSize="32"
          >
            GEDEONES
          </text>
          <text
            x="200"
            y="224"
            textAnchor="middle"
            fill={product.category === "fit" ? "var(--deep)" : "var(--orange-light)"}
            fontFamily="var(--font-sans)"
            fontSize="9"
          >
            {subtitle}
          </text>
          <path d="M137 304H263V316H133Z" fill="var(--orange)" />
          {pack && (
            <>
              <rect x="285" y="208" width="48" height="124" rx="12" fill="var(--orange)" />
              <rect x="294" y="193" width="30" height="19" rx="4" fill="var(--deep)" />
              <image href={LOGO_URL} x="292" y="245" width="34" height="32" />
            </>
          )}
        </>
      )}
    </svg>
  );
}
