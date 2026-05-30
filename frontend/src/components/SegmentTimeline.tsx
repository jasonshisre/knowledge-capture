interface Segment {
  segmentId: string;
  startTime: number;
  endTime: number;
  topic: string;
  visualDescription: string;
}

interface Props {
  segments?: Segment[];
  currentTime: number;
  onSegmentClick: (startTime: number) => void;
}

export default function SegmentTimeline({ segments, currentTime, onSegmentClick }: Props) {
  if (!segments?.length) return null;

  return (
    <div className="bg-white rounded-lg p-6 shadow-sm">
      <h3 className="text-lg font-semibold mb-3">Segments</h3>
      <div className="space-y-2">
        {segments.map((seg) => {
          const isActive = currentTime >= seg.startTime && currentTime < seg.endTime;
          return (
            <button
              key={seg.segmentId}
              onClick={() => onSegmentClick(seg.startTime)}
              className={`w-full text-left p-3 rounded-md border transition-colors ${
                isActive ? 'border-indigo-500 bg-indigo-50' : 'border-gray-200 hover:border-gray-300'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="font-medium text-sm">{seg.topic}</span>
                <span className="text-xs text-gray-500 font-mono">
                  {formatTime(seg.startTime)} - {formatTime(seg.endTime)}
                </span>
              </div>
              <p className="text-xs text-gray-500 mt-1 line-clamp-2">{seg.visualDescription}</p>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}
