import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Clock, Grid2X2, Network } from 'lucide-react';
import { api } from '../api/client';
import type { MatrixContent, MindmapContent, TimelineContent } from '../api/types';
import { ArchitectureView } from '../components/mindmap/ArchitectureView';
import { MatrixView } from '../components/mindmap/MatrixView';
import { TimelineView } from '../components/mindmap/TimelineView';

type TabKey = 'architecture' | 'frise' | 'matrice';

const TABS: Array<{ key: TabKey; label: string; icon: typeof Network }> = [
  { key: 'architecture', label: '1. Architecture (5 pôles)', icon: Network },
  { key: 'frise', label: '2. Frise historique', icon: Clock },
  { key: 'matrice', label: '3. Matrice 2×2', icon: Grid2X2 },
];

export function MindmapPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const rawView = searchParams.get('vue');
  const activeTab: TabKey =
    rawView === 'frise' || rawView === 'matrice' ? rawView : 'architecture';

  const [mindmap, setMindmap] = useState<MindmapContent | null>(null);
  const [timeline, setTimeline] = useState<TimelineContent | null>(null);
  const [matrix, setMatrix] = useState<MatrixContent | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    Promise.all([api.getMindmap(), api.getTimeline(), api.getMatrix()])
      .then(([mm, tl, mx]) => {
        if (!active) return;
        setMindmap(mm);
        setTimeline(tl);
        setMatrix(mx);
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : 'Erreur de chargement des synthèses.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const handleTabChange = (key: TabKey) => {
    setSearchParams({ vue: key }, { replace: true });
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-ink-light mb-1">
            Synthèses du programme · Fichiers JSON éditables
          </p>
          <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-ink tracking-tight">
            Cartes mentales & Synthèses
          </h1>
        </div>

        <div
          role="tablist"
          aria-label="Vues de synthèse"
          className="flex flex-wrap gap-1 rounded-[12px] border border-line bg-subtle p-1"
        >
          {TABS.map(({ key, label, icon: Icon }) => {
            const active = activeTab === key;
            return (
              <button
                key={key}
                role="tab"
                type="button"
                aria-selected={active}
                onClick={() => handleTabChange(key)}
                className={`inline-flex items-center gap-1.5 rounded-[8px] px-3 py-1.5 text-xs sm:text-[0.82rem] transition-all cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-card text-ink font-semibold shadow-soft'
                    : 'text-ink-muted font-medium hover:text-ink'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {label}
              </button>
            );
          })}
        </div>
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
          Chargement des synthèses…
        </div>
      ) : (
        <>
          {activeTab === 'architecture' && mindmap && <ArchitectureView data={mindmap} />}
          {activeTab === 'frise' && timeline && <TimelineView data={timeline} />}
          {activeTab === 'matrice' && matrix && <MatrixView data={matrix} />}
        </>
      )}
    </div>
  );
}
