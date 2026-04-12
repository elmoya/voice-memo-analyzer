import { useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAnalyzeAudio, useRecordings } from '../hooks/useRecordings';
import UploadZone from '../components/UploadZone';
import ProgressStepper from '../components/ProgressStepper';
import RecordingList from '../components/RecordingList';
import { Recording } from '../types/recording';

type StepperState = 'idle' | 'uploading' | 'transcribing' | 'analyzing' | 'complete' | 'error';

export default function Dashboard() {
  const navigate = useNavigate();
  const { mutate: analyze, isPending, error } = useAnalyzeAudio();
  const { data: recent, isLoading } = useRecordings();
  const [stepperState, setStepperState] = useState<StepperState>('idle');

  const handleFile = useCallback(
    (file: File) => {
      setStepperState('uploading');

      const t1 = setTimeout(() => setStepperState('transcribing'), 3000);
      const t2 = setTimeout(() => setStepperState('analyzing'), 30_000);

      const formData = new FormData();
      formData.append('file', file);

      analyze(formData, {
        onSuccess: (recording: Recording) => {
          clearTimeout(t1);
          clearTimeout(t2);
          setStepperState('complete');
          setTimeout(() => navigate(`/recordings/${recording.id}`), 600);
        },
        onError: () => {
          clearTimeout(t1);
          clearTimeout(t2);
          setStepperState('error');
        },
      });
    },
    [analyze, navigate],
  );

  return (
    <div>
      <h1 className="text-2xl font-bold text-gray-900 mb-6">Upload a Voice Memo</h1>

      {stepperState === 'idle' ? (
        <UploadZone onFile={handleFile} disabled={isPending} />
      ) : (
        <div>
          <ProgressStepper
            state={stepperState}
            errorMessage={error instanceof Error ? error.message : undefined}
          />
          {stepperState === 'error' && (
            <button
              onClick={() => setStepperState('idle')}
              className="mt-4 text-sm text-blue-600 hover:underline"
            >
              Try again
            </button>
          )}
        </div>
      )}

      {recent && recent.items.length > 0 && stepperState === 'idle' && (
        <div className="mt-10">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Recent</h2>
          <RecordingList
            recordings={recent.items.slice(0, 5)}
            onSelect={(id) => navigate(`/recordings/${id}`)}
            isLoading={isLoading}
          />
        </div>
      )}
    </div>
  );
}
