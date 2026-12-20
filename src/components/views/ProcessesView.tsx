import { useEffect, useMemo, useState } from 'react';
import {
  OrciaButton,
  OrciaSearchableSelect,
  OrciaTabStrip,
  OrciaTooltip,
  StatusBadge,
  type OrciaSearchableSelectOption,
  type StatusBadgeTone,
} from '../../design-system';
import {
  AlertTriangle,
  Ban,
  Calendar,
  CheckCircle2,
  Eye,
  Filter,
  Pencil,
  Play,
  Search,
  SlidersHorizontal,
  X,
  XCircle,
} from 'lucide-react';
import { Space } from '../../types';
import {
  ProcessExecutionInstance,
  ProcessLaunchPayload,
  StudioProcessDefinition,
} from '../../types/workflowStudio';
import { ProcessExecutionDetailView } from '../workflow/ProcessExecutionDetailView';
import { CancelProcessModal } from '../workflow/CancelProcessModal';
import { LaunchProcessModal } from '../workflow/LaunchProcessModal';
import { OrciaIntegratedPageHeader } from '../../proposals/primitives/OrciaIntegratedPageHeader';

export type ProcessesViewTab = 'active' | 'completed' | 'published';

interface ProcessesViewProps {
  space: Space;
  definitions: StudioProcessDefinition[];
  executions: ProcessExecutionInstance[];
  initialTab?: ProcessesViewTab;
  onLaunchProcess: (
    processId: string,
    payload: ProcessLaunchPayload
  ) => ProcessExecutionInstance | null;
  onEditInStudio: (processId: string) => void;
  onOpenStudio: () => void;
  onApproveWaitingStep: (executionId: string, nodeId: string) => void;
  onRetryFailedStep: (executionId: string, nodeId: string) => void;
  onCancelProcess: (executionId: string) => void;
  onUpdateExecutionMetadata: (
    executionId: string,
    payload: ProcessLaunchPayload
  ) => void;
}

type DetailSelection =
  | { kind: 'execution'; executionId: string }
  | { kind: 'definition'; processId: string }
  | null;

function executionTone(status: ProcessExecutionInstance['status']): StatusBadgeTone {
  switch (status) {
    case 'En cours':
      return 'cobalt';
    case 'En attente':
      return 'amber';
    case 'Terminé':
      return 'emerald';
    case 'Erreur':
      return 'crimson';
    case 'Annulé':
      return 'neutral';
  }
}

export function ProcessesView({
  space,
  definitions,
  executions,
  initialTab = 'active',
  onLaunchProcess,
  onEditInStudio,
  onOpenStudio,
  onApproveWaitingStep,
  onRetryFailedStep,
  onCancelProcess,
  onUpdateExecutionMetadata,
}: ProcessesViewProps) {
  const [activeTab, setActiveTab] = useState<ProcessesViewTab>(initialTab);
  const [searchQuery, setSearchQuery] = useState('');
  const [processTitleFilter, setProcessTitleFilter] = useState<string>('all');
  const [activeSubFilter, setActiveSubFilter] = useState<
    'all' | 'En cours' | 'En attente'
  >('all');
  const [completedSubFilter, setCompletedSubFilter] = useState<
    'all' | 'Terminé' | 'Erreur' | 'Annulé'
  >('all');
  const [detailSelection, setDetailSelection] = useState<DetailSelection>(null);
  const [cancelTarget, setCancelTarget] =
    useState<ProcessExecutionInstance | null>(null);
  const [launchTarget, setLaunchTarget] = useState<{
    definition: StudioProcessDefinition;
    openDetailAfterLaunch: boolean;
  } | null>(null);

  useEffect(() => {
    setActiveTab(initialTab);
    setDetailSelection(null);
  }, [space.id, initialTab]);

  // Partition data across the 3 operational tabs
  const definitionMap = useMemo(() => {
    const map = new Map<string, StudioProcessDefinition>();
    definitions.forEach((d) => map.set(d.id, d));
    return map;
  }, [definitions]);

  const activeExecutions = useMemo(
    () =>
      executions.filter(
        (ex) => ex.status === 'En cours' || ex.status === 'En attente'
      ),
    [executions]
  );

  const completedExecutions = useMemo(
    () =>
      executions.filter(
        (ex) =>
          ex.status === 'Terminé' ||
          ex.status === 'Erreur' ||
          ex.status === 'Annulé'
      ),
    [executions]
  );

  // Active published definitions only (drafts and disabled processes live strictly in the Studio)
  const publishedDefinitions = useMemo(
    () =>
      definitions.filter((d) => d.publishedVersion !== null && !d.disabled),
    [definitions]
  );

  const runStatsByProcess = useMemo(() => {
    const stats: Record<string, { active: number; completed: number }> = {};
    executions.forEach((ex) => {
      const entry = stats[ex.processId] ?? { active: 0, completed: 0 };
      if (ex.status === 'En cours' || ex.status === 'En attente') {
        entry.active += 1;
      } else {
        entry.completed += 1;
      }
      stats[ex.processId] = entry;
    });
    return stats;
  }, [executions]);

  // Searchable Process Title options (max 10 displayed inside OrciaSearchableSelect)
  const processTitleOptions = useMemo<OrciaSearchableSelectOption[]>(() => {
    const byTitle = new Map<string, { label: string; version?: number | null }>();
    publishedDefinitions.forEach((d) => {
      byTitle.set(d.name, { label: d.name, version: d.publishedVersion });
    });
    executions.forEach((e) => {
      if (!byTitle.has(e.processName)) {
        byTitle.set(e.processName, { label: e.processName, version: e.version });
      }
    });
    const sorted = Array.from(byTitle.values()).sort((a, b) =>
      a.label.localeCompare(b.label, 'fr')
    );
    return [
      { value: 'all', label: 'Tous les processus' },
      ...sorted.map((item) => ({
        value: item.label,
        label:
          item.version !== null && item.version !== undefined
            ? `${item.label} · v${item.version}`
            : item.label,
      })),
    ];
  }, [publishedDefinitions, executions]);

  const q = searchQuery.trim().toLowerCase();

  const filteredActive = useMemo(() => {
    return activeExecutions.filter((ex) => {
      if (activeSubFilter !== 'all' && ex.status !== activeSubFilter) return false;
      if (processTitleFilter !== 'all' && ex.processName !== processTitleFilter)
        return false;
      if (!q) return true;
      return (
        (ex.instanceTitle ?? '').toLowerCase().includes(q) ||
        ex.processName.toLowerCase().includes(q) ||
        ex.currentStepLabel.toLowerCase().includes(q) ||
        (ex.contextLabel ?? '').toLowerCase().includes(q) ||
        `v${ex.version}`.includes(q) ||
        ex.triggeredBy.toLowerCase().includes(q)
      );
    });
  }, [activeExecutions, activeSubFilter, processTitleFilter, q]);

  const filteredPublished = useMemo(() => {
    return publishedDefinitions.filter((def) => {
      if (processTitleFilter !== 'all' && def.name !== processTitleFilter)
        return false;
      if (!q) return true;
      return (
        def.name.toLowerCase().includes(q) ||
        def.description.toLowerCase().includes(q) ||
        `v${def.publishedVersion ?? 0}`.includes(q)
      );
    });
  }, [publishedDefinitions, processTitleFilter, q]);

  const filteredCompleted = useMemo(() => {
    return completedExecutions.filter((ex) => {
      if (completedSubFilter !== 'all' && ex.status !== completedSubFilter)
        return false;
      if (processTitleFilter !== 'all' && ex.processName !== processTitleFilter)
        return false;
      if (!q) return true;
      return (
        (ex.instanceTitle ?? '').toLowerCase().includes(q) ||
        ex.processName.toLowerCase().includes(q) ||
        ex.currentStepLabel.toLowerCase().includes(q) ||
        (ex.contextLabel ?? '').toLowerCase().includes(q) ||
        `v${ex.version}`.includes(q) ||
        ex.triggeredBy.toLowerCase().includes(q)
      );
    });
  }, [completedExecutions, completedSubFilter, processTitleFilter, q]);

  const requestLaunchForProcess = (
    processId: string,
    openDetailAfterLaunch = false
  ) => {
    const def = definitionMap.get(processId);
    if (!def || def.publishedVersion === null || def.disabled) return;
    setLaunchTarget({ definition: def, openDetailAfterLaunch });
  };

  const handleConfirmLaunch = (
    processId: string,
    payload: ProcessLaunchPayload
  ) => {
    const created = onLaunchProcess(processId, payload);
    if (!created) return;
    if (launchTarget?.openDetailAfterLaunch) {
      setDetailSelection({ kind: 'execution', executionId: created.id });
    } else {
      setActiveTab('active');
    }
  };

  const formatIsoDateFr = (iso?: string): string | null => {
    if (!iso) return null;
    const parts = iso.split('-');
    if (parts.length !== 3) return iso;
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  };

  // Resolve detail view target if open
  if (detailSelection) {
    const selectedExec =
      detailSelection.kind === 'execution'
        ? executions.find((e) => e.id === detailSelection.executionId) ?? null
        : null;
    const selectedDef =
      detailSelection.kind === 'definition'
        ? definitionMap.get(detailSelection.processId) ?? null
        : selectedExec
          ? definitionMap.get(selectedExec.processId) ?? null
          : null;

    if (selectedExec || selectedDef) {
      return (
        <>
          <ProcessExecutionDetailView
            execution={selectedExec}
            definition={selectedDef}
            spaceName={space.name}
            onBack={() => setDetailSelection(null)}
            onEditInStudio={onEditInStudio}
            onLaunchProcess={(procId) => requestLaunchForProcess(procId, true)}
            onApproveWaitingStep={onApproveWaitingStep}
            onRetryFailedStep={onRetryFailedStep}
            onCancelProcess={onCancelProcess}
            onUpdateExecutionMetadata={onUpdateExecutionMetadata}
          />
          <LaunchProcessModal
            definition={launchTarget?.definition ?? null}
            onClose={() => setLaunchTarget(null)}
            onConfirmLaunch={handleConfirmLaunch}
          />
        </>
      );
    }
  }

  const runningCount = activeExecutions.filter(
    (e) => e.status === 'En cours'
  ).length;
  const waitingCount = activeExecutions.filter(
    (e) => e.status === 'En attente'
  ).length;

  const currentCount =
    activeTab === 'active'
      ? filteredActive.length
      : activeTab === 'published'
        ? filteredPublished.length
        : filteredCompleted.length;

  return (
    <div className="h-full flex flex-col min-h-0 bg-[var(--color-surface-bg)]">
      {/* RUBRIC HEADER + INTEGRATED 3-TAB NAVIGATION (En cours | Terminés | Publiés) */}
      <OrciaIntegratedPageHeader
        icon="processes"
        title="Mes Processus"
        subtitle="Suivi des exécutions en cours, historique des validations et processus publiés"
        secondaryActions={
          <OrciaButton
            variant="secondary"
            size="sm"
            onClick={onOpenStudio}
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-[var(--color-primary-cobalt)]" />
            <span>Configurer</span>
          </OrciaButton>
        }
        tabs={
          <OrciaTabStrip<ProcessesViewTab>
            ariaLabel="Catégories de processus"
            variant="underline"
            activeTabId={activeTab}
            onSelectTab={setActiveTab}
            tabs={[
              {
                key: 'active',
                label: 'En cours',
                icon: 'clock',
                count: activeExecutions.length,
              },
              {
                key: 'completed',
                label: 'Terminés',
                icon: 'check',
                count: completedExecutions.length,
              },
              {
                key: 'published',
                label: 'Publiés',
                icon: 'processes',
                count: publishedDefinitions.length,
              },
            ]}
            trailingSlot={
              <div className="pb-1.5 hidden lg:flex items-center gap-3 text-[11px] text-[var(--color-muted-foreground)] tabular-nums">
                <span className="inline-flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-[var(--color-primary-cobalt)]" />
                  {runningCount} en exécution
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-[var(--color-arbitration-amber)]" />
                  {waitingCount} en attente
                </span>
              </div>
            }
          />
        }
      />

      {/* FILTER & SEARCH TOOLBAR (designed for dozens of processes) */}
      <div className="px-6 py-3 bg-[var(--color-surface-base)] border-b border-[var(--color-border)] flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-2.5 flex-wrap flex-1 min-w-[240px]">
          <div className="relative flex-1 min-w-[220px] max-w-md">
            <Search className="w-3.5 h-3.5 text-[var(--color-muted-foreground)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Rechercher un processus, une étape, une version (v1, v2)…"
              className="w-full pl-9 pr-8 py-1.5 text-xs bg-[var(--color-surface-card)] text-[var(--color-foreground)] border border-[var(--color-border)] rounded-lg placeholder:text-[var(--color-muted-foreground)] focus:outline-none focus:border-[var(--color-border-focus)]"
            />
            {searchQuery.length > 0 && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                title="Effacer la recherche"
                aria-label="Effacer la recherche"
                className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 rounded text-[var(--color-muted-foreground)] hover:text-[var(--color-foreground)] hover:bg-[var(--color-surface-hover)] transition-colors"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="inline-flex items-center gap-1.5 min-w-[300px] sm:min-w-[360px] max-w-[440px] w-full sm:w-auto">
            <Filter className="w-3.5 h-3.5 text-[var(--color-muted-foreground)] shrink-0" />
            <div className="flex-1 min-w-0">
              <OrciaSearchableSelect
                testId="processes-title-filter"
                value={processTitleFilter}
                onChange={setProcessTitleFilter}
                options={processTitleOptions}
                maxDisplayedItems={10}
                searchPlaceholder="Rechercher un titre de processus…"
                noMatchLabel="Aucun processus trouvé"
                truncatedHintTemplate={(hidden) =>
                  `+${hidden} autre${hidden > 1 ? 's' : ''} processus — affinez la recherche`
                }
              />
            </div>
          </div>

          {activeTab === 'active' && (
            <div className="inline-flex items-center rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-card)] p-0.5 text-xs">
              {(['all', 'En cours', 'En attente'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setActiveSubFilter(st)}
                  className={`px-2.5 py-1 rounded-md font-medium transition-colors whitespace-nowrap ${
                    activeSubFilter === st
                      ? 'bg-[var(--color-badge-cobalt-bg)] text-[var(--color-badge-cobalt-fg)]'
                      : 'text-[var(--color-muted-foreground)] hover:text-[var(--color-foreground)]'
                  }`}
                >
                  {st === 'all' ? 'Tous' : st}
                </button>
              ))}
            </div>
          )}

          {activeTab === 'completed' && (
            <div className="inline-flex items-center rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-card)] p-0.5 text-xs">
              {(['all', 'Terminé', 'Erreur', 'Annulé'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setCompletedSubFilter(st)}
                  className={`px-2.5 py-1 rounded-md font-medium transition-colors whitespace-nowrap ${
                    completedSubFilter === st
                      ? 'bg-[var(--color-badge-cobalt-bg)] text-[var(--color-badge-cobalt-fg)]'
                      : 'text-[var(--color-muted-foreground)] hover:text-[var(--color-foreground)]'
                  }`}
                >
                  {st === 'all'
                    ? 'Tous'
                    : st === 'Terminé'
                      ? 'Succès'
                      : st === 'Erreur'
                        ? 'En erreur'
                        : 'Annulés'}
                </button>
              ))}
            </div>
          )}
        </div>

        <span className="text-xs text-[var(--color-muted-foreground)] tabular-nums shrink-0">
          {currentCount} élément{currentCount > 1 ? 's' : ''} affiché
          {currentCount > 1 ? 's' : ''}
        </span>
      </div>

      {/* SCROLLABLE TABLE BODY */}
      <div className="flex-1 min-h-0 overflow-y-auto px-6 py-5">
        <div className="max-w-7xl mx-auto">
          {/* ==================== TAB 1: EN COURS (Running + Waiting) ==================== */}
          {activeTab === 'active' && (
            <div className="bg-[var(--color-surface-card)] border border-[var(--color-border)] rounded-xl overflow-hidden shadow-[var(--shadow-card)]">
              {filteredActive.length === 0 ? (
                <div className="px-6 py-12 text-center text-sm text-[var(--color-muted-foreground)]">
                  Aucun processus en cours ou en attente ne correspond à vos filtres.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[var(--color-border)] bg-[var(--color-surface-base)] text-[11px] font-semibold uppercase tracking-wider text-[var(--color-muted-foreground)]">
                        <th className="py-3 px-4">Processus</th>
                        <th className="py-3 px-3 whitespace-nowrap">État</th>
                        <th className="py-3 px-4 min-w-[260px]">
                          Avancement & étape en cours
                        </th>
                        <th className="py-3 px-3 whitespace-nowrap">
                          Démarré le
                        </th>
                        <th className="py-3 px-4 text-right whitespace-nowrap">
                          Actions
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--color-border)] text-xs">
                      {filteredActive.map((ex) => {
                        const def = definitionMap.get(ex.processId);
                        const hasNewerVersion =
                          def?.publishedVersion !== null &&
                          def?.publishedVersion !== undefined &&
                          def.publishedVersion > ex.version;
                        const pct = Math.round(
                          (ex.completedStepsCount /
                            Math.max(1, ex.totalStepsCount)) *
                            100
                        );

                        return (
                          <tr
                            key={ex.id}
                            onClick={() =>
                              setDetailSelection({
                                kind: 'execution',
                                executionId: ex.id,
                              })
                            }
                            className="hover:bg-[var(--color-surface-hover)] transition-colors cursor-pointer group"
                          >
                            <td className="py-3 px-4">
                              <div className="flex items-center gap-2 min-w-0">
                                <span className="font-semibold text-[var(--color-foreground)] group-hover:text-[var(--color-primary-cobalt)] transition-colors truncate">
                                  {ex.instanceTitle || ex.processName}
                                </span>
                                <OrciaTooltip
                                  content={
                                    hasNewerVersion
                                      ? `Exécution sur v${ex.version} (une version v${def!.publishedVersion} plus récente est publiée)`
                                      : `Dernière version publiée (v${ex.version})`
                                  }
                                >
                                  <span
                                    onClick={(e) => e.stopPropagation()}
                                    className="inline-flex shrink-0"
                                  >
                                    <StatusBadge
                                      label={`v${ex.version}`}
                                      tone={hasNewerVersion ? 'neutral' : 'cyan'}
                                      monospace
                                    />
                                  </span>
                                </OrciaTooltip>
                              </div>
                              {(ex.contextLabel || ex.targetEndDate) && (
                                <div className="text-[11px] text-[var(--color-muted-foreground)] mt-0.5 flex items-center gap-2 flex-wrap">
                                  {ex.contextLabel && (
                                    <span className="truncate max-w-[320px]">
                                      {ex.contextLabel}
                                    </span>
                                  )}
                                  {ex.targetEndDate && (
                                    <>
                                      {ex.contextLabel && (
                                        <span aria-hidden="true">·</span>
                                      )}
                                      <span className="tabular-nums text-[var(--color-primary-cobalt)] font-medium">
                                        Échéance {formatIsoDateFr(ex.targetEndDate)}
                                      </span>
                                    </>
                                  )}
                                </div>
                              )}
                            </td>

                            <td className="py-3 px-3 whitespace-nowrap">
                              <StatusBadge
                                label={
                                  ex.status === 'En cours'
                                    ? 'En cours'
                                    : 'En attente'
                                }
                                tone={executionTone(ex.status)}
                              />
                            </td>

                            <td className="py-3 px-4">
                              <div className="flex items-center justify-between gap-2 text-[11px] mb-1">
                                <span className="font-medium text-[var(--color-foreground)] truncate max-w-[240px]">
                                  {ex.currentStepLabel}
                                </span>
                                <span className="text-[var(--color-muted-foreground)] tabular-nums shrink-0">
                                  {ex.completedStepsCount}/{ex.totalStepsCount}
                                </span>
                              </div>
                              <div className="h-1.5 rounded-full bg-[var(--color-surface-muted)] overflow-hidden">
                                <div
                                  className={`h-full rounded-full ${
                                    ex.status === 'En attente'
                                      ? 'bg-[var(--color-arbitration-amber)]'
                                      : 'bg-[var(--color-primary-cobalt)]'
                                  }`}
                                  style={{ width: `${Math.max(10, pct)}%` }}
                                />
                              </div>
                            </td>

                            <td className="py-3 px-3 whitespace-nowrap tabular-nums text-[var(--color-muted-foreground)]">
                              <div className="inline-flex items-center gap-1.5">
                                <Calendar className="w-3.5 h-3.5 shrink-0" />
                                <span>{ex.startedAt}</span>
                              </div>
                              <div className="text-[10px] mt-0.5">
                                {ex.triggeredBy}
                              </div>
                            </td>

                            <td className="py-3 px-4 text-right whitespace-nowrap">
                              <div className="inline-flex items-center justify-end gap-1.5">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setDetailSelection({
                                      kind: 'execution',
                                      executionId: ex.id,
                                    });
                                  }}
                                  title="Aperçu / Suivre cette exécution"
                                  aria-label={`Suivre ${ex.processName}`}
                                  className="w-8 h-8 inline-flex items-center justify-center rounded-lg bg-[var(--color-surface-base)] text-[var(--color-foreground)] border border-[var(--color-border)] hover:border-[var(--color-primary-cobalt)] hover:text-[var(--color-primary-cobalt)] transition-colors"
                                >
                                  <Eye className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setCancelTarget(ex);
                                  }}
                                  title="Annuler cette exécution en cours"
                                  aria-label={`Annuler ${ex.processName}`}
                                  className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-[var(--color-stale-crimson)] border border-transparent hover:border-[var(--color-stale-crimson)]/30 hover:bg-[var(--color-stale-bg)] transition-colors"
                                >
                                  <Ban className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onEditInStudio(ex.processId);
                                  }}
                                  title="Modifier le processus dans le Studio (créera une nouvelle version à la publication)"
                                  aria-label={`Modifier ${ex.processName}`}
                                  className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-[var(--color-muted-foreground)] hover:text-[var(--color-foreground)] hover:bg-[var(--color-surface-muted)] transition-colors"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* ==================== TAB 2: PUBLIÉS (Tous les processus publiés) ==================== */}
          {activeTab === 'published' && (
            <div className="bg-[var(--color-surface-card)] border border-[var(--color-border)] rounded-xl overflow-hidden shadow-[var(--shadow-card)]">
              {filteredPublished.length === 0 ? (
                <div className="px-6 py-12 text-center text-sm text-[var(--color-muted-foreground)]">
                  Aucun processus publié ne correspond à vos filtres.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[var(--color-border)] bg-[var(--color-surface-base)] text-[11px] font-semibold uppercase tracking-wider text-[var(--color-muted-foreground)]">
                        <th className="py-3 px-4">Processus</th>
                        <th className="py-3 px-3 w-px whitespace-nowrap">
                          Activité
                        </th>
                        <th className="py-3 px-3 whitespace-nowrap">Étapes</th>
                        <th className="py-3 px-3 whitespace-nowrap">Publié le</th>
                        <th className="py-3 px-4 text-right whitespace-nowrap">
                          Actions
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--color-border)] text-xs">
                      {filteredPublished.map((def) => {
                        const stepsCount =
                          def.publishedSnapshot?.nodes.length ??
                          def.draftNodes.length;
                        const stats = runStatsByProcess[def.id] ?? {
                          active: 0,
                          completed: 0,
                        };
                        const hasRuns = stats.active > 0 || stats.completed > 0;

                        return (
                          <tr
                            key={def.id}
                            onClick={() =>
                              setDetailSelection({
                                kind: 'definition',
                                processId: def.id,
                              })
                            }
                            className="hover:bg-[var(--color-surface-hover)] transition-colors cursor-pointer group"
                          >
                            <td className="py-3 px-4">
                              <div className="flex items-center gap-2 min-w-0">
                                <span className="font-semibold text-[var(--color-foreground)] group-hover:text-[var(--color-primary-cobalt)] transition-colors truncate">
                                  {def.name}
                                </span>
                                <span className="inline-flex shrink-0">
                                  <StatusBadge
                                    label={`v${def.publishedVersion}`}
                                    tone="cyan"
                                    monospace
                                  />
                                </span>
                              </div>
                              <div className="text-[11px] text-[var(--color-muted-foreground)] mt-0.5 flex items-center gap-2">
                                <span className="truncate max-w-[440px]">
                                  {def.description}
                                </span>
                              </div>
                            </td>

                            <td className="py-3 px-3 w-px whitespace-nowrap">
                              {!hasRuns ? (
                                <span className="inline-flex shrink-0 whitespace-nowrap">
                                  <StatusBadge
                                    label="Jamais déclenché"
                                    tone="neutral"
                                  />
                                </span>
                              ) : (
                                <div className="inline-flex items-center gap-1.5 flex-nowrap">
                                  {stats.active > 0 && (
                                    <OrciaTooltip
                                      content={`${stats.active} en cours`}
                                    >
                                      <span
                                        onClick={(e) => e.stopPropagation()}
                                        className="inline-flex shrink-0 cursor-default"
                                      >
                                        <StatusBadge
                                          label={String(stats.active)}
                                          tone="cobalt"
                                          monospace
                                        />
                                      </span>
                                    </OrciaTooltip>
                                  )}
                                  {stats.completed > 0 && (
                                    <OrciaTooltip
                                      content={`${stats.completed} terminée${stats.completed > 1 ? 's' : ''}`}
                                    >
                                      <span
                                        onClick={(e) => e.stopPropagation()}
                                        className="inline-flex shrink-0 cursor-default"
                                      >
                                        <StatusBadge
                                          label={String(stats.completed)}
                                          tone="emerald"
                                          monospace
                                        />
                                      </span>
                                    </OrciaTooltip>
                                  )}
                                </div>
                              )}
                            </td>

                            <td className="py-3 px-3 whitespace-nowrap tabular-nums text-[var(--color-muted-foreground)]">
                              {stepsCount} étape{stepsCount > 1 ? 's' : ''}
                            </td>

                            <td className="py-3 px-3 whitespace-nowrap tabular-nums text-[var(--color-muted-foreground)]">
                              <div>
                                {def.publishedSnapshot?.publishedAt ??
                                  def.updatedAt}
                              </div>
                              <div className="text-[10px] mt-0.5">
                                {def.publishedSnapshot?.publishedBy ??
                                  def.updatedBy}
                              </div>
                            </td>

                            <td className="py-3 px-4 text-right whitespace-nowrap">
                              <div className="inline-flex items-center justify-end gap-1.5">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    requestLaunchForProcess(def.id, false);
                                  }}
                                  title={`Lancer ${def.name} (v${def.publishedVersion})`}
                                  aria-label={`Lancer ${def.name}`}
                                  className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-white bg-[var(--color-primary-cobalt)] hover:bg-[var(--color-action-primary-hover)] transition-colors"
                                >
                                  <Play className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setDetailSelection({
                                      kind: 'definition',
                                      processId: def.id,
                                    });
                                  }}
                                  title="Aperçu en lecture seule"
                                  aria-label={`Aperçu ${def.name}`}
                                  className="w-8 h-8 inline-flex items-center justify-center rounded-lg bg-[var(--color-surface-base)] text-[var(--color-foreground)] border border-[var(--color-border)] hover:border-[var(--color-primary-cobalt)] hover:text-[var(--color-primary-cobalt)] transition-colors"
                                >
                                  <Eye className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onEditInStudio(def.id);
                                  }}
                                  title="Modifier dans le Studio"
                                  aria-label={`Modifier ${def.name}`}
                                  className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-[var(--color-muted-foreground)] hover:text-[var(--color-foreground)] hover:bg-[var(--color-surface-muted)] transition-colors"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* ==================== TAB 3: TERMINÉS (Succès + Erreurs + Annulés) ==================== */}
          {activeTab === 'completed' && (
            <div className="bg-[var(--color-surface-card)] border border-[var(--color-border)] rounded-xl overflow-hidden shadow-[var(--shadow-card)]">
              {filteredCompleted.length === 0 ? (
                <div className="px-6 py-12 text-center text-sm text-[var(--color-muted-foreground)]">
                  Aucun processus terminé ne correspond à vos filtres.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[var(--color-border)] bg-[var(--color-surface-base)] text-[11px] font-semibold uppercase tracking-wider text-[var(--color-muted-foreground)]">
                        <th className="py-3 px-4">Processus</th>
                        <th className="py-3 px-3 whitespace-nowrap">Statut</th>
                        <th className="py-3 px-4">Avancement final</th>
                        <th className="py-3 px-3 whitespace-nowrap">Démarré le</th>
                        <th className="py-3 px-3 whitespace-nowrap">Terminé le</th>
                        <th className="py-3 px-4 text-right whitespace-nowrap">
                          Actions
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--color-border)] text-xs">
                      {filteredCompleted.map((ex) => {
                        const def = definitionMap.get(ex.processId);
                        const hasNewerVersion =
                          def?.publishedVersion !== null &&
                          def?.publishedVersion !== undefined &&
                          def.publishedVersion > ex.version;

                        return (
                          <tr
                            key={ex.id}
                            onClick={() =>
                              setDetailSelection({
                                kind: 'execution',
                                executionId: ex.id,
                              })
                            }
                            className="hover:bg-[var(--color-surface-hover)] transition-colors cursor-pointer group"
                          >
                            <td className="py-3 px-4">
                              <div className="flex items-center gap-2 min-w-0">
                                <span className="font-semibold text-[var(--color-foreground)] group-hover:text-[var(--color-primary-cobalt)] transition-colors truncate">
                                  {ex.instanceTitle || ex.processName}
                                </span>
                                <OrciaTooltip
                                  content={
                                    hasNewerVersion
                                      ? `Exécuté sur v${ex.version} (une version v${def!.publishedVersion} plus récente est publiée)`
                                      : `Dernière version publiée (v${ex.version})`
                                  }
                                >
                                  <span
                                    onClick={(e) => e.stopPropagation()}
                                    className="inline-flex shrink-0"
                                  >
                                    <StatusBadge
                                      label={`v${ex.version}`}
                                      tone={hasNewerVersion ? 'neutral' : 'cyan'}
                                      monospace
                                    />
                                  </span>
                                </OrciaTooltip>
                              </div>
                              {(ex.contextLabel || ex.targetEndDate) && (
                                <div className="text-[11px] text-[var(--color-muted-foreground)] mt-0.5 flex items-center gap-2 flex-wrap">
                                  {ex.contextLabel && (
                                    <span className="truncate max-w-[300px]">
                                      {ex.contextLabel}
                                    </span>
                                  )}
                                  {ex.targetEndDate && (
                                    <>
                                      {ex.contextLabel && (
                                        <span aria-hidden="true">·</span>
                                      )}
                                      <span className="tabular-nums">
                                        Échéance {formatIsoDateFr(ex.targetEndDate)}
                                      </span>
                                    </>
                                  )}
                                </div>
                              )}
                            </td>

                            <td className="py-3 px-3 whitespace-nowrap">
                              <StatusBadge
                                label={
                                  ex.status === 'Terminé'
                                    ? 'Succès'
                                    : ex.status === 'Erreur'
                                      ? 'En erreur'
                                      : 'Annulé'
                                }
                                tone={executionTone(ex.status)}
                              />
                            </td>

                            <td className="py-3 px-4">
                              <div className="inline-flex items-center gap-1.5 text-[11px] text-[var(--color-foreground)]">
                                {ex.status === 'Erreur' ? (
                                  <XCircle className="w-3.5 h-3.5 text-[var(--color-stale-crimson)] shrink-0" />
                                ) : ex.status === 'Annulé' ? (
                                  <Ban className="w-3.5 h-3.5 text-[var(--color-muted-foreground)] shrink-0" />
                                ) : (
                                  <CheckCircle2 className="w-3.5 h-3.5 text-[var(--color-gate-emerald)] shrink-0" />
                                )}
                                <span className="truncate max-w-[240px]">
                                  {ex.currentStepLabel}
                                </span>
                              </div>
                            </td>

                            <td className="py-3 px-3 whitespace-nowrap tabular-nums text-[var(--color-muted-foreground)]">
                              {ex.startedAt}
                            </td>

                            <td className="py-3 px-3 whitespace-nowrap tabular-nums text-[var(--color-foreground)] font-medium">
                              {ex.endedAt ?? '—'}
                            </td>

                            <td className="py-3 px-4 text-right whitespace-nowrap">
                              <div className="inline-flex items-center justify-end gap-1.5">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setDetailSelection({
                                      kind: 'execution',
                                      executionId: ex.id,
                                    });
                                  }}
                                  title="Aperçu / Détail de l’exécution"
                                  aria-label={`Détail ${ex.processName}`}
                                  className="w-8 h-8 inline-flex items-center justify-center rounded-lg bg-[var(--color-surface-base)] text-[var(--color-foreground)] border border-[var(--color-border)] hover:border-[var(--color-primary-cobalt)] hover:text-[var(--color-primary-cobalt)] transition-colors"
                                >
                                  <Eye className="w-3.5 h-3.5" />
                                </button>
                                {def &&
                                  def.publishedVersion !== null &&
                                  !def.disabled && (
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        requestLaunchForProcess(def.id, false);
                                      }}
                                      title={`Lancer une nouvelle exécution sur v${def.publishedVersion}`}
                                      aria-label={`Lancer ${def.name}`}
                                      className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-[var(--color-primary-cobalt)] border border-transparent hover:border-[var(--color-badge-cobalt-border)] hover:bg-[var(--color-badge-cobalt-bg)] transition-colors"
                                    >
                                      <Play className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onEditInStudio(ex.processId);
                                  }}
                                  title="Modifier dans le Studio"
                                  aria-label={`Modifier ${ex.processName}`}
                                  className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-[var(--color-muted-foreground)] hover:text-[var(--color-foreground)] hover:bg-[var(--color-surface-muted)] transition-colors"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* Subtle versioning guarantee footnote */}
          <div className="mt-4 flex items-center gap-2 text-[11px] text-[var(--color-muted-foreground)] px-1">
            <AlertTriangle className="w-3.5 h-3.5 text-[var(--color-primary-cobalt)] shrink-0" />
            <span>
              Gouvernance des versions : publier une modification dans le Studio
              de Processus incrémente la version pour les futurs déclenchements
              sans jamais altérer les processus déjà en cours ou terminés.
            </span>
          </div>
        </div>
      </div>

      {/* Cancel confirmation modal (requires typing ANNULER) */}
      <CancelProcessModal
        execution={cancelTarget}
        onClose={() => setCancelTarget(null)}
        onConfirmCancel={onCancelProcess}
      />

      {/* Launch configuration popin (context, URLs, mandatory end date, step milestones) */}
      <LaunchProcessModal
        definition={launchTarget?.definition ?? null}
        onClose={() => setLaunchTarget(null)}
        onConfirmLaunch={handleConfirmLaunch}
      />
    </div>
  );
}
