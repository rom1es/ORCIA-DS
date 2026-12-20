import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  OrciaButton,
  OrciaIcon,
  OrciaTabStrip,
  OrciaTooltip,
  StatusBadge,
} from '../../design-system';
import {
  AlertTriangle,
  ArrowLeft,
  Ban,
  Check,
  ChevronDown,
  FileEdit,
  FilePlus2,
  Filter,
  FolderOpen,
  Info,
  Pencil,
  Plus,
  Power,
  RotateCcw,
  Save,
  Search,
  UploadCloud,
  Workflow,
  X,
} from 'lucide-react';
import {
  LoopInnerItem,
  LoopInnerKind,
  PortId,
  StudioProcessDefinition,
  WorkflowBrickKind,
  WorkflowEdge,
  WorkflowNode,
  WorkflowSelection,
  WorkflowTemplate,
} from '../../types/workflowStudio';
import {
  autoLayoutGraph,
  createLoopInnerItem,
  createWorkflowNode,
  getPortLabel,
  WORKFLOW_TEMPLATES,
} from '../../data/workflowStudioData';
import { WorkflowCanvas } from '../workflow/WorkflowCanvas';
import { WorkflowInspector } from '../workflow/WorkflowInspector';
import { OrciaIntegratedPageHeader } from '../../proposals/primitives/OrciaIntegratedPageHeader';

export type StudioCatalogTab = 'published' | 'drafts' | 'disabled';
export type StudioViewMode = 'list' | 'editor';

interface WorkflowStudioViewProps {
  spaceName: string;
  definitions: StudioProcessDefinition[];
  selectedProcessId: string | null;
  viewMode: StudioViewMode;
  activeRunsCountByProcess: Record<string, number>;
  onChangeViewMode: (mode: StudioViewMode) => void;
  onSelectProcess: (processId: string) => void;
  onCreateNewProcess: () => StudioProcessDefinition;
  onSaveDraft: (
    processId: string,
    payload: {
      name: string;
      description: string;
      nodes: WorkflowNode[];
      edges: WorkflowEdge[];
    }
  ) => void;
  onPublishProcess: (
    processId: string,
    payload: {
      name: string;
      description: string;
      nodes: WorkflowNode[];
      edges: WorkflowEdge[];
    }
  ) => number;
  onToggleDisableProcess: (processId: string, disabled: boolean) => void;
  onNotify: (message: string, tone?: 'info' | 'success' | 'warning') => void;
  onPublishToSpaceRuns?: (summary: string) => void;
}

export function WorkflowStudioView({
  spaceName,
  definitions,
  selectedProcessId,
  viewMode,
  activeRunsCountByProcess,
  onChangeViewMode,
  onSelectProcess,
  onCreateNewProcess,
  onSaveDraft,
  onPublishProcess,
  onToggleDisableProcess,
  onNotify,
  onPublishToSpaceRuns,
}: WorkflowStudioViewProps) {
  /* ==================== STUDIO CATALOG LIST STATE ==================== */
  const [catalogTab, setCatalogTab] = useState<StudioCatalogTab>('published');
  const [catalogSearch, setCatalogSearch] = useState('');
  const [catalogCategory, setCatalogCategory] = useState<string>('all');

  const publishedDefs = useMemo(
    () =>
      definitions.filter((d) => d.publishedVersion !== null && !d.disabled),
    [definitions]
  );
  const draftDefs = useMemo(
    () =>
      definitions.filter((d) => d.publishedVersion === null && !d.disabled),
    [definitions]
  );
  const disabledDefs = useMemo(
    () => definitions.filter((d) => !!d.disabled),
    [definitions]
  );

  const catalogCategories = useMemo(() => {
    const set = new Set<string>();
    definitions.forEach((d) => set.add(d.category));
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'fr'));
  }, [definitions]);

  const filteredCatalogDefs = useMemo(() => {
    const source =
      catalogTab === 'published'
        ? publishedDefs
        : catalogTab === 'drafts'
          ? draftDefs
          : disabledDefs;
    const q = catalogSearch.trim().toLowerCase();
    return source.filter((def) => {
      if (catalogCategory !== 'all' && def.category !== catalogCategory) {
        return false;
      }
      if (!q) return true;
      return (
        def.name.toLowerCase().includes(q) ||
        def.description.toLowerCase().includes(q) ||
        def.category.toLowerCase().includes(q) ||
        def.updatedBy.toLowerCase().includes(q) ||
        (def.publishedVersion !== null
          ? `v${def.publishedVersion}`.includes(q)
          : 'brouillon'.includes(q))
      );
    });
  }, [
    catalogTab,
    publishedDefs,
    draftDefs,
    disabledDefs,
    catalogCategory,
    catalogSearch,
  ]);

  /* ==================== STUDIO CANVAS EDITOR STATE ==================== */
  const activeDef = useMemo(() => {
    if (selectedProcessId) {
      const found = definitions.find((d) => d.id === selectedProcessId);
      if (found) return found;
    }
    return definitions[0] ?? null;
  }, [definitions, selectedProcessId]);

  const [workflowTitle, setWorkflowTitle] = useState(
    activeDef?.name ?? 'Nouveau processus sans titre'
  );
  const [workflowDescription, setWorkflowDescription] = useState(
    activeDef?.description ?? ''
  );

  // Explicit pencil-triggered inline edit states for title & description
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState('');
  const [isEditingDescription, setIsEditingDescription] = useState(false);
  const [descriptionDraft, setDescriptionDraft] = useState('');

  const titleInputRef = useRef<HTMLInputElement>(null);
  const descriptionInputRef = useRef<HTMLInputElement>(null);

  const [nodes, setNodes] = useState<WorkflowNode[]>(() =>
    activeDef ? structuredClone(activeDef.draftNodes) : []
  );
  const [edges, setEdges] = useState<WorkflowEdge[]>(() =>
    activeDef ? structuredClone(activeDef.draftEdges) : []
  );
  const [selection, setSelection] = useState<WorkflowSelection>(() =>
    activeDef?.draftNodes[0]
      ? { type: 'node', nodeId: activeDef.draftNodes[0].id }
      : { type: 'none' }
  );
  const [templatesMenuOpen, setTemplatesMenuOpen] = useState(false);

  // Draft save tracking
  const currentDraftSignature = useMemo(
    () =>
      JSON.stringify({
        workflowTitle,
        workflowDescription,
        nodes,
        edges,
      }),
    [workflowTitle, workflowDescription, nodes, edges]
  );
  const [savedSignature, setSavedSignature] = useState<string | null>(null);
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);
  const isSavedUpToDate =
    savedSignature !== null && savedSignature === currentDraftSignature;

  const templatesMenuRef = useRef<HTMLDivElement>(null);
  const loadedDefIdRef = useRef<string | null>(activeDef?.id ?? null);

  // Synchronize editor state whenever the active process definition changes
  useEffect(() => {
    if (!activeDef) return;
    if (loadedDefIdRef.current === activeDef.id) return;
    loadedDefIdRef.current = activeDef.id;
    const clonedNodes = structuredClone(activeDef.draftNodes);
    const clonedEdges = structuredClone(activeDef.draftEdges);
    setWorkflowTitle(activeDef.name);
    setWorkflowDescription(activeDef.description);
    setIsEditingTitle(false);
    setIsEditingDescription(false);
    setNodes(clonedNodes);
    setEdges(clonedEdges);
    setSelection(
      clonedNodes[0]
        ? { type: 'node', nodeId: clonedNodes[0].id }
        : { type: 'none' }
    );
    setSavedSignature(
      JSON.stringify({
        workflowTitle: activeDef.name,
        workflowDescription: activeDef.description,
        nodes: clonedNodes,
        edges: clonedEdges,
      })
    );
    setLastSavedAt(activeDef.updatedAt.split(' ')[1] ?? null);
  }, [activeDef]);

  useEffect(() => {
    if (isEditingTitle) {
      window.requestAnimationFrame(() => {
        titleInputRef.current?.focus();
        titleInputRef.current?.select();
      });
    }
  }, [isEditingTitle]);

  useEffect(() => {
    if (isEditingDescription) {
      window.requestAnimationFrame(() => {
        descriptionInputRef.current?.focus();
        descriptionInputRef.current?.select();
      });
    }
  }, [isEditingDescription]);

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

  /* ==================== TITLE & DESCRIPTION EDITING ==================== */
  const startEditingTitle = () => {
    setTitleDraft(workflowTitle);
    setIsEditingTitle(true);
  };

  const commitTitleEdit = () => {
    const cleaned = titleDraft.trim();
    if (cleaned) {
      setWorkflowTitle(cleaned);
    }
    setIsEditingTitle(false);
  };

  const cancelTitleEdit = () => {
    setIsEditingTitle(false);
    setTitleDraft(workflowTitle);
  };

  const startEditingDescription = () => {
    setDescriptionDraft(workflowDescription);
    setIsEditingDescription(true);
  };

  const commitDescriptionEdit = () => {
    setWorkflowDescription(descriptionDraft.trim());
    setIsEditingDescription(false);
  };

  const cancelDescriptionEdit = () => {
    setIsEditingDescription(false);
    setDescriptionDraft(workflowDescription);
  };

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
    if (activeDef?.disabled) {
      return 'Ce processus est désactivé. Réactivez-le avant de publier une nouvelle version.';
    }
    if (nodes.length === 0) {
      return 'Ajoutez au moins une étape sur le canevas avant de publier ce processus.';
    }
    if (unwiredLoopNames.length > 0) {
      return `Publication bloquée : reliez la sortie orange « Limite atteinte » sur ${unwiredLoopNames.join(', ')}.`;
    }
    return null;
  }, [activeDef?.disabled, nodes.length, unwiredLoopNames]);

  /* ==================== GRAPH MUTATIONS ==================== */
  const handleAddNode = useCallback(
    (kind: WorkflowBrickKind, pos?: { x: number; y: number }) => {
      const nextX = pos?.x ?? 320 + (nodes.length % 3) * 50;
      const nextY = pos?.y ?? 48 + nodes.length * 46;
      const created = createWorkflowNode(kind, nextX, nextY);
      setNodes((prev) => [...prev, created]);
      setSelection({ type: 'node', nodeId: created.id });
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

  const handleDeleteNode = useCallback((nodeId: string) => {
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
  }, []);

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

  const handleAutoLayout = useCallback(
    (measuredHeights?: Record<string, number>) => {
      setNodes((prev) =>
        autoLayoutGraph(prev, edges, { readOnly: false, measuredHeights })
      );
      onNotify('Les étapes ont été alignées automatiquement.', 'info');
    },
    [edges, onNotify]
  );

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

  const handleToggleLoopStrategy = useCallback((loopNodeId: string) => {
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
  }, []);

  /* ==================== TEMPLATES, NEW, OPEN & RESET ==================== */
  const handleLoadTemplate = useCallback(
    (template: WorkflowTemplate) => {
      setNodes(structuredClone(template.nodes));
      setEdges(structuredClone(template.edges));
      if (workflowTitle.startsWith('Nouveau processus')) {
        setWorkflowTitle(template.name);
        setWorkflowDescription(template.subtitle);
      }
      setSelection(
        template.nodes[0]
          ? { type: 'node', nodeId: template.nodes[0].id }
          : { type: 'none' }
      );
      setTemplatesMenuOpen(false);
      setSavedSignature(null);
      onNotify(`Modèle « ${template.name} » appliqué sur le canevas.`, 'info');
    },
    [onNotify, workflowTitle]
  );

  const handleResetBlank = useCallback(() => {
    setNodes([]);
    setEdges([]);
    setSelection({ type: 'none' });
    setTemplatesMenuOpen(false);
    setSavedSignature(null);
    onNotify(
      'Canevas vidé (pensez à sauvegarder pour conserver le brouillon).',
      'info'
    );
  }, [onNotify]);

  const handleOpenInEditor = useCallback(
    (processId: string) => {
      onSelectProcess(processId);
      onChangeViewMode('editor');
    },
    [onSelectProcess, onChangeViewMode]
  );

  const handleCreateNew = useCallback(() => {
    const created = onCreateNewProcess();
    loadedDefIdRef.current = created.id;
    setWorkflowTitle(created.name);
    setWorkflowDescription(created.description);
    setIsEditingTitle(false);
    setIsEditingDescription(false);
    setNodes([]);
    setEdges([]);
    setSelection({ type: 'none' });
    setSavedSignature(
      JSON.stringify({
        workflowTitle: created.name,
        workflowDescription: created.description,
        nodes: [],
        edges: [],
      })
    );
    setLastSavedAt(created.updatedAt.split(' ')[1] ?? null);
    onChangeViewMode('editor');
    onNotify(`Nouveau brouillon « ${created.name} » créé.`, 'info');
  }, [onCreateNewProcess, onChangeViewMode, onNotify]);

  /* ==================== SAVE DRAFT & PUBLISH (VERSION INCREMENT) ==================== */
  const handleSave = useCallback(() => {
    const targetDef = activeDef ?? onCreateNewProcess();
    const cleanName =
      (isEditingTitle ? titleDraft : workflowTitle).trim() ||
      'Processus sans titre';
    const cleanDesc = (
      isEditingDescription ? descriptionDraft : workflowDescription
    ).trim();

    if (isEditingTitle) {
      setWorkflowTitle(cleanName);
      setIsEditingTitle(false);
    }
    if (isEditingDescription) {
      setWorkflowDescription(cleanDesc);
      setIsEditingDescription(false);
    }

    onSaveDraft(targetDef.id, {
      name: cleanName,
      description: cleanDesc,
      nodes: structuredClone(nodes),
      edges: structuredClone(edges),
    });
    const nowLabel = new Date().toLocaleTimeString('fr-FR', {
      hour: '2-digit',
      minute: '2-digit',
    });
    setSavedSignature(
      JSON.stringify({
        workflowTitle: cleanName,
        workflowDescription: cleanDesc,
        nodes,
        edges,
      })
    );
    setLastSavedAt(nowLabel);
    onNotify(
      targetDef.publishedVersion !== null
        ? `Brouillon de « ${cleanName} » sauvegardé (la v${targetDef.publishedVersion} publiée reste intacte).`
        : `Brouillon « ${cleanName} » sauvegardé (${nodes.length} étape${nodes.length > 1 ? 's' : ''}).`,
      'success'
    );
  }, [
    activeDef,
    onCreateNewProcess,
    isEditingTitle,
    titleDraft,
    workflowTitle,
    isEditingDescription,
    descriptionDraft,
    workflowDescription,
    onSaveDraft,
    nodes,
    edges,
    onNotify,
  ]);

  useEffect(() => {
    if (viewMode !== 'editor') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        handleSave();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [viewMode, handleSave]);

  const handlePublish = useCallback(() => {
    if (publishBlockerReason) return;
    const targetDef = activeDef ?? onCreateNewProcess();
    const cleanName =
      (isEditingTitle ? titleDraft : workflowTitle).trim() ||
      'Processus sans titre';
    const cleanDesc = (
      isEditingDescription ? descriptionDraft : workflowDescription
    ).trim();

    if (isEditingTitle) {
      setWorkflowTitle(cleanName);
      setIsEditingTitle(false);
    }
    if (isEditingDescription) {
      setWorkflowDescription(cleanDesc);
      setIsEditingDescription(false);
    }

    const nextVersion = onPublishProcess(targetDef.id, {
      name: cleanName,
      description: cleanDesc,
      nodes: structuredClone(nodes),
      edges: structuredClone(edges),
    });
    const nowLabel = new Date().toLocaleTimeString('fr-FR', {
      hour: '2-digit',
      minute: '2-digit',
    });
    setSavedSignature(
      JSON.stringify({
        workflowTitle: cleanName,
        workflowDescription: cleanDesc,
        nodes,
        edges,
      })
    );
    setLastSavedAt(nowLabel);

    const activeCount = activeRunsCountByProcess[targetDef.id] ?? 0;
    onNotify(
      activeCount > 0
        ? `Processus « ${cleanName} » publié en v${nextVersion}. Les ${activeCount} exécution(s) déjà en cours restent figées sur leur version d’origine.`
        : `Processus « ${cleanName} » publié en v${nextVersion} (${nodes.length} étapes).`,
      'success'
    );
    onPublishToSpaceRuns?.(
      `Publication de « ${cleanName} » en v${nextVersion} (${nodes.length} étapes).`
    );
  }, [
    publishBlockerReason,
    activeDef,
    onCreateNewProcess,
    isEditingTitle,
    titleDraft,
    workflowTitle,
    isEditingDescription,
    descriptionDraft,
    workflowDescription,
    onPublishProcess,
    nodes,
    edges,
    activeRunsCountByProcess,
    onNotify,
    onPublishToSpaceRuns,
  ]);

  const nextPublishVersion = (activeDef?.publishedVersion ?? 0) + 1;

  /* ==================== VIEW 1: STUDIO CATALOG LIST (PUBLIÉS | BROUILLONS | DÉSACTIVÉS) ==================== */
  if (viewMode === 'list') {
    return (
      <div className="h-full flex flex-col min-h-0 bg-[var(--color-surface-bg)]">
        {/* RUBRIC HEADER + INTEGRATED 3-TAB NAVIGATION (Publiés | Brouillons | Désactivés) */}
        <OrciaIntegratedPageHeader
          icon="processes"
          title="Processus"
          subtitle="Conception des processus, gestion des brouillons et gouvernance des versions"
          primaryAction={
            <OrciaButton
              variant="primary"
              onClick={handleCreateNew}
            >
              <OrciaIcon name="plus" size={14} />
              <span>Nouveau processus</span>
            </OrciaButton>
          }
          tabs={
            <OrciaTabStrip<StudioCatalogTab>
              ariaLabel="Statuts des processus"
              variant="underline"
              activeTabId={catalogTab}
              onSelectTab={setCatalogTab}
              tabs={[
                {
                  key: 'published',
                  label: 'Publiés',
                  icon: 'processes',
                  count: publishedDefs.length,
                },
                {
                  key: 'drafts',
                  label: 'Brouillons',
                  icon: 'document',
                  count: draftDefs.length,
                },
                {
                  key: 'disabled',
                  label: 'Désactivés',
                  icon: 'eyeOff',
                  count: disabledDefs.length,
                },
              ]}
            />
          }
        />

        {/* SEARCH & CATEGORY FILTER TOOLBAR */}
        <div className="px-6 py-3 bg-[var(--color-surface-base)] border-b border-[var(--color-border)] flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 flex-wrap flex-1 min-w-[240px]">
            <div className="relative flex-1 min-w-[220px] max-w-md">
              <Search className="w-3.5 h-3.5 text-[var(--color-muted-foreground)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={catalogSearch}
                onChange={(e) => setCatalogSearch(e.target.value)}
                placeholder="Rechercher un processus, une catégorie, une version…"
                className="w-full pl-9 pr-8 py-1.5 text-xs bg-[var(--color-surface-card)] text-[var(--color-foreground)] border border-[var(--color-border)] rounded-lg placeholder:text-[var(--color-muted-foreground)] focus:outline-none focus:border-[var(--color-border-focus)]"
              />
              {catalogSearch.length > 0 && (
                <button
                  type="button"
                  onClick={() => setCatalogSearch('')}
                  title="Effacer la recherche"
                  aria-label="Effacer la recherche"
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 rounded text-[var(--color-muted-foreground)] hover:text-[var(--color-foreground)] hover:bg-[var(--color-surface-hover)] transition-colors"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="inline-flex items-center gap-1.5">
              <Filter className="w-3.5 h-3.5 text-[var(--color-muted-foreground)]" />
              <select
                value={catalogCategory}
                onChange={(e) => setCatalogCategory(e.target.value)}
                aria-label="Filtrer par catégorie"
                className="text-xs bg-[var(--color-surface-card)] text-[var(--color-foreground)] border border-[var(--color-border)] rounded-lg px-2.5 py-1.5 focus:outline-none focus:border-[var(--color-border-focus)]"
              >
                <option value="all">Toutes catégories</option>
                {catalogCategories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <span className="text-xs text-[var(--color-muted-foreground)] tabular-nums shrink-0">
            {filteredCatalogDefs.length} processus affiché
            {filteredCatalogDefs.length > 1 ? 's' : ''}
          </span>
        </div>

        {/* SCROLLABLE STUDIO CATALOG TABLE */}
        <div className="flex-1 min-h-0 overflow-y-auto px-6 py-5">
          <div className="max-w-7xl mx-auto">
            <div className="bg-[var(--color-surface-card)] border border-[var(--color-border)] rounded-xl overflow-hidden shadow-[var(--shadow-card)]">
              {filteredCatalogDefs.length === 0 ? (
                <div className="px-6 py-12 text-center space-y-3">
                  <p className="text-sm text-[var(--color-muted-foreground)]">
                    {catalogTab === 'published'
                      ? 'Aucun processus publié ne correspond à vos filtres.'
                      : catalogTab === 'drafts'
                        ? 'Aucun brouillon en cours.'
                        : 'Aucun processus désactivé.'}
                  </p>
                  {catalogTab === 'drafts' && (
                    <button
                      type="button"
                      onClick={handleCreateNew}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium text-white bg-[var(--color-primary-cobalt)] hover:bg-[var(--color-action-primary-hover)] transition-colors"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Créer un nouveau brouillon</span>
                    </button>
                  )}
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full table-fixed text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[var(--color-border)] bg-[var(--color-surface-base)] text-[11px] font-semibold uppercase tracking-wider text-[var(--color-muted-foreground)]">
                        <th className="py-3 px-4 w-auto">Processus</th>
                        <th className="py-3 px-3 w-[80px] whitespace-nowrap">
                          Version
                        </th>
                        <th className="py-3 px-3 w-[132px] whitespace-nowrap">
                          Statut
                        </th>
                        <th className="py-3 px-3 w-[84px] whitespace-nowrap">
                          Étapes
                        </th>
                        <th className="py-3 px-3 w-[152px] whitespace-nowrap">
                          {catalogTab === 'disabled'
                            ? 'Désactivé le'
                            : 'Dernière mise à jour'}
                        </th>
                        <th className="py-3 px-4 w-[92px] text-right whitespace-nowrap">
                          Actions
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--color-border)] text-xs">
                      {filteredCatalogDefs.map((def) => {
                        const isDisabled = !!def.disabled;

                        return (
                          <tr
                            key={def.id}
                            onClick={() => handleOpenInEditor(def.id)}
                            className="hover:bg-[var(--color-surface-hover)] transition-colors cursor-pointer group"
                          >
                            <td className="py-3 px-4 min-w-0">
                              <div className="font-semibold text-[var(--color-foreground)] group-hover:text-[var(--color-primary-cobalt)] transition-colors flex items-center gap-2 min-w-0">
                                {catalogTab === 'drafts' ? (
                                  <FileEdit className="w-3.5 h-3.5 text-[var(--color-muted-foreground)] shrink-0" />
                                ) : catalogTab === 'disabled' ? (
                                  <Ban className="w-3.5 h-3.5 text-[var(--color-muted-foreground)] shrink-0" />
                                ) : (
                                  <Workflow className="w-3.5 h-3.5 text-[var(--color-primary-cobalt)] shrink-0" />
                                )}
                                <span className="truncate" title={def.name}>
                                  {def.name}
                                </span>
                              </div>
                              <div className="text-[11px] text-[var(--color-muted-foreground)] mt-0.5 flex items-center gap-1.5 min-w-0">
                                <span className="shrink-0 whitespace-nowrap">
                                  {def.category}
                                </span>
                                <span aria-hidden="true" className="shrink-0">
                                  ·
                                </span>
                                <span
                                  className="truncate min-w-0"
                                  title={def.description || 'Aucune description'}
                                >
                                  {def.description || 'Aucune description'}
                                </span>
                              </div>
                            </td>

                            <td className="py-3 px-3 whitespace-nowrap">
                              <StatusBadge
                                label={
                                  def.publishedVersion !== null
                                    ? `v${def.publishedVersion}`
                                    : 'v0'
                                }
                                tone={
                                  def.publishedVersion !== null && !isDisabled
                                    ? 'cyan'
                                    : 'neutral'
                                }
                                monospace
                              />
                            </td>

                            <td className="py-3 px-3 whitespace-nowrap">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                {isDisabled ? (
                                  <StatusBadge label="Désactivé" tone="neutral" />
                                ) : def.publishedVersion === null ? (
                                  <StatusBadge label="Brouillon" tone="amber" />
                                ) : (
                                  <StatusBadge label="Publié" tone="emerald" />
                                )}
                                {!isDisabled &&
                                  def.publishedVersion !== null &&
                                  def.hasUnpublishedChanges && (
                                    <StatusBadge
                                      label="Modifié"
                                      tone="amber"
                                    />
                                  )}
                              </div>
                            </td>

                            <td className="py-3 px-3 whitespace-nowrap tabular-nums text-[var(--color-muted-foreground)]">
                              {def.draftNodes.length} étape
                              {def.draftNodes.length > 1 ? 's' : ''}
                            </td>

                            <td className="py-3 px-3 whitespace-nowrap tabular-nums text-[var(--color-muted-foreground)]">
                              <div className="truncate">
                                {isDisabled
                                  ? def.disabledAt ?? def.updatedAt
                                  : def.updatedAt}
                              </div>
                              <div className="text-[10px] mt-0.5 truncate">
                                {isDisabled
                                  ? def.disabledBy ?? def.updatedBy
                                  : def.updatedBy}
                              </div>
                            </td>

                            <td className="py-3 px-4 text-right whitespace-nowrap">
                              <div className="inline-flex items-center justify-end gap-1.5">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleOpenInEditor(def.id);
                                  }}
                                  title="Modifier ce processus"
                                  aria-label={`Modifier ${def.name}`}
                                  className="w-8 h-8 inline-flex items-center justify-center rounded-lg bg-[var(--color-surface-base)] text-[var(--color-foreground)] border border-[var(--color-border)] hover:border-[var(--color-primary-cobalt)] hover:text-[var(--color-primary-cobalt)] transition-colors"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </button>

                                {isDisabled ? (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      onToggleDisableProcess(def.id, false);
                                    }}
                                    title="Réactiver ce processus"
                                    aria-label={`Réactiver ${def.name}`}
                                    className="w-8 h-8 inline-flex items-center justify-center rounded-lg bg-[var(--color-gate-emerald-bg)] text-[var(--color-gate-emerald)] border border-[var(--color-gate-emerald)]/35 hover:opacity-90 transition-opacity"
                                  >
                                    <Power className="w-3.5 h-3.5" />
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      onToggleDisableProcess(def.id, true);
                                    }}
                                    title="Désactiver ce processus (ne sera plus lançable dans Travail)"
                                    aria-label={`Désactiver ${def.name}`}
                                    className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-[var(--color-stale-crimson)] border border-transparent hover:border-[var(--color-stale-crimson)]/30 hover:bg-[var(--color-stale-bg)] transition-colors"
                                  >
                                    <Ban className="w-3.5 h-3.5" />
                                  </button>
                                )}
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

            <div className="mt-4 flex items-center gap-2 text-[11px] text-[var(--color-muted-foreground)] px-1">
              <AlertTriangle className="w-3.5 h-3.5 text-[var(--color-primary-cobalt)] shrink-0" />
              <span>
                La désactivation d’un processus empêche tout nouveau lancement
                dans Travail → Processus tout en laissant les exécutions déjà en
                cours ou terminées consultables et intactes.
              </span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  /* ==================== VIEW 2: STUDIO CANVAS EDITOR ==================== */
  return (
    <div className="flex flex-col h-full min-h-0 bg-[var(--color-surface-bg)]">
      {/* COMPACT SINGLE-ROW EDITOR HEADER (ALIGNED WITH READ-ONLY DETAIL VIEW) */}
      <div className="bg-[var(--color-surface-card)] border-b border-[var(--color-border)] px-5 py-3 shrink-0">
        <div className="flex flex-wrap items-start justify-between gap-3">
          {/* Left: Back to Catalogue + Title (with inline pencil, version & info tooltip) + Description */}
          <div className="flex items-start gap-3 min-w-0 flex-1">
            <button
              type="button"
              onClick={() => onChangeViewMode('list')}
              className="mt-0.5 inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-[var(--color-surface-base)] text-[var(--color-foreground)] border border-[var(--color-border)] hover:bg-[var(--color-surface-hover)] transition-colors shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Catalogue</span>
            </button>

            <div className="min-w-0 flex-1 space-y-1">
              {/* Title line + pencil + inline Version badge + status + circular info tooltip */}
              {isEditingTitle ? (
                <div className="flex items-center gap-1.5 min-w-0 w-full">
                  <input
                    ref={titleInputRef}
                    type="text"
                    value={titleDraft}
                    onChange={(e) => setTitleDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        commitTitleEdit();
                      } else if (e.key === 'Escape') {
                        e.preventDefault();
                        cancelTitleEdit();
                      }
                    }}
                    aria-label="Modifier le titre du processus"
                    className="flex-1 min-w-0 text-base font-semibold tracking-tight text-[var(--color-foreground)] bg-[var(--color-surface-base)] border border-[var(--color-border-focus)] rounded-lg px-2.5 py-0.5 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={commitTitleEdit}
                    title="Valider le titre"
                    aria-label="Valider le titre"
                    className="p-1.5 rounded-lg bg-[var(--color-primary-cobalt)] text-white hover:bg-[var(--color-action-primary-hover)] transition-colors shrink-0"
                  >
                    <Check className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={cancelTitleEdit}
                    title="Annuler la modification"
                    aria-label="Annuler la modification"
                    className="p-1.5 rounded-lg border border-[var(--color-border)] text-[var(--color-muted-foreground)] hover:text-[var(--color-foreground)] hover:bg-[var(--color-surface-hover)] transition-colors shrink-0"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
                  <h1
                    title={workflowTitle}
                    className="text-base font-semibold tracking-tight text-[var(--color-foreground)] truncate min-w-0 max-w-full select-text"
                  >
                    {workflowTitle}
                  </h1>
                  <button
                    type="button"
                    onClick={startEditingTitle}
                    title="Modifier le titre du processus"
                    aria-label="Modifier le titre du processus"
                    className="p-1 rounded-md text-[var(--color-muted-foreground)] hover:text-[var(--color-primary-cobalt)] hover:bg-[var(--color-surface-hover)] transition-colors shrink-0"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>

                  {activeDef?.publishedVersion !== null &&
                  activeDef?.publishedVersion !== undefined ? (
                    <StatusBadge
                      label={`v${activeDef.publishedVersion}`}
                      tone={activeDef.disabled ? 'neutral' : 'cyan'}
                      monospace
                    />
                  ) : (
                    <StatusBadge label="Brouillon" tone="amber" />
                  )}

                  {activeDef?.disabled && (
                    <StatusBadge label="Désactivé" tone="neutral" />
                  )}

                  {!activeDef?.disabled &&
                    activeDef?.publishedVersion !== null &&
                    activeDef?.hasUnpublishedChanges && (
                      <StatusBadge label="Modifié" tone="amber" />
                    )}

                  <OrciaTooltip
                    content={
                      <span className="tabular-nums">
                        {nodes.length} étape{nodes.length > 1 ? 's' : ''} ·{' '}
                        {edges.length} branchement{edges.length > 1 ? 's' : ''}
                        {lastSavedAt
                          ? ` · ${isSavedUpToDate ? 'Sauvegardé' : 'Dernière sauvegarde'} à ${lastSavedAt}`
                          : ''}
                      </span>
                    }
                  >
                    <button
                      type="button"
                      aria-label="Informations sur la structure du processus"
                      className="w-5 h-5 rounded-full inline-flex items-center justify-center border border-[var(--color-border)] text-[var(--color-muted-foreground)] hover:text-[var(--color-primary-cobalt)] hover:border-[var(--color-primary-cobalt)] transition-colors shrink-0"
                    >
                      <Info className="w-3 h-3" />
                    </button>
                  </OrciaTooltip>
                </div>
              )}

              {/* Compact 1-line Description + pencil edit icon */}
              {isEditingDescription ? (
                <div className="flex items-center gap-1.5 min-w-0 w-full">
                  <input
                    ref={descriptionInputRef}
                    type="text"
                    value={descriptionDraft}
                    onChange={(e) => setDescriptionDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        commitDescriptionEdit();
                      } else if (e.key === 'Escape') {
                        e.preventDefault();
                        cancelDescriptionEdit();
                      }
                    }}
                    placeholder="Ajoutez une description pour ce processus…"
                    aria-label="Modifier la description du processus"
                    className="flex-1 min-w-0 text-xs text-[var(--color-foreground)] bg-[var(--color-surface-base)] border border-[var(--color-border-focus)] rounded-lg px-2.5 py-1 focus:outline-none placeholder:text-[var(--color-muted-foreground)]"
                  />
                  <button
                    type="button"
                    onClick={commitDescriptionEdit}
                    title="Valider la description"
                    aria-label="Valider la description"
                    className="p-1.5 rounded-lg bg-[var(--color-primary-cobalt)] text-white hover:bg-[var(--color-action-primary-hover)] transition-colors shrink-0"
                  >
                    <Check className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={cancelDescriptionEdit}
                    title="Annuler la modification"
                    aria-label="Annuler la modification"
                    className="p-1.5 rounded-lg border border-[var(--color-border)] text-[var(--color-muted-foreground)] hover:text-[var(--color-foreground)] hover:bg-[var(--color-surface-hover)] transition-colors shrink-0"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-1.5 min-w-0">
                  <p
                    title={
                      workflowDescription || 'Aucune description renseignée.'
                    }
                    className="text-xs text-[var(--color-muted-foreground)] truncate min-w-0"
                  >
                    {workflowDescription || 'Aucune description renseignée.'}
                  </p>
                  <button
                    type="button"
                    onClick={startEditingDescription}
                    title="Modifier la description du processus"
                    aria-label="Modifier la description du processus"
                    className="p-0.5 rounded-md text-[var(--color-muted-foreground)] hover:text-[var(--color-primary-cobalt)] hover:bg-[var(--color-surface-hover)] transition-colors shrink-0"
                  >
                    <Pencil className="w-3 h-3" />
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Right Studio Actions: Modèles + Réinitialiser + Désactiver/Réactiver + Sauvegarder + Publier */}
          <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
            {/* Template Selector Dropdown */}
            <div className="relative" ref={templatesMenuRef}>
              <button
                type="button"
                onClick={() => setTemplatesMenuOpen((prev) => !prev)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-[var(--color-surface-card)] text-[var(--color-foreground)] border border-[var(--color-border)] hover:bg-[var(--color-surface-hover)] transition-colors whitespace-nowrap"
                aria-expanded={templatesMenuOpen}
              >
                <FolderOpen className="w-3.5 h-3.5 text-[var(--color-muted-foreground)]" />
                <span>Modèles</span>
                <ChevronDown className="w-3.5 h-3.5 text-[var(--color-muted-foreground)]" />
              </button>

              {templatesMenuOpen && (
                <div className="absolute right-0 top-full mt-1.5 w-80 bg-[var(--color-surface-card)] border border-[var(--color-border)] rounded-xl shadow-[var(--shadow-dropdown)] z-40 overflow-hidden">
                  <div className="p-1.5 border-b border-[var(--color-border)]">
                    <button
                      type="button"
                      onClick={handleResetBlank}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-left hover:bg-[var(--color-surface-hover)] transition-colors"
                    >
                      <FilePlus2 className="w-4 h-4 text-[var(--color-primary-cobalt)] shrink-0" />
                      <div>
                        <div className="text-xs font-semibold text-[var(--color-foreground)]">
                          Vider le canevas
                        </div>
                        <div className="text-[11px] text-[var(--color-muted-foreground)]">
                          Repartir d’un graphe vierge
                        </div>
                      </div>
                    </button>
                  </div>
                  <div className="p-1.5 space-y-0.5">
                    <div className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--color-muted-foreground)]">
                      Modèles prêts à l’emploi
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
              onClick={handleResetBlank}
              title="Réinitialiser le canevas"
              aria-label="Réinitialiser le canevas"
              className="w-8 h-8 inline-flex items-center justify-center rounded-lg bg-[var(--color-surface-card)] text-[var(--color-muted-foreground)] border border-[var(--color-border)] hover:text-[var(--color-foreground)] hover:bg-[var(--color-surface-hover)] transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>

            {activeDef &&
              (activeDef.disabled ? (
                <button
                  type="button"
                  onClick={() => onToggleDisableProcess(activeDef.id, false)}
                  title="Réactiver ce processus"
                  aria-label="Réactiver ce processus"
                  className="w-8 h-8 inline-flex items-center justify-center rounded-lg bg-[var(--color-gate-emerald-bg)] text-[var(--color-gate-emerald)] border border-[var(--color-gate-emerald)]/35 hover:opacity-90 transition-opacity"
                >
                  <Power className="w-3.5 h-3.5" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onToggleDisableProcess(activeDef.id, true)}
                  title="Désactiver ce processus depuis le Studio"
                  aria-label="Désactiver ce processus"
                  className="w-8 h-8 inline-flex items-center justify-center rounded-lg bg-[var(--color-surface-card)] text-[var(--color-stale-crimson)] border border-[var(--color-stale-crimson)]/35 hover:bg-[var(--color-stale-bg)] transition-colors"
                >
                  <Ban className="w-3.5 h-3.5" />
                </button>
              ))}

            <button
              type="button"
              onClick={handleSave}
              title={
                isSavedUpToDate && lastSavedAt
                  ? `Brouillon sauvegardé à ${lastSavedAt} (Ctrl+S)`
                  : 'Sauvegarder le processus en brouillon (Ctrl+S)'
              }
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-[var(--color-surface-card)] text-[var(--color-foreground)] border border-[var(--color-border)] hover:bg-[var(--color-surface-hover)] transition-colors whitespace-nowrap"
            >
              {isSavedUpToDate ? (
                <Check className="w-3.5 h-3.5 text-[var(--color-gate-emerald)]" />
              ) : (
                <Save className="w-3.5 h-3.5 text-[var(--color-primary-cobalt)]" />
              )}
              <span>Sauvegarder</span>
            </button>

            {/* Primary Publish button with Poka-Yoke disabled state & tooltip */}
            <div className="relative group">
              <button
                type="button"
                disabled={!!publishBlockerReason}
                onClick={handlePublish}
                title={
                  publishBlockerReason ??
                  `Publier en version v${nextPublishVersion}`
                }
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium text-white bg-[var(--color-primary-cobalt)] hover:bg-[var(--color-action-primary-hover)] disabled:bg-[var(--color-border-strong)] disabled:text-[var(--color-muted-foreground)] disabled:cursor-not-allowed transition-colors whitespace-nowrap"
              >
                {publishBlockerReason ? (
                  <AlertTriangle className="w-3.5 h-3.5" />
                ) : (
                  <UploadCloud className="w-3.5 h-3.5" />
                )}
                <span>Publier</span>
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
      </div>

      {/* MAIN BODY: 70% INTERACTIVE CANVAS + 30% RIGHT INSPECTOR */}
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
        {/* Central 2D Interactive Canvas (70%) */}
        <div className="flex-1 lg:w-[70%] min-w-0 min-h-0 overflow-hidden">
          <WorkflowCanvas
            nodes={nodes}
            edges={edges}
            selection={selection}
            onSelect={setSelection}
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
            simActiveNodeId={null}
            simActiveInnerItemId={null}
            simActiveEdgeId={null}
            simAttemptByLoop={{}}
            simIsRunning={false}
            simVisibleEvents={[]}
          />
        </div>

        {/* Right Contextual Inspector (30%) */}
        <div className="h-[420px] lg:h-full lg:w-[30%] lg:min-w-[320px] lg:max-w-[420px] shrink-0 overflow-hidden border-t lg:border-t-0 border-[var(--color-border)]">
          <WorkflowInspector
            mode="inspector"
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
            simMode="nominal"
            simOverrides={{}}
            simIsRunning={false}
            simFinished={false}
            simVisibleEvents={[]}
            onChangeSimMode={() => {}}
            onChangeSimOverride={() => {}}
            onStartSimulation={() => {}}
            onCloseSimulation={() => {}}
            onOpenHistoryTab={() => {}}
          />
        </div>
      </div>
    </div>
  );
}
