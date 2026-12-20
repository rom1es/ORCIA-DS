import { OrciaAlertBanner, OrciaButton, OrciaIcon } from '../design-system';
import { ToastItem } from '../types';

interface ToastContainerProps {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
}

export function ToastContainer({ toasts, onDismiss }: ToastContainerProps) {
  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed bottom-5 right-5 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none"
      aria-live="polite"
    >
      {toasts.map((toast) => {
        const tone =
          toast.tone === 'success'
            ? 'emerald'
            : toast.tone === 'warning'
              ? 'amber'
              : 'cobalt';

        return (
          <div key={toast.id} className="pointer-events-auto">
            <OrciaAlertBanner
              tone={tone}
              action={
                <OrciaButton
                  variant="ghost"
                  size="sm"
                  onClick={() => onDismiss(toast.id)}
                  aria-label="Fermer la notification"
                >
                  <OrciaIcon name="close" size={13} />
                </OrciaButton>
              }
            >
              {toast.message}
            </OrciaAlertBanner>
          </div>
        );
      })}
    </div>
  );
}
