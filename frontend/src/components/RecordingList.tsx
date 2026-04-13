import { Recording } from '../types/recording';
import { formatDuration } from '../lib/formatDuration';
import { cn } from '../lib/cn';

interface RecordingListProps {
  recordings: Recording[];
  onSelect: (id: number) => void;
  isLoading?: boolean;
  className?: string;
}

function Skeleton() {
  return (
    <div className="animate-pulse rounded-lg border border-gray-200 bg-white p-4">
      <div className="h-4 bg-gray-200 rounded w-1/3 mb-2" />
      <div className="h-3 bg-gray-100 rounded w-2/3" />
    </div>
  );
}

export default function RecordingList({
  recordings,
  onSelect,
  isLoading,
  className,
}: RecordingListProps) {
  if (isLoading) {
    return (
      <div className={cn('space-y-3', className)}>
        {[1, 2, 3].map((i) => <Skeleton key={i} />)}
      </div>
    );
  }

  if (recordings.length === 0) {
    return (
      <p className={cn('text-sm text-gray-500', className)}>
        No recordings yet — drop an .mp3, .aac, or .m4a on the dashboard to get started.
      </p>
    );
  }

  return (
    <ul className={cn('space-y-3', className)}>
      {recordings.map((r) => (
        <li key={r.id}>
          <button
            onClick={() => onSelect(r.id)}
            className="w-full text-left rounded-lg border border-gray-200 bg-white p-4 hover:border-blue-400 hover:bg-blue-50 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
          >
            <div className="flex items-center justify-between mb-1">
              <span className="font-medium text-gray-900 truncate">{r.filename}</span>
              <span className="text-xs text-gray-400 ml-2 shrink-0">{formatDuration(r.duration_sec)}</span>
            </div>
            {r.summary && (
              <p className="text-sm text-gray-500 line-clamp-2">{r.summary}</p>
            )}
            <p className="text-xs text-gray-400 mt-1">
              {new Date(r.created_at).toLocaleString()}
            </p>
          </button>
        </li>
      ))}
    </ul>
  );
}
