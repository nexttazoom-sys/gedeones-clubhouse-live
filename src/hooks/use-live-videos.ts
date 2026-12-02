import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { LIVE_CONFIG } from "@/config/live.config";
import { FALLBACK_LIVE_VIDEOS } from "@/data/live-videos";
import { getYouTubeFeed } from "@/lib/youtube-feed.functions";
import {
  isRecentVideo,
  selectFeaturedByViews,
  type LiveFeedVideo,
} from "@/lib/youtube-feed-parser";

const FALLBACK_BY_ID = new Map(FALLBACK_LIVE_VIDEOS.map((v) => [v.id, v]));

function mergeKnownMetadata(videos: LiveFeedVideo[]): LiveFeedVideo[] {
  return videos.map((video) => {
    const known = FALLBACK_BY_ID.get(video.id);
    if (!known) return video;
    return {
      ...video,
      duration: video.duration ?? known.duration,
      embeddable: video.embeddable ?? known.embeddable,
    };
  });
}

export function useLiveVideos() {
  const refreshMs = LIVE_CONFIG.refreshMinutes * 60 * 1000;

  const query = useQuery({
    queryKey: ["gedeones-live-videos", LIVE_CONFIG.maxVideos],
    queryFn: async () => {
      try {
        return await getYouTubeFeed({ data: { limit: LIVE_CONFIG.maxVideos } });
      } catch {
        return null;
      }
    },
    staleTime: refreshMs,
    refetchInterval: refreshMs,
    refetchOnWindowFocus: true,
    retry: 1,
  });

  const resolved = useMemo(() => {
    const liveVideos = query.data?.videos ?? [];
    const hasLiveVideos = liveVideos.length > 0;
    const source = hasLiveVideos ? mergeKnownMetadata(liveVideos) : FALLBACK_LIVE_VIDEOS;
    const { featured, rest, ordered } = selectFeaturedByViews(source);
    const isFallback = !hasLiveVideos;
    const hasNewVideo = ordered.some((video) =>
      isRecentVideo(video.publishedAt, LIVE_CONFIG.newBadgeDays),
    );

    return {
      featured,
      rest,
      all: ordered,
      isFallback,
      hasNewVideo,
      stale: query.data?.stale ?? isFallback,
      fetchedAt: query.data?.fetchedAt ?? null,
    };
  }, [query.data]);

  return {
    ...resolved,
    isLoading: query.isLoading,
  };
}
