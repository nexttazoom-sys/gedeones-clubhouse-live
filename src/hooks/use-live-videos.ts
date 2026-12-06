import { useMemo } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { AUTO_REFRESH_MS, AUTO_REFRESH_STALE_MS } from "@/config/autoRefresh.config";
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
  const query = useQuery({
    queryKey: ["gedeones-live-videos", LIVE_CONFIG.maxVideos],
    queryFn: async () => {
      const res = await getYouTubeFeed({ data: { limit: LIVE_CONFIG.maxVideos } });
      if (res.stale && res.videos.length === 0) {
        throw new Error("YouTube feed error");
      }
      return res;
    },
    staleTime: AUTO_REFRESH_STALE_MS,
    refetchInterval: AUTO_REFRESH_MS,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
    placeholderData: keepPreviousData,
    retry: 1,
    retryDelay: 1500,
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
