import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  Plus,
  RefreshCw,
} from 'lucide-react';
import { ApiError, api } from '../api/client';
import type { Course, Quote, QuoteInput } from '../api/types';
import { FilePreviewModal } from '../components/FilePreviewModal';
import { Modal } from '../components/Modal';
import { QuoteForm } from '../components/QuoteForm';
import { WorkBadge } from '../components/WorkBadge';
import { formatBytes, formatDate } from '../lib/format';
import { WORKS } from '../lib/works';

const ROTATION_MS = 45_000;

export function HomePage() {
  const [quote, setQuote] = useState<Quote | null>(null);
  const [quoteLoading, setQuoteLoading] = useState(true);
  const [quoteEmpty, setQuoteEmpty] = useState(false);
  const [showAnalysis, setShowAnalysis] = useState(false);
  const [latestCourse, setLatestCourse] = useState<Course | null>(null);
  const [courseLoading, setCourseLoading] = useState(true);
  const [previewCourse, setPreviewCourse] = useState<Course | null>(null);
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const quoteIdRef = useRef<number | undefined>(undefined);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    quoteIdRef.current = quote?.id;
  }, [quote]);

  const fetchRandomQuote = useCallback(async (excludeCurrent = true) => {
    try {
      const next = await api.randomQuote(excludeCurrent ? quoteIdRef.current : undefined);
      setQuote(next);
      setQuoteEmpty(false);
      setShowAnalysis(false);
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) {
        setQuote(null);
        setQuoteEmpty(true);
      }
    } finally {
      setQuoteLoading(false);
    }
  }, []);

  const startTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
    }
    timerRef.current = window.setInterval(() => {
      if (!document.hidden) {
        void fetchRandomQuote(true);
      }
    }, ROTATION_MS);
  }, [fetchRandomQuote]);

  useEffect(() => {
    void fetchRandomQuote(false);
    startTimer();
    api
      .latestCourse()
      .then((c) => setLatestCourse(c))
      .catch(() => setLatestCourse(null))
      .finally(() => setCourseLoading(false));

    return () => {
      if (timerRef.current !== null) window.clearInterval(timerRef.current);
    };
  }, [fetchRandomQuote, startTimer]);

  const handleNextQuote = () => {
    void fetchRandomQuote(true);
    startTimer();
  };

  const handleAddQuote = async (payload: QuoteInput) => {
    setSubmitting(true);
    try {
      const created = await api.createQuote(payload);
      setQuote(created);
      setQuoteEmpty(false);
      setShowAnalysis(false);
      setAddModalOpen(false);
      startTimer();
      setToast('Citation ajoutée et mise à la une.');
      window.setTimeout(() => setToast(null), 3500);
    } finally {
      setSubmitting(false);
    }
  };

  const workBorder = quote ? WORKS[quote.work].borderAccent : 'border-l-line';

  return (
    <div className="space-y-6">
      {/* En-tête sobre */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-ink-light mb-1">
            Tableau de bord · Révisions actives
          </p>
          <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-ink tracking-tight">
            Les arcanes de la création
          </h1>
        </div>

        <button
          type="button"
          onClick={() => setAddModalOpen(true)}
          className="inline-flex items-center justify-center gap-2 rounded-[12px] bg-ink px-5 py-2.5 text-sm font-medium text-white shadow-soft hover:bg-ink/90 transition-colors cursor-pointer shrink-0"
        >
          <Plus className="h-4 w-4" />
          Ajouter une citation
        </button>
      </div>

      {toast && (
        <div
          role="status"
          className="rounded-[10px] border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800"
        >
          {toast}
        </div>
      )}

      {/* Bloc 1 : Citation à la une (rotative toutes les 45 s) */}
      <section
        className={`rounded-[16px] border border-line border-l-4 ${workBorder} bg-card p-6 sm:p-8 shadow-soft`}
      >
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
          <div className="flex items-center gap-2.5">
            <span className="text-xs font-semibold uppercase tracking-wider text-ink-light">
              Citation à la une
            </span>
            {quote && <WorkBadge work={quote.work} full />}
          </div>
          <button
            type="button"
            onClick={handleNextQuote}
            disabled={quoteLoading || quoteEmpty}
            className="inline-flex items-center gap-1.5 rounded-[9px] border border-line bg-subtle px-3 py-1.5 text-xs font-medium text-ink-muted hover:border-line-med hover:text-ink transition-colors cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Autre citation
          </button>
        </div>

        {quoteLoading ? (
          <p className="text-sm text-ink-light py-6">Chargement d’une citation…</p>
        ) : quoteEmpty || !quote ? (
          <div className="py-6 text-center">
            <p className="text-sm text-ink-muted mb-3">
              Aucune citation enregistrée pour le moment.
            </p>
            <button
              type="button"
              onClick={() => setAddModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-[10px] border border-line bg-card px-4 py-2 text-xs font-medium text-ink hover:border-ink cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              Ajouter ma première citation
            </button>
          </div>
        ) : (
          <div>
            <blockquote className="font-serif text-xl sm:text-[1.6rem] leading-relaxed text-ink">
              «&nbsp;{quote.text}&nbsp;»
            </blockquote>

            <div className="mt-4 flex flex-wrap items-center gap-2 text-xs text-ink-light">
              {quote.speaker && <span className="font-medium text-ink-muted">— {quote.speaker}</span>}
              {quote.page && (
                <span className="rounded bg-subtle px-2 py-0.5 font-medium text-ink-muted">
                  {quote.page}
                </span>
              )}
              <span className="text-ink-light/80 ml-auto">Rotation auto : 45 s</span>
            </div>

            {quote.analysis && (
              <div className="mt-5 pt-4 border-t border-line">
                <button
                  type="button"
                  onClick={() => setShowAnalysis((v) => !v)}
                  className="inline-flex items-center gap-1.5 rounded-[8px] border border-line bg-card px-3 py-1.5 text-xs font-medium text-ink-muted hover:border-line-med hover:text-ink transition-colors cursor-pointer"
                >
                  {showAnalysis ? (
                    <>
                      <EyeOff className="h-3.5 w-3.5" />
                      Masquer l’analyse
                    </>
                  ) : (
                    <>
                      <Eye className="h-3.5 w-3.5" />
                      Afficher l’analyse
                    </>
                  )}
                </button>

                {showAnalysis && (
                  <p className="mt-3 rounded-[10px] bg-subtle/80 px-4 py-3 text-sm leading-relaxed text-ink-muted">
                    {quote.analysis}
                  </p>
                )}
              </div>
            )}
          </div>
        )}
      </section>

      {/* Grille inférieure : Dernier cours ajouté + Accès rapides */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Bloc 2 : Dernier cours ajouté */}
        <section className="lg:col-span-2 rounded-[14px] border border-line bg-card p-6 shadow-soft flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2 mb-4">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-ink-light">
                Dernier cours ajouté
              </h2>
              <Link
                to="/cours"
                className="inline-flex items-center gap-1 text-xs font-medium text-platon-text hover:underline"
              >
                Tous les cours
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            {courseLoading ? (
              <p className="text-sm text-ink-light py-4">Chargement…</p>
            ) : !latestCourse ? (
              <div className="rounded-[10px] border border-dashed border-line-med bg-subtle/50 p-6 text-center">
                <p className="text-sm text-ink-muted">
                  Aucun fichier de cours n’a encore été déposé.
                </p>
                <Link
                  to="/cours"
                  className="mt-3 inline-flex items-center gap-1.5 rounded-[9px] bg-ink px-4 py-2 text-xs font-medium text-white hover:bg-ink/90"
                >
                  Déposer un cours
                </Link>
              </div>
            ) : (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-[12px] border border-line bg-page/60 p-4">
                <div className="flex items-start gap-3.5 min-w-0">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[10px] border border-line bg-card text-ink-muted shadow-soft">
                    <FileText className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="font-semibold text-sm sm:text-base text-ink truncate">
                      {latestCourse.title}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-ink-light">
                      <span className="rounded-full bg-subtle border border-line px-2 py-0.5 text-[11px] font-medium text-ink-muted">
                        {latestCourse.category}
                      </span>
                      <span>{formatDate(latestCourse.created_at)}</span>
                      <span>·</span>
                      <span>{formatBytes(latestCourse.size_bytes)}</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {latestCourse.previewable ? (
                    <button
                      type="button"
                      onClick={() => setPreviewCourse(latestCourse)}
                      className="inline-flex items-center gap-1.5 rounded-[9px] border border-line bg-card px-3.5 py-2 text-xs font-medium text-ink hover:border-ink transition-colors cursor-pointer"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      Aperçu
                    </button>
                  ) : (
                    <a
                      href={api.courseFileUrl(latestCourse.id, false)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-[9px] border border-line bg-card px-3.5 py-2 text-xs font-medium text-ink hover:border-ink transition-colors"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      Ouvrir
                    </a>
                  )}
                  <a
                    href={api.courseFileUrl(latestCourse.id, true)}
                    className="inline-flex items-center gap-1.5 rounded-[9px] bg-ink px-3.5 py-2 text-xs font-medium text-white hover:bg-ink/90 transition-colors"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Télécharger
                  </a>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Bloc 3 : Raccourcis de révision */}
        <section className="rounded-[14px] border border-line bg-card p-6 shadow-soft flex flex-col justify-between gap-3">
          <div>
            <h2 className="text-xs font-semibold uppercase tracking-wider text-ink-light mb-3">
              Accès rapides
            </h2>
            <div className="space-y-2">
              <Link
                to="/cartes-mentales?vue=architecture"
                className="flex items-center justify-between rounded-[10px] border border-line bg-page/60 px-3.5 py-2.5 text-sm font-medium text-ink hover:border-line-med hover:bg-subtle transition-colors"
              >
                <span>Cartes mentales (5 pôles)</span>
                <ArrowRight className="h-4 w-4 text-ink-light" />
              </Link>
              <Link
                to="/cartes-mentales?vue=matrice"
                className="flex items-center justify-between rounded-[10px] border border-line bg-page/60 px-3.5 py-2.5 text-sm font-medium text-ink hover:border-line-med hover:bg-subtle transition-colors"
              >
                <span>Matrice analytique 2×2</span>
                <ArrowRight className="h-4 w-4 text-ink-light" />
              </Link>
              <Link
                to="/citations"
                className="flex items-center justify-between rounded-[10px] border border-line bg-page/60 px-3.5 py-2.5 text-sm font-medium text-ink hover:border-line-med hover:bg-subtle transition-colors"
              >
                <span>Carnet de citations</span>
                <ArrowRight className="h-4 w-4 text-ink-light" />
              </Link>
            </div>
          </div>
        </section>
      </div>

      {/* Modale d'ajout rapide de citation */}
      <Modal
        open={addModalOpen}
        onClose={() => setAddModalOpen(false)}
        title="Ajouter une citation"
      >
        <QuoteForm
          submitting={submitting}
          onSubmit={handleAddQuote}
          onCancel={() => setAddModalOpen(false)}
        />
      </Modal>

      <FilePreviewModal course={previewCourse} onClose={() => setPreviewCourse(null)} />
    </div>
  );
}
