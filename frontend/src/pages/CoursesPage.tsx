import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Download,
  ExternalLink,
  Eye,
  FileImage,
  FileText,
  Pencil,
  Trash2,
  X,
} from 'lucide-react';
import { api } from '../api/client';
import type { Course } from '../api/types';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { Dropzone } from '../components/Dropzone';
import { FilePreviewModal } from '../components/FilePreviewModal';
import { SearchInput } from '../components/SearchInput';
import { formatBytes, formatDate } from '../lib/format';
import { matchesQuery } from '../lib/search';
import { DEFAULT_COURSE_CATEGORIES } from '../lib/works';

const ALLOWED_EXTS = ['.pdf', '.docx', '.md', '.txt', '.png', '.jpg', '.jpeg', '.gif', '.webp'];
const MAX_CLIENT_BYTES = 50 * 1024 * 1024;

type SortKey = 'date' | 'name' | 'category';

export function CoursesPage() {
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filtres et tri
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<SortKey>('date');
  const [order, setOrder] = useState<'asc' | 'desc'>('desc');

  // Upload
  const [customTitle, setCustomTitle] = useState('');
  const [customCategory, setCustomCategory] = useState('Cours général');
  const [uploading, setUploading] = useState(false);
  const [uploadStatus, setUploadStatus] = useState<{
    name: string;
    percent: number;
    index: number;
    total: number;
  } | null>(null);

  // Aperçu / édition en ligne / suppression
  const [previewCourse, setPreviewCourse] = useState<Course | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editCategory, setEditCategory] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);
  const [toDelete, setToDelete] = useState<Course | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadCourses = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const items = await api.listCourses({ sort, order });
      setCourses(items);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur de chargement des cours.');
    } finally {
      setLoading(false);
    }
  }, [sort, order]);

  useEffect(() => {
    void loadCourses();
  }, [loadCourses]);

  const categories = useMemo(() => {
    const set = new Set<string>(DEFAULT_COURSE_CATEGORIES);
    courses.forEach((c) => set.add(c.category));
    return Array.from(set);
  }, [courses]);

  const activeCategories = useMemo(() => {
    const set = new Set<string>();
    courses.forEach((c) => set.add(c.category));
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'fr'));
  }, [courses]);

  const filteredCourses = useMemo(() => {
    return courses.filter((c) => {
      if (categoryFilter !== 'all' && c.category !== categoryFilter) return false;
      return matchesQuery(`${c.title} ${c.original_name} ${c.category}`, query);
    });
  }, [courses, categoryFilter, query]);

  const handleFiles = async (files: File[]) => {
    setError(null);
    setUploading(true);
    try {
      for (let i = 0; i < files.length; i++) {
        const f = files[i];
        const ext = f.name.includes('.') ? `.${f.name.split('.').pop()!.toLowerCase()}` : '';
        if (!ALLOWED_EXTS.includes(ext)) {
          setError(`Format non autorisé pour « ${f.name} ».`);
          continue;
        }
        if (f.size > MAX_CLIENT_BYTES) {
          setError(`« ${f.name} » dépasse la limite de 50 Mo.`);
          continue;
        }

        setUploadStatus({ name: f.name, percent: 0, index: i + 1, total: files.length });
        const created = await api.uploadCourseWithProgress(
          f,
          {
            title: files.length === 1 ? customTitle : undefined,
            category: customCategory,
          },
          (percent) => {
            setUploadStatus({ name: f.name, percent, index: i + 1, total: files.length });
          }
        );
        setCourses((prev) => [created, ...prev]);
      }
      setCustomTitle('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Échec de l’envoi.');
    } finally {
      setUploading(false);
      setUploadStatus(null);
    }
  };

  const startEdit = (course: Course) => {
    setEditingId(course.id);
    setEditTitle(course.title);
    setEditCategory(course.category);
  };

  const saveEdit = async (courseId: number) => {
    if (!editTitle.trim()) return;
    setSavingEdit(true);
    try {
      const updated = await api.updateCourse(courseId, {
        title: editTitle.trim(),
        category: editCategory.trim() || 'Cours général',
      });
      setCourses((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
      setEditingId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Impossible de renommer ce cours.');
    } finally {
      setSavingEdit(false);
    }
  };

  const confirmDelete = async () => {
    if (!toDelete) return;
    setDeleting(true);
    try {
      await api.deleteCourse(toDelete.id);
      setCourses((prev) => prev.filter((c) => c.id !== toDelete.id));
      setToDelete(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Impossible de supprimer ce cours.');
    } finally {
      setDeleting(false);
    }
  };

  const isImageExt = (ext: string) => ['.png', '.jpg', '.jpeg', '.gif', '.webp'].includes(ext);

  return (
    <div className="space-y-5">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-ink-light mb-1">
          Stockage privé · {courses.length} fichier{courses.length > 1 ? 's' : ''}
        </p>
        <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-ink tracking-tight">
          Cours & Documents
        </h1>
      </div>

      {/* Zone d'upload */}
      <section className="rounded-[14px] border border-line bg-card p-5 shadow-soft space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="course-title" className="block text-xs font-medium text-ink-muted mb-1">
              Titre personnalisé (optionnel, fichier unique)
            </label>
            <input
              id="course-title"
              type="text"
              value={customTitle}
              onChange={(e) => setCustomTitle(e.target.value)}
              placeholder="Laissé vide = nom du fichier"
              className="w-full rounded-[10px] border border-line bg-subtle px-3 py-2 text-sm text-ink placeholder:text-ink-light outline-none focus:border-ink focus:bg-card"
            />
          </div>
          <div>
            <label
              htmlFor="course-category"
              className="block text-xs font-medium text-ink-muted mb-1"
            >
              Catégorie / Thème
            </label>
            <input
              id="course-category"
              list="course-categories-list"
              type="text"
              value={customCategory}
              onChange={(e) => setCustomCategory(e.target.value)}
              placeholder="Ex. Platon, Méthodologie…"
              className="w-full rounded-[10px] border border-line bg-subtle px-3 py-2 text-sm text-ink placeholder:text-ink-light outline-none focus:border-ink focus:bg-card"
            />
            <datalist id="course-categories-list">
              {categories.map((cat) => (
                <option key={cat} value={cat} />
              ))}
            </datalist>
          </div>
        </div>

        <Dropzone onFiles={handleFiles} disabled={uploading} />

        {uploadStatus && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs text-ink-muted">
              <span className="truncate pr-2">
                Envoi ({uploadStatus.index}/{uploadStatus.total}) : {uploadStatus.name}
              </span>
              <span className="font-semibold shrink-0">{uploadStatus.percent} %</span>
            </div>
            <div className="h-2 w-full rounded-full bg-subtle overflow-hidden">
              <div
                className="h-full bg-platon transition-all"
                style={{ width: `${uploadStatus.percent}%` }}
              />
            </div>
          </div>
        )}
      </section>

      {error && (
        <div
          role="alert"
          className="rounded-[12px] border border-red-200 bg-red-50 px-4 py-3 text-xs sm:text-sm text-red-700"
        >
          {error}
        </div>
      )}

      {/* Filtres et tri */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 rounded-[14px] border border-line bg-card p-3.5 shadow-soft">
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filtrer par catégorie"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="rounded-[9px] border border-line bg-subtle px-3 py-1.5 text-xs font-medium text-ink outline-none focus:border-ink"
          >
            <option value="all">Toutes les catégories</option>
            {activeCategories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <select
            aria-label="Trier par"
            value={sort}
            onChange={(e) => setSort(e.target.value as SortKey)}
            className="rounded-[9px] border border-line bg-subtle px-3 py-1.5 text-xs font-medium text-ink outline-none focus:border-ink"
          >
            <option value="date">Trier par date</option>
            <option value="name">Trier par nom</option>
            <option value="category">Trier par catégorie</option>
          </select>

          <button
            type="button"
            onClick={() => setOrder((o) => (o === 'asc' ? 'desc' : 'asc'))}
            aria-label={order === 'asc' ? 'Ordre croissant' : 'Ordre décroissant'}
            className="inline-flex items-center gap-1 rounded-[9px] border border-line bg-subtle px-2.5 py-1.5 text-xs font-medium text-ink-muted hover:text-ink cursor-pointer"
          >
            {order === 'asc' ? <ArrowUp className="h-3.5 w-3.5" /> : <ArrowDown className="h-3.5 w-3.5" />}
            {order === 'asc' ? 'Croissant' : 'Décroissant'}
          </button>
        </div>

        <SearchInput
          value={query}
          onChange={setQuery}
          placeholder="Rechercher un cours…"
          className="w-full lg:w-64"
        />
      </div>

      {/* Liste des cours */}
      {loading ? (
        <div className="rounded-[14px] border border-line bg-card p-10 text-center text-sm text-ink-light">
          Chargement des cours…
        </div>
      ) : filteredCourses.length === 0 ? (
        <div className="rounded-[14px] border border-dashed border-line-med bg-card p-10 text-center text-sm text-ink-muted">
          Aucun document trouvé.
        </div>
      ) : (
        <div className="divide-y divide-line rounded-[14px] border border-line bg-card shadow-soft overflow-hidden">
          {filteredCourses.map((course) => {
            const isEditing = editingId === course.id;
            return (
              <div
                key={course.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 hover:bg-page/60 transition-colors"
              >
                <div className="flex items-start gap-3 min-w-0 flex-1">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] border border-line bg-subtle text-ink-muted">
                    {isImageExt(course.extension) ? (
                      <FileImage className="h-4.5 w-4.5" />
                    ) : (
                      <FileText className="h-4.5 w-4.5" />
                    )}
                  </div>

                  {isEditing ? (
                    <div className="flex flex-col sm:flex-row gap-2 flex-1 min-w-0">
                      <input
                        type="text"
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                        aria-label="Nouveau titre"
                        className="flex-1 rounded-[8px] border border-ink bg-card px-2.5 py-1 text-sm text-ink outline-none"
                      />
                      <input
                        type="text"
                        list="course-categories-list"
                        value={editCategory}
                        onChange={(e) => setEditCategory(e.target.value)}
                        aria-label="Nouvelle catégorie"
                        className="w-full sm:w-40 rounded-[8px] border border-line bg-subtle px-2.5 py-1 text-xs text-ink outline-none focus:border-ink"
                      />
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={savingEdit}
                          onClick={() => void saveEdit(course.id)}
                          aria-label="Valider"
                          className="rounded-lg bg-ink p-1.5 text-white hover:bg-ink/90 cursor-pointer disabled:opacity-50"
                        >
                          <Check className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          aria-label="Annuler"
                          className="rounded-lg border border-line p-1.5 text-ink-muted hover:text-ink cursor-pointer"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="min-w-0 flex-1">
                      <div className="font-semibold text-sm text-ink truncate">{course.title}</div>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-ink-light">
                        <span className="rounded-full bg-subtle border border-line px-2 py-0.5 text-[11px] font-medium text-ink-muted">
                          {course.category}
                        </span>
                        <span className="uppercase text-[10px] font-semibold tracking-wider text-ink-light">
                          {course.extension.replace('.', '')}
                        </span>
                        <span>{formatBytes(course.size_bytes)}</span>
                        <span>·</span>
                        <span>{formatDate(course.created_at)}</span>
                      </div>
                    </div>
                  )}
                </div>

                {!isEditing && (
                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    {course.previewable ? (
                      <button
                        type="button"
                        onClick={() => setPreviewCourse(course)}
                        className="inline-flex items-center gap-1.5 rounded-[8px] border border-line bg-card px-2.5 py-1.5 text-xs font-medium text-ink hover:border-ink transition-colors cursor-pointer"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        Aperçu
                      </button>
                    ) : (
                      <a
                        href={api.courseFileUrl(course.id, false)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-[8px] border border-line bg-card px-2.5 py-1.5 text-xs font-medium text-ink hover:border-ink transition-colors"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                        Ouvrir
                      </a>
                    )}
                    <a
                      href={api.courseFileUrl(course.id, true)}
                      title="Télécharger"
                      aria-label={`Télécharger ${course.title}`}
                      className="rounded-[8px] border border-line bg-card p-1.5 text-ink-muted hover:border-ink hover:text-ink transition-colors"
                    >
                      <Download className="h-3.5 w-3.5" />
                    </a>
                    <button
                      type="button"
                      onClick={() => startEdit(course)}
                      title="Renommer"
                      aria-label={`Renommer ${course.title}`}
                      className="rounded-[8px] border border-line bg-card p-1.5 text-ink-muted hover:border-ink hover:text-ink transition-colors cursor-pointer"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setToDelete(course)}
                      title="Supprimer"
                      aria-label={`Supprimer ${course.title}`}
                      className="rounded-[8px] border border-line bg-card p-1.5 text-ink-muted hover:border-red-300 hover:bg-red-50 hover:text-red-600 transition-colors cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <FilePreviewModal course={previewCourse} onClose={() => setPreviewCourse(null)} />

      <ConfirmDialog
        open={toDelete !== null}
        title="Supprimer ce cours ?"
        message={
          toDelete
            ? `« ${toDelete.title} » sera retiré de la base et le fichier sera définitivement effacé du disque.`
            : ''
        }
        busy={deleting}
        onConfirm={() => void confirmDelete()}
        onCancel={() => setToDelete(null)}
      />
    </div>
  );
}
