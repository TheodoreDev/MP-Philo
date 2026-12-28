import { Download, ExternalLink } from 'lucide-react';
import type { Course } from '../api/types';
import { api } from '../api/client';
import { Modal } from './Modal';

export function FilePreviewModal({
  course,
  onClose,
}: {
  course: Course | null;
  onClose: () => void;
}) {
  if (!course) return null;

  const inlineUrl = api.courseFileUrl(course.id, false);
  const downloadUrl = api.courseFileUrl(course.id, true);
  const isPdf = course.extension === '.pdf';
  const isImage = ['.png', '.jpg', '.jpeg', '.gif', '.webp'].includes(course.extension);

  return (
    <Modal open={true} onClose={onClose} title={course.title} maxWidthClass="max-w-5xl">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-3 border-b border-line">
        <span className="text-xs text-ink-light truncate">{course.original_name}</span>
        <div className="flex items-center gap-2">
          <a
            href={inlineUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-[8px] border border-line bg-card px-3 py-1.5 text-xs font-medium text-ink-muted hover:text-ink hover:border-line-med transition-colors"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            Ouvrir dans un nouvel onglet
          </a>
          <a
            href={downloadUrl}
            className="inline-flex items-center gap-1.5 rounded-[8px] bg-ink px-3 py-1.5 text-xs font-medium text-white hover:bg-ink/90 transition-colors"
          >
            <Download className="h-3.5 w-3.5" />
            Télécharger
          </a>
        </div>
      </div>

      {isPdf && (
        <div className="space-y-2">
          <iframe
            src={inlineUrl}
            title={course.title}
            className="h-[72vh] w-full rounded-[10px] border border-line bg-subtle"
          />
          <p className="text-[11px] text-ink-light text-center">
            Sur iPad / Safari, si l’aperçu intégré est tronqué, utilisez « Ouvrir dans un nouvel onglet ».
          </p>
        </div>
      )}

      {isImage && (
        <div className="flex items-center justify-center rounded-[10px] border border-line bg-subtle p-3 max-h-[74vh] overflow-auto">
          <img
            src={inlineUrl}
            alt={course.title}
            className="max-h-[68vh] w-auto rounded-[8px] object-contain"
          />
        </div>
      )}

      {!isPdf && !isImage && (
        <div className="rounded-[10px] border border-line bg-subtle p-8 text-center">
          <p className="text-sm text-ink-muted">
            L’aperçu intégré n’est pas disponible pour ce format ({course.extension}).
          </p>
          <a
            href={downloadUrl}
            className="mt-4 inline-flex items-center gap-1.5 rounded-[10px] bg-ink px-4 py-2 text-sm font-medium text-white hover:bg-ink/90"
          >
            <Download className="h-4 w-4" />
            Télécharger le fichier
          </a>
        </div>
      )}
    </Modal>
  );
}
