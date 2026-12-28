import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeftRight } from 'lucide-react';
import type { MatrixContent, MatrixQuadrant } from '../../api/types';
import { RichText } from '../RichText';

export function MatrixView({ data }: { data: MatrixContent }) {
  const [selectedId, setSelectedId] = useState<string>(data.defaultSelected);
  const [pulseId, setPulseId] = useState<string | null>(null);
  const pillRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  useEffect(() => {
    setSelectedId(data.defaultSelected);
  }, [data.defaultSelected]);

  const quadMap = useMemo(() => {
    const map: Record<string, MatrixQuadrant> = {};
    data.quadrants.forEach((q) => {
      map[q.id] = q;
    });
    return map;
  }, [data.quadrants]);

  const getQuad = (origin: 'exterieure' | 'immanente', subject: 'efface' | 'souverain') =>
    data.quadrants.find((q) => q.origin === origin && q.subject === subject);

  const selectedThinker = useMemo(
    () => data.thinkers.find((t) => t.id === selectedId) ?? data.thinkers[0],
    [data.thinkers, selectedId]
  );

  const selectedQuad = selectedThinker ? quadMap[selectedThinker.quad] : undefined;

  const handleJump = (targetId: string) => {
    setSelectedId(targetId);
    setPulseId(null);
    requestAnimationFrame(() => {
      setPulseId(targetId);
      const el = pillRefs.current[targetId];
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      window.setTimeout(() => {
        setPulseId((curr) => (curr === targetId ? null : curr));
      }, 800);
    });
  };

  const renderQuadrant = (quad: MatrixQuadrant | undefined, mobileAxisLabel: string) => {
    if (!quad) return null;
    const thinkers = data.thinkers.filter((t) => t.quad === quad.id);

    return (
      <div
        className="rounded-[12px] border border-line p-4 flex flex-col gap-3"
        style={{
          backgroundColor: quad.bg,
          borderTopWidth: 3,
          borderTopColor: quad.color,
        }}
      >
        <div className="md:hidden text-[10px] font-bold tracking-wider uppercase text-ink-light">
          {mobileAxisLabel}
        </div>
        <div>
          <div className="flex items-center gap-2 text-sm font-bold" style={{ color: quad.text }}>
            <span
              className="h-2.5 w-2.5 rounded-full shrink-0"
              style={{ backgroundColor: quad.color }}
            />
            {quad.title}
          </div>
          {quad.desc && <p className="mt-1 text-xs text-ink-muted leading-snug">{quad.desc}</p>}
        </div>

        <div className="flex flex-wrap gap-2">
          {thinkers.map((t) => {
            const isSelected = t.id === selectedId;
            const isPulsing = t.id === pulseId;
            return (
              <button
                key={t.id}
                ref={(el) => {
                  pillRefs.current[t.id] = el;
                }}
                type="button"
                onClick={() => setSelectedId(t.id)}
                className={`rounded-[10px] px-3 py-2 text-left text-xs transition-all cursor-pointer border ${
                  isSelected
                    ? 'bg-ink text-white border-ink shadow-hover'
                    : t.programme
                      ? 'bg-card text-ink border-ink/40 font-medium shadow-soft hover:border-ink'
                      : 'bg-card/85 text-ink border-line hover:border-line-med hover:bg-card'
                } ${isPulsing ? 'animate-dialectic-pulse' : ''}`}
              >
                <div className="font-semibold leading-tight">{t.name}</div>
                {t.sub && (
                  <div
                    className={`mt-0.5 text-[11px] leading-tight ${
                      isSelected ? 'text-slate-200' : 'text-ink-light'
                    }`}
                  >
                    {t.sub}
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <section className="rounded-[14px] border border-line bg-card p-5 sm:p-7 shadow-soft">
      <h2 className="text-xl sm:text-[1.3rem] font-bold tracking-tight text-ink leading-snug mb-4">
        <RichText text={data.title} />
      </h2>

      {/* Légende */}
      <div className="mb-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-ink-muted">
        {data.legend.map((label, idx) => (
          <span key={idx} className="inline-flex items-center gap-1.5">
            {idx === 0 && (
              <span className="h-3.5 w-6 rounded-[5px] border border-ink/45 bg-card inline-block" />
            )}
            {idx === 1 && (
              <span className="h-3.5 w-6 rounded-[5px] border border-line bg-card inline-block" />
            )}
            {label}
          </span>
        ))}
      </div>

      {/* Grille 2×2 avec en-têtes d'axes desktop */}
      <div className="grid grid-cols-1 md:grid-cols-[160px_1fr_1fr] gap-3">
        {/* Coin supérieur gauche (desktop) */}
        <div className="hidden md:flex flex-col justify-end rounded-[10px] bg-subtle/80 p-3 text-[11px] font-semibold text-ink-light">
          <span>ORIGINE →</span>
          <span>SUJET ↓</span>
        </div>

        <div className="hidden md:block rounded-[10px] border border-line bg-subtle/60 px-4 py-2.5 text-center">
          <div className="text-[10px] font-bold tracking-wider uppercase text-ink-light">
            {data.axes.origin.exterieure.kicker}
          </div>
          <div className="text-sm font-bold text-ink">{data.axes.origin.exterieure.title}</div>
        </div>

        <div className="hidden md:block rounded-[10px] border border-line bg-subtle/60 px-4 py-2.5 text-center">
          <div className="text-[10px] font-bold tracking-wider uppercase text-ink-light">
            {data.axes.origin.immanente.kicker}
          </div>
          <div className="text-sm font-bold text-ink">{data.axes.origin.immanente.title}</div>
        </div>

        {/* Ligne 1 : Sujet effacé */}
        <div className="hidden md:flex flex-col justify-center rounded-[10px] border border-line bg-subtle/60 px-3.5 py-3">
          <div className="text-[10px] font-bold tracking-wider uppercase text-ink-light">
            {data.axes.subject.efface.kicker}
          </div>
          <div className="text-sm font-bold text-ink leading-snug mt-0.5">
            {data.axes.subject.efface.title}
          </div>
        </div>
        {renderQuadrant(
          getQuad('exterieure', 'efface'),
          `${data.axes.origin.exterieure.title} · ${data.axes.subject.efface.title}`
        )}
        {renderQuadrant(
          getQuad('immanente', 'efface'),
          `${data.axes.origin.immanente.title} · ${data.axes.subject.efface.title}`
        )}

        {/* Ligne 2 : Sujet souverain */}
        <div className="hidden md:flex flex-col justify-center rounded-[10px] border border-line bg-subtle/60 px-3.5 py-3">
          <div className="text-[10px] font-bold tracking-wider uppercase text-ink-light">
            {data.axes.subject.souverain.kicker}
          </div>
          <div className="text-sm font-bold text-ink leading-snug mt-0.5">
            {data.axes.subject.souverain.title}
          </div>
        </div>
        {renderQuadrant(
          getQuad('exterieure', 'souverain'),
          `${data.axes.origin.exterieure.title} · ${data.axes.subject.souverain.title}`
        )}
        {renderQuadrant(
          getQuad('immanente', 'souverain'),
          `${data.axes.origin.immanente.title} · ${data.axes.subject.souverain.title}`
        )}
      </div>

      {/* Panneau de détail du penseur sélectionné */}
      {selectedThinker && selectedQuad && (
        <div
          className="mt-5 rounded-[12px] border border-line bg-card p-5 shadow-soft"
          style={{ borderLeftWidth: 4, borderLeftColor: selectedQuad.color }}
        >
          <div className="flex flex-wrap items-center gap-2 mb-2.5">
            <h3 className="text-base font-bold text-ink">
              {selectedThinker.name}
              {selectedThinker.sub && (
                <span className="font-normal text-ink-muted">
                  {' '}
                  ({selectedThinker.sub.replace(' ⇄', '')})
                </span>
              )}
            </h3>
            <span
              className="rounded-full px-2.5 py-0.5 text-[11px] font-medium"
              style={{ backgroundColor: selectedQuad.bg, color: selectedQuad.text }}
            >
              {selectedQuad.title}
            </span>
            {selectedThinker.programme && (
              <span className="rounded-full border border-ink/25 bg-subtle px-2.5 py-0.5 text-[11px] font-semibold text-ink">
                Œuvre au programme
              </span>
            )}
            {selectedThinker.charniere && (
              <span className="rounded-full border border-line bg-card px-2.5 py-0.5 text-[11px] font-medium text-ink-muted">
                ⇄ Posture charnière
              </span>
            )}
          </div>

          <p className="text-sm leading-relaxed text-ink-muted mb-4">{selectedThinker.detail}</p>

          <div className="flex flex-wrap items-center gap-2 rounded-[10px] border border-line bg-subtle/70 px-3.5 py-2.5 text-xs">
            <span className="text-[10px] font-bold tracking-wider uppercase text-ink-light">
              Transition dialectique :
            </span>
            <button
              type="button"
              onClick={() => handleJump(selectedThinker.opposeId)}
              className="inline-flex items-center gap-1.5 rounded-full bg-ink px-3 py-1 font-medium text-white hover:bg-ink/85 transition-colors cursor-pointer"
            >
              <ArrowLeftRight className="h-3 w-3" />
              Opposer à {selectedThinker.opposeLabel}
            </button>
            {selectedThinker.opposeReason && (
              <span className="text-ink-muted">{selectedThinker.opposeReason}</span>
            )}
          </div>
        </div>
      )}

      {/* Encadré de nuance */}
      {data.nuance && (
        <div className="mt-4 rounded-[10px] border border-amber-200 bg-amber-50/70 px-4 py-3 text-xs sm:text-[0.83rem] leading-relaxed text-ink-muted">
          <RichText text={data.nuance} />
        </div>
      )}
    </section>
  );
}
