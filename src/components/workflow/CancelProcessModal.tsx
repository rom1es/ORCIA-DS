import React, { useEffect, useState } from 'react';
import {
  OrciaAlertBanner,
  OrciaButton,
  OrciaDialog,
  OrciaInput,
  StatusBadge,
} from '../../design-system';
import { ProcessExecutionInstance } from '../../types/workflowStudio';

interface CancelProcessModalProps {
  execution: ProcessExecutionInstance | null;
  onClose: () => void;
  onConfirmCancel: (executionId: string) => void;
}

const REQUIRED_CONFIRMATION_WORD = 'ANNULER';

export function CancelProcessModal({
  execution,
  onClose,
  onConfirmCancel,
}: CancelProcessModalProps): React.ReactElement {
  const [confirmInput, setConfirmInput] = useState('');

  useEffect(() => {
    if (!execution) {
      setConfirmInput('');
    }
  }, [execution]);

  const isValid = confirmInput.trim() === REQUIRED_CONFIRMATION_WORD;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!execution || !isValid) return;
    onConfirmCancel(execution.id);
    setConfirmInput('');
    onClose();
  };

  return (
    <OrciaDialog
      open={execution !== null}
      onOpenChange={(open) => {
        if (!open) {
          setConfirmInput('');
          onClose();
        }
      }}
      title="Annuler le processus en cours"
      description="Cette action arrête immédiatement l’exécution et la classe dans les processus terminés (Annulés)."
      closeLabel="Fermer"
      testId="orcia-cancel-process-dialog"
      headerExtra={
        execution ? (
          <StatusBadge label={`v${execution.version}`} tone="cyan" monospace />
        ) : undefined
      }
    >
      {execution && (
        <form onSubmit={handleSubmit} className="flex flex-col gap-4 mt-2">
          <OrciaAlertBanner tone="crimson" title="Action irréversible">
            Vous êtes sur le point d’interrompre l’exécution de{' '}
            <strong>« {execution.processName} »</strong> (étape actuelle :{' '}
            <strong>{execution.currentStepLabel}</strong>). Les étapes déjà
            effectuées restent tracées dans l’historique, mais le processus ne
            pourra plus reprendre.
          </OrciaAlertBanner>

          <div className="space-y-1.5">
            <label
              htmlFor="cancel-process-confirm-input"
              className="block text-xs font-medium text-[var(--color-foreground)]"
            >
              Pour confirmer l’annulation, saisissez{' '}
              <code className="px-1.5 py-0.5 rounded bg-[var(--color-stale-bg)] text-[var(--color-stale-crimson)] font-mono font-semibold">
                {REQUIRED_CONFIRMATION_WORD}
              </code>{' '}
              ci-dessous :
            </label>
            <OrciaInput
              id="cancel-process-confirm-input"
              value={confirmInput}
              onChange={(e) => setConfirmInput(e.target.value)}
              placeholder="Saisissez ANNULER"
              autoComplete="off"
              autoFocus
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--color-border)]">
            <OrciaButton
              type="button"
              variant="secondary"
              onClick={() => {
                setConfirmInput('');
                onClose();
              }}
            >
              Conserver en cours
            </OrciaButton>
            <OrciaButton
              type="submit"
              variant="danger"
              disabled={!isValid}
            >
              Confirmer l’annulation
            </OrciaButton>
          </div>
        </form>
      )}
    </OrciaDialog>
  );
}
