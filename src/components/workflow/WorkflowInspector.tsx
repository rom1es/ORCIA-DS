import { useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  CheckCircle2,
  Code2,
  Copy,
  Lightbulb,
  Link2,
  Play,
  Plus,
  Repeat,
  RotateCcw,
  SlidersHorizontal,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import {
  DynamicSimMode,
  ForcedOutcome,
  LoopInnerItem,
  LoopInnerKind,
  NodeBusinessConfig,
  PortId,
  SimTraceEvent,
  WorkflowBrickKind,
  WorkflowEdge,
  WorkflowNode,
  WorkflowSelection,
} from '../../types/workflowStudio';
import {
  getOutputPortsForKind,
  hasSuboptimalOrderInLoop,
} from '../../data/workflowStudioData';

interface WorkflowInspectorProps {
  mode: 'inspector' | 'simulation';
  selection: WorkflowSelection;
  nodes: WorkflowNode[];
  edges: WorkflowEdge[];
  onSelect: (sel: WorkflowSelection) => void;
  onUpdateNode: (nodeId: string, updater: (prev: WorkflowNode) => WorkflowNode) => void;
  onDuplicateNode: (nodeId: string) => void;
  onDeleteNode: (nodeId: string) => void;
  onConnect: (sourceId: string, sourcePort: PortId, targetId: string) => void;
  onUpdateEdge: (edgeId: string, label: string) => void;
  onDeleteEdge: (edgeId: string) => void;
  /** Zone d'essai inner editing */
  onAddLoopItem: (loopNodeId: string, kind: LoopInnerKind) => void;
  onUpdateLoopItem: (
    loopNodeId: string,
    itemId: string,
    updater: (prev: LoopInnerItem) => LoopInnerItem
  ) => void;
  onMoveLoopItem: (loopNodeId: string, itemId: string, dir: 'up' | 'down') => void;
  onDeleteLoopItem: (loopNodeId: string, itemId: string) => void;
  onOptimizeLoopOrder: (loopNodeId: string) => void;
  /** Dynamic Simulator props */
  simMode: DynamicSimMode;
  simOverrides: Record<string, ForcedOutcome>;
  simIsRunning: boolean;
  simFinished: boolean;
  simVisibleEvents: SimTraceEvent[];
  onChangeSimMode: (mode: DynamicSimMode) => void;
  onChangeSimOverride: (id: string, outcome: ForcedOutcome) => void;
  onStartSimulation: () => void;
  onCloseSimulation: () => void;
  onOpenHistoryTab: () => void;
}

export function WorkflowInspector({
  mode,
  selection,
  nodes,
  edges,
  onSelect,
  onUpdateNode,
  onDuplicateNode,
  onDeleteNode,
  onConnect,
  onUpdateEdge,
  onDeleteEdge,
  onAddLoopItem,
  onUpdateLoopItem,
  onMoveLoopItem,
  onDeleteLoopItem,
  onOptimizeLoopOrder,
  simMode,
  simOverrides,
  simIsRunning,
  simFinished,
  simVisibleEvents,
  onChangeSimMode,
  onChangeSimOverride,
  onStartSimulation,
  onCloseSimulation,
  onOpenHistoryTab,
}: WorkflowInspectorProps) {
  const [showReplayTech, setShowReplayTech] = useState(false);
  const [newRuleText, setNewRuleText] = useState('');

  /* ==================== LIVE DYNAMIC SIMULATOR PANEL ==================== */
  if (mode === 'simulation') {
    // Nodes & inner gates eligible for per-step outcome overrides
    const controllableSteps: { id: string; title: string; kind: WorkflowBrickKind }[] = [];
    nodes.forEach((n) => {
      if (n.kind === "Zone d'essai" && n.loopData) {
        controllableSteps.push({ id: n.id, title: n.title, kind: n.kind });
        n.loopData.items.forEach((it) => {
          if (it.kind === 'Règle fixe' || it.kind === 'Jugement IA') {
            controllableSteps.push({
              id: it.id,
              title: `↳ ${it.title}`,
              kind: it.kind,
            });
          }
        });
      } else if (
        n.kind === 'Règle fixe' ||
        n.kind === 'Jugement IA' ||
        edges.some((e) => e.sourceId === n.id && e.sourcePort === 'error')
      ) {
        controllableSteps.push({ id: n.id, title: n.title, kind: n.kind });
      }
    });

    return (
      <aside
        aria-label="Simulateur dynamique"
        className="h-full bg-[var(--color-surface-card)] border-l border-[var(--color-border)] flex flex-col overflow-hidden"
      >
        <div className="px-4 py-3.5 border-b border-[var(--color-border)] flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <Play className="w-4 h-4 text-[var(--color-primary-cobalt)] shrink-0" />
            <span className="text-sm font-semibold text-[var(--color-foreground)] truncate">
              Simulateur dynamique
            </span>
          </div>
          <button
            type="button"
            onClick={onCloseSimulation}
            className="p-1 text-[var(--color-muted-foreground)] hover:text-[var(--color-foreground)] hover:bg-[var(--color-surface-muted)] rounded-lg"
            title="Revenir à l'inspecteur"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {nodes.length === 0 ? (
            <div className="rounded-xl bg-[var(--color-surface-base)] border border-[var(--color-border)] p-4 text-xs text-[var(--color-muted-foreground)] text-center">
              Ajoutez au moins une étape sur le canevas pour exécuter une simulation.
            </div>
          ) : (
            <>
              {/* Simulation Mode Selector */}
              <div className="space-y-2">
                <div className="text-xs font-semibold text-[var(--color-foreground)]">
                  Comportement simulé sur votre graphe
                </div>
                <div className="space-y-1.5">
                  {(
                    [
                      {
                        id: 'nominal',
                        title: 'Parcours nominal (auto-correction & succès)',
                        desc: 'Les Zones d’essai corrigent les premiers refus puis sortent en vert.',
                      },
                      {
                        id: 'loop-limit',
                        title: 'Échec jusqu’à la limite d’essais',
                        desc: 'Épuise le budget des Zones d’essai pour tester la sortie orange.',
                      },
                      {
                        id: 'error-branch',
                        title: 'Déclencher une branche d’erreur / refus',
                        desc: 'Emprunte le premier branchement d’erreur ou de rejet relié.',
                      },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onChangeSimMode(opt.id)}
                      className={`w-full text-left p-2.5 rounded-xl border transition-colors ${
                        simMode === opt.id
                          ? 'border-[var(--color-primary-cobalt)] bg-[var(--color-badge-cobalt-bg)]'
                          : 'border-[var(--color-border)] bg-[var(--color-surface-card)] hover:bg-[var(--color-surface-hover)]'
                      }`}
                    >
                      <div className="text-xs font-semibold text-[var(--color-foreground)]">
                        {opt.title}
                      </div>
                      <p className="text-[11px] text-[var(--color-muted-foreground)] mt-0.5 leading-snug">
                        {opt.desc}
                      </p>
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  disabled={simIsRunning}
                  onClick={onStartSimulation}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[var(--color-primary-cobalt)] hover:bg-[var(--color-action-primary-hover)] disabled:opacity-50 rounded-lg transition-colors"
                >
                  {simFinished ? (
                    <>
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Relancer la simulation</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-3.5 h-3.5" />
                      <span>
                        {simIsRunning
                          ? 'Simulation en cours…'
                          : 'Exécuter ce processus'}
                      </span>
                    </>
                  )}
                </button>
              </div>

              {/* Optional Per-Gate / Branch Outcome Overrides */}
              {controllableSteps.length > 0 && (
                <div className="space-y-2 pt-3 border-t border-[var(--color-border)]">
                  <div className="text-xs font-semibold text-[var(--color-foreground)]">
                    Forcer un résultat par contrôle (optionnel)
                  </div>
                  <div className="space-y-1.5 max-h-40 overflow-y-auto pr-0.5">
                    {controllableSteps.map((st) => {
                      const val = simOverrides[st.id] ?? 'auto';
                      return (
                        <div
                          key={st.id}
                          className="flex items-center justify-between gap-2 text-xs bg-[var(--color-surface-base)] border border-[var(--color-border)] rounded-lg px-2.5 py-1.5"
                        >
                          <span className="truncate text-[var(--color-foreground)] font-medium">
                            {st.title}
                          </span>
                          <select
                            value={val}
                            onChange={(e) =>
                              onChangeSimOverride(
                                st.id,
                                e.target.value as ForcedOutcome
                              )
                            }
                            className="text-[11px] bg-[var(--color-surface-card)] border border-[var(--color-border)] rounded px-1.5 py-0.5 text-[var(--color-foreground)] focus:border-[var(--color-border-focus)] focus:outline-none shrink-0"
                          >
                            <option value="auto">Auto</option>
                            <option value="pass">Succès</option>
                            <option value="fail">Refus / Erreur</option>
                          </select>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {simFinished && simVisibleEvents.length > 0 && (
                <div className="rounded-xl bg-[var(--color-badge-cobalt-bg)] border border-[var(--color-badge-cobalt-border)] px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
                  <span className="font-medium text-[var(--color-badge-cobalt-fg)]">
                    Exécution archivée
                  </span>
                  <button
                    type="button"
                    onClick={onOpenHistoryTab}
                    className="font-semibold text-[var(--color-primary-cobalt)] hover:underline whitespace-nowrap"
                  >
                    Voir l’historique →
                  </button>
                </div>
              )}

              {/* Live Trace Feed */}
              <div className="space-y-2.5 pt-3 border-t border-[var(--color-border)]">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[var(--color-foreground)]">
                    Journal des décisions ({simVisibleEvents.length})
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowReplayTech((prev) => !prev)}
                    className={`inline-flex items-center gap-1 text-[11px] font-medium ${
                      showReplayTech
                        ? 'text-[var(--color-primary-cobalt)]'
                        : 'text-[var(--color-muted-foreground)] hover:text-[var(--color-foreground)]'
                    }`}
                  >
                    <Code2 className="w-3 h-3" />
                    <span>Replay</span>
                  </button>
                </div>

                {simVisibleEvents.length === 0 ? (
                  <p className="text-xs text-[var(--color-muted-foreground)] text-center py-4">
                    Lancez la simulation pour voir chaque étape et justification s’animer sur le canevas.
                  </p>
                ) : (
                  <ol className="space-y-2">
                    {simVisibleEvents.map((ev) => (
                      <li
                        key={ev.id}
                        className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-card)] p-3 space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 min-w-0">
                            {ev.outcome === 'passed' && (
                              <CheckCircle2 className="w-3.5 h-3.5 text-[var(--color-gate-emerald)] shrink-0" />
                            )}
                            {ev.outcome === 'failed' && (
                              <XCircle className="w-3.5 h-3.5 text-[var(--color-stale-crimson)] shrink-0" />
                            )}
                            {ev.outcome === 'escalated' && (
                              <AlertTriangle className="w-3.5 h-3.5 text-[var(--color-arbitration-amber)] shrink-0" />
                            )}
                            <span className="text-xs font-semibold text-[var(--color-foreground)] truncate">
                              {ev.nodeTitle}
                            </span>
                          </div>
                          <span className="text-[10px] text-[var(--color-muted-foreground)] tabular-nums shrink-0">
                            {ev.attempt
                              ? `Essai ${ev.attempt}/${ev.maxAttempts}`
                              : ev.timestamp}
                          </span>
                        </div>
                        <div className="text-[11px] font-medium text-[var(--color-foreground)]">
                          {ev.nodeKind} · {ev.decisionLabel}
                        </div>
                        <p className="text-xs text-[var(--color-muted-foreground)] leading-relaxed">
                          {ev.justification}
                        </p>
                        {showReplayTech && (
                          <div className="mt-1.5 pt-1.5 border-t border-[var(--color-border)] bg-[var(--color-surface-base)] rounded p-2 text-[10px] font-mono text-[var(--color-muted-foreground)] tabular-nums space-y-0.5">
                            <div>id: {ev.technicalMetadata.executionId}</div>
                            {ev.technicalMetadata.modelVersion && (
                              <div>modèle: {ev.technicalMetadata.modelVersion}</div>
                            )}
                            <div>durée: {ev.technicalMetadata.durationMs} ms</div>
                          </div>
                        )}
                      </li>
                    ))}
                  </ol>
                )}
              </div>
            </>
          )}
        </div>
      </aside>
    );
  }

  /* ==================== HELPER: SHARED BUSINESS CONFIG FIELDS ==================== */
  const renderBusinessConfigEditor = (
    kind: WorkflowBrickKind,
    config: NodeBusinessConfig,
    patchConfig: (partial: Partial<NodeBusinessConfig>) => void
  ) => {
    if (kind === 'Action fixe') {
      return (
        <div className="space-y-3.5 pt-3 border-t border-[var(--color-border)]">
          <div>
            <label className="block text-xs font-semibold text-[var(--color-foreground)] mb-1">
              Système ou connecteur métier
            </label>
            <input
              type="text"
              value={config.sourceSystem ?? ''}
              onChange={(e) => patchConfig({ sourceSystem: e.target.value })}
              placeholder="ex. CRM, ERP, Messagerie, Jira…"
              className="w-full rounded-lg border border-[var(--color-border-strong)] px-3 py-1.5 text-xs text-[var(--color-foreground)] focus:border-[var(--color-border-focus)] focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[var(--color-foreground)] mb-1">
              Opération exécutée
            </label>
            <textarea
              rows={3}
              value={config.operationSummary ?? ''}
              onChange={(e) => patchConfig({ operationSummary: e.target.value })}
              className="w-full rounded-lg border border-[var(--color-border-strong)] px-3 py-1.5 text-xs text-[var(--color-foreground)] leading-relaxed focus:border-[var(--color-border-focus)] focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[var(--color-foreground)] mb-1">
              Comportement en cas d'erreur technique
            </label>
            <input
              type="text"
              value={config.errorBehavior ?? ''}
              onChange={(e) => patchConfig({ errorBehavior: e.target.value })}
              placeholder="ex. Transférer vers la branche d’erreur"
              className="w-full rounded-lg border border-[var(--color-border-strong)] px-3 py-1.5 text-xs text-[var(--color-foreground)] focus:border-[var(--color-border-focus)] focus:outline-none"
            />
          </div>
        </div>
      );
    }

    if (kind === 'Action IA') {
      return (
        <div className="space-y-3.5 pt-3 border-t border-[var(--color-border)]">
          <div>
            <label className="block text-xs font-semibold text-[var(--color-foreground)] mb-1">
              Consigne métier de l'Action IA
            </label>
            <textarea
              rows={4}
              value={config.aiObjective ?? ''}
              onChange={(e) => patchConfig({ aiObjective: e.target.value })}
              className="w-full rounded-lg border border-[var(--color-border-strong)] px-3 py-1.5 text-xs text-[var(--color-foreground)] leading-relaxed focus:border-[var(--color-border-focus)] focus:outline-none"
            />
          </div>
          <div>
            <div className="text-xs font-semibold text-[var(--color-foreground)] mb-1.5">
              Niveau d'autonomie rédactionnelle
            </div>
            <div className="grid grid-cols-3 gap-1 p-1 bg-[var(--color-surface-muted)] rounded-lg">
              {(['Prudent', 'Équilibré', 'Créatif'] as const).map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => patchConfig({ autonomyLevel: lvl })}
                  className={`py-1 text-[11px] font-medium rounded-md transition-colors ${
                    (config.autonomyLevel ?? 'Équilibré') === lvl
                      ? 'bg-[var(--color-surface-card)] text-[var(--color-foreground)] shadow-xs'
                      : 'text-[var(--color-muted-foreground)] hover:text-[var(--color-foreground)]'
                  }`}
                >
                  {lvl}
                </button>
              ))}
            </div>
          </div>
        </div>
      );
    }

    if (kind === 'Règle fixe') {
      const rules = config.checklistRules ?? [];
      return (
        <div className="space-y-3.5 pt-3 border-t border-[var(--color-border)]">
          <div>
            <div className="text-xs font-semibold text-[var(--color-foreground)] mb-1.5">
              Type de vérification
            </div>
            <div className="grid grid-cols-2 gap-1 p-1 bg-[var(--color-surface-muted)] rounded-lg">
              {(['Condition / Seuil', 'Contrôles multiples'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => patchConfig({ ruleMode: m })}
                  className={`py-1 px-2 text-[11px] font-medium rounded-md transition-colors truncate ${
                    (config.ruleMode ?? 'Contrôles multiples') === m
                      ? 'bg-[var(--color-surface-card)] text-[var(--color-foreground)] shadow-xs'
                      : 'text-[var(--color-muted-foreground)] hover:text-[var(--color-foreground)]'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>

          {(config.ruleMode ?? 'Contrôles multiples') === 'Condition / Seuil' ? (
            <>
              <div>
                <label className="block text-xs font-semibold text-[var(--color-foreground)] mb-1">
                  Règle exprimée en clair
                </label>
                <input
                  type="text"
                  value={config.conditionText ?? ''}
                  onChange={(e) => patchConfig({ conditionText: e.target.value })}
                  placeholder="ex. Montant commande ≤ 200 €"
                  className="w-full rounded-lg border border-[var(--color-border-strong)] px-3 py-1.5 text-xs text-[var(--color-foreground)] focus:border-[var(--color-border-focus)] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[var(--color-foreground)] mb-1">
                  Seuil chiffré (€)
                </label>
                <input
                  type="number"
                  value={config.thresholdEur ?? 200}
                  onChange={(e) =>
                    patchConfig({ thresholdEur: Number(e.target.value) || 0 })
                  }
                  className="w-full rounded-lg border border-[var(--color-border-strong)] px-3 py-1.5 text-xs text-[var(--color-foreground)] tabular-nums focus:border-[var(--color-border-focus)] focus:outline-none"
                />
              </div>
            </>
          ) : (
            <div className="space-y-2">
              <div className="text-xs font-semibold text-[var(--color-foreground)]">
                Points de contrôle obligatoires ({rules.length})
              </div>
              {rules.map((r) => (
                <div
                  key={r.id}
                  className="flex items-start justify-between gap-2 p-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-base)]"
                >
                  <label className="flex items-start gap-2 cursor-pointer flex-1 min-w-0">
                    <input
                      type="checkbox"
                      checked={r.enabled}
                      onChange={() =>
                        patchConfig({
                          checklistRules: rules.map((it) =>
                            it.id === r.id ? { ...it, enabled: !it.enabled } : it
                          ),
                        })
                      }
                      className="mt-0.5 h-3.5 w-3.5 rounded border-[var(--color-border-strong)] text-[var(--color-primary-cobalt)]"
                    />
                    <span className="text-xs text-[var(--color-foreground)] leading-snug">
                      {r.label}
                    </span>
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      patchConfig({
                        checklistRules: rules.filter((it) => it.id !== r.id),
                      })
                    }
                    className="text-[var(--color-muted-foreground)] hover:text-[var(--color-stale-crimson)] p-0.5"
                    aria-label="Retirer ce critère"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              ))}

              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={newRuleText}
                  onChange={(e) => setNewRuleText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && newRuleText.trim()) {
                      e.preventDefault();
                      patchConfig({
                        checklistRules: [
                          ...rules,
                          {
                            id: `r-${Date.now()}`,
                            label: newRuleText.trim(),
                            enabled: true,
                          },
                        ],
                      });
                      setNewRuleText('');
                    }
                  }}
                  placeholder="Ajouter une règle fixe…"
                  className="flex-1 rounded-lg border border-[var(--color-border-strong)] px-2.5 py-1.5 text-xs focus:border-[var(--color-border-focus)] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!newRuleText.trim()) return;
                    patchConfig({
                      checklistRules: [
                        ...rules,
                        {
                          id: `r-${Date.now()}`,
                          label: newRuleText.trim(),
                          enabled: true,
                        },
                      ],
                    });
                    setNewRuleText('');
                  }}
                  className="p-1.5 rounded-lg bg-[var(--color-surface-muted)] hover:bg-[var(--color-badge-cobalt-bg)] text-[var(--color-foreground)] hover:text-[var(--color-primary-cobalt)] border border-[var(--color-border)]"
                  aria-label="Ajouter"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[var(--color-foreground)] mb-1">
                  Expressions interdites
                </label>
                <input
                  type="text"
                  value={config.forbiddenWords ?? ''}
                  onChange={(e) => patchConfig({ forbiddenWords: e.target.value })}
                  placeholder="ex. erreur interne, faute du transporteur"
                  className="w-full rounded-lg border border-[var(--color-border-strong)] px-3 py-1.5 text-xs text-[var(--color-foreground)] focus:border-[var(--color-border-focus)] focus:outline-none"
                />
              </div>
            </div>
          )}
        </div>
      );
    }

    if (kind === 'Jugement IA') {
      return (
        <div className="space-y-3.5 pt-3 border-t border-[var(--color-border)]">
          <div>
            <label className="block text-xs font-semibold text-[var(--color-foreground)] mb-1">
              Question d'évaluation (Jugement IA)
            </label>
            <textarea
              rows={3}
              value={config.judgeInstruction ?? ''}
              onChange={(e) => patchConfig({ judgeInstruction: e.target.value })}
              className="w-full rounded-lg border border-[var(--color-border-strong)] px-3 py-1.5 text-xs text-[var(--color-foreground)] leading-relaxed focus:border-[var(--color-border-focus)] focus:outline-none"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[11px] font-medium text-[var(--color-gate-emerald)] mb-1">
                Sortie positive
              </label>
              <input
                type="text"
                value={config.positiveOutcome ?? 'Approuvé'}
                onChange={(e) => patchConfig({ positiveOutcome: e.target.value })}
                className="w-full rounded-lg border border-[var(--color-gate-emerald)]/35 bg-[var(--color-gate-emerald-bg)] px-2.5 py-1.5 text-xs focus:border-[var(--color-gate-emerald)] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-[var(--color-arbitration-amber)] mb-1">
                Sortie de refus
              </label>
              <input
                type="text"
                value={config.negativeOutcome ?? 'À corriger'}
                onChange={(e) => patchConfig({ negativeOutcome: e.target.value })}
                className="w-full rounded-lg border border-[var(--color-arbitration-amber)]/35 bg-[var(--color-arbitration-bg)] px-2.5 py-1.5 text-xs focus:border-[var(--color-arbitration-amber)] focus:outline-none"
              />
            </div>
          </div>
        </div>
      );
    }

    if (kind === 'Action humaine') {
      return (
        <div className="space-y-3.5 pt-3 border-t border-[var(--color-border)]">
          <div>
            <label className="block text-xs font-semibold text-[var(--color-foreground)] mb-1">
              Équipe ou file destinataire
            </label>
            <input
              type="text"
              value={config.humanQueue ?? ''}
              onChange={(e) => patchConfig({ humanQueue: e.target.value })}
              className="w-full rounded-lg border border-[var(--color-border-strong)] px-3 py-1.5 text-xs text-[var(--color-foreground)] focus:border-[var(--color-border-focus)] focus:outline-none"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-xs font-semibold text-[var(--color-foreground)] mb-1">
                Priorité
              </label>
              <select
                value={config.priority ?? 'Haute'}
                onChange={(e) =>
                  patchConfig({
                    priority: e.target.value as NodeBusinessConfig['priority'],
                  })
                }
                className="w-full rounded-lg border border-[var(--color-border-strong)] px-2.5 py-1.5 text-xs bg-[var(--color-surface-card)] focus:border-[var(--color-border-focus)] focus:outline-none"
              >
                <option value="Normale">Normale</option>
                <option value="Haute">Haute</option>
                <option value="Critique">Critique</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[var(--color-foreground)] mb-1">
                Délai cible
              </label>
              <input
                type="text"
                value={config.slaLabel ?? 'Sous 4 h ouvrées'}
                onChange={(e) => patchConfig({ slaLabel: e.target.value })}
                className="w-full rounded-lg border border-[var(--color-border-strong)] px-2.5 py-1.5 text-xs focus:border-[var(--color-border-focus)] focus:outline-none"
              />
            </div>
          </div>
        </div>
      );
    }

    return null;
  };

  /* ==================== OUTGOING CONNECTIONS WIDGET ==================== */
  const renderOutgoingConnectionsEditor = (node: WorkflowNode) => {
    const ports = getOutputPortsForKind(node.kind);
    const otherNodes = nodes.filter((n) => n.id !== node.id);

    return (
      <div className="space-y-2.5 pt-4 border-t border-[var(--color-border)]">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--color-foreground)]">
          <Link2 className="w-3.5 h-3.5 text-[var(--color-primary-cobalt)]" />
          <span>Branchements sortants</span>
        </div>

        <div className="space-y-2">
          {ports.map((port) => {
            const existingEdge = edges.find(
              (e) => e.sourceId === node.id && e.sourcePort === port.id
            );
            const isRequiredOrange = port.id === 'loop_limit';

            return (
              <div
                key={port.id}
                className={`rounded-lg border p-2.5 space-y-1.5 ${
                  isRequiredOrange && !existingEdge
                    ? 'border-[var(--color-arbitration-amber)]/45 bg-[var(--color-arbitration-bg)]'
                    : 'border-[var(--color-border)] bg-[var(--color-surface-base)]'
                }`}
              >
                <div className="flex items-center justify-between text-[11px]">
                  <span
                    className={`font-semibold ${
                      port.tone === 'emerald'
                        ? 'text-[var(--color-gate-emerald)]'
                        : port.tone === 'amber'
                          ? 'text-[var(--color-arbitration-amber)]'
                          : port.tone === 'crimson'
                            ? 'text-[var(--color-stale-crimson)]'
                            : 'text-[var(--color-foreground)]'
                    }`}
                  >
                    {port.label}
                  </span>
                  {existingEdge && (
                    <button
                      type="button"
                      onClick={() => onDeleteEdge(existingEdge.id)}
                      className="text-[10px] text-[var(--color-muted-foreground)] hover:text-[var(--color-stale-crimson)]"
                    >
                      Déconnecter
                    </button>
                  )}
                </div>

                <select
                  value={existingEdge?.targetId ?? ''}
                  onChange={(e) => {
                    const nextTarget = e.target.value;
                    if (!nextTarget) {
                      if (existingEdge) onDeleteEdge(existingEdge.id);
                    } else {
                      onConnect(node.id, port.id, nextTarget);
                    }
                  }}
                  className="w-full rounded-md border border-[var(--color-border)] bg-[var(--color-surface-card)] px-2.5 py-1.5 text-xs text-[var(--color-foreground)] focus:border-[var(--color-border-focus)] focus:outline-none"
                >
                  <option value="">— Non relié —</option>
                  {otherNodes.map((target) => (
                    <option key={target.id} value={target.id}>
                      {target.title} ({target.kind})
                    </option>
                  ))}
                </select>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  /* ==================== SELECTED EDGE INSPECTOR ==================== */
  if (selection.type === 'edge') {
    const edge = edges.find((e) => e.id === selection.edgeId);
    if (!edge) return null;
    const src = nodes.find((n) => n.id === edge.sourceId);
    const tgt = nodes.find((n) => n.id === edge.targetId);

    return (
      <aside className="h-full bg-[var(--color-surface-card)] border-l border-[var(--color-border)] flex flex-col overflow-hidden">
        <div className="px-4 py-3.5 border-b border-[var(--color-border)] flex items-center gap-2">
          <Link2 className="w-4 h-4 text-[var(--color-primary-cobalt)]" />
          <h2 className="text-sm font-semibold text-[var(--color-foreground)]">
            Lien de branchement
          </h2>
        </div>

        <div className="p-4 space-y-4 flex-1 overflow-y-auto">
          <div className="rounded-xl bg-[var(--color-surface-base)] border border-[var(--color-border)] p-3 text-xs space-y-1.5">
            <div>
              <span className="text-[var(--color-muted-foreground)]">Depuis :</span>{' '}
              <strong className="text-[var(--color-foreground)]">{src?.title}</strong>
            </div>
            <div>
              <span className="text-[var(--color-muted-foreground)]">Vers :</span>{' '}
              <strong className="text-[var(--color-foreground)]">{tgt?.title}</strong>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[var(--color-foreground)] mb-1.5">
              Libellé affiché sur le fil
            </label>
            <input
              type="text"
              value={edge.label ?? ''}
              onChange={(e) => onUpdateEdge(edge.id, e.target.value)}
              placeholder="ex. Si montant > 200 €, En cas d’échec…"
              className="w-full rounded-lg border border-[var(--color-border-strong)] px-3 py-2 text-xs text-[var(--color-foreground)] focus:border-[var(--color-border-focus)] focus:outline-none"
            />
          </div>

          <button
            type="button"
            onClick={() => onDeleteEdge(edge.id)}
            className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium text-[var(--color-stale-crimson)] bg-[var(--color-stale-bg)] border border-[var(--color-stale-crimson)]/35 hover:bg-[var(--color-stale-bg)] transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Supprimer ce lien</span>
          </button>
        </div>
      </aside>
    );
  }

  /* ==================== SELECTED INNER ITEM INSIDE ZONE D'ESSAI ==================== */
  if (selection.type === 'loop-item') {
    const loopNode = nodes.find((n) => n.id === selection.nodeId);
    const item = loopNode?.loopData?.items.find((i) => i.id === selection.itemId);
    if (!loopNode || !item) return null;

    return (
      <aside className="h-full bg-[var(--color-surface-card)] border-l border-[var(--color-border)] flex flex-col overflow-hidden">
        <div className="px-4 py-3 border-b border-[var(--color-border)] space-y-1.5 shrink-0">
          <button
            type="button"
            onClick={() => onSelect({ type: 'node', nodeId: loopNode.id })}
            className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--color-primary-cobalt)] hover:underline"
          >
            <ArrowLeft className="w-3 h-3" />
            <span>Retour à {loopNode.title}</span>
          </button>
          <div>
            <div className="text-[11px] font-semibold text-[var(--color-primary-dark)]">
              {item.kind} (dans la Zone d’essai)
            </div>
            <h2 className="text-sm font-semibold text-[var(--color-foreground)] truncate">
              {item.title}
            </h2>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[var(--color-foreground)] mb-1">
              Nom de l'étape / contrôle
            </label>
            <input
              type="text"
              value={item.title}
              onChange={(e) =>
                onUpdateLoopItem(loopNode.id, item.id, (prev) => ({
                  ...prev,
                  title: e.target.value,
                }))
              }
              className="w-full rounded-lg border border-[var(--color-border-strong)] px-3 py-1.5 text-xs text-[var(--color-foreground)] focus:border-[var(--color-border-focus)] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[var(--color-foreground)] mb-1">
              Résumé métier
            </label>
            <textarea
              rows={2}
              value={item.summary}
              onChange={(e) =>
                onUpdateLoopItem(loopNode.id, item.id, (prev) => ({
                  ...prev,
                  summary: e.target.value,
                }))
              }
              className="w-full rounded-lg border border-[var(--color-border-strong)] px-3 py-1.5 text-xs text-[var(--color-foreground)] focus:border-[var(--color-border-focus)] focus:outline-none"
            />
          </div>

          {renderBusinessConfigEditor(item.kind, item.config, (partial) =>
            onUpdateLoopItem(loopNode.id, item.id, (prev) => ({
              ...prev,
              config: { ...prev.config, ...partial },
            }))
          )}

          <div className="pt-4 border-t border-[var(--color-border)]">
            <button
              type="button"
              onClick={() => onDeleteLoopItem(loopNode.id, item.id)}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium text-[var(--color-stale-crimson)] bg-[var(--color-surface-card)] border border-[var(--color-stale-crimson)]/35 hover:bg-[var(--color-stale-bg)] transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Retirer de la Zone d'essai</span>
            </button>
          </div>
        </div>
      </aside>
    );
  }

  /* ==================== SELECTED NODE (OR ZONE D'ESSAI) ==================== */
  if (selection.type === 'node') {
    const node = nodes.find((n) => n.id === selection.nodeId);
    if (!node) return null;

    if (node.kind === "Zone d'essai" && node.loopData) {
      const ld = node.loopData;
      const suboptimal = hasSuboptimalOrderInLoop(node);

      return (
        <aside className="h-full bg-[var(--color-surface-card)] border-l border-[var(--color-border)] flex flex-col overflow-hidden">
          <div className="px-4 py-3.5 border-b border-[var(--color-border)] flex items-center gap-2 shrink-0">
            <Repeat className="w-4 h-4 text-[var(--color-primary-dark)] shrink-0" />
            <div className="min-w-0">
              <div className="text-[11px] font-semibold text-[var(--color-primary-dark)]">
                Zone d'essai (Boucle bornée)
              </div>
              <h2 className="text-sm font-semibold text-[var(--color-foreground)] truncate">
                {node.title}
              </h2>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-5">
            <div>
              <label className="block text-xs font-semibold text-[var(--color-foreground)] mb-1">
                Nom de la Zone d'essai
              </label>
              <input
                type="text"
                value={node.title}
                onChange={(e) =>
                  onUpdateNode(node.id, (prev) => ({
                    ...prev,
                    title: e.target.value,
                  }))
                }
                className="w-full rounded-lg border border-[var(--color-border-strong)] px-3 py-1.5 text-xs text-[var(--color-foreground)] focus:border-[var(--color-border-focus)] focus:outline-none"
              />
            </div>

            {/* Bounded 1..10 Retry Slider */}
            <div className="space-y-2 pt-3 border-t border-[var(--color-border)]">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-[var(--color-foreground)]">
                  Budget maximum d'essais
                </label>
                <span className="text-xs font-semibold text-[var(--color-primary-cobalt)] tabular-nums">
                  {ld.maxAttempts} essai{ld.maxAttempts > 1 ? 's' : ''}
                </span>
              </div>
              <input
                type="range"
                min={1}
                max={10}
                step={1}
                value={ld.maxAttempts}
                onChange={(e) =>
                  onUpdateNode(node.id, (prev) => ({
                    ...prev,
                    loopData: prev.loopData
                      ? { ...prev.loopData, maxAttempts: Number(e.target.value) }
                      : undefined,
                  }))
                }
                className="w-full accent-[var(--color-primary-cobalt)] cursor-pointer"
              />
              <div className="flex justify-between text-[10px] text-[var(--color-muted-foreground)] tabular-nums">
                <span>1</span>
                <span>5 (recommandé)</span>
                <span>10 max</span>
              </div>
            </div>

            {/* Strategy */}
            <div className="space-y-1.5 pt-3 border-t border-[var(--color-border)]">
              <div className="text-xs font-semibold text-[var(--color-foreground)]">
                Stratégie de validation
              </div>
              <div className="grid grid-cols-2 gap-1 p-1 bg-[var(--color-surface-muted)] rounded-lg">
                {(['Arrêt rapide', 'Agrégation'] as const).map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() =>
                      onUpdateNode(node.id, (prev) => ({
                        ...prev,
                        loopData: prev.loopData
                          ? { ...prev.loopData, strategy: s }
                          : undefined,
                      }))
                    }
                    className={`py-1.5 text-xs font-medium rounded-md transition-colors ${
                      ld.strategy === s
                        ? 'bg-[var(--color-surface-card)] text-[var(--color-foreground)] shadow-xs'
                        : 'text-[var(--color-muted-foreground)] hover:text-[var(--color-foreground)]'
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>

            {/* Anti-ping-pong memory */}
            <label className="flex items-start gap-2.5 pt-3 border-t border-[var(--color-border)] cursor-pointer">
              <input
                type="checkbox"
                checked={ld.rememberPreviousRejections}
                onChange={(e) =>
                  onUpdateNode(node.id, (prev) => ({
                    ...prev,
                    loopData: prev.loopData
                      ? {
                          ...prev.loopData,
                          rememberPreviousRejections: e.target.checked,
                        }
                      : undefined,
                  }))
                }
                className="mt-0.5 h-4 w-4 rounded border-[var(--color-border-strong)] text-[var(--color-primary-cobalt)]"
              />
              <span className="text-xs text-[var(--color-foreground)] leading-snug">
                Mémoriser tous les refus précédents (évite les allers-retours entre règles)
              </span>
            </label>

            {/* Variable internal steps & gates list */}
            <div className="space-y-2.5 pt-3 border-t border-[var(--color-border)]">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[var(--color-foreground)]">
                  Étapes & contrôles internes ({ld.items.length})
                </span>
              </div>

              {suboptimal && (
                <div className="rounded-lg bg-[var(--color-arbitration-bg)] border border-[var(--color-arbitration-amber)]/35 p-2.5 text-[11px] text-[var(--color-help-example-text)] space-y-1.5">
                  <div className="flex items-start gap-1.5">
                    <Lightbulb className="w-3.5 h-3.5 text-[var(--color-arbitration-amber)] shrink-0 mt-0.5" />
                    <span>
                      Conseil : placez vos règles fixes avant le jugement IA pour économiser des appels IA.
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOptimizeLoopOrder(node.id)}
                    className="font-semibold underline"
                  >
                    Optimiser l’ordre automatiquement
                  </button>
                </div>
              )}

              <div className="space-y-1.5">
                {ld.items.map((it, idx) => (
                  <div
                    key={it.id}
                    className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-base)]"
                  >
                    <button
                      type="button"
                      onClick={() =>
                        onSelect({
                          type: 'loop-item',
                          nodeId: node.id,
                          itemId: it.id,
                        })
                      }
                      className="text-left min-w-0 flex-1 hover:text-[var(--color-primary-cobalt)]"
                    >
                      <div className="text-xs font-medium text-[var(--color-foreground)] truncate">
                        {idx + 1}. {it.title}
                      </div>
                      <div className="text-[10px] text-[var(--color-muted-foreground)]">
                        {it.kind} · cliquer pour éditer
                      </div>
                    </button>
                    <div className="flex items-center gap-0.5 shrink-0">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => onMoveLoopItem(node.id, it.id, 'up')}
                        className="p-1 text-[var(--color-muted-foreground)] hover:text-[var(--color-primary-cobalt)] disabled:opacity-25"
                      >
                        <ArrowUp className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === ld.items.length - 1}
                        onClick={() => onMoveLoopItem(node.id, it.id, 'down')}
                        className="p-1 text-[var(--color-muted-foreground)] hover:text-[var(--color-primary-cobalt)] disabled:opacity-25"
                      >
                        <ArrowDown className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteLoopItem(node.id, it.id)}
                        className="p-1 text-[var(--color-muted-foreground)] hover:text-[var(--color-stale-crimson)]"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-1.5 pt-1">
                {(
                  [
                    'Action IA',
                    'Action fixe',
                    'Règle fixe',
                    'Jugement IA',
                  ] as LoopInnerKind[]
                ).map((k) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => onAddLoopItem(node.id, k)}
                    className="inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg text-[11px] font-medium bg-[var(--color-surface-card)] border border-[var(--color-border)] text-[var(--color-foreground)] hover:border-[var(--color-primary-dark)]/45 hover:text-[var(--color-primary-dark)] transition-colors"
                  >
                    <Plus className="w-3 h-3" />
                    <span>{k}</span>
                  </button>
                ))}
              </div>
            </div>

            {renderOutgoingConnectionsEditor(node)}

            <div className="pt-4 border-t border-[var(--color-border)] flex items-center gap-2">
              <button
                type="button"
                onClick={() => onDeleteNode(node.id)}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium text-[var(--color-stale-crimson)] bg-[var(--color-surface-card)] border border-[var(--color-stale-crimson)]/35 hover:bg-[var(--color-stale-bg)] transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Supprimer la Zone</span>
              </button>
            </div>
          </div>
        </aside>
      );
    }

    // Standard Node Inspector
    return (
      <aside className="h-full bg-[var(--color-surface-card)] border-l border-[var(--color-border)] flex flex-col overflow-hidden">
        <div className="px-4 py-3.5 border-b border-[var(--color-border)] flex items-center gap-2 shrink-0">
          <SlidersHorizontal className="w-4 h-4 text-[var(--color-primary-cobalt)] shrink-0" />
          <div className="min-w-0">
            <div className="text-[11px] font-semibold text-[var(--color-primary-cobalt)]">
              {node.kind}
            </div>
            <h2 className="text-sm font-semibold text-[var(--color-foreground)] truncate">
              {node.title}
            </h2>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[var(--color-foreground)] mb-1">
              Nom de l'étape
            </label>
            <input
              type="text"
              value={node.title}
              onChange={(e) =>
                onUpdateNode(node.id, (prev) => ({
                  ...prev,
                  title: e.target.value,
                }))
              }
              className="w-full rounded-lg border border-[var(--color-border-strong)] px-3 py-1.5 text-xs text-[var(--color-foreground)] focus:border-[var(--color-border-focus)] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[var(--color-foreground)] mb-1">
              Description métier
            </label>
            <textarea
              rows={2}
              value={node.summary}
              onChange={(e) =>
                onUpdateNode(node.id, (prev) => ({
                  ...prev,
                  summary: e.target.value,
                }))
              }
              className="w-full rounded-lg border border-[var(--color-border-strong)] px-3 py-1.5 text-xs text-[var(--color-foreground)] leading-relaxed focus:border-[var(--color-border-focus)] focus:outline-none"
            />
          </div>

          {renderBusinessConfigEditor(node.kind, node.config, (partial) =>
            onUpdateNode(node.id, (prev) => ({
              ...prev,
              config: { ...prev.config, ...partial },
            }))
          )}

          {renderOutgoingConnectionsEditor(node)}

          <div className="pt-4 border-t border-[var(--color-border)] flex items-center gap-2">
            <button
              type="button"
              onClick={() => onDuplicateNode(node.id)}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium text-[var(--color-foreground)] bg-[var(--color-surface-card)] border border-[var(--color-border)] hover:bg-[var(--color-surface-hover)] transition-colors"
            >
              <Copy className="w-3.5 h-3.5 text-[var(--color-muted-foreground)]" />
              <span>Dupliquer</span>
            </button>
            <button
              type="button"
              onClick={() => onDeleteNode(node.id)}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium text-[var(--color-stale-crimson)] bg-[var(--color-surface-card)] border border-[var(--color-stale-crimson)]/35 hover:bg-[var(--color-stale-bg)] transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Supprimer</span>
            </button>
          </div>
        </div>
      </aside>
    );
  }

  /* ==================== DEFAULT EMPTY INSPECTOR STATE ==================== */
  return (
    <aside className="h-full bg-[var(--color-surface-card)] border-l border-[var(--color-border)] flex flex-col overflow-hidden">
      <div className="px-4 py-3.5 border-b border-[var(--color-border)] flex items-center gap-2">
        <SlidersHorizontal className="w-4 h-4 text-[var(--color-muted-foreground)]" />
        <h2 className="text-sm font-semibold text-[var(--color-foreground)]">Inspecteur</h2>
      </div>
      <div className="p-5 flex-1 flex flex-col justify-center text-center space-y-3">
        <div className="text-xs font-semibold text-[var(--color-foreground)]">
          Aucune étape sélectionnée
        </div>
        <p className="text-xs text-[var(--color-muted-foreground)] leading-relaxed">
          Cliquez sur une étape, un contrôle interne, une Zone d’essai ou un fil sur le canevas pour afficher et modifier l’ensemble de ses caractéristiques.
        </p>
        <div className="pt-2 text-[11px] text-[var(--color-muted-foreground)] space-y-1">
          <div>• Glissez une carte pour la déplacer librement</div>
          <div>• Cliquez sur un port en bas d’une carte pour relier</div>
          <div>• Cliquez sur « Auto-aligner » pour organiser vos étapes</div>
        </div>
      </div>
    </aside>
  );
}
