import { useRef, useEffect } from 'react';
import videojs from 'video.js';
import 'video.js/dist/video-js.css';

interface VideoPlayerProps {
  src: string;
  startTime?: number;
  onTimeUpdate?: (time: number) => void;
}

export default function VideoPlayer({ src, startTime, onTimeUpdate }: VideoPlayerProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const playerRef = useRef<ReturnType<typeof videojs> | null>(null);

  useEffect(() => {
    if (!videoRef.current) return;

    const player = videojs(videoRef.current, {
      controls: true,
      responsive: true,
      fluid: true,
      sources: [{ src, type: 'video/mp4' }],
    });

    playerRef.current = player;

    if (onTimeUpdate) {
      player.on('timeupdate', () => onTimeUpdate(player.currentTime() || 0));
    }

    return () => { player.dispose(); };
  }, [src]);

  useEffect(() => {
    if (playerRef.current && startTime !== undefined) {
      playerRef.current.currentTime(startTime);
    }
  }, [startTime]);

  return (
    <div data-vjs-player>
      <video ref={videoRef} className="video-js vjs-big-play-centered" />
    </div>
  );
}
