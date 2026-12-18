import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  SEED_GALLERY_PHOTOS,
  filterGalleryPhotos,
  sortGalleryPhotos,
  validateGalleryImageFile,
} from "@/lib/gallery";
import {
  clampAlbumsLimit,
  formatAlbumDateEsCL,
  isMetaAuthError,
  isRecentAlbum,
  isValidNumericAlbumId,
  isValidPagingCursor,
  normalizeFacebookAlbums,
  normalizeFacebookPhotos,
} from "@/lib/facebook-albums-parser";

const getAlbumsMock = vi.fn();
const getPhotosMock = vi.fn();

vi.mock("@tanstack/react-router", async () => {
  const actual = await vi.importActual<typeof import("@tanstack/react-router")>(
    "@tanstack/react-router",
  );
  return {
    ...actual,
    Link: ({ to, children, ...rest }: { to: string; children: ReactNode }) => (
      <a href={to} {...rest}>
        {children}
      </a>
    ),
  };
});

vi.mock("@/hooks/use-facebook-albums", () => ({
  useFacebookAlbums: () =>
    getAlbumsMock() ?? { albums: [], isLoading: false, isFallback: true, fetchedAt: null },
  useFacebookAlbumPhotos: () =>
    getPhotosMock() ?? {
      photos: [],
      isLoading: false,
      isFetchingNextPage: false,
      hasNextPage: false,
      fetchNextPage: vi.fn(),
      isError: false,
    },
}));

import { FacebookAlbumsSection } from "@/components/site/FacebookAlbumsSection";
import { Route as GaleriaRoute } from "@/routes/galeria";

function renderWithQuery(ui: ReactNode) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

afterEach(() => {
  cleanup();
  getAlbumsMock.mockReset();
  getPhotosMock.mockReset();
});

describe("Tarea A: Lógica de galería automática", () => {
  it("contiene exactamente las 12 fotos actuales en el seed con sus categorías correctas", () => {
    expect(SEED_GALLERY_PHOTOS).toHaveLength(12);
    expect(SEED_GALLERY_PHOTOS[0]?.label).toBe("Fútbol Sub 12");
    expect(SEED_GALLERY_PHOTOS[0]?.category).toBe("futbol");
    expect(SEED_GALLERY_PHOTOS[3]?.category).toBe("arqueros");
    expect(SEED_GALLERY_PHOTOS[4]?.category).toBe("sabado-familiar");
    expect(SEED_GALLERY_PHOTOS[11]?.label).toBe("Sábado familiar");
  });

  it("ordena primero fotos nuevas (sort_order=0, más recientes primero) y luego sort_order manual", () => {
    const sorted = sortGalleryPhotos([
      {
        id: "seed-1",
        src: "/a.jpg",
        storage_path: null,
        alt: "A",
        label: "A",
        category: "futbol",
        published: true,
        sort_order: 2,
        created_at: "2026-01-10T10:00:00Z",
      },
      {
        id: "new-old",
        src: "/b.jpg",
        storage_path: "gallery/b.webp",
        alt: "B",
        label: "B",
        category: "futbol",
        published: true,
        sort_order: 0,
        created_at: "2026-12-01T10:00:00Z",
      },
      {
        id: "new-latest",
        src: "/c.jpg",
        storage_path: "gallery/c.webp",
        alt: "C",
        label: "C",
        category: "general",
        published: true,
        sort_order: 0,
        created_at: "2026-12-04T10:00:00Z",
      },
      {
        id: "seed-0",
        src: "/d.jpg",
        storage_path: null,
        alt: "D",
        label: "D",
        category: "futbol",
        published: true,
        sort_order: 1,
        created_at: "2026-01-15T10:00:00Z",
      },
    ]);

    expect(sorted.map((p) => p.id)).toEqual(["new-latest", "new-old", "seed-0", "seed-1"]);
  });

  it("categoría `general` aparece solo en Todas y no en filtros específicos", () => {
    const photos = [
      ...SEED_GALLERY_PHOTOS.slice(0, 2),
      {
        id: "gen-1",
        src: "/g.webp",
        storage_path: "gallery/g.webp",
        alt: "General",
        label: "Aniversario",
        category: "general" as const,
        published: true,
        sort_order: 0,
        created_at: "2026-12-04T10:00:00Z",
      },
    ];
    expect(filterGalleryPhotos(photos, "todas").some((p) => p.id === "gen-1")).toBe(true);
    expect(filterGalleryPhotos(photos, "futbol").some((p) => p.id === "gen-1")).toBe(false);
  });

  it("valida tipo MIME (JPG/PNG/WebP) y límite de 8 MB", () => {
    expect(validateGalleryImageFile({ type: "image/jpeg", size: 1024 })).toBeNull();
    expect(validateGalleryImageFile({ type: "image/webp", size: 8 * 1024 * 1024 })).toBeNull();
    expect(validateGalleryImageFile({ type: "image/gif", size: 1024 })).toMatch(/Formato/);
    expect(validateGalleryImageFile({ type: "image/png", size: 9 * 1024 * 1024 })).toMatch(/8 MB/);
  });
});

describe("Tarea B: Parser y seguridad de Facebook Graph API", () => {
  it("filtra álbumes del sistema y vacíos, ordena por created_time DESC y elige portada media (~720-1080px)", () => {
    const albums = normalizeFacebookAlbums(
      [
        {
          id: "1000001",
          name: "Fotos de perfil",
          type: "profile",
          count: 10,
          created_time: "2026-12-04T10:00:00Z",
        },
        {
          id: "1000002",
          name: "Álbum vacío",
          type: "normal",
          count: 0,
          created_time: "2026-12-04T10:00:00Z",
        },
        {
          id: "1000003",
          name: "Torneo Primavera",
          type: "normal",
          count: 18,
          created_time: "2026-11-15T12:00:00Z",
          cover_photo: {
            images: [
              { source: "https://cdn.fb.example/2048.jpg", width: 2048 },
              { source: "https://cdn.fb.example/960.jpg", width: 960 },
              { source: "https://cdn.fb.example/320.jpg", width: 320 },
            ],
          },
        },
        {
          id: "1000004",
          name: "Jornada Sábado Reciente",
          type: "normal",
          count: 32,
          created_time: "2026-12-03T18:00:00Z",
          link: "https://www.facebook.com/media/set/?set=a.1000004",
        },
      ],
      4,
    );

    expect(albums).toHaveLength(2);
    expect(albums[0]?.id).toBe("1000004");
    expect(albums[1]?.id).toBe("1000003");
    expect(albums[1]?.cover).toBe("https://cdn.fb.example/960.jpg");
  });

  it("valida albumId numérico, cursores seguros, límites y detección de token vencido", () => {
    expect(isValidNumericAlbumId("100057615362219")).toBe(true);
    expect(isValidNumericAlbumId("abc123")).toBe(false);
    expect(isValidNumericAlbumId("1000/../../etc")).toBe(false);
    expect(isValidPagingCursor("QVFIUk123_abc-==")).toBe(true);
    expect(isValidPagingCursor("bad cursor; DROP TABLE")).toBe(false);
    expect(clampAlbumsLimit(99)).toBe(12);
    expect(clampAlbumsLimit(0)).toBe(1);
    expect(isMetaAuthError(400, { error: { code: 190, type: "OAuthException" } }).isAuthError).toBe(
      true,
    );
    expect(
      isRecentAlbum("2026-12-02T12:00:00Z", new Date("2026-12-04T12:00:00Z")),
    ).toBe(true);
    expect(
      isRecentAlbum("2026-11-01T12:00:00Z", new Date("2026-12-04T12:00:00Z")),
    ).toBe(false);
    expect(formatAlbumDateEsCL("2026-12-04T15:00:00Z")).toContain("2026");

    const photos = normalizeFacebookPhotos([
      {
        id: "999",
        name: "Gol en torneo",
        images: [
          { source: "https://cdn.fb.example/full.jpg", width: 1600, height: 1200 },
          { source: "https://cdn.fb.example/thumb.jpg", width: 640, height: 480 },
        ],
      },
    ]);
    expect(photos[0]).toMatchObject({
      id: "999",
      thumb: "https://cdn.fb.example/thumb.jpg",
      full: "https://cdn.fb.example/full.jpg",
    });
  });

  it("muestra el respaldo de 4 fotos estáticas y botón a Facebook cuando el token no está cargado", async () => {
    getAlbumsMock.mockReturnValue({
      albums: [],
      isLoading: false,
      isFallback: true,
      fetchedAt: null,
    });

    const staticPhotos = [
      { img: "/f1.jpg", label: "Fútbol Sub 12" },
      { img: "/f2.jpg", label: "Arqueros" },
      { img: "/f3.jpg", label: "Fútbol Sub 10" },
      { img: "/f4.jpg", label: "Fútbol Sub 14" },
    ];

    const { findByText, container } = renderWithQuery(
      <FacebookAlbumsSection
        staticPhotos={staticPhotos}
        onSelectAlbum={vi.fn()}
        embedUrlOverride=""
      />,
    );

    expect(await findByText("Fútbol Sub 12")).toBeTruthy();
    expect(container.innerHTML).toContain("Ver todo →");
    const fbLink = container.querySelector(
      'a[href="https://www.facebook.com/profile.php?id=100057615362219&sk=photos_albums"]',
    );
    expect(fbLink).not.toBeNull();
    expect(fbLink?.getAttribute("rel")).toBe("noopener noreferrer");
  });

  it("muestra las tarjetas de álbumes de Facebook y abre el visor al hacer clic", async () => {
    getAlbumsMock.mockReturnValue({
      isLoading: false,
      isFallback: false,
      fetchedAt: new Date().toISOString(),
      albums: [
        {
          id: "900001",
          name: "Fecha 5 Liga Formativa",
          createdTime: new Date().toISOString(),
          count: 24,
          link: "https://www.facebook.com/media/set/?set=a.900001",
          cover: "https://cdn.fb.example/cover1.jpg",
        },
      ],
    });
    getPhotosMock.mockReturnValue({
      photos: [
        {
          id: "p1",
          thumb: "https://cdn.fb.example/p1-thumb.jpg",
          full: "https://cdn.fb.example/p1-full.jpg",
        },
      ],
      isLoading: false,
      isFetchingNextPage: false,
      hasNextPage: false,
      fetchNextPage: vi.fn(),
      isError: false,
    });

    const onSelectAlbum = vi.fn();
    const { findByText, container } = renderWithQuery(
      <FacebookAlbumsSection
        staticPhotos={[]}
        onSelectAlbum={onSelectAlbum}
        embedUrlOverride=""
      />,
    );

    const cardHeading = await findByText("Fecha 5 Liga Formativa");
    expect(container.innerHTML).toContain("24 fotos");
    expect(container.innerHTML).toContain("Ver todos los álbumes en Facebook");
    expect(container.innerHTML).toContain("Síguenos en Facebook");

    fireEvent.click(cardHeading.closest("button")!);
    expect(onSelectAlbum).toHaveBeenCalledWith("900001");
  });

  it("renderiza el widget activo de SociableKIT (#25734071) configurado en facebook.config.ts", () => {
    const { container } = renderWithQuery(
      <FacebookAlbumsSection staticPhotos={[]} onSelectAlbum={vi.fn()} />,
    );

    const iframe = container.querySelector("iframe");
    expect(iframe).not.toBeNull();
    expect(iframe?.getAttribute("src")).toBe(
      "https://widgets.sociablekit.com/facebook-photo-album-single/iframe/25734071",
    );
    expect(container.innerHTML).toContain("Ver todos los álbumes en Facebook");
  });

  it("/galeria muestra el mismo widget SociableKIT (#25734071) en la sección Fotos del club", () => {
    const searchSpy = vi.spyOn(GaleriaRoute, "useSearch").mockReturnValue({});
    const navSpy = vi.spyOn(GaleriaRoute, "useNavigate").mockReturnValue(vi.fn());
    try {
      const GaleriaPage = GaleriaRoute.options.component!;
      const { container } = renderWithQuery(<GaleriaPage />);
      expect(container.innerHTML).toContain("Fotos del club");
      const iframe = container.querySelector(
        'iframe[src="https://widgets.sociablekit.com/facebook-photo-album-single/iframe/25734071"]',
      );
      expect(iframe).not.toBeNull();
    } finally {
      searchSpy.mockRestore();
      navSpy.mockRestore();
    }
  });
});
