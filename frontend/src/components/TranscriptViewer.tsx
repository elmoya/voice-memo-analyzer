import { cn } from '../lib/cn';

interface TranscriptViewerProps {
  text: string;
  highlight?: string;
  className?: string;
}

function highlightText(text: string, query: string): React.ReactNode {
  if (!query) return text;
  const parts = text.split(new RegExp(`(${query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi'));
  return parts.map((part, i) =>
    part.toLowerCase() === query.toLowerCase()
      ? <mark key={i} className="bg-yellow-200">{part}</mark>
      : part,
  );
}

export default function TranscriptViewer({ text, highlight, className }: TranscriptViewerProps) {
  return (
    <div className={cn('prose prose-sm max-w-none text-gray-800 whitespace-pre-wrap leading-relaxed', className)}>
      {highlightText(text, highlight ?? '')}
    </div>
  );
}
