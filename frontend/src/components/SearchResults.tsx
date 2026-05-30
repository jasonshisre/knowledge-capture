import { Link } from 'react-router-dom';

interface SearchResult {
  videoId: string;
  segmentId: string;
  startTime: number;
  endTime: number;
  topic: string;
  transcriptText: string;
  visualDescription: string;
  score: number;
}

export default function SearchResults({ results }: { results: SearchResult[] }) {
  if (!results.length) return <p className="text-gray-500">No results found.</p>;

  return (
    <div className="space-y-4">
      {results.map((result) => (
        <Link
          key={`${result.videoId}_${result.segmentId}`}
          to={`/video/${result.videoId}?t=${result.startTime}`}
          className="block bg-white rounded-lg p-4 shadow-sm hover:shadow-md transition-shadow border border-gray-200"
        >
          <div className="flex items-center justify-between mb-2">
            <span className="font-medium text-gray-900">{result.topic}</span>
            <span className="text-xs text-gray-500 font-mono">
              {formatTime(result.startTime)} - {formatTime(result.endTime)}
            </span>
          </div>
          <p className="text-sm text-gray-600 line-clamp-2">{result.transcriptText || result.visualDescription}</p>
        </Link>
      ))}
    </div>
  );
}

function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}
