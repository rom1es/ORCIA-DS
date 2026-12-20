import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  OrciaTooltip,
  StatusBadge,
  type StatusBadgeTone,
} from '../../design-system';
import {
  AlertTriangle,
  ArrowLeft,
  Ban,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  ExternalLink,
  FileCode2,
  FileText,
  Flag,
  GitBranch,
  Info,
  Link2,
  Lock,
  Pencil,
  Play,
  RotateCcw,
  Terminal,
  User,
  Workflow,
  XCircle,
} from 'lucide-react';
import {
  ProcessExecutionInstance,
  ProcessLaunchPayload,
  ProcessStepExecutionDetail,
  StepExecutionStatus,
  StudioProcessDefinition,
  WorkflowSelection,
} from '../../types/workflowStudio';
import { autoLayoutGraph } from '../../data/workflowStudioData';
import { WorkflowCanvas } from './WorkflowCanvas';
import { CancelProcessModal } from './CancelProcessModal';
import { LaunchProcessModal } from './LaunchProcessModal';

interface ProcessExecutionDetailViewProps {
  /** Either an actual execution instance (En cours / En attente / Terminé / Erreur / Annulé) OR a definition preview (Publié / Brouillon) */
  execution: ProcessExecutionInstance | null;
  definition: StudioProcessDefinition | null;
  spaceName?: string;
  onBack: () => void;
  onEditInStudio: (processId: string) => void;
  onLaunchProcess: (processId: string) => void;
  onApproveWaitingStep: (executionId: string, nodeId: string) => void;
  onRetryFailedStep: (executionId: string, nodeId: string) => void;
  onCancelProcess: (executionId: string) => void;
  onUpdateExecutionMetadata: (
    executionId: string,
    payload: ProcessLaunchPayload
  ) => void;
}

function formatIsoDateFr(iso?: string): string | null {
  if (!iso) return null;
  const parts = iso.split('-');
  if (parts.length !== 3) return iso;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

function safeHttpUrl(raw?: string): string | null {
  if (!raw) return null;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

function stepStatusBadge(status: StepExecutionStatus): {
  label: string;
  tone: StatusBadgeTone;
} {
  switch (status) {
    case 'completed':
      return { label: 'Étape passée', tone: 'emerald' };
    case 'running':
      return { label: 'En cours d’exécution', tone: 'cobalt' };
    case 'waiting':
      return { label: 'En attente', tone: 'amber' };
    case 'error':
      return { label: 'En erreur', tone: 'crimson' };
    case 'cancelled':
      return { label: 'Annulée', tone: 'neutral' };
    case 'pending':
      return { label: 'À venir', tone: 'neutral' };
  }
}

function executionStatusBadge(
  execution: ProcessExecutionInstance | null,
  definition: StudioProcessDefinition | null
): { label: string; tone: StatusBadgeTone } {
  if (execution) {
    switch (execution.status) {
      case 'En cours':
        return { label: 'En cours d’exécution', tone: 'cobalt' };
      case 'En attente':
        return { label: 'En attente', tone: 'amber' };
      case 'Terminé':
        return { label: 'Succès', tone: 'emerald' };
      case 'Erreur':
        return { label: 'En erreur', tone: 'crimson' };
      case 'Annulé':
        return { label: 'Annulé', tone: 'neutral' };
    }
  }
  if (definition?.disabled) {
    return { label: 'Désactivé', tone: 'neutral' };
  }
  if (definition && definition.publishedVersion === null) {
    return { label: 'Brouillon (non publié)', tone: 'neutral' };
  }
  return { label: 'Publié', tone: 'cyan' };
}

export function ProcessExecutionDetailView({
  execution,
  definition,
  onBack,
  onEditInStudio,
  onLaunchProcess,
  onApproveWaitingStep,
  onRetryFailedStep,
  onCancelProcess,
  onUpdateExecutionMetadata,
}: ProcessExecutionDetailViewProps) {
  const baseNodes = useMemo(
    () =>
      execution
        ? execution.snapshotNodes
        : definition?.publishedSnapshot?.nodes ?? definition?.draftNodes ?? [],
    [execution, definition]
  );

  const edges = useMemo(
    () =>
      execution
        ? execution.snapshotEdges
        : definition?.publishedSnapshot?.edges ?? definition?.draftEdges ?? [],
    [execution, definition]
  );

  // Compute collision-free read-only default positions (execution cards are taller than studio cards)
  const defaultAlignedNodes = useMemo(
    () => autoLayoutGraph(baseNodes, edges, { readOnly: true }),
    [baseNodes, edges]
  );

  // Local visual positions so users can drag & reposition blocks in read-only view without modifying the process
  const [nodePositions, setNodePositions] = useState<
    Record<string, { x: number; y: number }>
  >({});
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [launchInfoOpen, setLaunchInfoOpen] = useState(true);

  const viewKey = execution?.id ?? definition?.id ?? '';

  useEffect(() => {
    setNodePositions({});
    setCancelModalOpen(false);
    setEditModalOpen(false);
    setLaunchInfoOpen(true);
  }, [viewKey]);

  const nodes = useMemo(
    () =>
      defaultAlignedNodes.map((n) => {
        const override = nodePositions[n.id];
        return override ? { ...n, x: override.x, y: override.y } : n;
      }),
    [defaultAlignedNodes, nodePositions]
  );

  const handleMoveReadOnlyNode = useCallback(
    (nodeId: string, x: number, y: number) => {
      setNodePositions((prev) => ({ ...prev, [nodeId]: { x, y } }));
    },
    []
  );

  const handleAutoLayoutReadOnly = useCallback(
    (measuredHeights?: Record<string, number>) => {
      const laidOut = autoLayoutGraph(defaultAlignedNodes, edges, {
        readOnly: true,
        measuredHeights,
      });
      const nextPositions: Record<string, { x: number; y: number }> = {};
      laidOut.forEach((n) => {
        nextPositions[n.id] = { x: n.x, y: n.y };
      });
      setNodePositions(nextPositions);
    },
    [defaultAlignedNodes, edges]
  );

  // For definition-only previews (Publié / Brouillon), synthesize clean "pending" step details
  const stepDetails = useMemo<Record<string, ProcessStepExecutionDetail>>(() => {
    if (execution) return execution.stepDetails;
    const map: Record<string, ProcessStepExecutionDetail> = {};
    nodes.forEach((n) => {
      map[n.id] = {
        status: 'pending',
        actor: n.kind,
        summary: n.summary,
        inputSummary: 'Sera alimenté lors du déclenchement du processus.',
        logs: [],
      };
    });
    return map;
  }, [execution, nodes]);

  const initialNodeId =
    execution?.currentStepId ?? baseNodes[0]?.id ?? null;

  const [selection, setSelection] = useState<WorkflowSelection>(() =>
    initialNodeId ? { type: 'node', nodeId: initialNodeId } : { type: 'none' }
  );

  useEffect(() => {
    setSelection(
      initialNodeId ? { type: 'node', nodeId: initialNodeId } : { type: 'none' }
    );
  }, [viewKey, initialNodeId]);

  const selectedNode = useMemo(() => {
    if (selection.type === 'node' || selection.type === 'loop-item') {
      return nodes.find((n) => n.id === selection.nodeId) ?? null;
    }
    return nodes[0] ?? null;
  }, [selection, nodes]);

  const selectedStepDetail = selectedNode
    ? stepDetails[selectedNode.id] ?? null
    : null;

  const processId = execution?.processId ?? definition?.id ?? '';
  const processName =
    execution?.processName ?? definition?.name ?? 'Processus';
  const displayTitle = execution?.instanceTitle || processName;
  const displayedVersion = execution
    ? execution.version
    : definition?.publishedVersion ?? null;
  const latestPublishedVersion = definition?.publishedVersion ?? null;
  const isOlderFrozenVersion =
    execution !== null &&
    latestPublishedVersion !== null &&
    latestPublishedVersion > execution.version;

  const isCancellable =
    execution !== null &&
    (execution.status === 'En cours' || execution.status === 'En attente');

  const isMetadataEditable =
    execution !== null &&
    execution.status !== 'Terminé' &&
    execution.status !== 'Annulé';

  const overallBadge = executionStatusBadge(execution, definition);
  const progressPercent = execution
    ? Math.round(
        (execution.completedStepsCount / Math.max(1, execution.totalStepsCount)) *
          100
      )
    : 0;

  const handleCanvasSelect = useCallback((nextSelection: WorkflowSelection) => {
    setSelection(nextSelection);
    if (nextSelection.type === 'node' || nextSelection.type === 'loop-item') {
      setLaunchInfoOpen(false);
    }
  }, []);

  const handleQuickStepAction = (
    nodeId: string,
    action: 'inspect' | 'approve' | 'retry'
  ) => {
    setSelection({ type: 'node', nodeId });
    setLaunchInfoOpen(false);
    if (!execution) return;
    if (action === 'approve') {
      onApproveWaitingStep(execution.id, nodeId);
    } else if (action === 'retry') {
      onRetryFailedStep(execution.id, nodeId);
    }
  };

  return (
    <div className="h-full flex flex-col lg:flex-row min-h-0 overflow-hidden bg-[var(--color-surface-bg)]">
      {/* LEFT MAIN AREA (70%): HEADER + READ-ONLY MOVABLE CANVAS */}
      <div className="flex-1 min-w-0 min-h-0 flex flex-col overflow-hidden">
        {/* TOP DETAIL HEADER */}
        <div className="bg-[var(--color-surface-card)] border-b border-[var(--color-border)] px-6 py-3.5 shrink-0 space-y-2.5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-3 min-w-0 flex-1">
              <button
                type="button"
                onClick={onBack}
                className="mt-0.5 inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-[var(--color-surface-base)] text-[var(--color-foreground)] border border-[var(--color-border)] hover:bg-[var(--color-surface-hover)] transition-colors shrink-0"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Retour</span>
              </button>

              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <h1 className="text-base font-semibold tracking-tight text-[var(--color-foreground)] truncate">
                    {displayTitle}
                  </h1>
                  <StatusBadge
                    label={
                      displayedVersion !== null
                        ? `v${displayedVersion}`
                        : 'Brouillon'
                    }
                    tone={
                      isOlderFrozenVersion
                        ? 'neutral'
                        : displayedVersion !== null
                          ? 'cyan'
                          : 'neutral'
                    }
                    monospace
                  />
                  <StatusBadge
                    label={overallBadge.label}
                    tone={overallBadge.tone}
                  />
                </div>

                <div className="mt-1.5 flex items-center gap-x-4 gap-y-1 flex-wrap text-xs text-[var(--color-muted-foreground)]">
                  {!execution && definition?.description && (
                    <span className="truncate max-w-2xl">
                      {definition.description}
                    </span>
                  )}
                  {execution && (
                    <>
                      <span className="inline-flex items-center gap-1 tabular-nums">
                        <Calendar className="w-3.5 h-3.5" />
                        Démarré le {execution.startedAt}
                      </span>
                      {execution.targetEndDate && (
                        <span className="inline-flex items-center gap-1 tabular-nums text-[var(--color-primary-cobalt)] font-medium">
                          <Flag className="w-3.5 h-3.5" />
                          Échéance {formatIsoDateFr(execution.targetEndDate)}
                        </span>
                      )}
                      {execution.endedAt && (
                        <span className="inline-flex items-center gap-1 tabular-nums">
                          {execution.status === 'Annulé' ? (
                            <Ban className="w-3.5 h-3.5 text-[var(--color-muted-foreground)]" />
                          ) : (
                            <CheckCircle2 className="w-3.5 h-3.5 text-[var(--color-gate-emerald)]" />
                          )}
                          {execution.status === 'Annulé'
                            ? `Annulé le ${execution.endedAt}`
                            : `Terminé le ${execution.endedAt}`}
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1">
                        <User className="w-3.5 h-3.5" />
                        {execution.triggeredBy}
                      </span>
                    </>
                  )}
                </div>
              </div>
            </div>

            {/* Right Header Actions (icon-only with tooltips) */}
            <div className="flex items-center gap-1.5 shrink-0">
              {isCancellable && (
                <OrciaTooltip content="Annuler le processus">
                  <button
                    type="button"
                    onClick={() => setCancelModalOpen(true)}
                    aria-label="Annuler le processus"
                    className="w-8 h-8 inline-flex items-center justify-center rounded-lg bg-[var(--color-stale-bg)] text-[var(--color-stale-crimson)] border border-[var(--color-stale-crimson)]/40 hover:opacity-90 transition-opacity"
                  >
                    <Ban className="w-3.5 h-3.5" />
                  </button>
                </OrciaTooltip>
              )}

              {latestPublishedVersion !== null &&
                processId &&
                !definition?.disabled && (
                  <OrciaTooltip
                    content={
                      execution
                        ? `Nouvelle exécution (v${latestPublishedVersion})`
                        : `Lancer (v${latestPublishedVersion})`
                    }
                  >
                    <button
                      type="button"
                      onClick={() => onLaunchProcess(processId)}
                      aria-label={
                        execution
                          ? `Nouvelle exécution (v${latestPublishedVersion})`
                          : `Lancer (v${latestPublishedVersion})`
                      }
                      className="w-8 h-8 inline-flex items-center justify-center rounded-lg bg-[var(--color-badge-cobalt-bg)] text-[var(--color-badge-cobalt-fg)] border border-[var(--color-badge-cobalt-border)] hover:opacity-90 transition-opacity"
                    >
                      <Play className="w-3.5 h-3.5" />
                    </button>
                  </OrciaTooltip>
                )}

              {processId && (
                <OrciaTooltip content="Modifier dans le Studio">
                  <button
                    type="button"
                    onClick={() => onEditInStudio(processId)}
                    aria-label="Modifier dans le Studio"
                    className="w-8 h-8 inline-flex items-center justify-center rounded-lg bg-[var(--color-surface-card)] text-[var(--color-primary-cobalt)] border border-[var(--color-border)] hover:bg-[var(--color-surface-hover)] transition-colors"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                </OrciaTooltip>
              )}
            </div>
          </div>

          {/* Progress bar & Frozen Version Banner */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[var(--color-border)]">
            {execution ? (
              <div className="flex items-center gap-3 min-w-[220px] flex-1 max-w-xl">
                <div className="flex-1 h-2 rounded-full bg-[var(--color-surface-muted)] overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${
                      execution.status === 'Erreur'
                        ? 'bg-[var(--color-stale-crimson)]'
                        : execution.status === 'Annulé'
                          ? 'bg-[var(--color-border-strong)]'
                          : execution.status === 'Terminé'
                            ? 'bg-[var(--color-gate-emerald)]'
                            : execution.status === 'En attente'
                              ? 'bg-[var(--color-arbitration-amber)]'
                              : 'bg-[var(--color-primary-cobalt)]'
                    }`}
                    style={{ width: `${Math.max(8, progressPercent)}%` }}
                  />
                </div>
                <span className="text-xs font-medium text-[var(--color-foreground)] whitespace-nowrap tabular-nums">
                  {execution.completedStepsCount}/{execution.totalStepsCount} étapes
                  {' · '}
                  <span className="text-[var(--color-muted-foreground)] font-normal">
                    {execution.currentStepLabel}
                  </span>
                </span>
              </div>
            ) : (
              <div className="text-xs text-[var(--color-muted-foreground)] inline-flex items-center gap-1.5">
                <Info className="w-3.5 h-3.5 text-[var(--color-primary-cobalt)]" />
                <span>
                  {definition?.publishedVersion === null
                    ? 'Ce brouillon n’a pas encore été publié. Ouvrez-le dans le Studio pour le finaliser et le publier.'
                    : 'Aperçu en lecture seule du processus publié (blocs déplaçables sur le canevas). Cliquez sur l’icône Lecture pour démarrer une exécution.'}
                </span>
              </div>
            )}

            {isOlderFrozenVersion && (
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[var(--color-ontology-bg)] border border-[var(--color-ontology-cyan)]/35 text-[11px] font-medium text-[var(--color-ontology-cyan)]">
                <GitBranch className="w-3.5 h-3.5 shrink-0" />
                <span>
                  Exécution figée sur <strong>v{execution.version}</strong> (v
                  {latestPublishedVersion} publiée)
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Read-only Process Graph Canvas (blocks movable, steps non-editable) */}
        <div className="flex-1 min-w-0 min-h-0 overflow-hidden">
          <WorkflowCanvas
            key={viewKey}
            nodes={nodes}
            edges={edges}
            selection={selection}
            onSelect={handleCanvasSelect}
            onAddNode={() => {}}
            onMoveNode={handleMoveReadOnlyNode}
            onDeleteNode={() => {}}
            onConnect={() => {}}
            onDeleteEdge={() => {}}
            onAutoLayout={handleAutoLayoutReadOnly}
            onLoadTemplate={() => {}}
            onAddLoopItem={() => {}}
            onMoveLoopItem={() => {}}
            onDeleteLoopItem={() => {}}
            onOptimizeLoopOrder={() => {}}
            onToggleLoopStrategy={() => {}}
            simActiveNodeId={null}
            simActiveInnerItemId={null}
            simActiveEdgeId={null}
            simAttemptByLoop={{}}
            simIsRunning={false}
            simVisibleEvents={[]}
            readOnly
            stepDetails={stepDetails}
            onQuickStepAction={handleQuickStepAction}
          />
        </div>
      </div>

      {/* RIGHT LATERAL PANEL (30%): Starts at the very top right below TopBar (Rechercher & Aide) */}
      <aside
        aria-label="Informations de lancement et détail de l'étape sélectionnée"
        className="h-[420px] lg:h-full lg:w-[30%] lg:min-w-[340px] lg:max-w-[440px] shrink-0 bg-[var(--color-surface-card)] border-t lg:border-t-0 lg:border-l border-[var(--color-border)] flex flex-col overflow-hidden"
      >
        {/* Collapsible Launch Metadata Section pinned at the very top */}
        {execution && (
          <section
            aria-label="Informations de lancement"
            className="shrink-0 border-b border-[var(--color-border)] bg-[var(--color-surface-base)]/60"
          >
            <div className="px-4 py-3 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setLaunchInfoOpen((prev) => !prev)}
                aria-expanded={launchInfoOpen}
                className="flex items-center gap-2 min-w-0 flex-1 text-left group"
              >
                {launchInfoOpen ? (
                  <ChevronDown className="w-4 h-4 text-[var(--color-muted-foreground)] group-hover:text-[var(--color-foreground)] shrink-0" />
                ) : (
                  <ChevronRight className="w-4 h-4 text-[var(--color-muted-foreground)] group-hover:text-[var(--color-foreground)] shrink-0" />
                )}
                <Info className="w-4 h-4 text-[var(--color-primary-cobalt)] shrink-0" />
                <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--color-muted-foreground)] group-hover:text-[var(--color-foreground)] truncate transition-colors">
                  Informations de lancement
                </h2>
              </button>

              {isMetadataEditable ? (
                <OrciaTooltip content="Modifier les informations de lancement">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setEditModalOpen(true);
                    }}
                    aria-label="Modifier les informations de lancement"
                    className="w-7 h-7 inline-flex items-center justify-center rounded-lg bg-[var(--color-surface-card)] text-[var(--color-primary-cobalt)] border border-[var(--color-border)] hover:bg-[var(--color-surface-hover)] transition-colors shrink-0"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                </OrciaTooltip>
              ) : (
                <span className="inline-flex items-center gap-1 text-[11px] text-[var(--color-muted-foreground)] shrink-0">
                  <Lock className="w-3 h-3" />
                  <span>Lecture seule</span>
                </span>
              )}
            </div>

            {launchInfoOpen && (
              <div className="px-4 pb-4 max-h-[45vh] overflow-y-auto">
                <div className="rounded-xl bg-[var(--color-surface-card)] border border-[var(--color-border)] p-3.5 space-y-3">
                  {/* Titre */}
                  <div>
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--color-muted-foreground)]">
                      Titre
                    </div>
                    <div className="text-xs font-semibold text-[var(--color-foreground)] mt-0.5 break-words">
                      {execution.instanceTitle || execution.processName}
                    </div>
                  </div>

                  {/* Contexte */}
                  <div>
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--color-muted-foreground)]">
                      Contexte
                    </div>
                    <p className="text-xs text-[var(--color-foreground)] mt-0.5 leading-relaxed whitespace-pre-wrap break-words">
                      {execution.contextLabel?.trim() || (
                        <span className="text-[var(--color-muted-foreground)] italic">
                          Aucun contexte renseigné
                        </span>
                      )}
                    </p>
                  </div>

                  {/* Dates clés */}
                  <div className="grid grid-cols-2 gap-2 pt-1 border-t border-[var(--color-border)]">
                    <div>
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--color-muted-foreground)]">
                        Date de fin souhaitée
                      </div>
                      <div className="text-xs font-medium text-[var(--color-primary-cobalt)] mt-0.5 inline-flex items-center gap-1 tabular-nums">
                        <Calendar className="w-3 h-3 shrink-0" />
                        <span>
                          {formatIsoDateFr(execution.targetEndDate) ??
                            'Non renseignée'}
                        </span>
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--color-muted-foreground)]">
                        Démarré le
                      </div>
                      <div className="text-xs font-medium text-[var(--color-foreground)] mt-0.5 tabular-nums">
                        {execution.startedAt}
                      </div>
                    </div>
                  </div>

                  {/* Liens Ticket & Documentation */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 border-t border-[var(--color-border)]">
                    <div className="min-w-0">
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--color-muted-foreground)]">
                        Lien ticket
                      </div>
                      {safeHttpUrl(execution.ticketUrl) ? (
                        <a
                          href={safeHttpUrl(execution.ticketUrl)!}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mt-0.5 inline-flex items-center gap-1 text-xs font-medium text-[var(--color-primary-cobalt)] hover:underline max-w-full"
                        >
                          <Link2 className="w-3 h-3 shrink-0" />
                          <span className="truncate">Ouvrir le ticket</span>
                          <ExternalLink className="w-3 h-3 shrink-0" />
                        </a>
                      ) : (
                        <div className="text-xs text-[var(--color-muted-foreground)] mt-0.5">
                          Non renseigné
                        </div>
                      )}
                    </div>

                    <div className="min-w-0">
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--color-muted-foreground)]">
                        Documentation
                      </div>
                      {safeHttpUrl(execution.documentationUrl) ? (
                        <a
                          href={safeHttpUrl(execution.documentationUrl)!}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mt-0.5 inline-flex items-center gap-1 text-xs font-medium text-[var(--color-primary-cobalt)] hover:underline max-w-full"
                        >
                          <FileText className="w-3 h-3 shrink-0" />
                          <span className="truncate">Voir la doc</span>
                          <ExternalLink className="w-3 h-3 shrink-0" />
                        </a>
                      ) : (
                        <div className="text-xs text-[var(--color-muted-foreground)] mt-0.5">
                          Non renseignée
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Jalons de passage d'étapes */}
                  <div className="pt-1 border-t border-[var(--color-border)] space-y-1.5">
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--color-muted-foreground)]">
                      Jalons de passage
                    </div>
                    {execution.stepMilestones &&
                    execution.stepMilestones.length > 0 ? (
                      <div className="space-y-1">
                        {execution.stepMilestones.map((ms) => {
                          const isSelectedStep = selectedNode?.id === ms.nodeId;
                          return (
                            <button
                              key={`${ms.nodeId}-${ms.dueDate}`}
                              type="button"
                              onClick={() => {
                                setSelection({ type: 'node', nodeId: ms.nodeId });
                                setLaunchInfoOpen(false);
                              }}
                              className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-left text-[11px] border transition-colors ${
                                isSelectedStep
                                  ? 'bg-[var(--color-badge-cobalt-bg)] border-[var(--color-badge-cobalt-border)] text-[var(--color-badge-cobalt-fg)]'
                                  : 'bg-[var(--color-surface-base)] border-[var(--color-border)] text-[var(--color-foreground)] hover:bg-[var(--color-surface-hover)]'
                              }`}
                            >
                              <span className="inline-flex items-center gap-1.5 min-w-0">
                                <Flag className="w-3 h-3 shrink-0 text-[var(--color-primary-cobalt)]" />
                                <span className="truncate font-medium">
                                  {ms.stepTitle}
                                </span>
                              </span>
                              <span className="tabular-nums font-semibold shrink-0">
                                {formatIsoDateFr(ms.dueDate)}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="text-xs text-[var(--color-muted-foreground)]">
                        Aucun jalon défini
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </section>
        )}

        {/* Step Execution Detail Section (expands to fill remaining height) */}
        <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
          <div className="px-5 py-3 border-b border-[var(--color-border)] flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              <Workflow className="w-4 h-4 text-[var(--color-primary-cobalt)] shrink-0" />
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--color-muted-foreground)] truncate">
                Détail de l’étape
              </h2>
            </div>
            {selectedStepDetail && (
              <StatusBadge
                label={stepStatusBadge(selectedStepDetail.status).label}
                tone={stepStatusBadge(selectedStepDetail.status).tone}
              />
            )}
          </div>

          <div className="flex-1 overflow-y-auto">

            {selectedNode && selectedStepDetail ? (
              <div className="p-5 space-y-4">
                {/* Step Title & Type */}
                <div>
                  <div className="text-[11px] font-semibold text-[var(--color-primary-cobalt)]">
                    {selectedNode.kind}
                  </div>
                  <h3 className="text-sm font-semibold text-[var(--color-foreground)] mt-0.5">
                    {selectedNode.title}
                  </h3>
                  <p className="text-xs text-[var(--color-muted-foreground)] mt-1 leading-relaxed">
                    {selectedStepDetail.summary}
                  </p>
                  {execution?.stepMilestones &&
                    (() => {
                      const ms = execution.stepMilestones.find(
                        (m) => m.nodeId === selectedNode.id
                      );
                      if (!ms) return null;
                      return (
                        <div className="mt-2 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[var(--color-badge-cobalt-bg)] text-[var(--color-badge-cobalt-fg)] border border-[var(--color-badge-cobalt-border)] text-[11px] font-medium tabular-nums">
                          <Flag className="w-3 h-3 shrink-0" />
                          <span>
                            Jalon de passage : {formatIsoDateFr(ms.dueDate)}
                          </span>
                        </div>
                      );
                    })()}
                </div>

                {/* Error Alert Banner */}
                {selectedStepDetail.status === 'error' &&
                  selectedStepDetail.errorMessage && (
                    <div className="rounded-xl bg-[var(--color-stale-bg)] border border-[var(--color-stale-crimson)]/40 p-3 flex items-start gap-2.5">
                      <XCircle className="w-4 h-4 text-[var(--color-stale-crimson)] shrink-0 mt-0.5" />
                      <div className="text-xs text-[var(--color-stale-crimson)] leading-relaxed">
                        <div className="font-semibold">Cause de l’erreur</div>
                        <div className="mt-0.5">
                          {selectedStepDetail.errorMessage}
                        </div>
                      </div>
                    </div>
                  )}

                {/* Cancelled Alert Banner */}
                {selectedStepDetail.status === 'cancelled' && (
                  <div className="rounded-xl bg-[var(--color-surface-muted)] border border-[var(--color-border-strong)] p-3 flex items-start gap-2.5">
                    <Ban className="w-4 h-4 text-[var(--color-muted-foreground)] shrink-0 mt-0.5" />
                    <div className="text-xs text-[var(--color-muted-foreground)] leading-relaxed">
                      <div className="font-semibold text-[var(--color-foreground)]">
                        Étape annulée
                      </div>
                      <div className="mt-0.5">{selectedStepDetail.summary}</div>
                    </div>
                  </div>
                )}

                {/* Waiting Banner */}
                {selectedStepDetail.status === 'waiting' && (
                  <div className="rounded-xl bg-[var(--color-arbitration-bg)] border border-[var(--color-arbitration-amber)]/40 p-3 flex items-start gap-2.5">
                    <AlertTriangle className="w-4 h-4 text-[var(--color-arbitration-amber)] shrink-0 mt-0.5" />
                    <div className="text-xs text-[var(--color-help-example-text)] leading-relaxed">
                      <div className="font-semibold text-[var(--color-arbitration-amber)]">
                        Action attendue
                      </div>
                      <div className="mt-0.5">{selectedStepDetail.summary}</div>
                    </div>
                  </div>
                )}

                {/* Quick Actions for Waiting / Error */}
                {execution &&
                  (selectedStepDetail.status === 'waiting' ||
                    selectedStepDetail.status === 'error') && (
                    <div className="flex items-center gap-2">
                      {selectedStepDetail.status === 'waiting' && (
                        <button
                          type="button"
                          onClick={() =>
                            onApproveWaitingStep(execution.id, selectedNode.id)
                          }
                          className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold text-white bg-[var(--color-primary-cobalt)] hover:bg-[var(--color-action-primary-hover)] transition-colors"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Valider cette étape</span>
                        </button>
                      )}
                      {selectedStepDetail.status === 'error' && (
                        <button
                          type="button"
                          onClick={() =>
                            onRetryFailedStep(execution.id, selectedNode.id)
                          }
                          className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-[var(--color-stale-bg)] text-[var(--color-stale-crimson)] border border-[var(--color-stale-crimson)]/40 hover:opacity-90 transition-opacity"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>Relancer cette étape</span>
                        </button>
                      )}
                    </div>
                  )}

                {/* Timing & Actor Metadata Grid */}
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="rounded-lg bg-[var(--color-surface-base)] border border-[var(--color-border)] p-2.5">
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--color-muted-foreground)]">
                      Exécutant
                    </div>
                    <div className="text-xs font-medium text-[var(--color-foreground)] mt-1">
                      {selectedStepDetail.actor}
                    </div>
                  </div>
                  <div className="rounded-lg bg-[var(--color-surface-base)] border border-[var(--color-border)] p-2.5">
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--color-muted-foreground)]">
                      Durée
                    </div>
                    <div className="text-xs font-medium text-[var(--color-foreground)] mt-1 tabular-nums">
                      {selectedStepDetail.duration ?? '—'}
                    </div>
                  </div>
                  <div className="rounded-lg bg-[var(--color-surface-base)] border border-[var(--color-border)] p-2.5">
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--color-muted-foreground)]">
                      Démarrée le
                    </div>
                    <div className="text-xs font-medium text-[var(--color-foreground)] mt-1 tabular-nums">
                      {selectedStepDetail.startedAt ?? 'Non démarrée'}
                    </div>
                  </div>
                  <div className="rounded-lg bg-[var(--color-surface-base)] border border-[var(--color-border)] p-2.5">
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--color-muted-foreground)]">
                      Terminée le
                    </div>
                    <div className="text-xs font-medium text-[var(--color-foreground)] mt-1 tabular-nums">
                      {selectedStepDetail.endedAt ?? '—'}
                    </div>
                  </div>
                </div>

                {/* Inputs & Outputs */}
                <div className="space-y-2.5">
                  {selectedStepDetail.inputSummary && (
                    <div className="rounded-lg bg-[var(--color-surface-base)] border border-[var(--color-border)] p-3">
                      <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--color-foreground)]">
                        <FileCode2 className="w-3.5 h-3.5 text-[var(--color-muted-foreground)]" />
                        <span>Entrées de l’étape</span>
                      </div>
                      <p className="text-xs text-[var(--color-muted-foreground)] mt-1 leading-relaxed">
                        {selectedStepDetail.inputSummary}
                      </p>
                    </div>
                  )}

                  {selectedStepDetail.outputSummary && (
                    <div className="rounded-lg bg-[var(--color-surface-base)] border border-[var(--color-border)] p-3">
                      <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--color-foreground)]">
                        <CheckCircle2 className="w-3.5 h-3.5 text-[var(--color-gate-emerald)]" />
                        <span>Résultat produit</span>
                      </div>
                      <p className="text-xs text-[var(--color-muted-foreground)] mt-1 leading-relaxed">
                        {selectedStepDetail.outputSummary}
                      </p>
                    </div>
                  )}
                </div>

                {/* Execution Trace Logs */}
                <div className="space-y-2">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--color-muted-foreground)]">
                    <Terminal className="w-3.5 h-3.5" />
                    <span>Journal d’exécution</span>
                  </div>
                  {selectedStepDetail.logs.length === 0 ? (
                    <div className="rounded-lg border border-dashed border-[var(--color-border)] p-3 text-xs text-[var(--color-muted-foreground)] flex items-center gap-2">
                      <Clock className="w-3.5 h-3.5 shrink-0" />
                      <span>Aucune trace enregistrée pour cette étape.</span>
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      {selectedStepDetail.logs.map((log, idx) => (
                        <div
                          key={idx}
                          className="rounded-lg bg-[var(--color-surface-base)] border border-[var(--color-border)] px-3 py-2 text-xs flex items-start gap-2"
                        >
                          <span className="font-mono text-[10px] text-[var(--color-muted-foreground)] tabular-nums shrink-0 mt-0.5">
                            {log.time}
                          </span>
                          <span
                            className={`leading-snug ${
                              log.level === 'error'
                                ? 'text-[var(--color-stale-crimson)] font-medium'
                                : log.level === 'warning'
                                  ? 'text-[var(--color-arbitration-amber)] font-medium'
                                  : log.level === 'success'
                                    ? 'text-[var(--color-gate-emerald)] font-medium'
                                    : 'text-[var(--color-foreground)]'
                            }`}
                          >
                            {log.message}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="flex items-center justify-center p-6 text-center text-xs text-[var(--color-muted-foreground)]">
                Cliquez sur une étape du graphe pour consulter son détail
                d’exécution.
              </div>
            )}
          </div>
        </div>
      </aside>

      {/* Cancel confirmation modal (requires typing ANNULER) */}
      <CancelProcessModal
        execution={cancelModalOpen ? execution : null}
        onClose={() => setCancelModalOpen(false)}
        onConfirmCancel={onCancelProcess}
      />

      {/* Edit launch metadata modal (available while instance is neither Terminé nor Annulé) */}
      <LaunchProcessModal
        editingExecution={editModalOpen && isMetadataEditable ? execution : null}
        onClose={() => setEditModalOpen(false)}
        onSaveEdit={onUpdateExecutionMetadata}
      />
    </div>
  );
}
