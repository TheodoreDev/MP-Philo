import { useState } from 'react';
import type { TimelineContent } from '../../api/types';
import { FilterPills } from '../FilterPills';
import { RichText } from '../RichText';

type EraFilter = 'all' | 'sacralisation' | 'deconstruction';

const ERA_OPTIONS: Array<{ value: EraFilter; label: string }> = [
  { value: 'all', label: 'Tout voir' },
  { value: 'sacralisation', label: 'Sacralisation' },
  { value: 'deconstruction', label: 'Déconstruction' },
];

export function TimelineView({ data }: { data: TimelineContent }) {
  const [filter, setFilter] = useState<EraFilter>('all');

  const visibleSteps = data.steps.filter((step) => filter === 'all' || step.category === filter);

  return (
    <section className="rounded-[14px] border border-line bg-card p-5 sm:p-7 shadow-soft">
      <h2 className="text-xl sm:text-[1.3rem] font-bold tracking-tight text-ink leading-snug mb-5">
        <RichText text={data.title} />
      </h2>

      {/* Légende + filtres */}
      <div className="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-[12px] border border-line bg-subtle/60 px-4 py-3">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
          {data.legend.map((item, idx) => (
            <span key={idx} className="inline-flex items-center gap-1.5 text-xs text-ink-muted">
              <span className="inline-flex items-center">
                {item.colors.map((c, cIdx) => (
                  <span
                    key={cIdx}
                    className={`h-2.5 w-2.5 rounded-full ${cIdx > 0 ? '-ml-1 ring-1 ring-card' : ''}`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </span>
              {item.label}
            </span>
          ))}
        </div>
        <FilterPills options={ERA_OPTIONS} value={filter} onChange={setFilter} />
      </div>

      {/* Frise verticale */}
      <div className="relative space-y-4">
        <div className="hidden sm:block absolute left-[156px] top-4 bottom-4 w-0.5 bg-line" />

        {visibleSteps.map((step) => (
          <div
            key={step.id}
            className="grid grid-cols-1 sm:grid-cols-[140px_32px_1fr] gap-3 sm:gap-4 items-start"
          >
            {/* Colonne période */}
            <div className="flex sm:flex-col items-center sm:items-end gap-2 sm:gap-1 sm:pt-3 sm:text-right">
              <span
                className="inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold whitespace-nowrap"
                style={{ backgroundColor: step.pillBg, color: step.pillText }}
              >
                {step.era}
              </span>
              {step.eraSub && <span className="text-[11px] text-ink-light">{step.eraSub}</span>}
            </div>

            {/* Nœud central */}
            <div className="hidden sm:flex justify-center pt-3 relative z-10">
              <span
                className={`flex h-5 w-5 items-center justify-center rounded-full border-2 text-[11px] font-bold ${
                  step.nodeSymbol ? 'text-white border-transparent' : 'bg-card'
                }`}
                style={{
                  borderColor: step.color,
                  backgroundColor: step.nodeSymbol ? step.color : '#ffffff',
                }}
              >
                {step.nodeSymbol || ''}
              </span>
            </div>

            {/* Carte d'étape */}
            <article
              className="rounded-[12px] border border-line bg-page/55 p-4 transition-all hover:bg-card hover:shadow-soft"
              style={{ borderLeftWidth: 4, borderLeftColor: step.color }}
            >
              <div className="flex flex-wrap items-start justify-between gap-2 mb-2.5">
                <h3 className="text-[0.98rem] font-bold text-ink leading-snug">{step.title}</h3>
                {step.accent && (
                  <span
                    className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap ${
                      step.accent.tone === 'blue'
                        ? 'bg-platon-bg text-platon-text border border-platon-border'
                        : 'bg-orange-50 text-orange-700 border border-orange-200'
                    }`}
                  >
                    {step.accent.text}
                  </span>
                )}
              </div>

              {step.tags.length > 0 && (
                <div className="flex flex-wrap gap-1.5 mb-3">
                  {step.tags.map((tag, tIdx) => (
                    <span
                      key={tIdx}
                      className="rounded-[6px] border border-line bg-card px-2 py-0.5 text-xs text-ink-muted"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              )}

              {step.thinkers.length > 0 && (
                <div className="pt-2.5 border-t border-line/70 flex flex-wrap items-baseline gap-x-2 gap-y-1 text-xs text-ink-muted">
                  <span className="text-[10px] font-bold tracking-wider uppercase text-ink-light">
                    Penseurs
                  </span>
                  <span>{step.thinkers.join(' · ')}</span>
                </div>
              )}
            </article>
          </div>
        ))}
      </div>

      {data.caption && (
        <p className="mt-6 rounded-[10px] border border-line bg-subtle/60 px-4 py-3 text-xs sm:text-[0.83rem] leading-relaxed text-ink-muted">
          <RichText text={data.caption} />
        </p>
      )}
    </section>
  );
}
