import { Modal } from './Modal';

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Supprimer',
  busy = false,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <Modal open={open} onClose={onCancel} title={title} maxWidthClass="max-w-md">
      <p className="text-sm text-ink-muted leading-relaxed">{message}</p>
      <div className="mt-5 flex justify-end gap-2.5">
        <button
          type="button"
          onClick={onCancel}
          disabled={busy}
          className="rounded-[10px] border border-line bg-card px-4 py-2 text-sm font-medium text-ink-muted hover:bg-subtle hover:text-ink transition-colors cursor-pointer disabled:opacity-50"
        >
          Annuler
        </button>
        <button
          type="button"
          onClick={onConfirm}
          disabled={busy}
          className="rounded-[10px] bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 transition-colors cursor-pointer disabled:opacity-50"
        >
          {busy ? 'Suppression…' : confirmLabel}
        </button>
      </div>
    </Modal>
  );
}
