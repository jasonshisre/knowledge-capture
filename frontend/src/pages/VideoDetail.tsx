import { useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { useVideo } from '../hooks/useVideo';
import VideoPlayer from '../components/VideoPlayer';
import VideoSummary from '../components/VideoSummary';
import KeyConcepts from '../components/KeyConcepts';
import ActionItems from '../components/ActionItems';
import SegmentTimeline from '../components/SegmentTimeline';

export default function VideoDetail() {
  const { id } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const initialTime = Number(searchParams.get('t')) || 0;
  const { video, isLoading } = useVideo(id);
  const [currentTime, setCurrentTime] = useState(0);
  const [seekTo, setSeekTo] = useState<number | undefined>(initialTime || undefined);

  if (isLoading) return <p className="text-gray-500">Loading...</p>;
  if (!video) return <p className="text-gray-500">Video not found.</p>;

  const videoSrc = `${import.meta.env.VITE_CDN_URL || ''}/videos/${video.videoId}`;

  function handleTimestampClick(seconds: number) {
    setSeekTo(seconds);
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">{video.title}</h1>

      {video.status === 'processing' && (
        <div className="bg-yellow-50 border border-yellow-200 rounded-md p-4 text-yellow-800">
          Video is being processed. Analysis will appear here once complete.
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <VideoPlayer src={videoSrc} startTime={seekTo} onTimeUpdate={setCurrentTime} />
          <VideoSummary summary={video.summary} />
        </div>
        <div className="space-y-6">
          <SegmentTimeline segments={video.segments} currentTime={currentTime} onSegmentClick={handleTimestampClick} />
          <KeyConcepts concepts={video.keyConcepts} onTimestampClick={handleTimestampClick} />
          <ActionItems items={video.actionItems} onTimestampClick={handleTimestampClick} />
        </div>
      </div>
    </div>
  );
}
