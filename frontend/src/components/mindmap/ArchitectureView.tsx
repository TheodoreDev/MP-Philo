import { useEffect, useMemo, useState } from 'react';
import { ChevronsDownUp, ChevronsUpDown, Minus, Plus } from 'lucide-react';
import type { MindmapContent, WorkId } from '../../api/types';
import { matchesQuery } from '../../lib/search';
import { WORK_LIST } from '../../lib/works';
import { FilterPills } from '../FilterPills';
import { RichText } from '../RichText';
import { SearchInput } from '../SearchInput';
import { WorkBadge } from '../WorkBadge';

type WorkFilter = 'all' | WorkId;

export function ArchitectureView({ data }: { data: MindmapContent }) {
  const [workFilter, setWorkFilter] = useState<WorkFilter>('all');
  const [query, setQuery] = useState('');
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});

  const isSearching = query.trim().length > 0;

  // Déplie automatiquement toutes les branches pendant une recherche active
  useEffect(() => {
    if (isSearching) {
      setCollapsed({});
    }
  }, [isSearching]);

  const filterOptions = useMemo(
    () => [
      { value: 'all' as WorkFilter, label: 'Toutes' },
      ...WORK_LIST.map((w) => ({ value: w.id as WorkFilter, label: w.shortLabel, dotColor: w.dotColor })),
    ],
    []
  );

  const totalNotions = useMemo(
    () => data.branches.reduce((acc, b) => acc + b.cards.length, 0),
    [data]
  );

  const visibleNotions = useMemo(() => {
    return data.branches.reduce((acc, b) => {
      const count = b.cards.filter((c) => {
        if (workFilter !== 'all' && !c.works.includes(workFilter)) return false;
        return true;
      }).length;
      return acc + count;
    }, 0);
  }, [data, workFilter]);

  const allCollapsed =
    data.branches.length > 0 && data.branches.every((b) => Boolean(collapsed[b.id]));

  const toggleAll = () => {
    if (allCollapsed) {
      setCollapsed({});
    } else {
      const next: Record<string, boolean> = {};
      data.branches.forEach((b) => {
        next[b.id] = true;
      });
      setCollapsed(next);
    }
  };

  const toggleBranch = (id: string) => {
    setCollapsed((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <section className="rounded-[14px] border border-line bg-card p-5 sm:p-7 shadow-soft">
      <h2 className="text-xl sm:text-[1.3rem] font-bold tracking-tight text-ink leading-snug mb-5">
        <RichText text={data.title} />
      </h2>

      {/* Nœud central */}
      <div className="mb-6 rounded-[14px] border border-line bg-gradient-to-br from-slate-900 to-slate-800 px-6 py-5 text-center text-white shadow-hover">
        <div className="text-[11px] font-semibold tracking-[0.14em] uppercase text-slate-300 mb-1.5">
          {data.centralNode.kicker}
        </div>
        <div className="font-serif text-lg sm:text-[1.35rem] font-semibold tracking-tight leading-snug">
          {data.centralNode.title}
        </div>
      </div>

      {/* Contrôles : recherche, filtre œuvre, compteur, tout replier */}
      <div className="mb-6 flex flex-col gap-3 rounded-[12px] border border-line bg-subtle/60 p-3.5">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <FilterPills
            label={data.filters.label}
            options={filterOptions}
            value={workFilter}
            onChange={setWorkFilter}
          />
          <SearchInput
            value={query}
            onChange={setQuery}
            placeholder="Rechercher une notion, un auteur…"
            className="w-full lg:w-64"
          />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-line/80">
          <span className="text-xs font-medium text-ink-light">
            {data.branches.length} branches ·{' '}
            {workFilter === 'all'
              ? `${totalNotions} notions`
              : `${visibleNotions} / ${totalNotions} notions affichées`}
          </span>
          <button
            type="button"
            onClick={toggleAll}
            className="inline-flex items-center gap-1.5 rounded-[8px] border border-line bg-card px-3 py-1.5 text-xs font-medium text-ink-muted hover:border-line-med hover:text-ink transition-colors cursor-pointer"
          >
            {allCollapsed ? (
              <>
                <ChevronsUpDown className="h-3.5 w-3.5" />
                Tout déplier
              </>
            ) : (
              <>
                <ChevronsDownUp className="h-3.5 w-3.5" />
                Tout replier
              </>
            )}
          </button>
        </div>
      </div>

      {/* Liste des 5 branches */}
      <div className="space-y-4">
        {data.branches.map((branch) => {
          const isCollapsed = Boolean(collapsed[branch.id]) && !isSearching;
          const matchingCards = branch.cards.filter(
            (c) => workFilter === 'all' || c.works.includes(workFilter)
          );
          if (matchingCards.length === 0) return null;

          return (
            <div
              key={branch.id}
              className="rounded-[12px] border border-line overflow-hidden transition-shadow hover:shadow-soft"
              style={{ borderLeftWidth: 4, borderLeftColor: branch.color.main }}
            >
              <button
                type="button"
                aria-expanded={!isCollapsed}
                onClick={() => toggleBranch(branch.id)}
                className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left transition-colors cursor-pointer"
                style={{ backgroundColor: branch.color.bg }}
              >
                <div className="min-w-0">
                  <div
                    className="text-[0.98rem] font-bold leading-snug"
                    style={{ color: branch.color.text }}
                  >
                    {branch.title}
                  </div>
                  {branch.subtitle && (
                    <div className="text-xs text-ink-muted mt-0.5">{branch.subtitle}</div>
                  )}
                </div>
                <span
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-card/80 border border-line text-ink-muted"
                  style={{ color: branch.color.text }}
                >
                  {isCollapsed ? <Plus className="h-4 w-4" /> : <Minus className="h-4 w-4" />}
                </span>
              </button>

              {!isCollapsed && (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 bg-card p-4">
                  {matchingCards.map((card, idx) => {
                    const haystack = `${card.title} ${card.bullets.join(' ')} ${card.reperes} ${branch.title}`;
                    const hit = isSearching && matchesQuery(haystack, query);
                    const dim = isSearching && !hit;

                    return (
                      <article
                        key={`${branch.id}-${idx}`}
                        className={`flex flex-col justify-between rounded-[10px] border p-4 transition-all ${
                          hit
                            ? 'border-amber-400 bg-amber-50/70 ring-2 ring-amber-300/60'
                            : dim
                              ? 'border-line bg-page opacity-35'
                              : 'border-line bg-page/55 hover:border-line-med hover:bg-card'
                        }`}
                      >
                        <div>
                          <h3 className="text-[0.9rem] font-bold text-ink mb-2.5 leading-snug">
                            {card.title}
                          </h3>
                          <ul className="space-y-1.5 text-[0.82rem] text-ink-muted leading-snug">
                            {card.bullets.map((bullet, bIdx) => (
                              <li key={bIdx} className="flex items-start gap-2">
                                <span
                                  className="mt-1.5 h-1.5 w-1.5 rounded-full shrink-0"
                                  style={{ backgroundColor: branch.color.main }}
                                />
                                <span>{bullet}</span>
                              </li>
                            ))}
                          </ul>
                        </div>

                        <div className="mt-3.5 pt-2.5 border-t border-line/80 space-y-2">
                          {card.reperes && (
                            <p className="text-[11px] leading-snug text-ink-light">
                              <span className="font-semibold text-ink-muted">Repères : </span>
                              {card.reperes}
                            </p>
                          )}
                          {card.works.length > 0 && (
                            <div className="flex flex-wrap gap-1.5">
                              {card.works.map((w) => (
                                <WorkBadge key={w} work={w} />
                              ))}
                            </div>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
