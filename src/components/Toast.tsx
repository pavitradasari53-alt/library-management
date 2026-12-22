import { CheckCircle2, AlertCircle, X } from 'lucide-react';

export interface ToastMessage {
  id: number;
  tone: 'success' | 'error';
  text: string;
}

interface ToastProps {
  toast: ToastMessage | null;
  onDismiss: () => void;
}

export function Toast({ toast, onDismiss }: ToastProps) {
  if (!toast) return null;

  const isError = toast.tone === 'error';

  return (
    <div
      role="status"
      aria-live="polite"
      className={`fixed bottom-5 right-5 z-50 max-w-md flex items-center gap-3 px-4 py-3 rounded-lg border shadow-lg text-sm transition-opacity ${
        isError
          ? 'bg-white border-[#FECACA] text-[#991B1B]'
          : 'bg-[#141A23] border-[#141A23] text-white'
      }`}
    >
      {isError ? (
        <AlertCircle className="w-4 h-4 shrink-0 text-[#DC2626]" />
      ) : (
        <CheckCircle2 className="w-4 h-4 shrink-0 text-[#6EE7B7]" />
      )}
      <span className="leading-snug">{toast.text}</span>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss notification"
        className={`p-1 rounded transition-colors cursor-pointer shrink-0 ${
          isError ? 'hover:bg-[#FEF2F2] text-[#991B1B]' : 'hover:bg-white/10 text-white/80'
        }`}
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}
