import { useParams, useNavigate } from 'react-router-dom';
import { useRecording, useDeleteRecording } from '../hooks/useRecordings';
import TranscriptViewer from '../components/TranscriptViewer';
import SummaryCard from '../components/SummaryCard';
import ActionItemsList from '../components/ActionItemsList';
import { formatDuration } from '../lib/formatDuration';

export default function RecordingDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { data: recording, isLoading, error } = useRecording(Number(id));
  const { mutate: deleteRecording, isPending: deleting } = useDeleteRecording();

  if (isLoading) return <p className="text-sm text-gray-500">Loading...</p>;
  if (error) return <p className="text-sm text-red-600">Error: {(error as Error).message}</p>;
  if (!recording) return null;

  const handleDelete = () => {
    if (!window.confirm('Delete this recording and its audio file?')) return;
    deleteRecording(recording.id, {
      onSuccess: () => navigate('/recordings'),
    });
  };

  return (
    <div>
      <div className="flex items-start justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">{recording.filename}</h1>
          <p className="text-sm text-gray-500 mt-1">
            {new Date(recording.created_at).toLocaleString()}
            {recording.duration_sec != null && (
              <> &middot; {formatDuration(recording.duration_sec)}</>
            )}
          </p>
        </div>
        <button
          onClick={handleDelete}
          disabled={deleting}
          className="text-sm text-red-500 hover:text-red-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-red-500 rounded"
        >
          {deleting ? 'Deleting...' : 'Delete'}
        </button>
      </div>

      {recording.status === 'error' && (
        <div className="mb-6 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {recording.error_message ?? 'An error occurred during processing.'}
        </div>
      )}

      {recording.summary && (
        <SummaryCard summary={recording.summary} className="mb-6" />
      )}

      {recording.action_items && (
        <div className="mb-6 rounded-lg border border-gray-200 bg-white p-4">
          <h3 className="font-semibold text-gray-900 mb-3">Action Items</h3>
          <ActionItemsList items={recording.action_items} />
        </div>
      )}

      {recording.transcript && (
        <div className="rounded-lg border border-gray-200 bg-white p-4">
          <h3 className="font-semibold text-gray-900 mb-3">Transcript</h3>
          <TranscriptViewer text={recording.transcript} />
        </div>
      )}
    </div>
  );
}
