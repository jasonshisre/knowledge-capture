interface KeyConcept {
  concept: string;
  definition: string;
  timestamp: string;
  timestampSeconds: number;
}

interface Props {
  concepts?: KeyConcept[];
  onTimestampClick: (seconds: number) => void;
}

export default function KeyConcepts({ concepts, onTimestampClick }: Props) {
  if (!concepts?.length) return null;

  return (
    <div className="bg-white rounded-lg p-6 shadow-sm">
      <h3 className="text-lg font-semibold mb-3">Key Concepts</h3>
      <div className="space-y-3">
        {concepts.map((c, i) => (
          <div key={i} className="border-l-4 border-indigo-400 pl-4">
            <div className="flex items-center justify-between">
              <span className="font-medium text-gray-900">{c.concept}</span>
              <button
                onClick={() => onTimestampClick(c.timestampSeconds)}
                className="text-xs text-indigo-600 hover:text-indigo-800 font-mono"
              >
                {c.timestamp}
              </button>
            </div>
            <p className="text-sm text-gray-600 mt-1">{c.definition}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
