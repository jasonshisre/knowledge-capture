import { useState, useEffect, useCallback } from 'react';
import { api } from '../lib/api';

interface Video {
  videoId: string;
  title: string;
  description?: string;
  status: string;
  uploadDate: string;
  summary?: string;
  keyConcepts?: Array<{ concept: string; definition: string; timestamp: string; timestampSeconds: number }>;
  actionItems?: Array<{ item: string; timestamp: string; timestampSeconds: number }>;
  segments?: Array<{ segmentId: string; startTime: number; endTime: number; topic: string; visualDescription: string }>;
}

export function useVideo(videoId?: string) {
  const [video, setVideo] = useState<Video | null>(null);
  const [videos, setVideos] = useState<Video[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  const fetchVideo = useCallback(async (id: string) => {
    setIsLoading(true);
    try {
      const data = await api.getVideo(id);
      setVideo(data);
    } finally {
      setIsLoading(false);
    }
  }, []);

  const fetchVideos = useCallback(async () => {
    setIsLoading(true);
    try {
      const { videos } = await api.listVideos();
      setVideos(videos);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (videoId) fetchVideo(videoId);
    else fetchVideos();
  }, [videoId, fetchVideo, fetchVideos]);

  return { video, videos, isLoading, refetch: videoId ? () => fetchVideo(videoId) : fetchVideos };
}
