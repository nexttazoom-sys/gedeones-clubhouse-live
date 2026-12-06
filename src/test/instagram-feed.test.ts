import { describe, expect, it } from "vitest";
import { SOCIAL_CONFIG } from "@/config/social.config";
import {
  MAX_STALE_CACHE_MS,
  buildInstagramEmbedUrl,
  buildPostAlt,
  buildPostAriaLabel,
  clampInstagramLimit,
  decodeInstagramOeTimestamp,
  evaluateTokenStatus,
  extractInstagramShortcode,
  formatFollowers,
  formatRelativePostDate,
  isRecentPost,
  isStaleCacheUsable,
  isValidNumericMediaId,
  normalizeBeholdFeed,
  normalizeMetaFeed,
  sanitizeIncludeTypes,
  tokenizeCaption,
} from "@/lib/instagram-feed-parser";

describe("instagram-feed-parser", () => {
  it("normaliza reels y carruseles de Meta, descarta stories y ordena del más nuevo al más antiguo", () => {
    const raw = [
      {
        id: "old_carousel",
        caption: "Entrenamiento Sub 12 #AcademiaGedeones @academiagedeones",
        media_type: "CAROUSEL_ALBUM",
        media_product_type: "FEED",
        permalink: "https://www.instagram.com/p/old/",
        timestamp: "2026-11-20T15:00:00+0000",
        children: {
          data: [
            { media_type: "IMAGE", media_url: "https://cdn.example/slide1.jpg" },
            {
              media_type: "VIDEO",
              media_url: "https://cdn.example/slide2.mp4",
              thumbnail_url: "https://cdn.example/slide2.jpg",
            },
          ],
        },
      },
      {
        id: "story_skip",
        media_type: "VIDEO",
        media_product_type: "STORY",
        media_url: "https://cdn.example/story.mp4",
        thumbnail_url: "https://cdn.example/story.jpg",
        permalink: "https://www.instagram.com/stories/1/",
        timestamp: "2026-12-01T15:00:00+0000",
      },
      {
        id: "new_reel",
        caption: "Golazo del fin de semana #FutbolFormativo",
        media_type: "VIDEO",
        media_product_type: "REELS",
        media_url: "https://cdn.example/reel.mp4",
        thumbnail_url: "https://cdn.example/reel.jpg",
        permalink: "https://www.instagram.com/reel/new/",
        timestamp: "2026-11-30T18:00:00+0000",
      },
      {
        id: "photo_filtered",
        caption: "Foto simple",
        media_type: "IMAGE",
        media_product_type: "FEED",
        media_url: "https://cdn.example/photo.jpg",
        permalink: "https://www.instagram.com/p/photo/",
        timestamp: "2026-12-01T12:00:00+0000",
      },
    ];

    const posts = normalizeMetaFeed(raw, ["reel", "carousel"], 25);
    expect(posts).toHaveLength(2);
    expect(posts[0]?.id).toBe("new_reel");
    expect(posts[0]?.kind).toBe("reel");
    expect(posts[0]?.videoUrl).toBe("https://cdn.example/reel.mp4");
    expect(posts[1]?.id).toBe("old_carousel");
    expect(posts[1]?.kind).toBe("carousel");
    expect(posts[1]?.slides).toHaveLength(2);
  });

  it("adapta una respuesta JSON de Behold correctamente", () => {
    const sample = {
      username: "@academiagedeones",
      followersCount: 1450,
      profilePictureUrl: "https://cdn.example/avatar.jpg",
      posts: [
        {
          id: "bh_1",
          caption: "Reel de práctica #Gedeones",
          mediaType: "VIDEO",
          isReel: true,
          mediaUrl: "https://cdn.example/v.mp4",
          thumbnailUrl: "https://cdn.example/t.jpg",
          permalink: "https://www.instagram.com/reel/bh1/",
          timestamp: "2026-11-29T12:00:00Z",
        },
      ],
    };

    const { profile, posts } = normalizeBeholdFeed(sample, ["reel", "carousel"], 9);
    expect(profile?.username).toBe("academiagedeones");
    expect(profile?.followersCount).toBe(1450);
    expect(posts).toHaveLength(1);
    expect(posts[0]?.kind).toBe("reel");
  });

  it("valida listas blancas de tipos y límites acotados", () => {
    expect(sanitizeIncludeTypes(["reel", "invalid", "reel", "carousel"])).toEqual([
      "reel",
      "carousel",
    ]);
    expect(sanitizeIncludeTypes(["unknown"])).toEqual(["reel", "carousel"]);
    expect(clampInstagramLimit(99, 25)).toBe(25);
    expect(clampInstagramLimit(0, 25)).toBe(1);
  });

  it("tokeniza texto plano resaltando hashtags y menciones sin HTML", () => {
    const tokens = tokenizeCaption("¡Vamos @academiagedeones! #Futbol #Chile");
    expect(tokens.filter((t) => t.highlight).map((t) => t.text)).toEqual([
      "@academiagedeones",
      "#Futbol",
      "#Chile",
    ]);
  });

  it("genera alt y aria-label accesibles en español y formatea seguidores/fechas", () => {
    expect(buildPostAlt({ caption: "", kind: "reel" })).toBe(
      "Publicación de Instagram de Gedeones",
    );
    expect(buildPostAriaLabel({ caption: "Gran triunfo Sub 10", kind: "reel" })).toBe(
      "Ver reel: Gran triunfo Sub 10",
    );
    expect(buildPostAriaLabel({ caption: "Fotos de la fecha", kind: "carousel" })).toBe(
      "Ver carrusel: Fotos de la fecha",
    );
    expect(formatFollowers(1250)).toMatch(/1\.250 seguidores|1,250 seguidores/);
    expect(formatFollowers(undefined)).toBeNull();
    const now = Date.parse("2026-12-02T12:00:00Z");
    expect(isRecentPost("2026-11-30T12:00:00Z", 7, now)).toBe(true);
    expect(formatRelativePostDate("2026-11-30T12:00:00Z", now)).toBeTruthy();
  });

  it("incluye fotos simples (image) en SOCIAL_CONFIG.includeTypes y conserva reels con mediaUrl null", () => {
    expect(SOCIAL_CONFIG.includeTypes).toContain("reel");
    expect(SOCIAL_CONFIG.includeTypes).toContain("carousel");
    expect(SOCIAL_CONFIG.includeTypes).toContain("image");

    const sample = {
      username: "academiagedeones",
      posts: [
        {
          id: "18052308038819602",
          caption: "Foto del equipo",
          mediaType: "IMAGE",
          mediaUrl: "https://cdn.example/photo.jpg",
          permalink: "https://www.instagram.com/p/DggaNK0xKHS/",
          timestamp: "2026-12-04T00:24:02Z",
        },
        {
          id: "18419480203088709",
          caption: "Feliz Cumpleaños Gedeones",
          mediaType: "VIDEO",
          isReel: true,
          mediaUrl: null,
          thumbnailUrl: "https://cdn.example/cumple.jpg",
          permalink: "https://www.instagram.com/reel/DgktZsJx8rI/",
          timestamp: "2026-12-05T16:29:18Z",
        },
      ],
    };

    const { posts } = normalizeBeholdFeed(sample, SOCIAL_CONFIG.includeTypes, 24);
    expect(posts).toHaveLength(2);
    // Ordenado del más nuevo al más antiguo
    expect(posts[0]?.id).toBe("18419480203088709");
    expect(posts[0]?.kind).toBe("reel");
    expect(posts[0]?.videoUrl).toBeUndefined();
    expect(posts[0]?.shortcode).toBe("DgktZsJx8rI");
    expect(posts[1]?.id).toBe("18052308038819602");
    expect(posts[1]?.kind).toBe("image");
    expect(posts[1]?.shortcode).toBe("DggaNK0xKHS");
  });

  it("valida estrictamente shortcodes, URLs de embed oficial e IDs numéricos", () => {
    expect(extractInstagramShortcode("https://www.instagram.com/reel/DgktZsJx8rI/")).toEqual({
      segment: "reel",
      shortcode: "DgktZsJx8rI",
    });
    expect(buildInstagramEmbedUrl("https://www.instagram.com/reel/DgktZsJx8rI/")).toBe(
      "https://www.instagram.com/reel/DgktZsJx8rI/embed/",
    );
    expect(buildInstagramEmbedUrl("https://www.instagram.com/p/DgiVQccmBjd/")).toBe(
      "https://www.instagram.com/p/DgiVQccmBjd/embed/",
    );

    // Rechaza dominios externos, http, stories o inyección
    expect(buildInstagramEmbedUrl("http://www.instagram.com/reel/DgktZsJx8rI/")).toBeNull();
    expect(buildInstagramEmbedUrl("https://evil.example/reel/DgktZsJx8rI/")).toBeNull();
    expect(buildInstagramEmbedUrl("https://www.instagram.com/stories/academiagedeones/123/")).toBeNull();
    expect(buildInstagramEmbedUrl("https://www.instagram.com/reel/abc?next=evil")).toBeNull();

    expect(isValidNumericMediaId("18419480203088709")).toBe(true);
    expect(isValidNumericMediaId("abc123")).toBe(false);
    expect(isValidNumericMediaId("18419480203088709/../../me")).toBe(false);
  });

  it("decodifica parámetro oe de CDN, acota caché stale a 60 min y evalúa estado de token", () => {
    const nowMs = Date.parse("2026-12-06T18:30:00Z");
    const valid = decodeInstagramOeTimestamp(
      "https://scontent.cdninstagram.com/v/x.jpg?oe=6B1B4A1B",
      nowMs,
    );
    expect(valid?.expired).toBe(false);
    expect(valid?.hex).toBe("6B1B4A1B");
    expect(Date.parse(valid?.expiresAt ?? "")).toBe(0x6b1b4a1b * 1000);

    const expired = decodeInstagramOeTimestamp(
      "https://scontent.cdninstagram.com/v/x.jpg?oe=60000000",
      nowMs,
    );
    expect(expired?.expired).toBe(true);
    expect(decodeInstagramOeTimestamp("https://cdn.example/no-oe.jpg", nowMs)).toBeNull();

    // Límite de caché stale: 60 min máximo
    expect(isStaleCacheUsable(nowMs - 30 * 60 * 1000, nowMs)).toBe(true);
    expect(isStaleCacheUsable(nowMs - MAX_STALE_CACHE_MS, nowMs)).toBe(true);
    expect(isStaleCacheUsable(nowMs - MAX_STALE_CACHE_MS - 1, nowMs)).toBe(false);
    expect(isStaleCacheUsable(nowMs - 65 * 60 * 1000, nowMs)).toBe(false);

    // Evaluación de estado de token
    expect(evaluateTokenStatus({ hasToken: false, nowMs })).toBe("unconfigured");
    expect(evaluateTokenStatus({ hasToken: true, lastErrorCode: 190, nowMs })).toBe("invalid");
    expect(evaluateTokenStatus({ hasToken: true, lastErrorStatus: 429, nowMs })).toBe(
      "rate_limited",
    );
    expect(
      evaluateTokenStatus({
        hasToken: true,
        refreshedAt: new Date(nowMs - 55 * 24 * 60 * 60 * 1000).toISOString(),
        nowMs,
      }),
    ).toBe("expiring");
    expect(
      evaluateTokenStatus({
        hasToken: true,
        refreshedAt: new Date(nowMs - 5 * 24 * 60 * 60 * 1000).toISOString(),
        nowMs,
      }),
    ).toBe("ok");
  });
});
