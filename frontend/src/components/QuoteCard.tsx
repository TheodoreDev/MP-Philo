import { useState } from 'react';
import { Eye, EyeOff, Pencil, Trash2 } from 'lucide-react';
import type { Quote } from '../api/types';
import { WORKS } from '../lib/works';
import { WorkBadge } from './WorkBadge';

export function QuoteCard({
  quote,
  hideAnalysisGlobal,
  onEdit,
  onDelete,
}: {
  quote: Quote;
  hideAnalysisGlobal: boolean;
  onEdit: (quote: Quote) => void;
  onDelete: (quote: Quote) => void;
}) {
  const [revealed, setRevealed] = useState(false);
  const showAnalysis = !hideAnalysisGlobal || revealed;
  const workMeta = WORKS[quote.work];

  return (
    <article
      className={`flex flex-col justify-between rounded-[14px] border border-line border-l-4 ${workMeta.borderAccent} bg-card p-5 shadow-soft transition-shadow hover:shadow-hover`}
    >
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <WorkBadge work={quote.work} />
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => onEdit(quote)}
              title="Modifier"
              aria-label="Modifier la citation"
              className="rounded-lg p-1.5 text-ink-light hover:bg-subtle hover:text-ink transition-colors cursor-pointer"
            >
              <Pencil className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onDelete(quote)}
              title="Supprimer"
              aria-label="Supprimer la citation"
              className="rounded-lg p-1.5 text-ink-light hover:bg-red-50 hover:text-red-600 transition-colors cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <blockquote className="font-serif text-[1.12rem] leading-relaxed text-ink">
          «&nbsp;{quote.text}&nbsp;»
        </blockquote>

        {(quote.speaker || quote.page) && (
          <div className="mt-2.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink-light">
            {quote.speaker && <span className="font-medium text-ink-muted">— {quote.speaker}</span>}
            {quote.page && (
              <span className="rounded bg-subtle px-1.5 py-0.5 font-medium text-ink-muted">
                {quote.page}
              </span>
            )}
          </div>
        )}
      </div>

      {quote.analysis && (
        <div className="mt-4 pt-3.5 border-t border-line">
          {showAnalysis ? (
            <div>
              <div className="flex items-center justify-between mb-1">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-ink-light">
                  Analyse
                </span>
                {hideAnalysisGlobal && (
                  <button
                    type="button"
                    onClick={() => setRevealed(false)}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-ink-light hover:text-ink cursor-pointer"
                  >
                    <EyeOff className="h-3 w-3" />
                    Masquer
                  </button>
                )}
              </div>
              <p className="text-[0.86rem] leading-relaxed text-ink-muted">{quote.analysis}</p>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setRevealed(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-dashed border-line-med px-3 py-1.5 text-xs font-medium text-ink-muted hover:border-ink hover:text-ink transition-colors cursor-pointer"
            >
              <Eye className="h-3.5 w-3.5" />
              Révéler l’analyse
            </button>
          )}
        </div>
      )}
    </article>
  );
}
