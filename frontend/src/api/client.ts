import type {
  Course,
  CourseUpdate,
  MatrixContent,
  MindmapContent,
  Quote,
  QuoteInput,
  TimelineContent,
  WorkId,
} from './types';

export class ApiError extends Error {
  status: number;
  retryAfter?: number;

  constructor(message: string, status: number, retryAfter?: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.retryAfter = retryAfter;
  }
}

type UnauthorizedHandler = () => void;
let onUnauthorized: UnauthorizedHandler | null = null;

export function setUnauthorizedHandler(handler: UnauthorizedHandler | null): void {
  onUnauthorized = handler;
}

async function request<T>(
  url: string,
  options: RequestInit = {},
  { ignoreUnauthorized = false }: { ignoreUnauthorized?: boolean } = {}
): Promise<T> {
  const headers = new Headers(options.headers);
  if (options.body && !(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(url, {
    ...options,
    headers,
    credentials: 'same-origin',
  });

  if (res.status === 401 && !ignoreUnauthorized && onUnauthorized) {
    onUnauthorized();
  }

  if (!res.ok) {
    let message = `Erreur HTTP ${res.status}`;
    try {
      const data = (await res.json()) as { detail?: string };
      if (data && typeof data.detail === 'string') {
        message = data.detail;
      }
    } catch {
      // ignore les réponses non JSON
    }
    const retryHeader = res.headers.get('Retry-After');
    const retryAfter = retryHeader ? Number.parseInt(retryHeader, 10) : undefined;
    throw new ApiError(message, res.status, Number.isFinite(retryAfter) ? retryAfter : undefined);
  }

  if (res.status === 204) {
    return undefined as T;
  }

  return (await res.json()) as T;
}

export const api = {
  // Auth
  login: (password: string) =>
    request<void>(
      '/api/auth/login',
      { method: 'POST', body: JSON.stringify({ password }) },
      { ignoreUnauthorized: true }
    ),
  logout: () => request<void>('/api/auth/logout', { method: 'POST' }, { ignoreUnauthorized: true }),
  me: () =>
    request<{ authenticated: boolean }>('/api/auth/me', {}, { ignoreUnauthorized: true }),

  // Citations
  listQuotes: (params?: { work?: WorkId | 'all'; q?: string }) => {
    const sp = new URLSearchParams();
    if (params?.work && params.work !== 'all') sp.set('work', params.work);
    if (params?.q && params.q.trim()) sp.set('q', params.q.trim());
    const qs = sp.toString();
    return request<Quote[]>(`/api/quotes${qs ? `?${qs}` : ''}`);
  },
  randomQuote: (excludeId?: number) => {
    const qs = excludeId !== undefined ? `?exclude=${excludeId}` : '';
    return request<Quote>(`/api/quotes/random${qs}`);
  },
  createQuote: (payload: QuoteInput) =>
    request<Quote>('/api/quotes', { method: 'POST', body: JSON.stringify(payload) }),
  updateQuote: (id: number, payload: QuoteInput) =>
    request<Quote>(`/api/quotes/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteQuote: (id: number) => request<void>(`/api/quotes/${id}`, { method: 'DELETE' }),

  // Cours
  listCourses: (params?: {
    category?: string;
    sort?: 'date' | 'name' | 'category';
    order?: 'asc' | 'desc';
  }) => {
    const sp = new URLSearchParams();
    if (params?.category) sp.set('category', params.category);
    if (params?.sort) sp.set('sort', params.sort);
    if (params?.order) sp.set('order', params.order);
    const qs = sp.toString();
    return request<Course[]>(`/api/courses${qs ? `?${qs}` : ''}`);
  },
  latestCourse: () => request<Course | null>('/api/courses/latest'),
  updateCourse: (id: number, payload: CourseUpdate) =>
    request<Course>(`/api/courses/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  deleteCourse: (id: number) => request<void>(`/api/courses/${id}`, { method: 'DELETE' }),
  courseFileUrl: (id: number, download = false) =>
    `/api/courses/${id}/file?download=${download ? 1 : 0}`,

  uploadCourseWithProgress: (
    file: File,
    opts: { title?: string; category?: string },
    onProgress?: (percent: number) => void
  ): Promise<Course> =>
    new Promise((resolve, reject) => {
      const form = new FormData();
      form.append('file', file);
      if (opts.title?.trim()) form.append('title', opts.title.trim());
      if (opts.category?.trim()) form.append('category', opts.category.trim());

      const xhr = new XMLHttpRequest();
      xhr.open('POST', '/api/courses', true);
      xhr.withCredentials = true;

      if (xhr.upload && onProgress) {
        xhr.upload.onprogress = (e) => {
          if (e.lengthComputable) {
            onProgress(Math.round((e.loaded / e.total) * 100));
          }
        };
      }

      xhr.onload = () => {
        if (xhr.status === 401 && onUnauthorized) {
          onUnauthorized();
        }
        if (xhr.status >= 200 && xhr.status < 300) {
          try {
            resolve(JSON.parse(xhr.responseText) as Course);
          } catch {
            reject(new ApiError('Réponse serveur invalide.', xhr.status));
          }
          return;
        }
        let message = `Erreur HTTP ${xhr.status}`;
        try {
          const data = JSON.parse(xhr.responseText) as { detail?: string };
          if (data?.detail) message = data.detail;
        } catch {
          // ignore
        }
        reject(new ApiError(message, xhr.status));
      };

      xhr.onerror = () => reject(new ApiError('Erreur réseau lors de l’envoi.', 0));
      xhr.send(form);
    }),

  // Contenu JSON
  getMindmap: () => request<MindmapContent>('/api/content/mindmap'),
  getTimeline: () => request<TimelineContent>('/api/content/timeline'),
  getMatrix: () => request<MatrixContent>('/api/content/matrix'),
};
