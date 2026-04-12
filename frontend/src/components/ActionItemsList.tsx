import { useState } from 'react';
import { cn } from '../lib/cn';

interface ActionItemsListProps {
  items: string[];
  emptyMessage?: string;
  className?: string;
}

export default function ActionItemsList({
  items,
  emptyMessage = 'No action items found.',
  className,
}: ActionItemsListProps) {
  const [checked, setChecked] = useState<Set<number>>(new Set());

  const toggle = (i: number) =>
    setChecked((prev) => {
      const next = new Set(prev);
      next.has(i) ? next.delete(i) : next.add(i);
      return next;
    });

  if (items.length === 0) {
    return <p className={cn('text-sm text-gray-500', className)}>{emptyMessage}</p>;
  }

  return (
    <ul className={cn('space-y-2', className)}>
      {items.map((item, i) => (
        <li key={i} className="flex items-start gap-3">
          <input
            type="checkbox"
            checked={checked.has(i)}
            onChange={() => toggle(i)}
            className="mt-0.5 h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
          />
          <span className={cn('text-sm text-gray-800', checked.has(i) && 'line-through text-gray-400')}>
            {item}
          </span>
        </li>
      ))}
    </ul>
  );
}
