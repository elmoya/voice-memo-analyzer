import { useState } from 'react';
import { cn } from '../lib/cn';

interface SummaryCardProps {
  summary: string;
  className?: string;
}

export default function SummaryCard({ summary, className }: SummaryCardProps) {
  const [copied, setCopied] = useState(false);

  const copy = () => {
    navigator.clipboard.writeText(summary).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    });
  };

  return (
    <div className={cn('rounded-lg border border-gray-200 bg-white p-4', className)}>
      <div className="flex items-center justify-between mb-2">
        <h3 className="font-semibold text-gray-900">Summary</h3>
        <button
          onClick={copy}
          className="text-xs text-gray-500 hover:text-blue-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded"
        >
          {copied ? 'Copied!' : 'Copy'}
        </button>
      </div>
      <p className="text-sm text-gray-700 leading-relaxed">{summary}</p>
    </div>
  );
}
