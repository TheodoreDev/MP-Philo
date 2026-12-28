import type { WorkId } from '../api/types';
import { WORKS } from '../lib/works';

export function WorkBadge({
  work,
  full = false,
  className = '',
}: {
  work: WorkId;
  full?: boolean;
  className?: string;
}) {
  const meta = WORKS[work];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${meta.badgeClass} ${className}`}
    >
      <span
        className="h-1.5 w-1.5 rounded-full shrink-0"
        style={{ backgroundColor: meta.dotColor }}
      />
      {full ? meta.fullLabel : meta.shortLabel}
    </span>
  );
}
