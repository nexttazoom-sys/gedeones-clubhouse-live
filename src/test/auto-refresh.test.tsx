import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, render, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  AUTO_REFRESH_MINUTES,
  AUTO_REFRESH_MS,
  AUTO_REFRESH_STALE_MS,
  DEFAULT_SERVER_CACHE_TTL_SECONDS,
  resolveServerCacheTtlMs,
} from "@/config/autoRefresh.config";
import { FACEBOOK_CONFIG } from "@/config/facebook.config";
import { LIVE_CONFIG } from "@/config/live.config";
import { SOCIAL_CONFIG } from "@/config/social.config";
import { useInstagramFeed } from "@/hooks/use-instagram-feed";
import { usePinnedItem } from "@/hooks/use-pinned-item";
import type { InstagramFeedResponse } from "@/types/social";

const { mockGetInstagramFeed } = vi.hoisted(() => ({
  mockGetInstagramFeed: vi.fn<() => Promise<InstagramFeedResponse>>(),
}));

vi.mock("@/lib/instagram-feed.functions", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/instagram-feed.functions")>();
  return {
    ...actual,
    getInstagramFeed: mockGetInstagramFeed,
  };
});

afterEach(() => {
  cleanup();
  mockGetInstagramFeed.mockReset();
  vi.restoreAllMocks();
});

describe("Actualización automática unificada cada 5 minutos", () => {
  it("usa una única fuente de verdad (AUTO_REFRESH_MINUTES = 5) en Instagram, Facebook y YouTube", () => {
    expect(AUTO_REFRESH_MINUTES).toBe(5);
    expect(AUTO_REFRESH_MS).toBe(5 * 60 * 1000);
    expect(AUTO_REFRESH_STALE_MS).toBe(4 * 60 * 1000);
    expect(DEFAULT_SERVER_CACHE_TTL_SECONDS).toBe(240);
    expect(DEFAULT_SERVER_CACHE_TTL_SECONDS * 1000).toBeLessThan(AUTO_REFRESH_MS);

    expect(SOCIAL_CONFIG.refreshMinutes).toBe(AUTO_REFRESH_MINUTES);
    expect(FACEBOOK_CONFIG.refreshMinutes).toBe(AUTO_REFRESH_MINUTES);
    expect(LIVE_CONFIG.refreshMinutes).toBe(AUTO_REFRESH_MINUTES);

    expect(resolveServerCacheTtlMs(undefined)).toBe(240_000);
    expect(resolveServerCacheTtlMs("180")).toBe(180_000);
    expect(resolveServerCacheTtlMs("invalid")).toBe(240_000);
  });

  it("comparte una sola petición entre múltiples consumidores, agrega nuevos ítems sin skeletons y conserva datos ante error", async () => {
    let callCount = 0;
    mockGetInstagramFeed.mockImplementation(async () => {
      callCount += 1;
      if (callCount === 1) {
        return {
          configured: true,
          profile: { username: "academiagedeones" },
          fetchedAt: "2026-12-05T12:05:00Z",
          stale: false,
          posts: [
            {
              id: "ig-1",
              kind: "reel",
              caption: "Publicación inicial",
              videoUrl: "https://cdn.example/1.mp4",
              thumbnail: "https://cdn.example/1.jpg",
              permalink: "https://www.instagram.com/reel/ig1/",
              timestamp: "2026-12-05T12:00:00Z",
            },
          ],
        };
      }
      if (callCount === 2) {
        return {
          configured: true,
          profile: { username: "academiagedeones" },
          fetchedAt: "2026-12-06T12:05:00Z",
          stale: false,
          posts: [
            {
              id: "ig-2-new",
              kind: "reel",
              caption: "Publicación nueva recién subida",
              videoUrl: "https://cdn.example/2.mp4",
              thumbnail: "https://cdn.example/2.jpg",
              permalink: "https://www.instagram.com/reel/ig2/",
              timestamp: "2026-12-06T12:00:00Z",
            },
            {
              id: "ig-1",
              kind: "reel",
              caption: "Publicación inicial",
              videoUrl: "https://cdn.example/1.mp4",
              thumbnail: "https://cdn.example/1.jpg",
              permalink: "https://www.instagram.com/reel/ig1/",
              timestamp: "2026-12-05T12:00:00Z",
            },
          ],
        };
      }
      // 3er ciclo: fallo simulado en segundo plano
      return {
        configured: true,
        error: true,
        profile: null,
        posts: [],
        fetchedAt: "2026-12-06T12:10:00Z",
        stale: false,
      };
    });

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    function DualConsumers() {
      const home = useInstagramFeed({ limit: 9 });
      const gallery = useInstagramFeed({ limit: 25 });
      return (
        <div>
          <span data-testid="loading">{String(home.isLoading)}</span>
          <span data-testid="home-first">{home.posts[0]?.id ?? "none"}</span>
          <span data-testid="gallery-count">{gallery.posts.length}</span>
        </div>
      );
    }

    const { getByTestId } = render(
      <QueryClientProvider client={queryClient}>
        <DualConsumers />
      </QueryClientProvider>,
    );

    await waitFor(() => expect(getByTestId("home-first").textContent).toBe("ig-1"));
    // Ambos consumidores compartieron UNA sola petición
    expect(mockGetInstagramFeed).toHaveBeenCalledTimes(1);
    expect(getByTestId("loading").textContent).toBe("false");

    // Refresco en segundo plano con nuevo ítem al inicio
    await act(async () => {
      await queryClient.invalidateQueries({ queryKey: ["gedeones-instagram-feed"] });
    });

    await waitFor(() => expect(getByTestId("home-first").textContent).toBe("ig-2-new"));
    expect(getByTestId("gallery-count").textContent).toBe("2");
    expect(getByTestId("loading").textContent).toBe("false");

    // Refresco fallido: debe conservar ig-2-new sin borrar datos ni activar fallback
    await act(async () => {
      await queryClient.refetchQueries({ queryKey: ["gedeones-instagram-feed"] });
    });

    expect(getByTestId("home-first").textContent).toBe("ig-2-new");
    expect(getByTestId("gallery-count").textContent).toBe("2");
  });

  it("usePinnedItem mantiene estable el visor abierto aunque el refresco cambie o quite el elemento de la lista", () => {
    const initialA = { id: "v1", title: "Partido 1", url: "https://signed.v1/1" };
    const initialB = { id: "v2", title: "Partido 2", url: "https://signed.v1/2" };

    const seenRefs: Array<typeof initialA | null> = [];

    function Harness({
      activeId,
      items,
    }: {
      activeId: string | undefined;
      items: Array<typeof initialA>;
    }) {
      const active = usePinnedItem(activeId, items);
      seenRefs.push(active);
      return (
        <div>
          <span data-testid="open-id">{active?.id ?? "closed"}</span>
          <span data-testid="open-url">{active?.url ?? "none"}</span>
        </div>
      );
    }

    const { rerender, getByTestId } = render(
      <Harness activeId="v2" items={[initialA, initialB]} />,
    );
    expect(getByTestId("open-id").textContent).toBe("v2");
    expect(getByTestId("open-url").textContent).toBe("https://signed.v1/2");

    // Simula refresco: entra un nuevo video v3 y v2 sale de la lista
    const refreshedNew = { id: "v3", title: "Partido 3 Nuevo", url: "https://signed.v2/3" };
    const refreshedA = { id: "v1", title: "Partido 1", url: "https://signed.v2/1" };
    rerender(<Harness activeId="v2" items={[refreshedNew, refreshedA]} />);

    // El visor sigue abierto en v2 con la MISMA referencia sin reiniciar reproducción
    expect(getByTestId("open-id").textContent).toBe("v2");
    expect(getByTestId("open-url").textContent).toBe("https://signed.v1/2");
    expect(seenRefs.at(-1)).toBe(initialB);

    // Solo se cierra cuando el visitante cierra el visor (activeId = undefined)
    rerender(<Harness activeId={undefined} items={[refreshedNew, refreshedA]} />);
    expect(getByTestId("open-id").textContent).toBe("closed");
  });
});

// Evita advertencia de tipo sin uso en JSX helper
export type _EnsureReactNode = ReactNode;
