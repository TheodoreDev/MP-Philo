export interface FilterOption<T extends string> {
  value: T;
  label: string;
  dotColor?: string;
}

export function FilterPills<T extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: FilterOption<T>[];
  value: T;
  onChange: (next: T) => void;
  label?: string;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {label && <span className="text-xs font-medium text-ink-light">{label}</span>}
      <div className="flex flex-wrap items-center gap-1.5">
        {options.map((opt) => {
          const active = opt.value === value;
          return (
            <button
              key={opt.value}
              type="button"
              onClick={() => onChange(opt.value)}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition-colors cursor-pointer border ${
                active
                  ? 'bg-ink text-white border-ink shadow-soft'
                  : 'bg-card text-ink-muted border-line hover:border-line-med hover:text-ink'
              }`}
            >
              {opt.dotColor && (
                <span
                  className="h-2 w-2 rounded-full shrink-0"
                  style={{ backgroundColor: active ? '#ffffff' : opt.dotColor }}
                />
              )}
              {opt.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
