export type WorkId = 'platon' | 'zola' | 'woolf';

export interface Quote {
  id: number;
  text: string;
  analysis: string;
  speaker: string;
  page: string;
  work: WorkId;
  created_at: string;
  updated_at: string;
}

export interface QuoteInput {
  text: string;
  analysis: string;
  speaker: string;
  page: string;
  work: WorkId;
}

export interface Course {
  id: number;
  title: string;
  original_name: string;
  mime_type: string;
  extension: string;
  size_bytes: number;
  category: string;
  created_at: string;
  updated_at: string;
  previewable: boolean;
}

export interface CourseUpdate {
  title?: string;
  category?: string;
}

// --- Contenu JSON des cartes mentales ---

export interface MindmapCard {
  title: string;
  bullets: string[];
  reperes: string;
  works: WorkId[];
}

export interface MindmapBranch {
  id: string;
  title: string;
  subtitle: string;
  color: {
    main: string;
    bg: string;
    text: string;
  };
  cards: MindmapCard[];
}

export interface MindmapContent {
  title: string;
  centralNode: {
    kicker: string;
    title: string;
  };
  filters: {
    label: string;
  };
  branches: MindmapBranch[];
}

export interface TimelineStep {
  id: string;
  era: string;
  eraSub: string;
  category: 'avant' | 'sacralisation' | 'deconstruction';
  color: string;
  pillBg: string;
  pillText: string;
  nodeSymbol: string | null;
  title: string;
  accent: {
    text: string;
    tone: 'blue' | 'orange';
  } | null;
  tags: string[];
  thinkers: string[];
}

export interface TimelineContent {
  title: string;
  caption: string;
  legend: Array<{ label: string; colors: string[] }>;
  steps: TimelineStep[];
}

export interface MatrixQuadrant {
  id: string;
  origin: 'exterieure' | 'immanente';
  subject: 'efface' | 'souverain';
  title: string;
  desc: string;
  color: string;
  bg: string;
  text: string;
}

export interface MatrixThinker {
  id: string;
  quad: string;
  name: string;
  sub: string;
  programme: boolean;
  charniere: boolean;
  detail: string;
  opposeId: string;
  opposeLabel: string;
  opposeReason: string;
}

export interface MatrixContent {
  title: string;
  legend: string[];
  axes: {
    origin: {
      exterieure: { kicker: string; title: string };
      immanente: { kicker: string; title: string };
    };
    subject: {
      efface: { kicker: string; title: string };
      souverain: { kicker: string; title: string };
    };
  };
  quadrants: MatrixQuadrant[];
  thinkers: MatrixThinker[];
  defaultSelected: string;
  nuance: string;
}
