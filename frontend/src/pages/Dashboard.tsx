import { Link } from 'react-router-dom';
import { useVideo } from '../hooks/useVideo';
import SearchBar from '../components/SearchBar';

export default function Dashboard() {
  const { videos, isLoading } = useVideo();

  return (
    <div className="space-y-8">
      <div className="flex flex-col items-center gap-4">
        <h1 className="text-3xl font-bold text-gray-900">Video Knowledge</h1>
        <SearchBar />
      </div>

      <div>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-semibold">Recent Videos</h2>
          <Link to="/upload" className="px-4 py-2 bg-indigo-600 text-white rounded-md text-sm hover:bg-indigo-700">
            Upload Video
          </Link>
        </div>

        {isLoading ? (
          <p className="text-gray-500">Loading...</p>
        ) : videos.length === 0 ? (
          <p className="text-gray-500">No videos yet. Upload your first training video!</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {videos.map(video => (
              <Link
                key={video.videoId}
                to={`/video/${video.videoId}`}
                className="bg-white rounded-lg p-4 shadow-sm hover:shadow-md transition-shadow border border-gray-200"
              >
                <h3 className="font-medium text-gray-900 truncate">{video.title}</h3>
                <p className="text-sm text-gray-500 mt-1">{new Date(video.uploadDate).toLocaleDateString()}</p>
                <span className={`inline-block mt-2 text-xs px-2 py-1 rounded-full ${
                  video.status === 'ready' ? 'bg-green-100 text-green-700' :
                  video.status === 'processing' ? 'bg-yellow-100 text-yellow-700' :
                  video.status === 'failed' ? 'bg-red-100 text-red-700' :
                  'bg-gray-100 text-gray-700'
                }`}>
                  {video.status}
                </span>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
