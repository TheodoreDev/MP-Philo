import { useEffect, useMemo, useState } from 'react';
import { Eye, EyeOff, Plus } from 'lucide-react';
import { api } from '../api/client';
import type { Quote, QuoteInput, WorkId } from '../api/types';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { FilterPills } from '../components/FilterPills';
import { Modal } from '../components/Modal';
import { QuoteCard } from '../components/QuoteCard';
import { QuoteForm } from '../components/QuoteForm';
import { SearchInput } from '../components/SearchInput';
import { matchesQuery } from '../lib/search';
import { WORK_LIST } from '../lib/works';

type WorkFilter = 'all' | WorkId;
const HIDE_KEY = 'mp_philo_hide_analyses';

export function QuotesPage() {
  const [quotes, setQuotes] = useState<Quote[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [workFilter, setWorkFilter] = useState<WorkFilter>('all');
  const [query, setQuery] = useState('');
  const [hideAnalyses, setHideAnalyses] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(HIDE_KEY) === '1';
    } catch {
      return false;
    }
  });

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Quote | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [toDelete, setToDelete] = useState<Quote | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    api
      .listQuotes()
      .then((items) => {
        if (active) setQuotes(items);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Erreur de chargement.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(HIDE_KEY, hideAnalyses ? '1' : '0');
    } catch {
      // ignore
    }
  }, [hideAnalyses]);

  const filterOptions = useMemo(
    () => [
      { value: 'all' as WorkFilter, label: 'Toutes' },
      ...WORK_LIST.map((w) => ({ value: w.id as WorkFilter, label: w.shortLabel, dotColor: w.dotColor })),
    ],
    []
  );

  const filteredQuotes = useMemo(() => {
    return quotes.filter((q) => {
      if (workFilter !== 'all' && q.work !== workFilter) return false;
      const haystack = `${q.text} ${q.speaker} ${q.page} ${q.analysis}`;
      return matchesQuery(haystack, query);
    });
  }, [quotes, workFilter, query]);

  const handleOpenCreate = () => {
    setEditing(null);
    setFormOpen(true);
  };

  const handleOpenEdit = (q: Quote) => {
    setEditing(q);
    setFormOpen(true);
  };

  const handleSave = async (payload: QuoteInput) => {
    setSubmitting(true);
    try {
      if (editing) {
        const updated = await api.updateQuote(editing.id, payload);
        setQuotes((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
      } else {
        const created = await api.createQuote(payload);
        setQuotes((prev) => [created, ...prev]);
      }
      setFormOpen(false);
      setEditing(null);
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!toDelete) return;
    setDeleting(true);
    try {
      await api.deleteQuote(toDelete.id);
      setQuotes((prev) => prev.filter((item) => item.id !== toDelete.id));
      setToDelete(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur lors de la suppression.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-ink-light mb-1">
            Carnet de citations · {filteredQuotes.length} / {quotes.length} affichée
            {filteredQuotes.length > 1 ? 's' : ''}
          </p>
          <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-ink tracking-tight">
            Citations
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setHideAnalyses((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-[10px] border px-3.5 py-2 text-xs font-medium transition-colors cursor-pointer ${
              hideAnalyses
                ? 'border-ink bg-subtle text-ink'
                : 'border-line bg-card text-ink-muted hover:border-line-med hover:text-ink'
            }`}
          >
            {hideAnalyses ? (
              <>
                <Eye className="h-3.5 w-3.5" />
                Afficher les analyses
              </>
            ) : (
              <>
                <EyeOff className="h-3.5 w-3.5" />
                Masquer les analyses
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleOpenCreate}
            className="inline-flex items-center gap-1.5 rounded-[10px] bg-ink px-4 py-2 text-xs font-medium text-white hover:bg-ink/90 transition-colors cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            Nouvelle citation
          </button>
        </div>
      </div>

      {/* Barre de filtres et recherche */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 rounded-[14px] border border-line bg-card p-3.5 shadow-soft">
        <FilterPills options={filterOptions} value={workFilter} onChange={setWorkFilter} />
        <SearchInput
          value={query}
          onChange={setQuery}
          placeholder="Rechercher texte, locuteur, page, analyse…"
          className="w-full md:w-72"
        />
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-[12px] border border-red-200 bg-red-50 p-4 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      {loading ? (
        <div className="rounded-[14px] border border-line bg-card p-10 text-center text-sm text-ink-light">
          Chargement des citations…
        </div>
      ) : filteredQuotes.length === 0 ? (
        <div className="rounded-[14px] border border-dashed border-line-med bg-card p-10 text-center">
          <p className="text-sm text-ink-muted">Aucune citation ne correspond à votre recherche.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredQuotes.map((q) => (
            <QuoteCard
              key={q.id}
              quote={q}
              hideAnalysisGlobal={hideAnalyses}
              onEdit={handleOpenEdit}
              onDelete={setToDelete}
            />
          ))}
        </div>
      )}

      <Modal
        open={formOpen}
        onClose={() => {
          setFormOpen(false);
          setEditing(null);
        }}
        title={editing ? 'Modifier la citation' : 'Ajouter une citation'}
      >
        <QuoteForm
          initial={editing}
          submitting={submitting}
          onSubmit={handleSave}
          onCancel={() => {
            setFormOpen(false);
            setEditing(null);
          }}
        />
      </Modal>

      <ConfirmDialog
        open={toDelete !== null}
        title="Supprimer cette citation ?"
        message={
          toDelete
            ? `La citation « ${toDelete.text.slice(0, 80)}${toDelete.text.length > 80 ? '…' : ''} » sera définitivement supprimée.`
            : ''
        }
        busy={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setToDelete(null)}
      />
    </div>
  );
}
