import { cleanup, fireEvent, render, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  InstagramViewerDialog,
  type FreshMediaFetcher,
} from "@/components/site/InstagramPortal";
import type { InstagramPost } from "@/types/social";

beforeEach(() => {
  vi.spyOn(HTMLMediaElement.prototype, "play").mockImplementation(() => Promise.resolve());
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const reelWithVideo: InstagramPost = {
  id: "18186703627429321",
  kind: "reel",
  shortcode: "DgeCSxyxASz",
  caption: "Entrenamiento en cancha #AcademiaGedeones",
  thumbnail: "https://cdn.example/thumb.jpg",
  videoUrl: "https://cdn.example/video-old.mp4",
  permalink: "https://www.instagram.com/reel/DgeCSxyxASz/",
  timestamp: "2026-12-03T02:17:19Z",
};

const reelWithoutVideo: InstagramPost = {
  id: "18419480203088709",
  kind: "reel",
  shortcode: "DgktZsJx8rI",
  caption: "Feliz Cumpleaños Gedeones",
  thumbnail: "https://cdn.example/cumple.jpg",
  permalink: "https://www.instagram.com/reel/DgktZsJx8rI/",
  timestamp: "2026-12-05T16:29:18Z",
};

describe("InstagramViewerDialog · cadena de reproducción y pruebas de fallos controlados", () => {
  it("solicita enlace fresco al abrir un reel y actualiza el video directo", async () => {
    const fetcher = vi.fn<FreshMediaFetcher>().mockResolvedValue({
      found: true,
      id: reelWithVideo.id,
      shortcode: "DgeCSxyxASz",
      permalink: reelWithVideo.permalink,
      thumbnail: "https://cdn.example/thumb-fresh.jpg",
      videoUrl: "https://cdn.example/video-fresh.mp4",
      fetchedAt: new Date().toISOString(),
    });

    render(
      <InstagramViewerDialog
        post={reelWithVideo}
        open={true}
        onOpenChange={() => {}}
        fetchFreshMedia={fetcher}
      />,
    );

    await waitFor(() => {
      const video = document.querySelector("video");
      expect(video).not.toBeNull();
      expect(video?.getAttribute("src")).toBe("https://cdn.example/video-fresh.mp4");
    });

    expect(fetcher).toHaveBeenCalledWith({ id: reelWithVideo.id });
    expect(document.body.textContent).not.toContain("El enlace temporal de Instagram caducó");
  });

  it("reintenta una sola vez con force=true cuando el enlace de video caduca y se recupera", async () => {
    const fetcher = vi
      .fn<FreshMediaFetcher>()
      .mockResolvedValueOnce({
        found: true,
        id: reelWithVideo.id,
        permalink: reelWithVideo.permalink,
        videoUrl: "https://cdn.example/video-expired.mp4",
        fetchedAt: new Date().toISOString(),
      })
      .mockResolvedValueOnce({
        found: true,
        id: reelWithVideo.id,
        permalink: reelWithVideo.permalink,
        videoUrl: "https://cdn.example/video-recovered.mp4",
        fetchedAt: new Date().toISOString(),
      });

    render(
      <InstagramViewerDialog
        post={reelWithVideo}
        open={true}
        onOpenChange={() => {}}
        fetchFreshMedia={fetcher}
      />,
    );

    await waitFor(() => {
      expect(document.querySelector("video")?.getAttribute("src")).toBe(
        "https://cdn.example/video-expired.mp4",
      );
    });

    const videoEl = document.querySelector("video");
    expect(videoEl).not.toBeNull();
    fireEvent.error(videoEl!);

    await waitFor(() => {
      expect(document.querySelector("video")?.getAttribute("src")).toBe(
        "https://cdn.example/video-recovered.mp4",
      );
    });

    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(fetcher).toHaveBeenLastCalledWith({ id: reelWithVideo.id, force: true });
  });

  it("cae al embed oficial de Instagram cuando el reel no trae media_url (música con derechos)", async () => {
    const fetcher = vi.fn<FreshMediaFetcher>().mockResolvedValue({
      found: true,
      id: reelWithoutVideo.id,
      shortcode: "DgktZsJx8rI",
      permalink: reelWithoutVideo.permalink,
      thumbnail: reelWithoutVideo.thumbnail,
      fetchedAt: new Date().toISOString(),
    });

    render(
      <InstagramViewerDialog
        post={reelWithoutVideo}
        open={true}
        onOpenChange={() => {}}
        fetchFreshMedia={fetcher}
      />,
    );

    await waitFor(() => {
      const iframe = document.querySelector("iframe");
      expect(iframe).not.toBeNull();
      expect(iframe?.getAttribute("src")).toBe(
        "https://www.instagram.com/reel/DgktZsJx8rI/embed/",
      );
    });

    expect(document.body.textContent).not.toContain("El enlace temporal de Instagram caducó");
  });

  it("cae al embed oficial cuando el video falla incluso después del reintento", async () => {
    const fetcher = vi.fn<FreshMediaFetcher>().mockResolvedValue({
      found: true,
      id: reelWithVideo.id,
      permalink: reelWithVideo.permalink,
      videoUrl: "https://cdn.example/broken.mp4",
      fetchedAt: new Date().toISOString(),
    });

    render(
      <InstagramViewerDialog
        post={reelWithVideo}
        open={true}
        onOpenChange={() => {}}
        fetchFreshMedia={fetcher}
      />,
    );

    await waitFor(() => {
      expect(document.querySelector("video")?.getAttribute("src")).toBe(
        "https://cdn.example/broken.mp4",
      );
    });

    // Primer error -> dispara reintento único
    fireEvent.error(document.querySelector("video")!);
    await waitFor(() => expect(fetcher).toHaveBeenCalledTimes(2));

    // Segundo error -> pasa a embed oficial
    fireEvent.error(document.querySelector("video")!);
    await waitFor(() => {
      const iframe = document.querySelector("iframe");
      expect(iframe?.getAttribute("src")).toBe(
        "https://www.instagram.com/reel/DgeCSxyxASz/embed/",
      );
    });
  });

  it("muestra el mensaje de último recurso autorizado y enlaces directos si fallan video y embed", async () => {
    const brokenPermalinkPost: InstagramPost = {
      ...reelWithoutVideo,
      permalink: "https://www.instagram.com/academiagedeones/",
    };

    const fetcher = vi.fn<FreshMediaFetcher>().mockResolvedValue({
      found: false,
      id: brokenPermalinkPost.id,
      fetchedAt: new Date().toISOString(),
    });

    render(
      <InstagramViewerDialog
        post={brokenPermalinkPost}
        open={true}
        onOpenChange={() => {}}
        fetchFreshMedia={fetcher}
      />,
    );

    await waitFor(() => {
      expect(document.body.textContent).toContain("No pudimos reproducir este video aquí.");
    });

    expect(document.body.textContent).toContain("Ver en Instagram");
    expect(document.body.textContent).toContain("Síguenos en Instagram");
    expect(document.body.textContent).not.toContain("El enlace temporal de Instagram caducó");
  });

  it("en carruseles solicita slides frescos al abrir y muestra fallback limpio si un slide de video falla", async () => {
    const carouselPost: InstagramPost = {
      id: "17914797750667048",
      kind: "carousel",
      shortcode: "DgiVQccmBjd",
      caption: "Entrenamientos semana",
      thumbnail: "https://cdn.example/c-thumb.jpg",
      permalink: "https://www.instagram.com/p/DgiVQccmBjd/",
      timestamp: "2026-12-04T18:19:14Z",
      slides: [{ type: "video", url: "https://cdn.example/c-old.mp4", thumbnail: "https://cdn.example/c-thumb.jpg" }],
    };

    const fetcher = vi.fn<FreshMediaFetcher>().mockResolvedValue({
      found: true,
      id: carouselPost.id,
      permalink: carouselPost.permalink,
      slides: [{ type: "video", url: "https://cdn.example/c-broken.mp4", thumbnail: "https://cdn.example/c-thumb.jpg" }],
      fetchedAt: new Date().toISOString(),
    });

    render(
      <InstagramViewerDialog
        post={carouselPost}
        open={true}
        onOpenChange={() => {}}
        fetchFreshMedia={fetcher}
      />,
    );

    await waitFor(() => {
      expect(document.querySelector("video")?.getAttribute("src")).toBe(
        "https://cdn.example/c-broken.mp4",
      );
    });

    fireEvent.error(document.querySelector("video")!);
    await waitFor(() => expect(fetcher).toHaveBeenCalledTimes(2));

    fireEvent.error(document.querySelector("video")!);
    await waitFor(() => {
      expect(document.body.textContent).toContain("No pudimos reproducir este video aquí.");
      expect(document.body.textContent).toContain("Ver en Instagram");
    });
  });
});
