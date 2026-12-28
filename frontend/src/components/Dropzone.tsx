import { useRef, useState } from 'react';
import { UploadCloud } from 'lucide-react';

const ACCEPTED_EXTENSIONS = '.pdf,.docx,.md,.txt,.png,.jpg,.jpeg,.gif,.webp';

export function Dropzone({
  onFiles,
  disabled = false,
}: {
  onFiles: (files: File[]) => void;
  disabled?: boolean;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    if (disabled) return;
    const files = Array.from(e.dataTransfer.files);
    if (files.length > 0) onFiles(files);
  };

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        if (!disabled) setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={handleDrop}
      onClick={() => !disabled && inputRef.current?.click()}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (!disabled && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          inputRef.current?.click();
        }
      }}
      className={`flex flex-col items-center justify-center rounded-[14px] border-2 border-dashed px-6 py-8 text-center transition-colors cursor-pointer ${
        dragging
          ? 'border-platon bg-platon-bg/60'
          : 'border-line-med bg-subtle/50 hover:border-ink hover:bg-subtle'
      } ${disabled ? 'opacity-60 pointer-events-none' : ''}`}
    >
      <input
        ref={inputRef}
        type="file"
        multiple
        accept={ACCEPTED_EXTENSIONS}
        className="hidden"
        onChange={(e) => {
          const files = e.target.files ? Array.from(e.target.files) : [];
          if (files.length > 0) onFiles(files);
          e.target.value = '';
        }}
      />
      <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-card border border-line text-ink-muted shadow-soft">
        <UploadCloud className="h-5 w-5" />
      </div>
      <p className="text-sm font-medium text-ink">
        Glissez-déposez vos fichiers ici, ou{' '}
        <span className="underline decoration-line-med underline-offset-2">parcourez</span>
      </p>
      <p className="mt-1 text-xs text-ink-light">
        PDF, DOCX, Markdown, TXT ou images (PNG, JPG, GIF, WebP) · max 50 Mo
      </p>
    </div>
  );
}
