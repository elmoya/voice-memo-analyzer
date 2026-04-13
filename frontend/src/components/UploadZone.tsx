import { useCallback, useState, useRef } from 'react';
import { cn } from '../lib/cn';

interface UploadZoneProps {
  onFile: (file: File) => void;
  disabled?: boolean;
  className?: string;
}

export default function UploadZone({ onFile, disabled, className }: UploadZoneProps) {
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const handle = useCallback(
    (file: File) => {
      setError(null);
      const n = file.name.toLowerCase();
      if (!n.endsWith('.mp3') && !n.endsWith('.aac') && !n.endsWith('.m4a')) {
        setError('Only .mp3, .aac, and .m4a files are supported');
        return;
      }
      onFile(file);
    },
    [onFile],
  );

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) handle(file);
  };

  const onInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) handle(file);
  };

  return (
    <div className={className}>
      <button
        type="button"
        disabled={disabled}
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        className={cn(
          'w-full rounded-xl border-2 border-dashed p-12 text-center transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500',
          dragging ? 'border-blue-400 bg-blue-50' : 'border-gray-300 hover:border-blue-400 hover:bg-gray-50',
          disabled && 'opacity-50 cursor-not-allowed',
        )}
      >
        <p className="text-lg font-medium text-gray-700">
          Drop an .mp3, .aac, or .m4a here, or click to browse
        </p>
        <p className="mt-1 text-sm text-gray-500">Voice memos stay on your machine</p>
      </button>
      <input
        ref={inputRef}
        type="file"
        accept="audio/mpeg,.mp3,audio/aac,audio/x-aac,.aac,audio/mp4,audio/x-m4a,.m4a"
        className="hidden"
        onChange={onInputChange}
      />
      {error && (
        <p className="mt-2 text-sm text-red-600">{error}</p>
      )}
    </div>
  );
}
