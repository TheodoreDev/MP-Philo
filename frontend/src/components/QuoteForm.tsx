import { useState } from 'react';
import type { Quote, QuoteInput, WorkId } from '../api/types';
import { WORK_LIST } from '../lib/works';

export function QuoteForm({
  initial,
  submitting,
  onSubmit,
  onCancel,
}: {
  initial?: Quote | null;
  submitting: boolean;
  onSubmit: (data: QuoteInput) => Promise<void>;
  onCancel: () => void;
}) {
  const [text, setText] = useState(initial?.text ?? '');
  const [analysis, setAnalysis] = useState(initial?.analysis ?? '');
  const [speaker, setSpeaker] = useState(initial?.speaker ?? '');
  const [page, setPage] = useState(initial?.page ?? '');
  const [work, setWork] = useState<WorkId>(initial?.work ?? 'platon');
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!text.trim()) {
      setError('Le texte de la citation est obligatoire.');
      return;
    }
    try {
      await onSubmit({
        text: text.trim(),
        analysis: analysis.trim(),
        speaker: speaker.trim(),
        page: page.trim(),
        work,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur lors de l’enregistrement.');
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {error && (
        <div className="rounded-[10px] border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
          {error}
        </div>
      )}

      <div>
        <label className="block text-xs font-semibold text-ink mb-1.5">Œuvre *</label>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {WORK_LIST.map((w) => {
            const active = work === w.id;
            return (
              <button
                key={w.id}
                type="button"
                onClick={() => setWork(w.id)}
                className={`flex items-center gap-2 rounded-[10px] border px-3 py-2 text-left text-xs font-medium transition-colors cursor-pointer ${
                  active
                    ? `${w.badgeClass} ring-2 ring-offset-1 ring-ink/15 font-semibold`
                    : 'border-line bg-card text-ink-muted hover:border-line-med'
                }`}
              >
                <span
                  className="h-2.5 w-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: w.dotColor }}
                />
                <span className="truncate">{w.shortLabel}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <label htmlFor="quote-text" className="block text-xs font-semibold text-ink mb-1.5">
          Texte de la citation *
        </label>
        <textarea
          id="quote-text"
          rows={3}
          required
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Ex. : chose légère, ailée, sacrée"
          className="w-full rounded-[10px] border border-line bg-subtle px-3 py-2.5 font-serif text-base text-ink placeholder:font-sans placeholder:text-sm placeholder:text-ink-light outline-none focus:border-ink focus:bg-card"
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label htmlFor="quote-speaker" className="block text-xs font-semibold text-ink mb-1.5">
            Locuteur / Personnage / Auteur
          </label>
          <input
            id="quote-speaker"
            type="text"
            value={speaker}
            onChange={(e) => setSpeaker(e.target.value)}
            placeholder="Ex. : Socrate, Claude Lantier…"
            className="w-full rounded-[10px] border border-line bg-subtle px-3 py-2 text-sm text-ink placeholder:text-ink-light outline-none focus:border-ink focus:bg-card"
          />
        </div>
        <div>
          <label htmlFor="quote-page" className="block text-xs font-semibold text-ink mb-1.5">
            Page / Chapitre
          </label>
          <input
            id="quote-page"
            type="text"
            value={page}
            onChange={(e) => setPage(e.target.value)}
            placeholder="Ex. : 534b, Chap. IV, p. 112"
            className="w-full rounded-[10px] border border-line bg-subtle px-3 py-2 text-sm text-ink placeholder:text-ink-light outline-none focus:border-ink focus:bg-card"
          />
        </div>
      </div>

      <div>
        <label htmlFor="quote-analysis" className="block text-xs font-semibold text-ink mb-1.5">
          Courte analyse (pour la révision active)
        </label>
        <textarea
          id="quote-analysis"
          rows={3}
          value={analysis}
          onChange={(e) => setAnalysis(e.target.value)}
          placeholder="Enjeu philosophique, notion associée, piste de dissertation…"
          className="w-full rounded-[10px] border border-line bg-subtle px-3 py-2 text-sm text-ink placeholder:text-ink-light outline-none focus:border-ink focus:bg-card"
        />
      </div>

      <div className="flex justify-end gap-2.5 pt-2">
        <button
          type="button"
          onClick={onCancel}
          disabled={submitting}
          className="rounded-[10px] border border-line bg-card px-4 py-2 text-sm font-medium text-ink-muted hover:bg-subtle hover:text-ink transition-colors cursor-pointer disabled:opacity-50"
        >
          Annuler
        </button>
        <button
          type="submit"
          disabled={submitting}
          className="rounded-[10px] bg-ink px-4 py-2 text-sm font-medium text-white hover:bg-ink/90 transition-colors cursor-pointer disabled:opacity-50"
        >
          {submitting ? 'Enregistrement…' : initial ? 'Enregistrer' : 'Ajouter la citation'}
        </button>
      </div>
    </form>
  );
}
