import type { WorkId } from '../api/types';

export interface WorkMeta {
  id: WorkId;
  shortLabel: string;
  fullLabel: string;
  author: string;
  title: string;
  dotColor: string;
  badgeClass: string;
  borderAccent: string;
}

export const WORKS: Record<WorkId, WorkMeta> = {
  platon: {
    id: 'platon',
    shortLabel: 'Platon',
    fullLabel: 'Platon — Ion / République X',
    author: 'Platon',
    title: 'Ion / La République (livre X)',
    dotColor: '#3b82f6',
    badgeClass: 'bg-platon-bg text-platon-text border border-platon-border',
    borderAccent: 'border-l-platon',
  },
  zola: {
    id: 'zola',
    shortLabel: 'Zola',
    fullLabel: "Zola — L'Œuvre",
    author: 'Émile Zola',
    title: "L'Œuvre",
    dotColor: '#f59e0b',
    badgeClass: 'bg-zola-bg text-zola-text border border-zola-border',
    borderAccent: 'border-l-zola',
  },
  woolf: {
    id: 'woolf',
    shortLabel: 'Woolf',
    fullLabel: 'Woolf — Un lieu à soi',
    author: 'Virginia Woolf',
    title: 'Un lieu à soi',
    dotColor: '#db2777',
    badgeClass: 'bg-woolf-bg text-woolf-text border border-woolf-border',
    borderAccent: 'border-l-woolf',
  },
};

export const WORK_LIST: WorkMeta[] = [WORKS.platon, WORKS.zola, WORKS.woolf];

export const DEFAULT_COURSE_CATEGORIES = [
  'Cours général',
  'Méthodologie',
  'Platon',
  'Zola',
  'Woolf',
];
