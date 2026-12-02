import { describe, expect, it } from "vitest";
import {
  cleanVideoTitle,
  deriveLiveCategory,
  extractChannelIdFromHtml,
  formatLiveDate,
  formatViews,
  isRecentVideo,
  parseYouTubeRssXml,
  selectFeaturedByViews,
} from "@/lib/youtube-feed-parser";

describe("youtube-feed-parser", () => {
  it("limpia emojis, hashtags, EN VIVO y mayúsculas totales", () => {
    expect(
      cleanVideoTitle(
        "⚽🔥 ACADEMIA GEDEONES VS E.F.F.C. | SUB 10 | ¡LAS MEJORES JUGADAS! 🦅🏆 #Futbol #Chile",
      ),
    ).toBe("Academia Gedeones vs. E.F.F.C. · Sub 10 · Las Mejores Jugadas");

    expect(cleanVideoTitle("[EN VIVO] Básquet Femenino · Partido amistoso #basquet")).toBe(
      "Básquet Femenino · Partido amistoso",
    );
  });

  it("deriva categorías por palabras clave sin importar tildes ni mayúsculas", () => {
    expect(deriveLiveCategory("Básquet Femenino · Partido amistoso")).toBe("basquet");
    expect(deriveLiveCategory("Torneo de BALONCESTO Sub 14")).toBe("basquet");
    expect(deriveLiveCategory("Academia Gedeones vs. E.F.F.C. · Sub 10")).toBe("futbol");
    expect(deriveLiveCategory("Clínica de arqueros · Fecha 3")).toBe("futbol");
    expect(deriveLiveCategory("Presentación temporada 2027 del club")).toBe("general");
  });

  it("parsea RSS de YouTube, descarta Shorts, deduplica y ordena del más nuevo al más antiguo", () => {
    const sampleXml = `<?xml version="1.0" encoding="UTF-8"?>
<feed xmlns:yt="http://www.youtube.com/xml/schemas/2015" xmlns:media="http://search.yahoo.com/mrss/">
  <entry>
    <yt:videoId>OLDVIDEO001</yt:videoId>
    <title>⚽ SUB 12 | GEDEONES VS RIVAL A</title>
    <link rel="alternate" href="https://www.youtube.com/watch?v=OLDVIDEO001"/>
    <published>2026-10-01T12:00:00+00:00</published>
    <media:group><media:community><media:statistics views="42"/></media:community></media:group>
  </entry>
  <entry>
    <yt:videoId>SHORTVID001</yt:videoId>
    <title>Entrenamiento corto #Shorts</title>
    <link rel="alternate" href="https://www.youtube.com/shorts/SHORTVID001"/>
    <published>2026-11-30T12:00:00+00:00</published>
  </entry>
  <entry>
    <yt:videoId>NEWVIDEO001</yt:videoId>
    <title>Básquet Femenino · Amistoso debut</title>
    <link rel="alternate" href="https://www.youtube.com/watch?v=NEWVIDEO001"/>
    <published>2026-11-29T16:15:32+00:00</published>
    <media:group><media:community><media:statistics views="120"/></media:community></media:group>
  </entry>
  <entry>
    <yt:videoId>NEWVIDEO001</yt:videoId>
    <title>Duplicado</title>
    <link rel="alternate" href="https://www.youtube.com/watch?v=NEWVIDEO001"/>
    <published>2026-11-29T16:15:32+00:00</published>
  </entry>
</feed>`;

    const videos = parseYouTubeRssXml(sampleXml, 15);
    expect(videos).toHaveLength(2);
    expect(videos[0]?.id).toBe("NEWVIDEO001");
    expect(videos[0]?.category).toBe("basquet");
    expect(videos[0]?.views).toBe(120);
    expect(videos[1]?.id).toBe("OLDVIDEO001");
    expect(videos[1]?.category).toBe("futbol");
  });

  it("extrae channelId desde HTML del canal", () => {
    expect(extractChannelIdFromHtml('{"channelId":"UCcgT1OgA6BzaZC73Ols_Wig"}')).toBe(
      "UCcgT1OgA6BzaZC73Ols_Wig",
    );
  });

  it("formatea fechas en español de Chile y detecta videos recientes", () => {
    expect(formatLiveDate("2026-11-29T16:15:32+00:00")).toContain("2026");
    expect(formatLiveDate(undefined)).toBeNull();
    const now = Date.parse("2026-12-02T12:00:00Z");
    expect(isRecentVideo("2026-11-29T16:15:32+00:00", 7, now)).toBe(true);
    expect(isRecentVideo("2026-10-04T15:00:24+00:00", 7, now)).toBe(false);
  });

  it("selecciona como video principal el que tiene más vistas y deja el resto del más nuevo al más antiguo", () => {
    const sample = [
      {
        id: "NEWEST",
        title: "Partido recién subido",
        publishedAt: "2026-12-01T15:00:00+00:00",
        thumbnail: "https://i.ytimg.com/vi/NEWEST/maxresdefault.jpg",
        category: "futbol" as const,
        views: 25,
      },
      {
        id: "MOST_VIEWED",
        title: "Partido más visto",
        publishedAt: "2026-10-04T15:00:24+00:00",
        thumbnail: "https://i.ytimg.com/vi/MOST_VIEWED/maxresdefault.jpg",
        category: "futbol" as const,
        views: 110,
      },
      {
        id: "MIDDLE",
        title: "Partido intermedio",
        publishedAt: "2026-11-17T15:00:04+00:00",
        thumbnail: "https://i.ytimg.com/vi/MIDDLE/maxresdefault.jpg",
        category: "futbol" as const,
        views: 64,
      },
    ];

    const { featured, rest, ordered } = selectFeaturedByViews(sample);
    expect(featured?.id).toBe("MOST_VIEWED");
    expect(rest.map((v) => v.id)).toEqual(["NEWEST", "MIDDLE"]);
    expect(ordered.map((v) => v.id)).toEqual(["MOST_VIEWED", "NEWEST", "MIDDLE"]);
    expect(formatViews(110)).toBe("110 vistas");
    expect(formatViews(1)).toBe("1 vista");
    expect(formatViews(undefined)).toBeNull();
  });
});
