import React, { useEffect, useMemo, useState } from 'react';
import {
  OrciaButton,
  OrciaDialog,
  OrciaInput,
  OrciaSelect,
  OrciaTextarea,
  StatusBadge,
} from '../../design-system';
import {
  Calendar,
  Check,
  FileText,
  Flag,
  Link2,
  Play,
  Plus,
  Trash2,
} from 'lucide-react';
import {
  ProcessExecutionInstance,
  ProcessLaunchPayload,
  ProcessStepMilestone,
  StudioProcessDefinition,
} from '../../types/workflowStudio';

interface LaunchProcessModalProps {
  definition?: StudioProcessDefinition | null;
  editingExecution?: ProcessExecutionInstance | null;
  onClose: () => void;
  onConfirmLaunch?: (processId: string, payload: ProcessLaunchPayload) => void;
  onSaveEdit?: (executionId: string, payload: ProcessLaunchPayload) => void;
}

interface MilestoneDraftRow {
  rowId: string;
  nodeId: string;
  dueDate: string;
}

function getDefaultEndDateIso(): string {
  const d = new Date();
  d.setDate(d.getDate() + 7);
  return d.toISOString().slice(0, 10);
}

export function LaunchProcessModal({
  definition = null,
  editingExecution = null,
  onClose,
  onConfirmLaunch,
  onSaveEdit,
}: LaunchProcessModalProps): React.ReactElement {
  const isEditMode = editingExecution !== null;
  const isOpen = definition !== null || editingExecution !== null;

  const [instanceTitle, setInstanceTitle] = useState('');
  const [context, setContext] = useState('');
  const [ticketUrl, setTicketUrl] = useState('');
  const [documentationUrl, setDocumentationUrl] = useState('');
  const [targetEndDate, setTargetEndDate] = useState('');
  const [milestones, setMilestones] = useState<MilestoneDraftRow[]>([]);
  const [touchedEndDate, setTouchedEndDate] = useState(false);

  const availableSteps = useMemo(() => {
    const nodes = editingExecution
      ? editingExecution.snapshotNodes
      : definition
        ? definition.publishedSnapshot?.nodes ?? definition.draftNodes
        : [];
    return nodes.map((n, index) => ({
      id: n.id,
      label: `${index + 1}. ${n.title}`,
      title: n.title,
    }));
  }, [definition, editingExecution]);

  useEffect(() => {
    if (editingExecution) {
      setInstanceTitle(editingExecution.instanceTitle ?? '');
      setContext(editingExecution.contextLabel ?? '');
      setTicketUrl(editingExecution.ticketUrl ?? '');
      setDocumentationUrl(editingExecution.documentationUrl ?? '');
      setTargetEndDate(editingExecution.targetEndDate ?? '');
      setMilestones(
        (editingExecution.stepMilestones ?? []).map((m, idx) => ({
          rowId: `edit-ms-${idx}-${m.nodeId}`,
          nodeId: m.nodeId,
          dueDate: m.dueDate,
        }))
      );
      setTouchedEndDate(false);
    } else if (definition) {
      setInstanceTitle('');
      setContext('');
      setTicketUrl('');
      setDocumentationUrl('');
      setTargetEndDate('');
      setMilestones([]);
      setTouchedEndDate(false);
    }
  }, [definition, editingExecution]);

  const isEndDateValid = targetEndDate.trim().length > 0;

  const hasMilestoneAfterEndDate = useMemo(() => {
    if (!isEndDateValid) return false;
    return milestones.some(
      (m) => m.dueDate.trim().length > 0 && m.dueDate > targetEndDate
    );
  }, [milestones, targetEndDate, isEndDateValid]);

  const handleAddMilestone = () => {
    if (availableSteps.length === 0) return;
    const usedIds = new Set(milestones.map((m) => m.nodeId));
    const nextStep =
      availableSteps.find((s) => !usedIds.has(s.id)) ?? availableSteps[0];
    if (!nextStep) return;
    setMilestones((prev) => [
      ...prev,
      {
        rowId: `ms-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        nodeId: nextStep.id,
        dueDate: targetEndDate || getDefaultEndDateIso(),
      },
    ]);
  };

  const handleUpdateMilestone = (
    rowId: string,
    patch: Partial<Pick<MilestoneDraftRow, 'nodeId' | 'dueDate'>>
  ) => {
    setMilestones((prev) =>
      prev.map((m) => (m.rowId === rowId ? { ...m, ...patch } : m))
    );
  };

  const handleRemoveMilestone = (rowId: string) => {
    setMilestones((prev) => prev.filter((m) => m.rowId !== rowId));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setTouchedEndDate(true);
    if (!isEndDateValid) return;

    const stepMap = new Map(availableSteps.map((s) => [s.id, s.title]));
    const validMilestones: ProcessStepMilestone[] = milestones
      .filter((m) => m.nodeId && m.dueDate.trim().length > 0)
      .map((m) => ({
        nodeId: m.nodeId,
        stepTitle: stepMap.get(m.nodeId) ?? 'Étape',
        dueDate: m.dueDate,
      }));

    const payload: ProcessLaunchPayload = {
      instanceTitle: instanceTitle.trim() || undefined,
      context: context.trim(),
      ticketUrl: ticketUrl.trim() || undefined,
      documentationUrl: documentationUrl.trim() || undefined,
      targetEndDate: targetEndDate.trim(),
      stepMilestones: validMilestones,
    };

    if (editingExecution && onSaveEdit) {
      onSaveEdit(editingExecution.id, payload);
      onClose();
    } else if (definition && onConfirmLaunch) {
      onConfirmLaunch(definition.id, payload);
      onClose();
    }
  };

  const modalTitle = isEditMode
    ? `Modifier les informations — ${editingExecution.instanceTitle || editingExecution.processName}`
    : definition
      ? `Lancer « ${definition.name} »`
      : 'Lancer un processus';

  const modalDescription = isEditMode
    ? 'Mettez à jour le titre, le contexte, les liens et les échéances associés à cette instance en cours.'
    : 'Rattachez le titre, le contexte, les références utiles et les échéances à cette nouvelle instance d’exécution.';

  const versionBadgeNumber = isEditMode
    ? editingExecution.version
    : definition?.publishedVersion ?? null;

  return (
    <OrciaDialog
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title={modalTitle}
      description={modalDescription}
      closeLabel="Fermer"
      testId={
        isEditMode
          ? 'orcia-edit-process-instance-dialog'
          : 'orcia-launch-process-dialog'
      }
      contentClassName="max-w-xl"
      headerExtra={
        versionBadgeNumber !== null ? (
          <StatusBadge label={`v${versionBadgeNumber}`} tone="cyan" monospace />
        ) : undefined
      }
    >
      {isOpen && (
        <form onSubmit={handleSubmit} className="flex flex-col gap-4 mt-2">
          <div className="space-y-4 max-h-[62vh] overflow-y-auto pr-1">
            {/* Titre de l'instance (1 ligne) */}
            <div className="space-y-1.5 w-full">
              <label
                htmlFor="launch-process-title"
                className="block text-xs font-medium text-[var(--color-foreground)]"
              >
                Titre
              </label>
              <OrciaInput
                id="launch-process-title"
                type="text"
                value={instanceTitle}
                onChange={(e) => setInstanceTitle(e.target.value)}
                className="w-full"
                placeholder={
                  isEditMode
                    ? editingExecution.processName
                    : `Ex. ${definition?.name ?? 'Processus'} — #CMD-5042`
                }
              />
            </div>

            {/* Contexte libre (pleine largeur) */}
            <div className="space-y-1.5 w-full">
              <label
                htmlFor="launch-process-context"
                className="block text-xs font-medium text-[var(--color-foreground)]"
              >
                Contexte de l’instance
              </label>
              <OrciaTextarea
                id="launch-process-context"
                rows={3}
                value={context}
                onChange={(e) => setContext(e.target.value)}
                className="w-full"
                placeholder="Ex. Commande #CMD-5042 · Client grand compte, besoin de validation prioritaire avant clôture…"
              />
            </div>

            {/* URLs Ticket & Documentation */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label
                  htmlFor="launch-process-ticket-url"
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--color-foreground)]"
                >
                  <Link2 className="w-3.5 h-3.5 text-[var(--color-muted-foreground)]" />
                  <span>Lien URL vers le ticket</span>
                </label>
                <OrciaInput
                  id="launch-process-ticket-url"
                  type="url"
                  value={ticketUrl}
                  onChange={(e) => setTicketUrl(e.target.value)}
                  className="w-full"
                  placeholder="https://jira.entreprise.fr/browse/OPS-412"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="launch-process-doc-url"
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--color-foreground)]"
                >
                  <FileText className="w-3.5 h-3.5 text-[var(--color-muted-foreground)]" />
                  <span>Lien URL vers la documentation</span>
                </label>
                <OrciaInput
                  id="launch-process-doc-url"
                  type="url"
                  value={documentationUrl}
                  onChange={(e) => setDocumentationUrl(e.target.value)}
                  className="w-full"
                  placeholder="https://docs.entreprise.fr/processus/..."
                />
              </div>
            </div>

            {/* Date de fin obligatoire */}
            <div className="space-y-1.5">
              <label
                htmlFor="launch-process-end-date"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--color-foreground)]"
              >
                <Calendar className="w-3.5 h-3.5 text-[var(--color-primary-cobalt)]" />
                <span>Date de fin souhaitée</span>
                <span
                  className="text-[var(--color-stale-crimson)] font-semibold"
                  aria-hidden="true"
                >
                  *
                </span>
                <span className="text-[11px] font-normal text-[var(--color-muted-foreground)]">
                  (obligatoire)
                </span>
              </label>
              <OrciaInput
                id="launch-process-end-date"
                type="date"
                required
                value={targetEndDate}
                onChange={(e) => setTargetEndDate(e.target.value)}
                onBlur={() => setTouchedEndDate(true)}
                className="w-full"
              />
              {touchedEndDate && !isEndDateValid && (
                <p className="text-[11px] text-[var(--color-stale-crimson)]">
                  Veuillez renseigner une date de fin obligatoire pour{' '}
                  {isEditMode
                    ? 'enregistrer les modifications'
                    : 'démarrer cette instance'}
                  .
                </p>
              )}
            </div>

            {/* Jalons de passage des étapes */}
            <div className="space-y-2.5 pt-2 border-t border-[var(--color-border)]">
              <div className="flex items-center justify-between gap-2">
                <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--color-foreground)]">
                  <Flag className="w-3.5 h-3.5 text-[var(--color-primary-cobalt)]" />
                  <span>Jalons de passage d’étapes</span>
                  <span className="text-[11px] font-normal text-[var(--color-muted-foreground)]">
                    (optionnel)
                  </span>
                </div>
                <OrciaButton
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={handleAddMilestone}
                  disabled={availableSteps.length === 0}
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Ajouter un jalon</span>
                </OrciaButton>
              </div>

              {milestones.length === 0 ? (
                <p className="text-[11px] text-[var(--color-muted-foreground)] bg-[var(--color-surface-base)] border border-[var(--color-border)] rounded-lg px-3 py-2">
                  Aucun jalon intermédiaire défini. Ajoutez une date cible sur
                  les étapes clés si vous souhaitez suivre des échéances
                  intermédiaires.
                </p>
              ) : (
                <div className="space-y-2">
                  {milestones.map((row) => (
                    <div
                      key={row.rowId}
                      className="grid grid-cols-1 sm:grid-cols-[1fr_150px_34px] gap-2 items-center bg-[var(--color-surface-base)] border border-[var(--color-border)] rounded-lg p-2"
                    >
                      <OrciaSelect
                        aria-label="Étape du jalon"
                        value={row.nodeId}
                        className="w-full"
                        onChange={(e) =>
                          handleUpdateMilestone(row.rowId, {
                            nodeId: e.target.value,
                          })
                        }
                      >
                        {availableSteps.map((step) => (
                          <option key={step.id} value={step.id}>
                            {step.label}
                          </option>
                        ))}
                      </OrciaSelect>

                      <OrciaInput
                        type="date"
                        aria-label="Date du jalon"
                        value={row.dueDate}
                        max={targetEndDate || undefined}
                        className="w-full"
                        onChange={(e) =>
                          handleUpdateMilestone(row.rowId, {
                            dueDate: e.target.value,
                          })
                        }
                      />

                      <button
                        type="button"
                        onClick={() => handleRemoveMilestone(row.rowId)}
                        title="Supprimer ce jalon"
                        aria-label="Supprimer ce jalon"
                        className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-[var(--color-muted-foreground)] hover:text-[var(--color-stale-crimson)] hover:bg-[var(--color-stale-bg)] transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {hasMilestoneAfterEndDate && (
                <p className="text-[11px] text-[var(--color-arbitration-amber)]">
                  Un jalon intermédiaire est positionné après la date de fin
                  souhaitée.
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-[var(--color-border)]">
            <OrciaButton type="button" variant="secondary" onClick={onClose}>
              Annuler
            </OrciaButton>
            <OrciaButton
              type="submit"
              variant="primary"
              disabled={!isEndDateValid}
              disabledReason={
                isEditMode
                  ? 'Renseignez la date de fin obligatoire avant d’enregistrer.'
                  : 'Renseignez la date de fin obligatoire avant de lancer le processus.'
              }
            >
              {isEditMode ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  <span>Enregistrer</span>
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5" />
                  <span>Démarrer le processus</span>
                </>
              )}
            </OrciaButton>
          </div>
        </form>
      )}
    </OrciaDialog>
  );
}
