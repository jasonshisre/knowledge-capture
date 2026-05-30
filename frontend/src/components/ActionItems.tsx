interface ActionItem {
  item: string;
  timestamp: string;
  timestampSeconds: number;
}

interface Props {
  items?: ActionItem[];
  onTimestampClick: (seconds: number) => void;
}

export default function ActionItems({ items, onTimestampClick }: Props) {
  if (!items?.length) return null;

  return (
    <div className="bg-white rounded-lg p-6 shadow-sm">
      <h3 className="text-lg font-semibold mb-3">Action Items</h3>
      <ul className="space-y-2">
        {items.map((item, i) => (
          <li key={i} className="flex items-start gap-3">
            <span className="w-5 h-5 rounded-full bg-green-100 text-green-700 flex items-center justify-center text-xs flex-shrink-0 mt-0.5">
              {i + 1}
            </span>
            <span className="text-gray-700 flex-1">{item.item}</span>
            <button
              onClick={() => onTimestampClick(item.timestampSeconds)}
              className="text-xs text-indigo-600 hover:text-indigo-800 font-mono flex-shrink-0"
            >
              {item.timestamp}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
