import { cn } from '../lib/cn';

type StepperState = 'idle' | 'uploading' | 'transcribing' | 'analyzing' | 'complete' | 'error';

interface ProgressStepperProps {
  state: StepperState;
  errorMessage?: string;
  className?: string;
}

const STEPS = ['Upload', 'Transcribe', 'Analyze'] as const;

const stateToStep: Record<StepperState, number> = {
  idle: -1,
  uploading: 0,
  transcribing: 1,
  analyzing: 2,
  complete: 3,
  error: -1,
};

export default function ProgressStepper({ state, errorMessage, className }: ProgressStepperProps) {
  const current = stateToStep[state];

  return (
    <div className={cn('py-6', className)}>
      <div className="flex items-center gap-4">
        {STEPS.map((label, i) => {
          const done = current > i;
          const active = current === i;
          return (
            <div key={label} className="flex items-center gap-2">
              <div
                className={cn(
                  'w-8 h-8 rounded-full flex items-center justify-center text-sm font-semibold',
                  done && 'bg-green-500 text-white',
                  active && 'bg-blue-500 text-white',
                  !done && !active && 'bg-gray-200 text-gray-500',
                )}
              >
                {done ? '✓' : active ? '…' : i + 1}
              </div>
              <span className={cn('text-sm', active ? 'text-blue-600 font-medium' : 'text-gray-500')}>
                {label}
              </span>
              {i < STEPS.length - 1 && (
                <div className={cn('flex-1 h-px w-8', done ? 'bg-green-400' : 'bg-gray-200')} />
              )}
            </div>
          );
        })}
      </div>

      {state === 'complete' && (
        <p className="mt-4 text-sm text-green-600 font-medium">Done! Redirecting...</p>
      )}
      {state === 'error' && (
        <p className="mt-4 text-sm text-red-600">{errorMessage ?? 'Something went wrong.'}</p>
      )}
      {(state === 'uploading' || state === 'transcribing' || state === 'analyzing') && (
        <p className="mt-4 text-sm text-gray-500">This may take a few minutes for longer recordings...</p>
      )}
    </div>
  );
}
