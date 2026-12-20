import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { OrciaTabStrip } from '../../design-system';
import {
  AlertTriangle,
  ChevronDown,
  FilePlus2,
  FolderOpen,
  Play,
  RotateCcw,
  UploadCloud,
  Workflow,
} from 'lucide-react';
import {
  DynamicSimMode,
  ForcedOutcome,
  LoopInnerItem,
  LoopInnerKind,
  PortId,
  SimTraceEvent,
  WorkflowBrickKind,
  WorkflowEdge,
  WorkflowHistoryRun,
  WorkflowNode,
  WorkflowSelection,
  WorkflowTemplate,
} from '../../types/workflowStudio';
import {
  autoLayoutGraph,
  buildDynamicSimulation,
  createLoopInnerItem,
  createWorkflowNode,
  getPortLabel,
  WORKFLOW_TEMPLATES,
} from '../../data/workflowStudioData';
import { WorkflowCanvas } from '../workflow/WorkflowCanvas';
import { WorkflowInspector } from '../workflow/WorkflowInspector';
import { WorkflowHistoryView } from '../workflow/WorkflowHistoryView';

interface WorkflowStudioViewProps {
  onNotify: (message: string, tone?: 'info' | 'success' | 'warning') => void;
  onPublishToSpaceRuns?: (summary: string) => void;
}

export function WorkflowStudioView({
  onNotify,
  onPublishToSpaceRuns,
}: WorkflowStudioViewProps) {
  const [activeTab, setActiveTab] = useState<'design' | 'history'>('design');
  const [workflowTitle, setWorkflowTitle] = useState(
    'Nouveau processus sans titre'
  );
  const [nodes, setNodes] = useState<WorkflowNode[]>([]);
  const [edges, setEdges] = useState<WorkflowEdge[]>([]);
  const [selection, setSelection] = useState<WorkflowSelection>({
    type: 'none',
  });
  const [rightPanelMode, setRightPanelMode] = useState<
    'inspector' | 'simulation'
  >('inspector');
  const [templatesMenuOpen, setTemplatesMenuOpen] = useState(false);

  // Dynamic simulation state
  const [simMode, setSimMode] = useState<DynamicSimMode>('nominal');
  const [simOverrides, setSimOverrides] = useState<
    Record<string, ForcedOutcome>
  >({});
  const [simIsRunning, setSimIsRunning] = useState(false);
  const [simFinished, setSimFinished] = useState(false);
  const [simVisibleEvents, setSimVisibleEvents] = useState<SimTraceEvent[]>([]);
  const [simActiveNodeId, setSimActiveNodeId] = useState<string | null>(null);
  const [simActiveInnerItemId, setSimActiveInnerItemId] = useState<
    string | null
  >(null);
  const [simActiveEdgeId, setSimActiveEdgeId] = useState<string | null>(null);
  const [simAttemptByLoop, setSimAttemptByLoop] = useState<
    Record<string, number>
  >({});

  // History runs
  const [historyRuns, setHistoryRuns] = useState<WorkflowHistoryRun[]>([]);

  const templatesMenuRef = useRef<HTMLDivElement>(null);
  const timerRef = useRef<number | null>(null);

  const stopTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  useEffect(() => () => stopTimer(), [stopTimer]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (
        templatesMenuRef.current &&
        !templatesMenuRef.current.contains(e.target as Node)
      ) {
        setTemplatesMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const clearSimulationOverlay = useCallback(() => {
    stopTimer();
    setSimIsRunning(false);
    setSimFinished(false);
    setSimVisibleEvents([]);
    setSimActiveNodeId(null);
    setSimActiveInnerItemId(null);
    setSimActiveEdgeId(null);
    setSimAttemptByLoop({});
  }, [stopTimer]);

  /* ==================== PUBLISH GUARDRAILS (POKA-YOKE) ==================== */
  const unwiredLoopNames = useMemo(() => {
    return nodes
      .filter((n) => n.kind === "Zone d'essai")
      .filter(
        (loopNode) =>
          !edges.some(
            (e) =>
              e.sourceId === loopNode.id && e.sourcePort === 'loop_limit'
          )
      )
      .map((n) => n.title);
  }, [nodes, edges]);

  const publishBlockerReason = useMemo(() => {
    if (nodes.length === 0) {
      return 'Ajoutez au moins une étape sur le canevas avant de publier ce processus.';
    }
    if (unwiredLoopNames.length > 0) {
      return `Publication bloquée : reliez la sortie orange « Limite atteinte » sur ${unwiredLoopNames.join(', ')}.`;
    }
    return null;
  }, [nodes.length, unwiredLoopNames]);

  /* ==================== GRAPH MUTATIONS ==================== */
  const handleAddNode = useCallback(
    (kind: WorkflowBrickKind, pos?: { x: number; y: number }) => {
      const nextX = pos?.x ?? 320 + (nodes.length % 3) * 50;
      const nextY = pos?.y ?? 48 + nodes.length * 46;
      const created = createWorkflowNode(kind, nextX, nextY);
      setNodes((prev) => [...prev, created]);
      setSelection({ type: 'node', nodeId: created.id });
      setRightPanelMode('inspector');
    },
    [nodes.length]
  );

  const handleMoveNode = useCallback((nodeId: string, x: number, y: number) => {
    setNodes((prev) =>
      prev.map((n) => (n.id === nodeId ? { ...n, x, y } : n))
    );
  }, []);

  const handleUpdateNode = useCallback(
    (nodeId: string, updater: (prev: WorkflowNode) => WorkflowNode) => {
      setNodes((prev) => prev.map((n) => (n.id === nodeId ? updater(n) : n)));
    },
    []
  );

  const handleDuplicateNode = useCallback(
    (nodeId: string) => {
      const orig = nodes.find((n) => n.id === nodeId);
      if (!orig) return;
      const clone: WorkflowNode = {
        ...structuredClone(orig),
        id: `node-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        title: `${orig.title} (copie)`,
        x: orig.x + 42,
        y: orig.y + 42,
      };
      setNodes((prev) => [...prev, clone]);
      setSelection({ type: 'node', nodeId: clone.id });
    },
    [nodes]
  );

  const handleDeleteNode = useCallback(
    (nodeId: string) => {
      setNodes((prev) => prev.filter((n) => n.id !== nodeId));
      setEdges((prev) =>
        prev.filter((e) => e.sourceId !== nodeId && e.targetId !== nodeId)
      );
      setSelection((prev) =>
        (prev.type === 'node' && prev.nodeId === nodeId) ||
        (prev.type === 'loop-item' && prev.nodeId === nodeId)
          ? { type: 'none' }
          : prev
      );
    },
    []
  );

  const handleConnect = useCallback(
    (sourceId: string, sourcePort: PortId, targetId: string) => {
      if (sourceId === targetId) {
        onNotify(
          'Une étape ne peut pas se relier à elle-même. Utilisez une Zone d’essai pour les boucles.',
          'warning'
        );
        return;
      }

      const srcNode = nodes.find((n) => n.id === sourceId);
      if (!srcNode) return;

      // Detect direct backward cycle outside a Zone d'essai to encourage bounded loops
      const createsCycle = (() => {
        const adj = new Map<string, string[]>();
        edges.forEach((e) => {
          if (e.sourceId === sourceId && e.sourcePort === sourcePort) return;
          adj.set(e.sourceId, [...(adj.get(e.sourceId) ?? []), e.targetId]);
        });
        adj.set(sourceId, [...(adj.get(sourceId) ?? []), targetId]);

        const visited = new Set<string>();
        const stack = [targetId];
        while (stack.length > 0) {
          const curr = stack.pop()!;
          if (curr === sourceId) return true;
          if (visited.has(curr)) continue;
          visited.add(curr);
          for (const nxt of adj.get(curr) ?? []) {
            stack.push(nxt);
          }
        }
        return false;
      })();

      if (createsCycle) {
        onNotify(
          'Les boucles libres sont interdites pour éviter les boucles infinies : utilisez une Zone d’essai bornée.',
          'warning'
        );
        return;
      }

      const defaultLabel =
        sourcePort === 'out'
          ? undefined
          : getPortLabel(srcNode.kind, sourcePort).replace(/^[✓✕⚠]\s*/, '');

      setEdges((prev) => {
        const withoutSamePort = prev.filter(
          (e) => !(e.sourceId === sourceId && e.sourcePort === sourcePort)
        );
        return [
          ...withoutSamePort,
          {
            id: `edge-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
            sourceId,
            sourcePort,
            targetId,
            label: defaultLabel,
          },
        ];
      });
    },
    [nodes, edges, onNotify]
  );

  const handleUpdateEdge = useCallback((edgeId: string, label: string) => {
    setEdges((prev) =>
      prev.map((e) => (e.id === edgeId ? { ...e, label } : e))
    );
  }, []);

  const handleDeleteEdge = useCallback((edgeId: string) => {
    setEdges((prev) => prev.filter((e) => e.id !== edgeId));
    setSelection((prev) =>
      prev.type === 'edge' && prev.edgeId === edgeId ? { type: 'none' } : prev
    );
  }, []);

  const handleAutoLayout = useCallback(() => {
    setNodes((prev) => autoLayoutGraph(prev, edges));
    onNotify('Les étapes ont été alignées automatiquement.', 'info');
  }, [edges, onNotify]);

  /* ==================== ZONE D'ESSAI INNER MUTATIONS ==================== */
  const handleAddLoopItem = useCallback(
    (loopNodeId: string, kind: LoopInnerKind) => {
      const item = createLoopInnerItem(kind);
      setNodes((prev) =>
        prev.map((n) => {
          if (n.id !== loopNodeId || !n.loopData) return n;
          return {
            ...n,
            loopData: { ...n.loopData, items: [...n.loopData.items, item] },
          };
        })
      );
      setSelection({ type: 'loop-item', nodeId: loopNodeId, itemId: item.id });
      setRightPanelMode('inspector');
    },
    []
  );

  const handleUpdateLoopItem = useCallback(
    (
      loopNodeId: string,
      itemId: string,
      updater: (prev: LoopInnerItem) => LoopInnerItem
    ) => {
      setNodes((prev) =>
        prev.map((n) => {
          if (n.id !== loopNodeId || !n.loopData) return n;
          return {
            ...n,
            loopData: {
              ...n.loopData,
              items: n.loopData.items.map((it) =>
                it.id === itemId ? updater(it) : it
              ),
            },
          };
        })
      );
    },
    []
  );

  const handleMoveLoopItem = useCallback(
    (loopNodeId: string, itemId: string, dir: 'up' | 'down') => {
      setNodes((prev) =>
        prev.map((n) => {
          if (n.id !== loopNodeId || !n.loopData) return n;
          const idx = n.loopData.items.findIndex((i) => i.id === itemId);
          if (idx === -1) return n;
          const targetIdx = dir === 'up' ? idx - 1 : idx + 1;
          if (targetIdx < 0 || targetIdx >= n.loopData.items.length) return n;
          const copy = [...n.loopData.items];
          const [moved] = copy.splice(idx, 1);
          if (!moved) return n;
          copy.splice(targetIdx, 0, moved);
          return { ...n, loopData: { ...n.loopData, items: copy } };
        })
      );
    },
    []
  );

  const handleDeleteLoopItem = useCallback(
    (loopNodeId: string, itemId: string) => {
      setNodes((prev) =>
        prev.map((n) => {
          if (n.id !== loopNodeId || !n.loopData) return n;
          return {
            ...n,
            loopData: {
              ...n.loopData,
              items: n.loopData.items.filter((it) => it.id !== itemId),
            },
          };
        })
      );
      setSelection((prev) =>
        prev.type === 'loop-item' && prev.itemId === itemId
          ? { type: 'node', nodeId: loopNodeId }
          : prev
      );
    },
    []
  );

  const handleOptimizeLoopOrder = useCallback(
    (loopNodeId: string) => {
      setNodes((prev) =>
        prev.map((n) => {
          if (n.id !== loopNodeId || !n.loopData) return n;
          const actions = n.loopData.items.filter(
            (it) => it.kind === 'Action IA' || it.kind === 'Action fixe'
          );
          const fixedGates = n.loopData.items.filter(
            (it) => it.kind === 'Règle fixe'
          );
          const aiGates = n.loopData.items.filter(
            (it) => it.kind === 'Jugement IA'
          );
          return {
            ...n,
            loopData: {
              ...n.loopData,
              items: [...actions, ...fixedGates, ...aiGates],
            },
          };
        })
      );
      onNotify(
        'Ordre optimisé : les règles fixes s’exécutent désormais avant les jugements IA.',
        'success'
      );
    },
    [onNotify]
  );

  const handleToggleLoopStrategy = useCallback(
    (loopNodeId: string) => {
      setNodes((prev) =>
        prev.map((n) => {
          if (n.id !== loopNodeId || !n.loopData) return n;
          const next =
            n.loopData.strategy === 'Arrêt rapide'
              ? 'Agrégation'
              : 'Arrêt rapide';
          return { ...n, loopData: { ...n.loopData, strategy: next } };
        })
      );
    },
    []
  );

  /* ==================== TEMPLATES & RESET ==================== */
  const handleLoadTemplate = useCallback(
    (template: WorkflowTemplate) => {
      clearSimulationOverlay();
      setWorkflowTitle(template.name);
      setNodes(structuredClone(template.nodes));
      setEdges(structuredClone(template.edges));
      setSimOverrides({});
      setSelection(
        template.nodes[0]
          ? { type: 'node', nodeId: template.nodes[0].id }
          : { type: 'none' }
      );
      setRightPanelMode('inspector');
      setTemplatesMenuOpen(false);
      onNotify(`Modèle « ${template.name} » chargé sur le canevas.`, 'info');
    },
    [clearSimulationOverlay, onNotify]
  );

  const handleResetBlank = useCallback(() => {
    clearSimulationOverlay();
    setWorkflowTitle('Nouveau processus sans titre');
    setNodes([]);
    setEdges([]);
    setSimOverrides({});
    setSelection({ type: 'none' });
    setRightPanelMode('inspector');
    setTemplatesMenuOpen(false);
    onNotify('Canevas réinitialisé à vide.', 'info');
  }, [clearSimulationOverlay, onNotify]);

  /* ==================== DYNAMIC SIMULATION RUNNER ==================== */
  const handleStartSimulation = useCallback(() => {
    if (nodes.length === 0) {
      onNotify(
        'Ajoutez au moins une étape ou chargez un modèle pour simuler le flux.',
        'warning'
      );
      return;
    }

    setActiveTab('design');
    setRightPanelMode('simulation');
    stopTimer();

    const run = buildDynamicSimulation(
      workflowTitle,
      nodes,
      edges,
      simMode,
      simOverrides
    );

    setSimVisibleEvents([]);
    setSimFinished(false);
    setSimIsRunning(true);
    setSimActiveNodeId(run.events[0]?.nodeId ?? null);
    setSimActiveInnerItemId(run.events[0]?.innerItemId ?? null);
    setSimActiveEdgeId(null);
    setSimAttemptByLoop({});

    let idx = 0;

    const tick = () => {
      if (idx >= run.events.length) {
        setSimIsRunning(false);
        setSimFinished(true);
        setSimActiveNodeId(null);
        setSimActiveInnerItemId(null);
        setSimActiveEdgeId(null);
        setHistoryRuns((prev) => [run, ...prev]);
        onNotify(
          `Simulation terminée : ${run.finalStatus} (${run.stepsExecuted} étape(s)).`,
          run.finalStatus === 'Terminé avec succès'
            ? 'success'
            : run.finalStatus === 'Arrêt sur erreur'
              ? 'warning'
              : 'info'
        );
        return;
      }

      const ev = run.events[idx];
      if (!ev) return;
      setSimActiveNodeId(ev.nodeId);
      setSimActiveInnerItemId(ev.innerItemId ?? null);
      setSimActiveEdgeId(ev.edgeId ?? null);
      if (ev.attempt !== undefined) {
        setSimAttemptByLoop((prev) => ({ ...prev, [ev.nodeId]: ev.attempt! }));
      }
      setSimVisibleEvents(run.events.slice(0, idx + 1));

      idx += 1;
      const delay = ev.outcome === 'failed' ? 840 : 580;
      timerRef.current = window.setTimeout(tick, delay);
    };

    timerRef.current = window.setTimeout(tick, 280);
  }, [workflowTitle, nodes, edges, simMode, simOverrides, stopTimer, onNotify]);

  const handlePublish = useCallback(() => {
    if (publishBlockerReason) return;
    onNotify(
      `Processus « ${workflowTitle} » publié (${nodes.length} étapes, ${edges.length} liens).`,
      'success'
    );
    onPublishToSpaceRuns?.(
      `Publication de « ${workflowTitle} » (${nodes.length} étapes).`
    );
  }, [
    publishBlockerReason,
    workflowTitle,
    nodes.length,
    edges.length,
    onNotify,
    onPublishToSpaceRuns,
  ]);

  return (
    <div className="flex flex-col h-full min-h-0 bg-[var(--color-surface-bg)]">
      {/* TOP CARD HEADER */}
      <div className="bg-[var(--color-surface-card)] border-b border-[var(--color-border)] px-6 pt-4 shrink-0">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          {/* Left: Icon + Editable Process Title + Subtitle */}
          <div className="flex items-start gap-3.5 min-w-0 flex-1">
            <span className="w-10 h-10 rounded-xl bg-[var(--color-human-led-bg)] text-[var(--color-primary-dark)] flex items-center justify-center shrink-0 border border-[var(--color-primary-dark)]/25">
              <Workflow className="w-5 h-5" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-sm font-semibold text-[var(--color-muted-foreground)] whitespace-nowrap">
                  Studio de Workflows —
                </span>
                <input
                  type="text"
                  value={workflowTitle}
                  onChange={(e) => setWorkflowTitle(e.target.value)}
                  aria-label="Nom du processus"
                  className="text-base font-semibold tracking-tight text-[var(--color-foreground)] bg-transparent border-b border-transparent hover:border-[var(--color-border-strong)] focus:border-[var(--color-border-focus)] focus:outline-none px-0.5 py-0 min-w-[200px] max-w-md truncate"
                />
              </div>
              <p className="text-xs text-[var(--color-muted-foreground)] mt-0.5">
                Concevez tous types de processus hybrides : étapes libres, contrôles fixes ou IA, branches d’erreur et zones d’essai bornées.
              </p>
            </div>
          </div>

          {/* Right: Modèles dropdown + Simuler + Réinitialiser + Publier */}
          <div className="flex items-center gap-2 flex-wrap shrink-0">
            {/* Template Selector Dropdown */}
            <div className="relative" ref={templatesMenuRef}>
              <button
                type="button"
                onClick={() => setTemplatesMenuOpen((prev) => !prev)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-[var(--color-surface-card)] text-[var(--color-foreground)] border border-[var(--color-border)] hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-foreground)] transition-colors whitespace-nowrap"
                aria-expanded={templatesMenuOpen}
              >
                <FolderOpen className="w-3.5 h-3.5 text-[var(--color-muted-foreground)]" />
                <span>Modèles</span>
                <ChevronDown className="w-3.5 h-3.5 text-[var(--color-muted-foreground)]" />
              </button>

              {templatesMenuOpen && (
                <div className="absolute right-0 top-full mt-1.5 w-80 bg-[var(--color-surface-card)] border border-[var(--color-border)] rounded-xl shadow-xl z-40 overflow-hidden">
                  <div className="p-1.5 border-b border-[var(--color-border)]">
                    <button
                      type="button"
                      onClick={handleResetBlank}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-left hover:bg-[var(--color-surface-hover)] transition-colors"
                    >
                      <FilePlus2 className="w-4 h-4 text-[var(--color-primary-cobalt)] shrink-0" />
                      <div>
                        <div className="text-xs font-semibold text-[var(--color-foreground)]">
                          Nouveau flux vide
                        </div>
                        <div className="text-[11px] text-[var(--color-muted-foreground)]">
                          Partir d’un canevas vierge
                        </div>
                      </div>
                    </button>
                  </div>
                  <div className="p-1.5 space-y-0.5">
                    <div className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--color-muted-foreground)]">
                      Modèles prêts à l'emploi
                    </div>
                    {WORKFLOW_TEMPLATES.map((tpl) => (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => handleLoadTemplate(tpl)}
                        className="w-full text-left px-3 py-2 rounded-lg hover:bg-[var(--color-badge-cobalt-bg)] transition-colors"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-[var(--color-foreground)]">
                            {tpl.name}
                          </span>
                          <span className="text-[10px] text-[var(--color-primary-cobalt)] font-medium shrink-0">
                            {tpl.category}
                          </span>
                        </div>
                        <p className="text-[11px] text-[var(--color-muted-foreground)] mt-0.5 line-clamp-2">
                          {tpl.subtitle}
                        </p>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                setActiveTab('design');
                setRightPanelMode('simulation');
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap ${
                rightPanelMode === 'simulation' && activeTab === 'design'
                  ? 'bg-[var(--color-badge-cobalt-bg)] text-[var(--color-badge-cobalt-fg)] border-[var(--color-badge-cobalt-border)]'
                  : 'bg-[var(--color-surface-card)] text-[var(--color-foreground)] border-[var(--color-border)] hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-foreground)]'
              }`}
            >
              <Play className="w-3.5 h-3.5 text-[var(--color-primary-cobalt)]" />
              <span>Simuler le flux</span>
            </button>

            <button
              type="button"
              onClick={handleResetBlank}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-[var(--color-surface-card)] text-[var(--color-foreground)] border border-[var(--color-border)] hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-foreground)] transition-colors whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5 text-[var(--color-muted-foreground)]" />
              <span>Réinitialiser</span>
            </button>

            {/* Primary Publish button with Poka-Yoke disabled state & tooltip */}
            <div className="relative group">
              <button
                type="button"
                disabled={!!publishBlockerReason}
                onClick={handlePublish}
                title={publishBlockerReason ?? 'Publier ce workflow'}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-medium text-white bg-[var(--color-primary-cobalt)] hover:bg-[var(--color-action-primary-hover)] disabled:bg-[var(--color-border-strong)] disabled:text-[var(--color-muted-foreground)] disabled:cursor-not-allowed transition-colors whitespace-nowrap"
              >
                {publishBlockerReason ? (
                  <AlertTriangle className="w-3.5 h-3.5" />
                ) : (
                  <UploadCloud className="w-3.5 h-3.5" />
                )}
                <span>Publier le workflow</span>
              </button>

              {publishBlockerReason && (
                <div
                  role="tooltip"
                  className="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity absolute right-0 top-full mt-2 w-72 z-40 rounded-lg bg-[var(--color-foreground)] text-[var(--color-surface-card)] text-[11px] px-3 py-2 shadow-lg leading-relaxed"
                >
                  {publishBlockerReason}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Bottom Underline Tabs (ORCIA-DS OrciaTabStrip) */}
        <div className="mt-3 -mb-px">
          <OrciaTabStrip<'design' | 'history'>
            ariaLabel="Modes du studio de workflows"
            variant="underline"
            activeTabId={activeTab}
            onSelectTab={setActiveTab}
            tabs={[
              { key: 'design', label: 'Conception du flux' },
              {
                key: 'history',
                label: 'Historique & Justifications',
                count: historyRuns.length,
              },
            ]}
            trailingSlot={
              <span className="pb-1 text-[11px] text-[var(--color-muted-foreground)] tabular-nums hidden sm:inline">
                {nodes.length} étape{nodes.length > 1 ? 's' : ''} · {edges.length}{' '}
                branchement{edges.length > 1 ? 's' : ''}
              </span>
            }
          />
        </div>
      </div>

      {/* MAIN BODY */}
      {activeTab === 'design' ? (
        <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
          {/* Central 2D Interactive Canvas (70%) */}
          <div className="flex-1 lg:w-[70%] min-w-0 min-h-0 overflow-hidden">
            <WorkflowCanvas
              nodes={nodes}
              edges={edges}
              selection={selection}
              onSelect={(sel) => {
                setSelection(sel);
                if (
                  rightPanelMode === 'simulation' &&
                  !simIsRunning &&
                  sel.type !== 'none'
                ) {
                  setRightPanelMode('inspector');
                }
              }}
              onAddNode={handleAddNode}
              onMoveNode={handleMoveNode}
              onDeleteNode={handleDeleteNode}
              onConnect={handleConnect}
              onDeleteEdge={handleDeleteEdge}
              onAutoLayout={handleAutoLayout}
              onLoadTemplate={handleLoadTemplate}
              onAddLoopItem={handleAddLoopItem}
              onMoveLoopItem={handleMoveLoopItem}
              onDeleteLoopItem={handleDeleteLoopItem}
              onOptimizeLoopOrder={handleOptimizeLoopOrder}
              onToggleLoopStrategy={handleToggleLoopStrategy}
              simActiveNodeId={simActiveNodeId}
              simActiveInnerItemId={simActiveInnerItemId}
              simActiveEdgeId={simActiveEdgeId}
              simAttemptByLoop={simAttemptByLoop}
              simIsRunning={simIsRunning}
              simVisibleEvents={simVisibleEvents}
            />
          </div>

          {/* Right Contextual Inspector / Dynamic Simulator (30%) */}
          <div className="h-[420px] lg:h-full lg:w-[30%] lg:min-w-[320px] lg:max-w-[420px] shrink-0 overflow-hidden border-t lg:border-t-0 border-[var(--color-border)]">
            <WorkflowInspector
              mode={rightPanelMode}
              selection={selection}
              nodes={nodes}
              edges={edges}
              onSelect={setSelection}
              onUpdateNode={handleUpdateNode}
              onDuplicateNode={handleDuplicateNode}
              onDeleteNode={handleDeleteNode}
              onConnect={handleConnect}
              onUpdateEdge={handleUpdateEdge}
              onDeleteEdge={handleDeleteEdge}
              onAddLoopItem={handleAddLoopItem}
              onUpdateLoopItem={handleUpdateLoopItem}
              onMoveLoopItem={handleMoveLoopItem}
              onDeleteLoopItem={handleDeleteLoopItem}
              onOptimizeLoopOrder={handleOptimizeLoopOrder}
              simMode={simMode}
              simOverrides={simOverrides}
              simIsRunning={simIsRunning}
              simFinished={simFinished}
              simVisibleEvents={simVisibleEvents}
              onChangeSimMode={(m) => {
                setSimMode(m);
                if (!simIsRunning) clearSimulationOverlay();
              }}
              onChangeSimOverride={(id, out) =>
                setSimOverrides((prev) => ({ ...prev, [id]: out }))
              }
              onStartSimulation={handleStartSimulation}
              onCloseSimulation={() => setRightPanelMode('inspector')}
              onOpenHistoryTab={() => setActiveTab('history')}
            />
          </div>
        </div>
      ) : (
        <div className="flex-1 min-h-0 overflow-hidden">
          <WorkflowHistoryView runs={historyRuns} />
        </div>
      )}
    </div>
  );
}
