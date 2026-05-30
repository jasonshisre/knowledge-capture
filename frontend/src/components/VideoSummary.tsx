export default function VideoSummary({ summary }: { summary?: string }) {
  if (!summary) return null;

  return (
    <div className="bg-white rounded-lg p-6 shadow-sm">
      <h3 className="text-lg font-semibold mb-3">Summary</h3>
      <p className="text-gray-700 leading-relaxed">{summary}</p>
    </div>
  );
}
