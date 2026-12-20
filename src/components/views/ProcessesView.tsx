import { useEffect, useState } from 'react';
import { OrciaTabStrip } from '../../design-system';
import {
  ArrowRight,
  Clock,
  Copy,
  Package,
  Play,
  ShieldCheck,
  SlidersHorizontal,
  Workflow,
} from 'lucide-react';
import {
  Pack,
  ProcessDef,
  ProcessRun,
  Space,
  SpaceSection,
  UserRole,
} from '../../types';
import { canManageSpace } from '../../data/mockData';
import { WorkflowStudioView } from './WorkflowStudioView';

export type ProcessesViewTab = 'studio' | 'catalog' | 'runs';

interface ProcessesViewProps {
  space: Space;
  role: UserRole;
  packs: Pack[];
  processes: ProcessDef[];
  runs: ProcessRun[];
  initialTab?: ProcessesViewTab;
  onLaunchProcess: (process: ProcessDef) => void;
  onNavigateSpaceSection: (section: SpaceSection) => void;
  onCopyRequest: (text: string, toastMessage: string) => void;
  onNotify: (message: string, tone?: 'info' | 'success' | 'warning') => void;
}

export function ProcessesView({
  space,
  role,
  packs,
  processes,
  runs,
  initialTab = 'studio',
  onLaunchProcess,
  onNavigateSpaceSection,
  onCopyRequest,
  onNotify,
}: ProcessesViewProps) {
  const activeProcesses = processes.filter((p) =>
    space.activePackIds.includes(p.packId)
  );
  const spaceRuns = runs.filter((r) => r.spaceId === space.id);
  const canManage = canManageSpace(role, space);

  const defaultTab: ProcessesViewTab =
    initialTab === 'runs'
      ? 'runs'
      : activeProcesses.length === 0 && initialTab === 'catalog'
        ? 'catalog'
        : activeProcesses.length === 0
          ? 'catalog'
          : initialTab;

  const [subTab, setSubTab] = useState<ProcessesViewTab>(defaultTab);

  useEffect(() => {
    if (initialTab === 'runs') {
      setSubTab('runs');
    } else if (activeProcesses.length === 0) {
      setSubTab('catalog');
    } else {
      setSubTab(initialTab);
    }
  }, [space.id, initialTab, activeProcesses.length]);

  const getPackName = (packId: string) =>
    packs.find((p) => p.id === packId)?.name ?? 'Pack';

  const statusTone = (status: ProcessRun['status']) => {
    switch (status) {
      case 'Terminé':
        return 'text-[var(--color-gate-emerald)] bg-[var(--color-gate-emerald-bg)] border-[var(--color-gate-emerald)]/35';
      case 'En attente de revue':
        return 'text-[var(--color-arbitration-amber)] bg-[var(--color-arbitration-bg)] border-[var(--color-arbitration-amber)]/35';
      case 'En cours':
        return 'text-[var(--color-badge-cobalt-fg)] bg-[var(--color-badge-cobalt-bg)] border-[var(--color-badge-cobalt-border)]';
      case 'Erreur':
        return 'text-[var(--color-stale-crimson)] bg-[var(--color-stale-bg)] border-[var(--color-stale-crimson)]/35';
    }
  };

  return (
    <div className="h-full flex flex-col min-h-0 bg-[var(--color-surface-bg)]">
      {/* Compact Space Processes Navigation Bar (ORCIA-DS OrciaTabStrip) */}
      <div className="h-12 shrink-0 bg-[var(--color-surface-card)] border-b border-[var(--color-border)] px-6 flex items-center justify-between gap-3">
        <OrciaTabStrip<ProcessesViewTab>
          ariaLabel="Modes de la section Processus"
          variant="segmented"
          activeTabId={subTab}
          onSelectTab={setSubTab}
          tabs={[
            { key: 'studio', label: 'Studio de Workflows' },
            {
              key: 'catalog',
              label: 'Processus métiers',
              count: activeProcesses.length,
            },
            {
              key: 'runs',
              label: 'Exécutions récentes',
              count: spaceRuns.length,
            },
          ]}
        />

        <span className="text-xs text-[var(--color-muted-foreground)] hidden sm:inline truncate">
          Espace · {space.name}
        </span>
      </div>

      {/* Main Sub-View */}
      {subTab === 'studio' ? (
        <div className="flex-1 min-h-0 overflow-hidden">
          <WorkflowStudioView onNotify={onNotify} />
        </div>
      ) : (
        <div className="flex-1 min-h-0 overflow-y-auto">
          <div className="max-w-5xl mx-auto px-6 py-7 space-y-6">
            <div>
              <h1 className="text-xl font-semibold tracking-tight text-[var(--color-foreground)]">
                {subTab === 'catalog'
                  ? `Processus métiers · ${space.name}`
                  : `Exécutions récentes · ${space.name}`}
              </h1>
              <p className="mt-1 text-sm text-[var(--color-muted-foreground)]">
                {subTab === 'catalog'
                  ? 'Exécutez les workflows structurés de vos packs actifs ou concevez un flux hybride dans le Studio.'
                  : 'Suivi détaillé des exécutions lancées dans cet espace.'}
              </p>
            </div>

            {subTab === 'catalog' ? (
              activeProcesses.length === 0 ? (
                <div className="bg-[var(--color-surface-card)] border border-[var(--color-border)] rounded-xl px-6 py-12 text-center max-w-xl mx-auto space-y-4">
                  <div className="w-11 h-11 rounded-xl bg-[var(--color-surface-muted)] text-[var(--color-muted-foreground)] flex items-center justify-center mx-auto">
                    <Package className="w-5 h-5" />
                  </div>
                  <div className="space-y-1.5">
                    <h2 className="text-base font-semibold text-[var(--color-foreground)]">
                      Aucun pack activé sur cet espace
                    </h2>
                    <p className="text-sm text-[var(--color-muted-foreground)] leading-relaxed">
                      {canManage
                        ? 'Activez un pack pour disposer de processus métiers orchestrés et traçables dans cet espace.'
                        : "Aucun pack activé sur cet espace. En attente d'un Responsable d'Équipe."}
                    </p>
                  </div>
                  <div className="pt-1 flex flex-wrap items-center justify-center gap-2.5">
                    {canManage ? (
                      <button
                        type="button"
                        onClick={() => onNavigateSpaceSection('packs')}
                        className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-[var(--color-primary-cobalt)] hover:bg-[var(--color-action-primary-hover)] rounded-lg transition-colors"
                      >
                        <span>Activer des packs</span>
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() =>
                          onCopyRequest(
                            `Bonjour, aucun pack n'est activé sur l'espace « ${space.name} » dans ORCIA. Pourriez-vous activer les packs nécessaires ? Merci.`,
                            'Demande copiée pour votre Responsable d’Équipe.'
                          )
                        }
                        className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-[var(--color-foreground)] bg-[var(--color-surface-card)] border border-[var(--color-border)] hover:bg-[var(--color-surface-hover)] rounded-lg transition-colors"
                      >
                        <Copy className="w-4 h-4 text-[var(--color-muted-foreground)]" />
                        <span>Copier la demande</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => setSubTab('studio')}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-[var(--color-foreground)] bg-[var(--color-surface-card)] border border-[var(--color-border)] hover:bg-[var(--color-surface-hover)] rounded-lg transition-colors"
                    >
                      <SlidersHorizontal className="w-4 h-4 text-[var(--color-primary-dark)]" />
                      <span>Ouvrir le Studio de Workflows</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {activeProcesses.map((proc) => (
                    <article
                      key={proc.id}
                      className="bg-[var(--color-surface-card)] border border-[var(--color-border)] rounded-xl p-5 shadow-[var(--shadow-card)] flex flex-col justify-between gap-4"
                    >
                      <div className="space-y-2.5">
                        <div className="flex items-center justify-between gap-2 text-xs text-[var(--color-muted-foreground)]">
                          <span>{getPackName(proc.packId)}</span>
                          <span className="inline-flex items-center gap-1 tabular-nums">
                            <Clock className="w-3 h-3 text-[var(--color-muted-foreground)]" />
                            {proc.estimatedDuration}
                          </span>
                        </div>
                        <div className="flex items-start gap-2.5">
                          <Workflow className="w-4 h-4 text-[var(--color-primary-cobalt)] shrink-0 mt-0.5" />
                          <h2 className="text-sm font-semibold text-[var(--color-foreground)]">
                            {proc.name}
                          </h2>
                        </div>
                        <p className="text-xs text-[var(--color-muted-foreground)] leading-relaxed">
                          {proc.description}
                        </p>
                      </div>

                      <div className="pt-3.5 border-t border-[var(--color-border)] flex items-center justify-between gap-3">
                        <div className="text-xs text-[var(--color-muted-foreground)] flex items-center gap-2 flex-wrap">
                          <span>Livrable : {proc.outputType}</span>
                          {proc.requiresHumanGate && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="inline-flex items-center gap-1 text-[var(--color-foreground)] font-medium">
                                <ShieldCheck className="w-3.5 h-3.5 text-[var(--color-arbitration-amber)]" />
                                <span>Jalon humain</span>
                              </span>
                            </>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => setSubTab('studio')}
                            className="px-2.5 py-1.5 text-xs font-medium text-[var(--color-foreground)] bg-[var(--color-surface-card)] border border-[var(--color-border)] hover:bg-[var(--color-surface-hover)] rounded-lg transition-colors whitespace-nowrap"
                          >
                            Studio
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              onLaunchProcess(proc);
                              setSubTab('runs');
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[var(--color-primary-cobalt)] hover:bg-[var(--color-action-primary-hover)] rounded-lg transition-colors whitespace-nowrap"
                          >
                            <Play className="w-3 h-3" />
                            <span>Lancer</span>
                          </button>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              )
            ) : spaceRuns.length === 0 ? (
              <div className="bg-[var(--color-surface-card)] border border-[var(--color-border)] rounded-xl px-6 py-10 text-center text-sm text-[var(--color-muted-foreground)]">
                Aucune exécution enregistrée dans cet espace pour le moment.
              </div>
            ) : (
              <div className="bg-[var(--color-surface-card)] border border-[var(--color-border)] rounded-xl shadow-[var(--shadow-card)] overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[var(--color-border)] bg-[var(--color-surface-base)] text-[11px] font-semibold uppercase tracking-wider text-[var(--color-muted-foreground)]">
                        <th className="py-2.5 px-5">Processus</th>
                        <th className="py-2.5 px-4">Initié par</th>
                        <th className="py-2.5 px-4">Statut</th>
                        <th className="py-2.5 px-4">Démarré</th>
                        <th className="py-2.5 px-5 text-right">Durée</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--color-border)] text-sm">
                      {spaceRuns.map((run) => (
                        <tr
                          key={run.id}
                          onClick={() => {
                            if (run.status === 'En attente de revue') {
                              onNavigateSpaceSection('reviews');
                            }
                          }}
                          className={`${
                            run.status === 'En attente de revue'
                              ? 'cursor-pointer hover:bg-[var(--color-arbitration-bg)]'
                              : 'hover:bg-[var(--color-surface-hover)]'
                          } transition-colors`}
                        >
                          <td className="py-3 px-5">
                            <div className="font-medium text-[var(--color-foreground)]">
                              {run.processName}
                            </div>
                            <div className="text-xs text-[var(--color-muted-foreground)] mt-0.5">
                              {run.summary}
                            </div>
                          </td>
                          <td className="py-3 px-4 text-xs text-[var(--color-muted-foreground)] whitespace-nowrap">
                            {run.initiatedBy}
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            <span
                              className={`inline-flex items-center px-2 py-0.5 text-xs font-medium rounded-md border ${statusTone(
                                run.status
                              )}`}
                            >
                              {run.status}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-xs text-[var(--color-muted-foreground)] whitespace-nowrap tabular-nums">
                            {run.startedAt}
                          </td>
                          <td className="py-3 px-5 text-xs text-[var(--color-muted-foreground)] text-right whitespace-nowrap tabular-nums">
                            {run.duration}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
